/* Inicio · centro de operaciones: ¿qué necesita atención hoy? */
import { esc, ic, pesos, money, hoyISO, sumarDias, fecha, fotoURL } from '../util.js';
import { D, FILTROS_PED, saldo, bajoStock, sinConciliar, eventos, mesActual, enRango, itemsDe } from '../datos.js';
import { accion } from '../app.js';

function indicador(v, e, ir, q, atencion, icono) {
  return `<button class="indicador ${atencion && v ? 'atencion' : ''}" data-ir="${ir}" ${q ? `data-q='${JSON.stringify(q)}'` : ''}><span class="v">${v}</span><span class="e">${icono ? ic(icono, 'ch') : ''}${esc(e)}</span></button>`;
}


/* ---------- Portada con el estilo de la vitrina (catálogo) ----------
   Fotos: las de los productos destacados de la vitrina (ml.json, el mismo archivo público que usa el catálogo).
   Si no se puede leer, usa las fotos de los productos del stock. Solo lectura: no toca datos. */
const CLAVE_VITRINA = 'piri3.vitrina';
let fotosVitrina = null, cargandoVitrina = false;
try { fotosVitrina = JSON.parse(localStorage.getItem(CLAVE_VITRINA) || 'null'); } catch (e) { /* sin almacenamiento */ }

