/* Conexión con el servidor.
   - Cada escritura lleva un opId único: si se repite (doble toque, reintento), el servidor no la ejecuta dos veces.
   - Sin conexión, algunas operaciones quedan en una COLA persistente y se muestran como "pendientes de confirmar";
     nunca se muestran como guardadas hasta que el servidor lo confirma. */
import { CONFIG } from './config.js';
import { uid } from './util.js';

const LS_SESION = 'piri3.sesion', LS_COLA = 'piri3.cola', LS_DATOS = 'piri3.datos';
export const ENCOLABLES = { crearVenta: 'Venta', registrarPago: 'Cobro', cambiarEstado: 'Cambio de estado', guardarRecordatorio: 'Recordatorio', guardarGasto: 'Gasto' };
const oyentes = new Set();
export const red = { estado: navigator.onLine ? 'ok' : 'sin', ultimo: null, error: '' };
function avisar() { oyentes.forEach(f => { try { f(red); } catch (e) {} }); }
export function alCambiarRed(f) { oyentes.add(f); }

export const sesion = {
  leer() { try { return JSON.parse(localStorage.getItem(LS_SESION) || 'null'); } catch (e) { return null; } },
  guardar(s) { localStorage.setItem(LS_SESION, JSON.stringify(s)); },
  borrar() { localStorage.removeItem(LS_SESION); localStorage.removeItem(LS_DATOS); localStorage.removeItem(LS_COLA); }
};
export const cache = {
  leer() { try { return JSON.parse(localStorage.getItem(LS_DATOS) || 'null'); } catch (e) { return null; } },
  guardar(d) { try { localStorage.setItem(LS_DATOS, JSON.stringify(d)); } catch (e) { /* lleno: se trabaja sin copia local */ } }
};

export class ErrorAPI extends Error { constructor(r) { super(r.error || 'Error'); this.codigo = r.codigo || 'ERROR'; this.detalle = r.detalle; } }

async function enviar(cuerpo) {
  const ctl = new AbortController(), reloj = setTimeout(() => ctl.abort(), CONFIG.TIEMPO_ESPERA_MS);
  let r;
  try { r = await fetch(CONFIG.API, { method: 'POST', body: JSON.stringify(cuerpo), signal: ctl.signal, redirect: 'follow', cache: 'no-store' }); }
  catch (e) { clearTimeout(reloj); const x = new Error(e.name === 'AbortError' ? 'El servidor tardó demasiado en responder.' : 'Sin conexión con el servidor.'); x.red = true; throw x; }
  clearTimeout(reloj);
  let j;
  try { j = await r.json(); } catch (e) { const x = new Error('El servidor respondió algo inesperado (' + r.status + ').'); x.red = r.status >= 500 || r.status === 0; throw x; }
  return j;
}

/** Lectura. Lanza ErrorAPI o Error de red. */
export async function leer(accion, datos) {
  const s = sesion.leer();
  try {
    const j = await enviar(Object.assign({ accion, token: s && s.token }, datos || {}));
    red.estado = 'ok'; red.ultimo = new Date().toISOString(); red.error = ''; avisar();
    if (!j.ok) { if (j.codigo === 'AUTH') sesionTerminada(j.error); throw new ErrorAPI(j); }
    return j.datos;
  } catch (e) { if (e.red) { red.estado = 'sin'; red.error = e.message; avisar(); } throw e; }
}

/** Escritura con opId. Devuelve {resultado, estado} o {pendiente:true} si quedó en la cola. */
export async function escribir(accion, datos, opciones) {
  const o = opciones || {}, s = sesion.leer();
  const op = { opId: o.opId || uid(), accion, datos: datos || {}, etiqueta: o.etiqueta || ENCOLABLES[accion] || accion, fecha: new Date().toISOString() };
  try {
    red.estado = 'sync'; avisar();
    const j = await enviar(Object.assign({}, op.datos, { accion, token: s && s.token, opId: op.opId }));
    red.estado = 'ok'; red.ultimo = new Date().toISOString(); red.error = ''; avisar();
    if (!j.ok) { if (j.codigo === 'AUTH') sesionTerminada(j.error); throw new ErrorAPI(j); }
    return { resultado: j.resultado, estado: j.estado, repetida: !!j.repetida };
  } catch (e) {
    if (e.red) {
      red.estado = 'sin'; red.error = e.message; avisar();
      if (ENCOLABLES[accion] && o.permitirCola !== false) { cola.agregar(op); return { pendiente: true, opId: op.opId }; }
    }
    throw e;
  }
}

/** Acciones sin sesión (ingreso). */
export async function publica(accion, datos) {
  const j = await enviar(Object.assign({ accion }, datos));
  if (!j.ok) throw new ErrorAPI(j);
  return j;
}

let alTerminarSesion = () => {};
export function alSesionTerminada(f) { alTerminarSesion = f; }
function sesionTerminada(msg) { alTerminarSesion(msg); }

export const cola = {
  leer() { try { return JSON.parse(localStorage.getItem(LS_COLA) || '[]'); } catch (e) { return []; } },
  guardar(L) { localStorage.setItem(LS_COLA, JSON.stringify(L)); avisar(); },
  agregar(op) { const L = this.leer(); L.push(Object.assign(op, { intentos: 0, error: '' })); this.guardar(L); },
  quitar(opId) { this.guardar(this.leer().filter(x => x.opId !== opId)); },
  /** Reintenta en orden. Devuelve el último estado recibido (para refrescar la pantalla). */
  async procesar() {
    let ultimo = null;
    for (const op of this.leer()) {
      if (op.error) continue;
      try {
        const r = await escribir(op.accion, op.datos, { opId: op.opId, permitirCola: false });
        this.quitar(op.opId); ultimo = r.estado || ultimo;
      } catch (e) {
        if (e.red) break;                          // sigue sin conexión: se reintenta después
        const L = this.leer(), x = L.find(y => y.opId === op.opId);
        if (x) { x.error = e.message; x.intentos++; this.guardar(L); }
      }
    }
    return ultimo;
  }
};
