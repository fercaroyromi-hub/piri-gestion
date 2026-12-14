/* Finanzas · ventas (por fecha de venta) vs. dinero cobrado (por fecha de cobro), costos, comisiones, gastos y ganancia.
   Los números los calcula el servidor; si faltan costos se avisa en vez de inventar. */
import { esc, ic, pesos, money, hoyISO, sumarDias, fecha, descargarCSV, MESES_LARGOS } from '../util.js';
import { S, pintar } from '../app.js';
import { leer } from '../api.js';
import { graficoBarras, barrasHorizontales, dona, aviso } from '../ui.js';
import { D, saldo, enRango } from '../datos.js';

/* Ventas por fuera (sin Mercado Libre, sin anuladas): por mes del año y por cliente en el período elegido. */
function porFuera(desde, hasta) {
  const Vt = D().ventas.filter(v => v.origen !== 'ml' && v.estadoOp !== 'Anulado');
  const anio = hoyISO().slice(0, 4), mesHoy = Number(hoyISO().slice(5, 7));
  const meses = Array.from({ length: mesHoy }, (_, i) => ({ k: anio + '-' + String(i + 1).padStart(2, '0'), et: MESES_LARGOS[i].slice(0, 3), etTip: MESES_LARGOS[i].charAt(0).toUpperCase() + MESES_LARGOS[i].slice(1) + ' ' + anio, a: 0, b: 0, n: 0 }));
  Vt.forEach(v => { const m = meses.find(x => enRango(v.fecha, x.k + '-01', x.k + '-31')); if (m) { m.a += v.total; m.b += v.cobrado || 0; m.n++; } });
  const cli = new Map();
  Vt.filter(v => enRango(v.fecha, desde, hasta)).forEach(v => { const k = v.clienteId || v.clienteNombre; const c = cli.get(k) || { et: v.clienteNombre || 'Sin nombre', v: 0, n: 0, debe: 0 }; c.v += v.total; c.n++; c.debe += Math.max(0, saldo(v)); cli.set(k, c); });
  const clientes = Array.from(cli.values()).sort((a, b) => b.v - a.v).map(c => Object.assign(c, { txt: [pesos(c.v), c.n + (c.n === 1 ? ' compra' : ' compras'), c.debe > 0.009 ? 'debe ' + pesos(c.debe) : ''].filter(Boolean).map(t => '<span style="white-space:nowrap">' + esc(t) + '</span>').join(' · ') }));
  return { meses, clientes, anio };
}