function elegirFotos(j) {
  const items = (j && j.items) || [], usadas = [], tres = [];
  const urlOk = u => /^https:\/\//.test(String(u || ''));
  (j.destacados || []).forEach(k => {
    const [cat, nom] = String(k).split('|'); const it = items.find(x => x.cat === cat && x.nombre === nom);
    if (it && urlOk((it.fotos || [])[0]) && usadas.indexOf(cat) < 0 && tres.length < 3) { tres.push({ src: it.fotos[0], nombre: it.nombre }); usadas.push(cat); }
  });
  items.forEach(it => { if (tres.length < 3 && urlOk((it.fotos || [])[0]) && !tres.some(t => t.src === it.fotos[0])) tres.push({ src: it.fotos[0], nombre: it.nombre }); });
  return tres;
}
function cargarVitrina(alListo) {
  if (cargandoVitrina) return; cargandoVitrina = true;
  fetch(new URL((/\/(pro3|app)\//.test(location.pathname) ? '../' : '') + 'ml.json', location.href.split('#')[0]).href + '?v=' + Date.now(), { cache: 'no-store' })
    .then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(j => { const f = elegirFotos(j); if (f.length) { fotosVitrina = f; try { localStorage.setItem(CLAVE_VITRINA, JSON.stringify(f)); } catch (e) {} alListo(); } })
    .catch(() => { /* sin conexión o fuera de GitHub: quedan las fotos del stock */ });
}
function fotosPortada() {
  if (fotosVitrina && fotosVitrina.length) return fotosVitrina;
  return D().productos.filter(p => p.activo && p.fotos).slice(0, 3).map(p => ({ src: fotoURL(p.fotos, 400), nombre: p.nombre }));
}
const collage = () => { const f = fotosPortada(), pol = (x, c) => x ? `<span class="ini-pol ${c}"><img src="${esc(x.src)}" alt="" loading="eager" referrerpolicy="no-referrer"></span>` : ''; return pol(f[1], 'a') + pol(f[0], 'b') + pol(f[2], 'c'); };

function saludo() {
  const h = Number(new Intl.DateTimeFormat('es-UY', { hour: 'numeric', hour12: false, timeZone: 'America/Montevideo' }).format(new Date()));
  return h >= 5 && h < 12 ? 'Buen día' : h >= 12 && h < 20 ? 'Buenas tardes' : 'Buenas noches';
}
function hoyLargo() {
  const t = new Intl.DateTimeFormat('es-UY', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'America/Montevideo' }).format(new Date());
  return t.charAt(0).toUpperCase() + t.slice(1);
}
const chispas = () => { let c = ''; for (let i = 0; i < 9; i++) c += `<span class="ini-chispa" style="left:${(4 + i * 10.5 + (i % 3) * 2).toFixed(1)}%;top:${(10 + (i * 37) % 70)}%;font-size:${8 + (i * 5) % 9}px;animation-delay:-${(i * .7).toFixed(1)}s">✦</span>`; return c; };

/* Las animaciones de entrada corren solo al llegar a Inicio, no en cada actualización automática. */
let visto = false;
window.addEventListener('hashchange', () => { if (!/^#\/?(inicio)?$/.test(location.hash)) visto = false; });
const cuenta_ = (V, k) => V.filter(FILTROS_PED[k].f).length;

/* ---------- Ventas reales: por fuera (total de la venta) + Mercado Libre en neto (lo que queda) ---------- */
const MESES_L = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const netoML = o => o.neto != null && o.neto !== '' ? Number(o.neto) : (Number(o.bruto) || 0) - (Number(o.comision) || 0) - (Number(o.envio) || 0) - (Number(o.reembolso) || 0);
function periodo(desde, hasta) {
  const d = D();
  const dir = d.ventas.filter(v => v.estadoOp !== 'Anulado' && v.origen !== 'ml' && enRango(v.fecha, desde, hasta));
  const mlo = ((d.ml && d.ml.ordenes) || []).filter(o => !/cancel|invalid/.test(o.estado) && enRango(o.fecha, desde, hasta));
  const tDir = dir.reduce((s, v) => s + v.total, 0), tML = mlo.reduce((s, o) => s + netoML(o), 0), bruto = mlo.reduce((s, o) => s + (Number(o.bruto) || 0), 0);
  // Costo de hacer lo vendido: por fuera, el costo guardado en cada línea; Mercado Libre, el costo por modelo que sube la PC (Ajustes del Excel).
  let costo = 0, sinCosto = 0;
  dir.forEach(v => { const I = itemsDe(v.id); let falta = !I.length; I.forEach(i => { const c = Number(i.costoUnit) || 0; if (c > 0) costo += c * (Number(i.cant) || 0); else falta = true; }); if (falta) sinCosto++; });
  mlo.forEach(o => { const c = Number(o.costo) || 0; if (c > 0) costo += c; else sinCosto++; });
  return { nDir: dir.length, tDir, nML: mlo.length, tML, bruto, total: tDir + tML, n: dir.length + mlo.length, costo, sinCosto, ganado: tDir + tML - costo };
}
function mesAnterior(h) {
  const y = +h.slice(0, 4), m = +h.slice(5, 7), py = m === 1 ? y - 1 : y, pm = m === 1 ? 12 : m - 1;
  const ult = new Date(Date.UTC(py, pm, 0)).getUTCDate(), dd = Math.min(+h.slice(8, 10), ult), p = py + '-' + String(pm).padStart(2, '0');
  return { desde: p + '-01', igual: p + '-' + String(dd).padStart(2, '0'), fin: p + '-' + String(ult).padStart(2, '0'), nombre: MESES_L[pm - 1], dia: dd };
}
function panelVentas(h) {
  const { desde } = mesActual(), hoy = periodo(h, h), mes = periodo(desde, h), ma = mesAnterior(h);
  const antIgual = periodo(ma.desde, ma.igual), antTodo = periodo(ma.desde, ma.fin);
  const pct = antIgual.total > 0 ? Math.round((mes.total - antIgual.total) / antIgual.total * 100) : null;
  const variacion = pct === null ? '' : `<span class="ini-var ${pct >= 0 ? 'sube' : 'baja'}">${pct >= 0 ? '▲' : '▼'} ${Math.abs(pct)}%</span>`;
  const max = Math.max(mes.total, antIgual.total, 1), mesNom = MESES_L[+h.slice(5, 7) - 1];
  const barra = (t, v, c) => `<div class="ini-comp"><div class="ini-comp-e"><span>${esc(t)}</span><b class="num">${esc(pesos(v))}</b></div><div class="barra-h"><i style="width:${Math.max(2, v / max * 100).toFixed(1)}%;background:${c}"></i></div></div>`;
  return `<section class="panel ini-ventas">
    <div class="enc"><h2>Tus ventas</h2><button class="btn fant chico" data-ir="ventas">Ver ventas ${ic('derecha', 'ch')}</button></div>
    <div class="cuerpo">
      <div class="cifras">
        <div class="cifra"><div class="e">Hoy</div><div class="v">${money(hoy.total)}</div><div class="d">${hoy.n} ${hoy.n === 1 ? 'venta' : 'ventas'}</div></div>
        <div class="cifra"><div class="e">Este mes</div><div class="v">${money(mes.total)}</div><div class="d">${mes.n} ${mes.n === 1 ? 'venta' : 'ventas'} ${variacion}</div></div>
      </div>
      <div class="separador"></div>
      <ul class="ini-desglose">
        <li><span>Por fuera<small>${mes.nDir} ${mes.nDir === 1 ? 'venta' : 'ventas'}</small></span><b class="num">${esc(pesos(mes.tDir))}</b></li>
        <li><span>Mercado Libre <em>(neto)</em><small>${mes.nML} ${mes.nML === 1 ? 'venta' : 'ventas'} · vendido ${esc(pesos(mes.bruto))} menos comisiones y envíos</small></span><b class="num">${esc(pesos(mes.tML))}</b></li>
        <li><span>Costo de lo vendido<small>materiales, insumos y caja</small></span><b class="num">− ${esc(pesos(mes.costo))}</b></li>
      </ul>
      <div class="ini-ganado"><span>Ganaste este mes${mes.sinCosto ? `<small>${mes.sinCosto} ${mes.sinCosto === 1 ? 'venta' : 'ventas'} sin costo cargado: la ganancia real es algo menor</small>` : '<small>con el costo de todo lo vendido</small>'}</span><b class="num">${esc(pesos(mes.ganado))}</b></div>
      <div class="separador"></div>
      <div class="chico sec" style="margin-bottom:8px">Comparado con el mes pasado (del 1 al ${ma.dia})</div>
      ${barra('1 al ' + ma.dia + ' de ' + mesNom, mes.total, 'var(--oro)')}
      ${barra('1 al ' + ma.dia + ' de ' + ma.nombre, antIgual.total, 'var(--pino3)')}
      <div class="mini ter" style="margin-top:8px">${esc(ma.nombre.charAt(0).toUpperCase() + ma.nombre.slice(1))} completo: ${esc(pesos(antTodo.total))} (${antTodo.n} ${antTodo.n === 1 ? 'venta' : 'ventas'})</div>
    </div></section>`;
}
const monto = (n) => `<span class="num" data-cuenta="${Number(n) || 0}">${esc(pesos(n))}</span>`;

export default {
  id: 'inicio', titulo: 'Inicio',
  render(S) {
    const d = D(), V = d.ventas, h = hoyISO();
    const cuenta = k => V.filter(FILTROS_PED[k].f).length;
    const conSaldo = V.filter(FILTROS_PED['por-cobrar'].f), totSaldo = conSaldo.reduce((s, v) => s + saldo(v), 0);
    const bajo = d.productos.filter(bajoStock).length, conc = sinConciliar().length;
    const prox = eventos(h, sumarDias(h, 7)).filter(e => !e.hecho);
    const atras = cuenta('atrasados');

    const { desde, hasta } = mesActual();
    const dir = V.filter(v => v.estadoOp !== 'Anulado' && v.origen !== 'ml' && enRango(v.fecha, desde, hasta));
    const mlo = d.ml.ordenes.filter(o => !/cancel|invalid/.test(o.estado) && enRango(o.fecha, desde, hasta));
    // Mercado Libre en lo real: lo que queda después de comisiones, envíos a cargo y reembolsos (neto). El bruto se muestra aparte, chico.
    const tDir = dir.reduce((s, v) => s + v.total, 0), tML = mlo.reduce((s, o) => s + netoML(o), 0), tMLbruto = mlo.reduce((s, o) => s + (Number(o.bruto) || 0), 0);
    const alertas = d.alertas.filter(a => !a.revisada);
    const animar = !visto; visto = true;
    const nPrep = cuenta_(V, 'por-preparar'), nEnt = cuenta_(V, 'por-entregar');
    const partes = [nPrep && (nPrep + ' por preparar'), nEnt && (nEnt + ' por entregar'), atras && (atras + (atras === 1 ? ' atrasado' : ' atrasados'))].filter(Boolean);
    const lema = partes.length ? 'Hoy tenés ' + (partes.length > 1 ? partes.slice(0, -1).join(', ') + ' y ' + partes[partes.length - 1] : partes[0]) + '.' : 'Todo al día. Buen momento para crear algo lindo.';
    const nombre = String((S.usuario && S.usuario.nombre) || '').split(' ')[0];

    return `
    <div class="ini ${animar ? 'animar' : ''}">
    <section class="ini-hero">
      ${chispas()}
      <div class="ini-txt">
        <p class="ini-ceja">${esc(hoyLargo())}</p>
        <h2 class="ini-saludo">${esc(saludo())},<br><em>${esc(nombre)}.</em></h2>
        <p class="ini-lema">${esc(lema)}</p>
        <div class="ini-acc"><button class="ini-b-oro" data-ir="nueva">${ic('vender')} Registrar venta</button><button class="ini-b-borde" data-ir="pedidos">${ic('pedidos')} Pedidos</button></div>
      </div>
      <div class="ini-collage" id="ini-collage" aria-hidden="true">${collage()}</div>
      <div class="ini-mes">
        <div><span>Te queda este mes</span><b>${monto(tDir + tML)}</b></div>
        <div><span>Por fuera</span><b>${monto(tDir)}</b></div>
        <div><span>Mercado Libre (neto)</span><b>${monto(tML)}</b></div>
      </div>
    </section>
    <div class="indicadores">
      ${indicador(cuenta('por-preparar'), 'Por preparar', 'pedidos', { f: 'por-preparar' }, false, 'pedidos')}
      ${indicador(cuenta('produccion'), 'En producción', 'pedidos', { f: 'produccion' }, false, 'ajuste')}
      ${indicador(cuenta('por-entregar'), 'Por entregar', 'pedidos', { f: 'por-entregar' }, false, 'camion')}
      ${indicador(atras, 'Atrasados', 'pedidos', { f: 'atrasados' }, true, 'reloj')}
      ${indicador(`<span style="font-size:.8em">${pesos(totSaldo)}</span>`, conSaldo.length + ' cobros pendientes', 'pedidos', { f: 'por-cobrar' }, false, 'pesos')}
      ${indicador(bajo, 'Stock insuficiente', 'inventario', { f: 'reponer' }, true, 'inventario')}
      ${indicador(conc, 'Ventas sin conciliar', 'conciliar', null, true, 'enlace')}
      ${indicador(prox.length, 'Compromisos (7 días)', 'agenda', null, false, 'agenda')}
    </div>

    <div class="columnas" style="margin-top:16px">
      <div>
        <section class="panel">
          <div class="enc"><h2>Requiere atención</h2>${alertas.length ? `<button class="btn fant chico" data-a="ini-revisar">${ic('check', 'ch')} Marcar como revisadas</button>` : ''}</div>
          ${alertas.length ? `<ul class="lista">${alertas.slice(0, 12).map(a => `<li><button class="renglon" data-a="ini-alerta" data-ir2="${esc(a.ir)}" data-id="${esc(a.id || '')}">
            <span class="etq ${a.nivel === 'alta' ? 'error' : 'aviso'} sin">${esc(a.tipo)}</span>
            <span class="prin"><b>${esc(a.titulo)}</b><span>${esc(a.detalle)}</span></span>${ic('derecha', 'ch')}</button></li>`).join('')}</ul>
            ${alertas.length > 12 ? `<div class="cuerpo mini ter">Y ${alertas.length - 12} más.</div>` : ''}`
            : `<div class="vacio">${ic('check')}<div>Todo en orden. No hay avisos nuevos.</div></div>`}
        </section>
      </div>
      <div>
        ${panelVentas(h)}
        <section class="panel">
          <div class="enc"><h2>Próximos compromisos</h2><button class="btn fant chico" data-ir="agenda">Agenda ${ic('derecha', 'ch')}</button></div>
          ${prox.length ? `<ul class="lista">${prox.slice(0, 6).map(e => `<li><button class="renglon" ${e.ref ? `data-a="ped-abrir" data-id="${esc(e.ref)}"` : 'data-ir="agenda"'}>
            <span class="prin"><b>${esc(e.titulo)}</b><span>${esc(e.tipo)} · ${fecha(e.fecha)}${e.hora ? ' · ' + esc(e.hora) : ''}${e.estado ? ' · ' + esc(e.estado) : ''}</span></span></button></li>`).join('')}</ul>`
            : '<div class="vacio chico">Sin compromisos en los próximos 7 días.</div>'}
        </section>
      </div>
    </div>
    </div>`;
  },
  montar(c) {
    const raiz = c.querySelector('.ini'); if (!raiz) return;
    if (!fotosVitrina) cargarVitrina(() => { const k = document.getElementById('ini-collage'); if (k) k.innerHTML = collage(); });
    if (!raiz.classList.contains('animar') || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const L = [...raiz.querySelectorAll('[data-cuenta]')], t0 = performance.now(), dur = 1100;
    const paso = t => { const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      L.forEach(el => { el.textContent = pesos(Math.round(Number(el.dataset.cuenta) * e)); });
      if (k < 1) requestAnimationFrame(paso); };
    requestAnimationFrame(paso);
  },
  acciones: {
    'ini-alerta': (el) => {
      const destino = el.dataset.ir2, id = el.dataset.id;
      if (destino === 'pedido' && id) return import('./pedidos.js').then(m => m.abrirVenta(id));
      if (destino === 'inventario' && id) return import('./inventario.js').then(m => m.abrirProducto(id));
      location.hash = '#/' + destino;
    },
    'ini-revisar': (el) => accion('revisarAlerta', { claves: D().alertas.filter(a => !a.revisada).map(a => a.clave) }, { boton: el, ok: 'Avisos marcados como revisados' })
  }
};
