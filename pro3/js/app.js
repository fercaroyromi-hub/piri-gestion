/* Pirí Gestión PRO 3.0 · núcleo: sesión, datos, navegación, refresco */
import { CONFIG } from './config.js';
import { leer, escribir, publica, sesion, cache, cola, red, alCambiarRed, alSesionTerminada } from './api.js';
import { esc, ic, relativo, iniciales } from './util.js';
import { abrirCapa, aviso, confirmar, conBoton, capaAbierta, cerrarTodas, leerForm, campo } from './ui.js';
import inicio from './mod/inicio.js';
import vender from './mod/vender.js';
import pedidos from './mod/pedidos.js';
import ventas from './mod/ventas.js';
import agenda from './mod/agenda.js';
import inventario from './mod/inventario.js';
import compras from './mod/compras.js';
import clientes from './mod/clientes.js';
import finanzas from './mod/finanzas.js';
import ml, { conciliar } from './mod/ml.js';
import mp from './mod/mp.js';
import catalogo from './mod/catalogo.js';
import asistente from './mod/asistente.js';
import sistema from './mod/sistema.js';

export const S = { datos: null, usuario: null, ruta: 'inicio', arg: '', q: {}, desdeCache: false, cargando: false, ultimaCarga: null, vista: {} };
const MODULOS = {};
[inicio, vender, pedidos, ventas, agenda, inventario, compras, clientes, finanzas, ml, conciliar, mp, catalogo, asistente].concat(sistema.modulos).forEach(m => MODULOS[m.id] = m);
const ACCIONES = {};
Object.values(MODULOS).forEach(m => Object.assign(ACCIONES, m.acciones || {}));
Object.assign(ACCIONES, sistema.acciones || {});

export const MENU = [
  { grupo: 'Operaciones', items: [['inicio', 'Inicio', 'inicio'], ['ventas', 'Ventas', 'tag'], ['pedidos', 'Pedidos y producción', 'pedidos'], ['agenda', 'Agenda', 'agenda']] },
  { grupo: 'Administración', items: [['inventario', 'Inventario', 'inventario'], ['compras', 'Compras y proveedores', 'compras'], ['clientes', 'Clientes', 'clientes'], ['finanzas', 'Finanzas', 'finanzas']] },
  { grupo: 'Canales comerciales', items: [['ml', 'Mercado Libre', 'ml'], ['mp', 'Mercado Pago', 'mp'], ['catalogo', 'Catálogo', 'catalogo'], ['asistente', 'Asistente', 'asistente']] },
  { grupo: 'Sistema', items: [['config', 'Configuración', 'config'], ['seguridad', 'Seguridad', 'seguridad'], ['respaldos', 'Copias de respaldo', 'respaldos'], ['historial', 'Historial de operaciones', 'historial']] }
];
const MOVIL = [['inicio', 'Inicio', 'inicio'], ['pedidos', 'Pedidos', 'pedidos'], ['nueva', 'Vender', 'vender'], ['inventario', 'Inventario', 'inventario'], ['mas', 'Más', 'mas']];

