/* Componentes de interfaz: capas (hoja en celular / ventana en computadora), confirmaciones, avisos, gráficos */
import { esc, ic, pesos, numero } from './util.js';

const pila = [];
/** Abre una capa. o = { titulo, cuerpo(html), pie(html), ancha, lado, alAbrir(el), alCerrar(), sucio() } */
export function abrirCapa(o) {
  const velo = document.createElement('div'); velo.className = 'velo';
  const capa = document.createElement('div');
  capa.className = 'capa' + (o.ancha ? ' ancha' : '') + (o.lado ? ' lado' : '');
  capa.setAttribute('role', 'dialog'); capa.setAttribute('aria-modal', 'true'); capa.setAttribute('aria-label', o.titulo || '');
  capa.innerHTML = `<div class="tirador solo-movil"></div><div class="enc"><h2>${esc(o.titulo || '')}</h2><button class="btn-ic" data-cerrar aria-label="Cerrar">${ic('cerrar')}</button></div>
    <div class="cuerpo">${o.cuerpo || ''}</div>${o.pie ? `<div class="pie">${o.pie}</div>` : ''}`;
  document.body.append(velo, capa);
  document.body.classList.add('capa-abierta');
  requestAnimationFrame(() => { velo.classList.add('ver'); capa.classList.add('ver'); });
  const reg = { capa, velo, o };
  const cerrar = async (forzar) => {
    if (!forzar && o.sucio && o.sucio(capa) && !(await confirmar({ titulo: 'Hay cambios sin guardar', texto: '¿Cerrar igual? Lo que escribiste se pierde.', si: 'Cerrar', peligro: true }))) return;
    const i = pila.indexOf(reg); if (i >= 0) pila.splice(i, 1);
    capa.classList.remove('ver'); velo.classList.remove('ver');
    setTimeout(() => { capa.remove(); velo.remove(); if (!pila.length) document.body.classList.remove('capa-abierta'); }, 170);
    if (o.alCerrar) o.alCerrar();
  };
  reg.cerrar = cerrar;
  velo.addEventListener('click', () => cerrar());
  capa.querySelector('[data-cerrar]').addEventListener('click', () => cerrar());
  pila.push(reg);
  if (o.alAbrir) o.alAbrir(capa, cerrar);
  const primero = capa.querySelector('[autofocus]'); if (primero && window.innerWidth > 860) setTimeout(() => primero.focus(), 60);
  return { capa, cerrar, actualizar(html) { capa.querySelector('.cuerpo').innerHTML = html; }, pie(html) { const p = capa.querySelector('.pie'); if (p) p.innerHTML = html; } };
}
export const capaAbierta = () => pila.length > 0;
export function cerrarTodas() { pila.slice().forEach(r => r.cerrar(true)); }
document.addEventListener('keydown', e => { if (e.key === 'Escape' && pila.length) pila[pila.length - 1].cerrar(); });

export function confirmar(o) {
  return new Promise(res => {
    let hecho = false;
    const c = abrirCapa({ titulo: o.titulo, cuerpo: `<p style="margin:0">${o.texto || ''}</p>${o.extra || ''}`,
      pie: `<button class="btn fant" data-no>${esc(o.no || 'Cancelar')}</button><button class="btn prim ${o.peligro ? 'peligro' : ''}" data-si>${esc(o.si || 'Confirmar')}</button>`,
      alCerrar: () => { if (!hecho) res(false); } });
    c.capa.querySelector('[data-no]').onclick = () => { hecho = true; res(false); c.cerrar(true); };
    c.capa.querySelector('[data-si]').onclick = () => {
      if (o.validar) { const err = o.validar(c.capa); if (err) { const e = c.capa.querySelector('.err'); if (e) e.textContent = err; return; } }
      hecho = true; res(o.devolver ? o.devolver(c.capa) : true); c.cerrar(true);
    };
  });
}

let caja;
export function aviso(texto, tipo, accion) {
  if (!caja) { caja = document.createElement('div'); caja.className = 'avisos'; caja.setAttribute('role', 'status'); caja.setAttribute('aria-live', 'polite'); document.body.append(caja); }
  const a = document.createElement('div');
  a.className = 'aviso-f' + (tipo === 'error' ? ' error' : '');
  a.innerHTML = `<span>${esc(texto)}</span>${accion ? `<button>${esc(accion.texto)}</button>` : ''}`;
  if (accion) a.querySelector('button').onclick = () => { accion.fn(); a.remove(); };
  caja.append(a);
  setTimeout(() => a.remove(), tipo === 'error' ? 7000 : accion ? 6000 : 3500);
}

/** Ejecuta fn bloqueando el botón (evita doble toque) y mostrando errores claros. */
export async function conBoton(btn, fn) {
  if (btn && btn.classList.contains('cargando')) return;
  if (btn) { btn.classList.add('cargando'); btn.disabled = true; }
  try { return await fn(); }
  catch (e) { aviso(e.message || 'No se pudo completar.', 'error'); throw e; }
  finally { if (btn) { btn.classList.remove('cargando'); btn.disabled = false; } }
}