/* Las animaciones (barras que crecen, números que suben) corren al entrar o al cambiar de período, no en cada actualización. */
let animado = '';
window.addEventListener('hashchange', () => { if (!/^#\/finanzas/.test(location.hash)) animado = ''; });
const kpi = (n, dec) => `<span class="num" data-cuenta="${Number(n) || 0}"${dec ? ' data-dec="1"' : ''}>${esc(pesos(n))}</span>`;

const V = () => S.vista.fin || (S.vista.fin = { per: 'mes', desde: '', hasta: '', datos: null, previo: null, clave: '', cargando: false, error: '' });
function rango(v) {
  const h = hoyISO();
  if (v.per === 'hoy') return { desde: h, hasta: h, agrupar: 'dia' };
  if (v.per === 'semana') { const d = new Date(h + 'T12:00:00Z'), l = sumarDias(h, -((d.getUTCDay() + 6) % 7)); return { desde: l, hasta: h, agrupar: 'dia' }; }
  if (v.per === 'mes') return { desde: h.slice(0, 7) + '-01', hasta: h, agrupar: 'dia' };
  if (v.per === 'mespasado') { const [a, m] = h.split('-').map(Number), d = new Date(Date.UTC(a, m - 2, 1)), f = new Date(Date.UTC(a, m - 1, 0)); return { desde: d.toISOString().slice(0, 10), hasta: f.toISOString().slice(0, 10), agrupar: 'dia' }; }
  if (v.per === 'anio') return { desde: h.slice(0, 4) + '-01-01', hasta: h, agrupar: 'mes' };
  const d = v.desde || h.slice(0, 7) + '-01', f = v.hasta || h;
  const dias = (new Date(f) - new Date(d)) / 864e5;
  return { desde: d, hasta: f, agrupar: dias > 120 ? 'mes' : dias > 31 ? 'semana' : 'dia' };
}
function previo(r) {
  const dias = Math.round((new Date(r.hasta) - new Date(r.desde)) / 864e5) + 1;
  return { desde: sumarDias(r.desde, -dias), hasta: sumarDias(r.desde, -1), agrupar: r.agrupar };
}
async function cargar() {
  const v = V(), r = rango(v), clave = JSON.stringify(r);
  if (v.clave === clave && (v.datos || v.cargando)) return;
  v.clave = clave; v.cargando = true; v.error = ''; v.datos = null;
  try { const [a, b] = await Promise.all([leer('finanzas', r), leer('finanzas', previo(r))]); if (v.clave === clave) { v.datos = a; v.previo = b; } }
  catch (e) { v.error = e.message; }
  finally { v.cargando = false; if (S.ruta === 'finanzas') pintar(); }
}
const varPct = (a, b) => !b ? '' : `<span class="mini" style="color:${a >= b ? 'var(--ok)' : 'var(--error)'}">${a >= b ? '▲' : '▼'} ${Math.abs(Math.round((a - b) / Math.abs(b) * 100))} % vs. período anterior</span>`;
function etiquetaGrupo(k, agrupar) { if (agrupar === 'mes') return MESES_LARGOS[Number(k.slice(5, 7)) - 1].slice(0, 3); if (agrupar === 'semana') return fecha(k); return String(Number(k.slice(8, 10))); }

export default {
  id: 'finanzas', titulo: 'Finanzas',
  cabecera: () => `<button class="btn solo-escritorio" data-a="fin-imprimir">${ic('imprimir')} Imprimir</button><button class="btn" data-a="fin-csv">${ic('descargar')} Excel</button>`,
  render() {
    const v = V(), r = rango(v);
    cargar();
    const sel = `<div class="acciones no-imprimir" style="margin-bottom:14px"><div class="segmento">${[['hoy', 'Hoy'], ['semana', 'Semana'], ['mes', 'Mes'], ['mespasado', 'Mes pasado'], ['anio', 'Año'], ['otro', 'Período']].map(([k, t]) => `<button data-a="fin-per" data-v="${k}" aria-pressed="${v.per === k}">${t}</button>`).join('')}</div>
      ${v.per === 'otro' ? `<input class="entrada" style="width:auto" type="date" value="${esc(r.desde)}" data-cambio="fin-f" data-c="desde" aria-label="Desde"><input class="entrada" style="width:auto" type="date" value="${esc(r.hasta)}" data-cambio="fin-f" data-c="hasta" aria-label="Hasta">` : ''}
      <span class="sec chico">${fecha(r.desde)} – ${fecha(r.hasta)}</span></div>`;
    if (v.error) return sel + `<div class="banda error">${ic('alerta')}<div>${esc(v.error)}</div><button class="btn chico" data-a="fin-reintentar">Reintentar</button></div>`;
    if (!v.datos) return sel + `<div class="panel"><div class="vacio">${ic('sync')}<div>Calculando…</div></div></div>`;
    const f = v.datos, p = v.previo || {};
    const serie = Object.keys(f.series).sort().map(k => ({ et: k, etCorta: etiquetaGrupo(k, f.periodo.agrupar), etTip: f.periodo.agrupar === 'mes' ? MESES_LARGOS[Number(k.slice(5, 7)) - 1] + ' ' + k.slice(0, 4) : (f.periodo.agrupar === 'semana' ? 'Semana del ' : '') + fecha(k), a: f.series[k].ventas, b: f.series[k].cobrado }));
    const canales = Object.keys(f.porCanal).map(k => ({ et: k, v: f.porCanal[k].ventas })).sort((a, b) => b.v - a.v);
    const cats = Object.keys(f.porCategoria).map(k => ({ et: k, v: f.porCategoria[k].ventas })).sort((a, b) => b.v - a.v);
    const gastos = Object.keys(f.gastosPorCategoria).map(k => ({ et: k, v: f.gastosPorCategoria[k] })).sort((a, b) => b.v - a.v);
    const prods = Object.values(f.porProducto).sort((a, b) => b.ventas - a.ventas);
    const medios = Object.keys(f.medios).map(k => ({ et: k, v: f.medios[k] })).sort((a, b) => b.v - a.v);
    const anim = animado !== v.clave; animado = v.clave;
    const top = prods.filter(x => x.ventas > 0).slice(0, 6).map(x => ({ et: x.nombre, v: x.ventas, txt: pesos(x.ventas) + ' · ' + x.unidades + ' u.' }));
    return sel + `
    <div class="solo-impresion"><h1 class="titulo-marca">Pirí · Informe financiero</h1><p>${fecha(r.desde)} – ${fecha(r.hasta)} · generado ${fecha(f.generado, true)}</p></div>
    ${f.avisos.map(a => `<div class="banda aviso">${ic('alerta')}<div>${esc(a)}</div></div>`).join('')}
    <div class="kpis">
      <div class="kpi k1"><div class="e">${ic('tag', 'ch')} Ventas registradas</div><div class="v">${kpi(f.ventasRegistradas)}</div>${varPct(f.ventasRegistradas, p.ventasRegistradas)}<div class="d">Directas ${pesos(f.ventasDirectas)} · ML ${pesos(f.ventasML)}</div></div>
      <div class="kpi k2"><div class="e">${ic('pesos', 'ch')} Dinero cobrado</div><div class="v">${kpi(f.cobrado)}</div><div class="d">por fecha de cobro · señas ${pesos(f.senas)}</div></div>
      <div class="kpi ${f.gananciaNeta >= 0 ? 'k3' : 'k4'}"><div class="e">${ic('finanzas', 'ch')} Ganancia neta estimada</div><div class="v">${kpi(f.gananciaNeta, true)}</div>${varPct(f.gananciaNeta, p.gananciaNeta)}</div>
    </div>
    <div class="columnas"><div>
      <section class="panel"><div class="enc"><h2>Ventas y cobros</h2></div><div class="cuerpo">${graficoBarras(serie, { series: [{ k: 'a', color: 'var(--c1)', nombre: 'Ventas' }, { k: 'b', color: 'var(--c3)', nombre: 'Cobrado' }], titulo: 'Ventas y cobros por período', animar: anim })}</div></section>
      ${top.length ? `<section class="panel"><div class="enc"><h2>Lo más vendido</h2><span class="sec chico">por monto</span></div><div class="cuerpo">${barrasHorizontales(top, 0, { animar: anim })}</div></section>` : ''}
      <section class="panel"><div class="enc"><h2>Por producto</h2><span class="sec chico">${prods.length} productos</span></div><div class="tabla-env"><table class="tabla"><thead><tr><th>Producto</th><th class="num">Unid.</th><th class="num">Ventas</th><th class="num">Costo</th><th class="num">Ganancia bruta</th><th class="num">Margen</th></tr></thead>
        <tbody>${prods.slice(0, 40).map(x => `<tr><td>${esc(x.nombre)}<div class="mini ter">${esc(x.categoria)}</div></td><td class="num">${x.unidades}</td><td class="num">${pesos(x.ventas)}</td><td class="num">${x.sinCosto ? '<span class="ter">incompleto</span>' : pesos(x.costo)}</td><td class="num">${x.sinCosto && !x.costo ? '—' : pesos(x.ventas - x.costo)}</td><td class="num">${x.ventas && !x.sinCosto ? Math.round((x.ventas - x.costo) / x.ventas * 100) + ' %' : '—'}</td></tr>`).join('') || '<tr><td colspan="6" class="sec">Sin ventas en el período.</td></tr>'}</tbody></table></div></section>
    </div><div>
      <section class="panel"><div class="enc"><h2>Resultado</h2></div><div class="cuerpo"><div class="totales" style="gap:8px 12px">
        <span>Ventas registradas</span><span class="num">${pesos(f.ventasRegistradas)}</span>
        <span class="sec">− Devoluciones y reembolsos</span><span class="num">${pesos(f.reembolsos)}</span>
        <span class="sec">− Costo de mercadería</span><span class="num">${pesos(f.costoMercaderia)}</span>
        <span class="sec">− Comisiones de Mercado Libre</span><span class="num">${pesos(f.comisionesML)}</span>
        <span class="sec">− Envíos a cargo (ML)</span><span class="num">${pesos(f.enviosML)}</span>
        <b>Ganancia bruta</b><b class="num">${pesos(f.gananciaBruta)}</b>
        <span class="sec">− Gastos operativos</span><span class="num">${pesos(f.gastos)}</span>
        <span class="tot">Ganancia neta estimada</span><span class="tot num">${pesos(f.gananciaNeta)}</span></div>
        <div class="separador"></div>
        <div class="totales"><span class="sec">Saldos pendientes de cobro (hoy)</span><span class="num">${pesos(f.saldosPendientes)}</span><span class="sec">Ventas con saldo</span><span class="num">${f.ventasConSaldo}</span></div>
        <p class="mini ter" style="margin-bottom:0">Facturado no es dinero disponible: el dinero en Mercado Pago se ve en su propia sección.</p></div></section>
      <section class="panel"><div class="enc"><h2>Por canal</h2></div><div class="cuerpo">${canales.length ? dona(canales, { centro: 'Ventas', animar: anim, titulo: 'Ventas por canal' }) : '<span class="sec">—</span>'}</div></section>
      <section class="panel"><div class="enc"><h2>Por categoría</h2></div><div class="cuerpo">${cats.length ? barrasHorizontales(cats.slice(0, 10), f.ventasRegistradas, { animar: anim }) : '<span class="sec">—</span>'}</div></section>
      <section class="panel"><div class="enc"><h2>Gastos por categoría</h2></div><div class="cuerpo">${gastos.length ? barrasHorizontales(gastos, f.gastos, { animar: anim }) : '<span class="sec chico">Sin gastos en el período.</span>'}</div></section>
      ${medios.length ? `<section class="panel"><div class="enc"><h2>Medios de cobro (ventas directas)</h2></div><div class="cuerpo">${dona(medios, { centro: 'Cobrado', animar: anim, titulo: 'Medios de cobro' })}</div></section>` : ''}
    </div></div>
    ${(() => { const pf = porFuera(f.periodo.desde, f.periodo.hasta), totM = pf.meses.reduce((s2, m) => s2 + m.a, 0), nM = pf.meses.reduce((s2, m) => s2 + m.n, 0);
      return `<section class="panel" style="margin-top:16px"><div class="enc"><h2>Ventas por fuera · por mes</h2><span class="sec chico">${pf.anio} · ${nM} ventas · ${pesos(totM)}</span></div><div class="cuerpo">
        ${graficoBarras(pf.meses, { series: [{ k: 'a', color: 'var(--c2)', nombre: 'Vendido' }, { k: 'b', color: 'var(--c6)', nombre: 'Cobrado' }], titulo: 'Ventas por fuera por mes', animar: anim })}
        <ul class="lista" style="margin-top:10px">${pf.meses.filter(m => m.n).slice().reverse().map(m => `<li style="display:flex;justify-content:space-between;padding:8px 0"><span>${esc(m.etTip)} <span class="ter">· ${m.n} ${m.n === 1 ? 'venta' : 'ventas'}</span></span><b class="num">${pesos(m.a)}</b></li>`).join('')}</ul></div></section>
      <section class="panel" style="margin-top:16px"><div class="enc"><h2>Ventas por fuera · por cliente</h2><span class="sec chico">${pf.clientes.length} ${pf.clientes.length === 1 ? 'cliente' : 'clientes'} en el período</span></div><div class="cuerpo">
        ${pf.clientes.length ? barrasHorizontales(pf.clientes, 0, { animar: anim }) : '<span class="sec chico">No hay ventas por fuera en el período elegido.</span>'}</div></section>`; })()}`;
  },
  montar(c) {
    if (!c.querySelector('.grafico.animar, .dona.animar') || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const L = [...c.querySelectorAll('.kpis [data-cuenta]')], t0 = performance.now(), dur = 1000;
    const paso = t => { const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      L.forEach(el => { const n = Number(el.dataset.cuenta) * e; el.textContent = pesos(k < 1 ? Math.round(n) : Number(el.dataset.cuenta)); });
      if (k < 1) requestAnimationFrame(paso); };
    requestAnimationFrame(paso);
  },
  acciones: {
    'fin-per': el => { V().per = el.dataset.v; V().clave = ''; pintar(); },
    'fin-f': el => { const v = V(); v[el.dataset.c] = el.value; v.clave = ''; pintar(); },
    'fin-reintentar': () => { V().clave = ''; pintar(); },
    'fin-imprimir': () => window.print(),
    'fin-csv': () => {
      const f = V().datos; if (!f) return aviso('Esperá a que termine el cálculo.', 'error');
      const filas = [['Ventas registradas', f.ventasRegistradas], ['Ventas directas', f.ventasDirectas], ['Ventas Mercado Libre', f.ventasML], ['Cobrado (por fecha de cobro)', f.cobrado], ['Señas', f.senas],
        ['Reembolsos', f.reembolsos], ['Costo de mercadería', f.costoMercaderia], ['Comisiones ML', f.comisionesML], ['Envíos ML', f.enviosML], ['Gastos', f.gastos], ['Ganancia bruta', f.gananciaBruta], ['Ganancia neta estimada', f.gananciaNeta], ['Saldos pendientes (hoy)', f.saldosPendientes], [], ['Producto', 'Categoría', 'Unidades', 'Ventas', 'Costo', 'Ganancia bruta']]
        .concat(Object.values(f.porProducto).map(x => [x.nombre, x.categoria, x.unidades, x.ventas, x.costo, x.ventas - x.costo]));
      descargarCSV('Finanzas ' + f.periodo.desde + ' a ' + f.periodo.hasta, ['Concepto', 'Importe'], filas);
    }
  }
};