/* ---------- navegación ---------- */
export function ir(ruta, q) {
  const qs = q ? '?' + new URLSearchParams(q).toString() : '';
  const destino = '#/' + ruta + qs;
  if (location.hash === destino) pintar(); else location.hash = destino;
}
function leerRuta() {
  const h = location.hash.replace(/^#\/?/, '');
  const [camino, qs] = h.split('?');
  const partes = camino.split('/');
  S.ruta = MODULOS[partes[0]] ? partes[0] : 'inicio';
  S.arg = decodeURIComponent(partes.slice(1).join('/') || '');
  S.q = Object.fromEntries(new URLSearchParams(qs || ''));
}
window.addEventListener('hashchange', () => { leerRuta(); cerrarTodas(); pintar(); window.scrollTo(0, 0); });

/* ---------- pintado ---------- */
const raiz = () => document.getElementById('app');
export function pintar() {
  if (!S.usuario) return pintarAcceso();
  if (!S.datos) { raiz().innerHTML = `<div class="acceso"><div class="caja vacio">${ic('sync')}<p>Cargando datos…</p></div></div>`; return; }
  const m = MODULOS[S.ruta];
  if (!document.querySelector('.principal')) pintarMarco();
  marcarMenu();
  document.title = (m.titulo ? (typeof m.titulo === 'function' ? m.titulo(S) : m.titulo) + ' · ' : '') + 'Pirí Gestión';
  const cab = document.getElementById('cab');
  cab.innerHTML = `<div class="fila"><h1>${esc(typeof m.titulo === 'function' ? m.titulo(S) : m.titulo)}</h1>${estadoConexion()}${m.cabecera ? m.cabecera(S) : ''}</div>${m.subcabecera ? m.subcabecera(S) : ''}`;
  const c = document.getElementById('contenido');
  try { c.innerHTML = bandas() + m.render(S); }
  catch (e) { console.error(e); c.innerHTML = `<div class="banda error">${ic('alerta')}<div>No se pudo mostrar esta pantalla: ${esc(e.message)}</div></div>`; }
  if (m.montar) m.montar(c, S);
}
function pintarMarco() {
  const u = S.usuario;
  raiz().innerHTML = `
  <aside class="lateral" aria-label="Menú principal">
    <div class="logo"><b>Pirí</b><span>Gestión</span></div>
    <nav>${MENU.map(g => `<div class="grupo-nav"><div>${esc(g.grupo)}</div>${g.items.map(([id, t, i]) => `<button class="item-nav" data-ir="${id}">${ic(i)}<span>${esc(t)}</span><span class="cuenta" data-cuenta="${id}"></span></button>`).join('')}</div>`).join('')}</nav>
    <div class="pie-nav"><span class="avatar">${esc(iniciales(u.nombre))}</span><div style="flex:1;min-width:0"><div style="font-weight:500">${esc(u.nombre)}</div><div class="mini ter">${u.admin ? 'Administrador' : 'Operador'}</div></div>
      <button class="btn-ic" data-a="tema" aria-label="Cambiar apariencia">${ic(document.documentElement.dataset.tema === 'carbon' ? 'sol' : 'luna')}</button>
      <button class="btn-ic" data-a="salir" aria-label="Cerrar sesión">${ic('salir')}</button></div>
  </aside>
  <div class="principal"><header class="cabecera" id="cab"></header><main class="contenido" id="contenido"></main></div>
  <nav class="barra-movil" aria-label="Navegación">${MOVIL.map(([id, t, i]) => `<button data-ir="${id}" class="${id === 'nueva' ? 'vender' : ''}">${id === 'nueva' ? `<span class="circ">${ic(i)}</span>` : ic(i)}<span>${t}</span></button>`).join('')}</nav>`;
}
function marcarMenu() {
  const activo = { pedido: 'pedidos', producto: 'inventario', conciliar: 'ml' }[S.ruta] || S.ruta;
  document.querySelectorAll('[data-ir]').forEach(b => { if (b.dataset.ir === activo) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  const d = S.datos;
  const cuentas = {
    pedidos: d.ventas.filter(v => v.origen !== 'ml' && ['Pendiente de preparación', 'En producción'].includes(v.estadoOp)).length,
    inventario: d.productos.filter(p => p.activo && p.tipo !== 'kit' && p.stockMin > 0 && p.disponible <= p.stockMin).length,
    ml: d.items.filter(i => i.conciliar).length
  };
  document.querySelectorAll('[data-cuenta]').forEach(s => s.textContent = cuentas[s.dataset.cuenta] || '');
}
function estadoConexion() {
  const pend = cola.leer().length;
  const clase = red.estado === 'sin' ? 'sin' : red.estado === 'sync' ? 'sync' : '';
  const txt = red.estado === 'sin' ? 'Sin conexión' : red.estado === 'sync' ? 'Guardando…' : 'Actualizado ' + relativo(S.ultimaCarga);
  return `<span class="estado-con ${clase} solo-escritorio" id="estado-con" title="${esc(red.error || '')}"><i></i>${esc(txt)}${pend ? ' · ' + pend + ' sin confirmar' : ''}</span>`;
}
function bandas() {
  let h = '';
  if (CONFIG.ENTORNO === 'pruebas') h += `<div class="banda info no-imprimir">${ic('info')}<div><b>Entorno de pruebas.</b> Lo que hagas acá no afecta la app ni las planillas que usan hoy.</div></div>`;
  if (S.desdeCache) h += `<div class="banda aviso">${ic('sinnube')}<div>Sin conexión: estás viendo los datos guardados ${esc(relativo(S.ultimaCarga))}. Pueden no estar al día.</div></div>`;
  const L = cola.leer();
  if (L.length) h += `<div class="banda ${L.some(x => x.error) ? 'error' : 'aviso'}">${ic('reloj')}<div style="flex:1"><b>${L.length} ${L.length === 1 ? 'operación pendiente' : 'operaciones pendientes'} de confirmar.</b> ${L.some(x => x.error) ? 'Alguna fue rechazada por el servidor.' : 'Se envían solas cuando vuelva la conexión.'}
    <div class="mini">${L.map(x => esc(x.etiqueta) + (x.error ? ' — ' + esc(x.error) : '')).join(' · ')}</div></div><button class="btn chico" data-a="ver-cola">Revisar</button></div>`;
  return h;
}
function refrescarEstadoConexion() { const e = document.getElementById('estado-con'); if (e) e.outerHTML = estadoConexion(); }
alCambiarRed(() => refrescarEstadoConexion());

/* ---------- datos ---------- */
export function ponerDatos(d) {
  if (!d) return;
  S.datos = d; S.usuario = d.usuario; S.desdeCache = false; S.ultimaCarga = new Date().toISOString();
  cache.guardar({ datos: d, fecha: S.ultimaCarga });
  const s = sesion.leer(); if (s) { s.usuario = d.usuario; sesion.guardar(s); }
}
export async function cargar(silencioso) {
  if (S.cargando) return; S.cargando = true;
  try { ponerDatos(await leer('estado')); if (!silencioso || !hayEdicion()) pintar(); }
  catch (e) {
    if (e.red) {
      const c = cache.leer();
      if (c && !S.datos) { S.datos = c.datos; S.ultimaCarga = c.fecha; S.desdeCache = true; pintar(); }
      else if (S.datos) { S.desdeCache = true; if (!silencioso) pintar(); }
      if (!silencioso) aviso(e.message, 'error');
    } else if (!silencioso) aviso(e.message, 'error');
  } finally { S.cargando = false; }
}
function hayEdicion() { const a = document.activeElement; return capaAbierta() || (a && /INPUT|TEXTAREA|SELECT/.test(a.tagName) && a.closest('#contenido')); }

/** Ejecuta una escritura con todas las reglas de la app: bloqueo del botón, confirmaciones del servidor y refresco. */
export async function accion(nombre, datos, o) {
  o = o || {};
  return conBoton(o.boton, async () => {
    let d = Object.assign({}, datos);
    for (let intento = 0; intento < 3; intento++) {
      try {
        const r = await escribir(nombre, d);
        if (r.pendiente) { aviso((o.etiqueta || 'La operación') + ' quedó pendiente: se enviará cuando vuelva la conexión.'); pintar(); return { pendiente: true }; }
        ponerDatos(r.estado);
        if (r.resultado && r.resultado.aviso) aviso(r.resultado.aviso, 'error');
        else if (o.ok) aviso(o.ok);
        if (!o.sinPintar) pintar();
        return r.resultado || {};
      } catch (e) {
        if (e.codigo === 'DUPLICADO' && d.confirmarDuplicado == null && nombre === 'crearVenta') {
          if (await confirmar({ titulo: 'Posible venta repetida', texto: esc(e.message), si: 'Sí, es otra venta' })) { d.confirmarDuplicado = true; continue; }
          throw silencioso();
        }
        if (e.codigo === 'AUTORIZAR') {
          if (await confirmar({ titulo: 'Descuento alto', texto: esc(e.message), si: 'Está autorizado' })) { d.descuentoAutorizado = true; continue; }
          throw silencioso();
        }
        if (e.codigo === 'SIN_STOCK') {
          const motivo = await confirmar({ titulo: 'No hay stock suficiente', texto: esc(e.message) + '<br><br>Si igual tenés la mercadería (por ejemplo, no estaba cargada), podés autorizar que el stock quede en negativo. Queda registrado.',
            extra: campo('Motivo (obligatorio)', '<textarea class="entrada" name="motivo" rows="2"></textarea>', '', 'motivo') + '<span class="err"></span>',
            si: 'Autorizar y continuar', peligro: true, validar: c => c.querySelector('[name=motivo]').value.trim().length < 4 ? 'Escribí el motivo.' : '', devolver: c => c.querySelector('[name=motivo]').value.trim() });
          if (motivo) { d.forzar = true; d.motivoNegativo = motivo; continue; }
          throw silencioso();
        }
        if (e.codigo === 'CONFLICTO') { await cargar(true); pintar(); }
        throw e;
      }
    }
  });
}
function silencioso() { const e = new Error('Cancelado'); e.silencioso = true; return e; }
window.addEventListener('unhandledrejection', ev => { if (ev.reason && (ev.reason.silencioso || ev.reason.codigo)) ev.preventDefault(); });

/* ---------- refresco automático: pregunta si hubo cambios, sin interrumpir ---------- */
let revVista = 0;
async function vigilar() {
  if (!S.usuario || document.hidden) return;
  try {
    if (cola.leer().length) { const e = await cola.procesar(); if (e) { ponerDatos(e); if (!hayEdicion()) pintar(); } }
    const r = await leer('ping');
    if (S.desdeCache || (S.datos && r.rev !== S.datos.rev)) await cargar(true); else { S.ultimaCarga = new Date().toISOString(); refrescarEstadoConexion(); }
    revVista = r.rev;
  } catch (e) { refrescarEstadoConexion(); }
}
setInterval(vigilar, CONFIG.CADA_PING_MS);
document.addEventListener('visibilitychange', () => { if (!document.hidden) vigilar(); });
window.addEventListener('online', vigilar);

/* ---------- acceso ---------- */
function pintarAcceso(modo, mensaje) {
  const primera = modo === 'primera';
  raiz().innerHTML = `<div class="acceso"><div class="caja">
    <div class="marca-g"><b>Pirí</b><span>Gestión</span></div>
    <div class="panel"><div class="cuerpo">
      ${mensaje ? `<div class="banda aviso">${ic('info')}<div>${esc(mensaje)}</div></div>` : ''}
      ${CONFIG.ENTORNO === 'pruebas' ? `<div class="banda info">${ic('info')}<div>Entorno de pruebas</div></div>` : ''}
      <form id="f-acceso" autocomplete="on">
        ${campo('Usuario', '<input class="entrada" name="usuario" autocomplete="username" autocapitalize="none" required autofocus placeholder="fernando o carolina">')}
        ${primera ? campo('Código de instalación', '<input class="entrada" name="codigo" autocomplete="off" autocapitalize="characters" required>', 'Te lo da quien instaló el sistema. Se usa una sola vez.') : ''}
        ${campo(primera ? 'Elegí tu clave' : 'Clave', `<input class="entrada" type="password" name="clave" autocomplete="${primera ? 'new-password' : 'current-password'}" required>`, primera ? 'Mínimo 8 caracteres, con letras y números.' : '')}
        <span class="err" id="err-acceso"></span>
        <button class="btn prim ancho" type="submit" style="margin-top:6px">${primera ? 'Crear clave y entrar' : 'Entrar'}</button>
      </form>
      <div style="text-align:center;margin-top:14px"><button class="btn fant chico" data-a="${primera ? 'acceso-normal' : 'acceso-primera'}">${primera ? 'Ya tengo clave' : 'Primera vez: crear mi clave'}</button></div>
    </div></div>
    <p class="mini ter" style="text-align:center;margin-top:16px">Versión ${esc(CONFIG.VERSION)}</p></div></div>`;
  document.getElementById('f-acceso').onsubmit = async ev => {
    ev.preventDefault();
    const f = leerForm(ev.target), b = ev.target.querySelector('button[type=submit]');
    try {
      await conBoton(b, async () => {
        const r = await publica(primera ? 'primeraClave' : 'login', Object.assign(f, { dispositivo: navigator.userAgent.slice(0, 80) }));
        sesion.guardar({ token: r.token, usuario: r.usuario });
        S.usuario = r.usuario; S.datos = null; pintar(); await cargar();
      });
    } catch (e) { const er = document.getElementById('err-acceso'); if (er) er.textContent = e.message; }
  };
}
alSesionTerminada(msg => { sesion.borrar(); S.usuario = null; S.datos = null; cerrarTodas(); pintarAcceso('', msg); });

/* ---------- eventos globales ---------- */
const GLOBALES = {
  'acceso-primera': () => pintarAcceso('primera'), 'acceso-normal': () => pintarAcceso(),
  tema: () => { const t = document.documentElement.dataset.tema === 'carbon' ? 'marfil' : 'carbon'; document.documentElement.dataset.tema = t; localStorage.setItem('piri3.tema', t); document.querySelector('.lateral') && (document.querySelector('[data-a=tema]').innerHTML = ic(t === 'carbon' ? 'sol' : 'luna')); },
  salir: async () => { if (!(await confirmar({ titulo: 'Cerrar sesión', texto: 'Se borran los datos guardados en este dispositivo.' + (cola.leer().length ? ' <b>Hay operaciones sin confirmar que se perderán.</b>' : ''), si: 'Cerrar sesión' }))) return; try { await leer('logout'); } catch (e) {} sesion.borrar(); S.usuario = null; S.datos = null; pintarAcceso(); },
  'ver-cola': () => {
    const L = cola.leer();
    const c = abrirCapa({ titulo: 'Operaciones sin confirmar', cuerpo: `<ul class="lista">${L.map(x => `<li><div class="renglon" style="cursor:default"><div class="prin"><b>${esc(x.etiqueta)}</b><span>${esc(relativo(x.fecha))}${x.error ? ' · Rechazada: ' + esc(x.error) : ' · Esperando conexión'}</span></div>${x.error ? `<button class="btn chico peligro" data-descartar="${esc(x.opId)}">Descartar</button>` : ''}</div></li>`).join('')}</ul>`,
      pie: `<button class="btn prim" data-reintentar>Reintentar ahora</button>` });
    c.capa.addEventListener('click', async ev => {
      const d = ev.target.closest('[data-descartar]'); if (d) { cola.quitar(d.dataset.descartar); c.cerrar(true); pintar(); }
      const r = ev.target.closest('[data-reintentar]'); if (r) { await conBoton(r, async () => { const e = await cola.procesar(); if (e) ponerDatos(e); }); c.cerrar(true); pintar(); }
    });
  },
  mas: () => {
    /* Menú "Más" con el estilo de la vitrina: encabezado pino, accesos con color por grupo y entrada animada. */
    const u = S.usuario || {}, tonos = ['pino', 'cobre', 'coral', 'oro'];
    const c = abrirCapa({ titulo: 'Más', cuerpo:
      `<div class="mas-enc"><span class="mas-av">${esc(iniciales(u.nombre))}</span><div><b>${esc(u.nombre || '')}</b><span>${u.admin ? 'Administrador' : 'Operador'} · Pirí Diseño Láser</span></div></div>` +
      MENU.map((g, gi) => `<h3 class="mas-grupo">${esc(g.grupo)}</h3><div class="mas-rejilla">${g.items.map(([id, t, i]) =>
        `<button class="mas-item ${tonos[gi % 4]}${S.ruta === id ? ' actual' : ''}" data-ir="${id}"><span class="mas-ic">${ic(i)}</span><span class="mas-t">${esc(t)}</span></button>`).join('')}</div>`).join('') +
      `<div class="mas-pie"><button class="mas-chico" data-a="tema">${ic('luna')} Apariencia</button><button class="mas-chico" data-a="salir">${ic('salir')} Salir</button></div>` });
    c.capa.classList.add('capa-mas');
    const enc = c.capa.querySelector('.mas-enc'); if (enc) c.capa.querySelector('.enc').after(enc);
    c.capa.querySelectorAll('.mas-item').forEach((b, k) => { b.style.animationDelay = (k * 0.025).toFixed(3) + 's'; });
  }
};
document.addEventListener('click', ev => {
  const irB = ev.target.closest('[data-ir]');
  if (irB) { ev.preventDefault(); const destino = irB.dataset.ir; if (destino === 'mas') return GLOBALES.mas(); cerrarTodas(); return ir(destino, irB.dataset.q ? JSON.parse(irB.dataset.q) : null); }
  const el = ev.target.closest('[data-a]');
  if (!el) return;
  const fn = GLOBALES[el.dataset.a] || ACCIONES[el.dataset.a];
  if (fn) { ev.preventDefault(); Promise.resolve(fn(el, ev, S)).catch(e => { if (!e || e.silencioso || e.codigo) return; console.error(e); }); }
});
document.addEventListener('input', ev => { const el = ev.target.closest('[data-in]'); if (el && ACCIONES[el.dataset.in]) ACCIONES[el.dataset.in](el, ev, S); });
document.addEventListener('change', ev => { const el = ev.target.closest('[data-cambio]'); if (el && ACCIONES[el.dataset.cambio]) ACCIONES[el.dataset.cambio](el, ev, S); });

/* ---------- arranque ---------- */
document.documentElement.dataset.tema = localStorage.getItem('piri3.tema') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'carbon' : 'marfil');
leerRuta();
const s0 = sesion.leer();
if (s0 && s0.token) { S.usuario = s0.usuario; const c = cache.leer(); if (c) { S.datos = c.datos; S.ultimaCarga = c.fecha; S.desdeCache = true; } pintar(); cargar(); }
else pintarAcceso();
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  navigator.serviceWorker.register('sw.js').then(reg => {
    reg.addEventListener('updatefound', () => { const n = reg.installing; n && n.addEventListener('statechange', () => { if (n.state === 'installed' && navigator.serviceWorker.controller) aviso('Hay una versión nueva de la app.', '', { texto: 'Actualizar', fn: () => { n.postMessage('activar'); } }); }); });
  }).catch(() => {});
  // Solo se recarga cuando se ACTUALIZA una versión que ya estaba instalada (y la persona tocó "Actualizar").
  // En la primera visita no se recarga: se perdería lo que se está escribiendo.
  const habiaVersion = !!navigator.serviceWorker.controller;
  let recargado = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (habiaVersion && !recargado) { recargado = true; location.reload(); } });
}