export function leerForm(raiz) {
  const o = {};
  raiz.querySelectorAll('[name]').forEach(el => {
    if (el.type === 'checkbox') o[el.name] = el.checked;
    else if (el.type === 'radio') { if (el.checked) o[el.name] = el.value; }
    else o[el.name] = el.value.trim();
  });
  return o;
}
export function marcarError(raiz, nombre, msg) {
  raiz.querySelectorAll('.entrada.mal').forEach(x => x.classList.remove('mal'));
  raiz.querySelectorAll('.err[data-para]').forEach(x => x.textContent = '');
  if (!nombre) return;
  const el = raiz.querySelector(`[name="${nombre}"]`); if (el) { el.classList.add('mal'); el.focus(); }
  const e = raiz.querySelector(`.err[data-para="${nombre}"]`); if (e) e.textContent = msg;
}
export const campo = (et, html, ayuda, nombre) => `<div class="campo"><label>${esc(et)}</label>${html}${ayuda ? `<span class="ayuda">${esc(ayuda)}</span>` : ''}${nombre ? `<span class="err" data-para="${nombre}"></span>` : ''}</div>`;
export const opciones = (L, sel) => L.map(x => { const v = typeof x === 'object' ? x.v : x, t = typeof x === 'object' ? x.t : x; return `<option value="${esc(v)}" ${String(v) === String(sel) ? 'selected' : ''}>${esc(t)}</option>`; }).join('');

/* ---------- gráficos SVG compactos ---------- */
export function graficoBarras(datos, o) {
  // datos: [{et, a, b}] dos series opcionales
  const op = Object.assign({ alto: 180, series: [{ k: 'a', color: 'var(--cobre)', nombre: '' }] }, o || {});
  if (!datos.length) return '<div class="vacio chico">Sin datos en el período.</div>';
  const W = window.innerWidth <= 860 ? 360 : 640, H = window.innerWidth <= 860 ? Math.round(op.alto * .8) : op.alto, m = { i: 40, d: 6, s: 10, b: 22 };
  const max = Math.max(1, ...datos.flatMap(d => op.series.map(s => d[s.k] || 0)));
  const paso = (W - m.i - m.d) / datos.length, ancho = Math.max(2, Math.min(26, paso / (op.series.length + .8)));
  const y = v => H - m.b - (v / max) * (H - m.b - m.s);
  const marcas = [0, .5, 1].map(f => `<line class="eje" x1="${m.i}" x2="${W - m.d}" y1="${y(max * f)}" y2="${y(max * f)}" ${f ? 'stroke-dasharray="2 4"' : ''}/><text x="${m.i - 6}" y="${y(max * f) + 4}" text-anchor="end">${abreviar(max * f)}</text>`).join('');
  const cada = Math.ceil(datos.length / 10);
  const barras = datos.map((d, i) => {
    const x0 = m.i + i * paso + (paso - ancho * op.series.length) / 2;
    return op.series.map((s, j) => `<rect x="${x0 + j * ancho}" y="${y(d[s.k] || 0)}" width="${ancho - 1}" height="${Math.max(0, H - m.b - y(d[s.k] || 0))}" rx="2" fill="${s.color}"><title>${esc(d.et)} · ${esc(s.nombre)}: ${pesos(d[s.k] || 0)}</title></rect>`).join('') +
      (i % cada === 0 ? `<text x="${m.i + i * paso + paso / 2}" y="${H - 6}" text-anchor="middle">${esc(d.etCorta || d.et)}</text>` : '');
  }).join('');
  const ley = op.series.length > 1 ? `<div class="leyenda">${op.series.map(s => `<span><i style="background:${s.color}"></i>${esc(s.nombre)}</span>`).join('')}</div>` : '';
  return `<div class="grafico">${ley}<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(op.titulo || 'Gráfico')}">${marcas}${barras}</svg></div>`;
}
export function abreviar(n) { n = Math.round(n); return n >= 1e6 ? numero(Math.round(n / 1e5) / 10) + ' M' : n >= 1e3 ? numero(Math.round(n / 100) / 10) + ' k' : String(n); }
export function barrasHorizontales(L, total) {
  const max = Math.max(1, ...L.map(x => x.v));
  return `<div style="display:grid;gap:10px">${L.map(x => `<div><div style="display:flex;justify-content:space-between;gap:10px;font-size:14px"><span>${esc(x.et)}</span><span class="num">${x.txt || pesos(x.v)}${total ? ` <span class="ter">· ${Math.round(x.v / total * 100)} %</span>` : ''}</span></div><div class="barra-h"><i style="width:${Math.max(1, x.v / max * 100)}%"></i></div></div>`).join('')}</div>`;
}
