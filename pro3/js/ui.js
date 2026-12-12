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
export const PALETA = n => `var(--c${(n % 8) + 1})`;
let idGraf = 0;
export function graficoBarras(datos, o) {
  // datos: [{et, a, b}] dos series opcionales. Barras con degradé, crecen al aparecer (o.animar) y muestran el monto al tocarlas.
  const op = Object.assign({ alto: 180, series: [{ k: 'a', color: 'var(--cobre)', nombre: '' }] }, o || {});
  if (!datos.length) return '<div class="vacio chico">Sin datos en el período.</div>';
  const W = window.innerWidth <= 860 ? 360 : 640, H = window.innerWidth <= 860 ? Math.round(op.alto * .9) : op.alto, m = { i: 40, d: 6, s: 10, b: 22 };
  const max = Math.max(1, ...datos.flatMap(d => op.series.map(s => d[s.k] || 0)));
  const paso = (W - m.i - m.d) / datos.length, ancho = Math.max(2, Math.min(26, paso / (op.series.length + .8)));
  const y = v => H - m.b - (v / max) * (H - m.b - m.s);
  const id = 'g' + (++idGraf);
  const defs = `<defs>${op.series.map((s, j) => `<linearGradient id="${id}-${j}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${s.color}"/><stop offset="1" stop-color="${s.color}" stop-opacity=".55"/></linearGradient>`).join('')}</defs>`;
  const marcas = [0, .5, 1].map(f => `<line class="eje" x1="${m.i}" x2="${W - m.d}" y1="${y(max * f)}" y2="${y(max * f)}" ${f ? 'stroke-dasharray="2 4"' : ''}/><text x="${m.i - 6}" y="${y(max * f) + 4}" text-anchor="end">${abreviar(max * f)}</text>`).join('');
  const cada = Math.ceil(datos.length / 10);
  const barras = datos.map((d, i) => {
    const x0 = m.i + i * paso + (paso - ancho * op.series.length) / 2;
    return op.series.map((s, j) => { const v = d[s.k] || 0, alto = Math.max(0, H - m.b - y(v)); return `<rect class="barra-g" style="--d:${(i * .045 + j * .02).toFixed(3)}s" x="${x0 + j * ancho}" y="${y(v)}" width="${ancho - 1.5}" height="${alto}" rx="${Math.min(5, (ancho - 1.5) / 2)}" fill="url(#${id}-${j})" data-tip="${esc(d.etTip || d.et)} · ${esc(s.nombre)}: ${esc(pesos(v))}"><title>${esc(d.et)} · ${esc(s.nombre)}: ${pesos(v)}</title></rect>`; }).join('') +
      (i % cada === 0 ? `<text x="${m.i + i * paso + paso / 2}" y="${H - 6}" text-anchor="middle">${esc(d.etCorta || d.et)}</text>` : '');
  }).join('');
  const ley = op.series.length > 1 ? `<div class="leyenda">${op.series.map(s => `<span><i style="background:${s.color}"></i>${esc(s.nombre)}</span>`).join('')}</div>` : '';
  return `<div class="grafico${op.animar ? ' animar' : ''}">${ley}<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(op.titulo || 'Gráfico')}">${defs}${marcas}${barras}</svg><div class="mini ter toca">Tocá una barra para ver el monto.</div></div>`;
}
/* Anillo de colores con el total en el centro y la lista de partes. L: [{et, v}] */
export function dona(L, o) {
  const op = Object.assign({ centro: 'Total', animar: false }, o || {});
  const tot = L.reduce((a, x) => a + Math.max(0, x.v), 0);
  if (!tot) return '<div class="vacio chico">Sin datos en el período.</div>';
  const R = 70, C = 2 * Math.PI * R, sep = L.length > 1 ? 2.5 : 0; let acum = 0;
  const arcos = L.map((x, k) => { const largo = Math.max(0, x.v / tot * C - sep); const a = `<circle class="arco" cx="90" cy="90" r="${R}" fill="none" stroke="${PALETA(k)}" stroke-width="26" stroke-dasharray="${largo.toFixed(2)} ${(C - largo).toFixed(2)}" stroke-dashoffset="${(-acum).toFixed(2)}" style="--d:${(k * .09).toFixed(2)}s;--l:${largo.toFixed(2)}" data-tip="${esc(x.et)}: ${esc(pesos(x.v))} · ${Math.round(x.v / tot * 100)} %"><title>${esc(x.et)}: ${pesos(x.v)}</title></circle>`; acum += x.v / tot * C; return a; }).join('');
  return `<div class="dona${op.animar ? ' animar' : ''}"><div class="dona-svg"><svg viewBox="0 0 180 180" role="img" aria-label="${esc(op.titulo || 'Gráfico circular')}"><circle cx="90" cy="90" r="${R}" fill="none" stroke="var(--linea-suave)" stroke-width="26"/><g transform="rotate(-90 90 90)">${arcos}</g></svg>
    <div class="dona-centro"><span>${esc(op.centro)}</span><b>${esc(abreviar(tot))}</b></div></div>
    <ul class="dona-ley">${L.map((x, k) => `<li data-tip="${esc(x.et)}: ${esc(pesos(x.v))}"><i style="background:${PALETA(k)}"></i><span>${esc(x.et)}</span><b class="num">${pesos(x.v)}</b><em>${Math.round(x.v / tot * 100)} %</em></li>`).join('')}</ul></div>`;
}
export function abreviar(n) { n = Math.round(n); return n >= 1e6 ? numero(Math.round(n / 1e5) / 10) + ' M' : n >= 1e3 ? numero(Math.round(n / 100) / 10) + ' k' : String(n); }
export function barrasHorizontales(L, total, o) {
  // Cada fila con su color; las barras se llenan al aparecer (o.animar).
  const max = Math.max(1, ...L.map(x => x.v)), op = o || {};
  return `<div class="barras-h${op.animar ? ' animar' : ''}">${L.map((x, k) => `<div data-tip="${esc(x.et)}: ${esc(x.txt || pesos(x.v))}"><div class="bh-fila"><span><i style="background:${op.color || PALETA(k)}"></i>${esc(x.et)}</span><span class="num">${x.txt || pesos(x.v)}${total ? ` <span class="ter">· ${Math.round(x.v / total * 100)} %</span>` : ''}</span></div><div class="barra-h"><i style="width:${Math.max(1, x.v / max * 100)}%;background:linear-gradient(90deg, color-mix(in srgb, ${op.color || PALETA(k)} 70%, transparent), ${op.color || PALETA(k)});--d:${(k * .06).toFixed(2)}s"></i></div></div>`).join('')}</div>`;
}
/* Globo con el monto al tocar (celular) o pasar el mouse (computadora) por un gráfico. */
let globo = null;
function mostrarGlobo(el, x, y) {
  if (!globo) { globo = document.createElement('div'); globo.className = 'globo-tip'; document.body.append(globo); }
  globo.textContent = el.dataset.tip; globo.classList.add('ver');
  const w = globo.offsetWidth, h = globo.offsetHeight;
  globo.style.left = Math.max(8, Math.min(window.innerWidth - w - 8, x - w / 2)) + 'px';
  globo.style.top = Math.max(8, y - h - 14) + 'px';
}
const ocultarGlobo = () => { if (globo) globo.classList.remove('ver'); };
document.addEventListener('click', ev => { const el = ev.target.closest && ev.target.closest('[data-tip]'); if (el) mostrarGlobo(el, ev.clientX, ev.clientY); else ocultarGlobo(); }, true);
document.addEventListener('pointerover', ev => { if (ev.pointerType !== 'mouse') return; const el = ev.target.closest && ev.target.closest('[data-tip]'); if (el) mostrarGlobo(el, ev.clientX, ev.clientY); else ocultarGlobo(); });
window.addEventListener('scroll', ocultarGlobo, { passive: true });
window.addEventListener('hashchange', ocultarGlobo);
