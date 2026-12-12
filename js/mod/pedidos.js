/* Pedidos y producción · lista y tablero por estado, ficha completa de cada venta con sus acciones controladas */
import { esc, ic, pesos, money, fecha, hoyISO, etqOp, etqFin, descargarCSV, norm, diasHasta, aNumero, CLASE_OP, iniciales } from '../util.js';
import { D, FILTROS_PED, ESTADOS_OP, saldo, itemsDe, pagosDe, venta, producto, cliente, nombreProd } from '../datos.js';
import { S, accion, ir, pintar } from '../app.js';
import { abrirCapa, aviso, confirmar, campo, opciones, conBoton } from '../ui.js';
import { leer } from '../api.js';

const V = () => S.vista.ped || (S.vista.ped = { modo: window.innerWidth > 860 ? 'lista' : 'lista', q: '', canal: '', resp: '', desde: '', hasta: '' });
const SIGUIENTE = { 'Pendiente de preparación': 'En producción', 'En producción': 'Terminado', 'Terminado': 'Embalado', 'Embalado': 'Despachado', 'Despachado': 'Entregado' };

function filtrar(S) {
  const v = V(), f = FILTROS_PED[S.q.f || 'activos'] || FILTROS_PED.activos, q = norm(v.q);
  return D().ventas.filter(f.f).filter(x => (!v.canal || x.canal === v.canal) && (!v.resp || x.responsable === v.resp)
    && (!v.desde || x.fecha.slice(0, 10) >= v.desde) && (!v.hasta || x.fecha.slice(0, 10) <= v.hasta)
    && (!q || norm(x.id + ' ' + x.clienteNombre + ' ' + x.notas + ' ' + itemsDe(x.id).map(i => i.descripcion + ' ' + i.personalizacion).join(' ')).includes(q)))
    .sort((a, b) => ((a.fechaEntrega || '9999') + a.fecha) < ((b.fechaEntrega || '9999') + b.fecha) ? -1 : 1);
}
function entregaTxt(v) {
  if (!v.fechaEntrega) return '';
  const d = diasHasta(v.fechaEntrega);
  if (['Entregado', 'Anulado'].includes(v.estadoOp)) return 'Entrega ' + fecha(v.fechaEntrega);
  return d < 0 ? `<span style="color:var(--error)">Atrasado ${-d} d</span>` : d === 0 ? '<b>Entrega hoy</b>' : d === 1 ? 'Entrega mañana' : 'Entrega ' + fecha(v.fechaEntrega);
}

const mod = {
  id: 'pedidos', titulo: 'Pedidos y producción',
  cabecera: () => `<div class="segmento solo-escritorio"><button data-a="ped-modo" data-v="lista" aria-pressed="${V().modo === 'lista'}">${ic('lista', 'ch')} Lista</button><button data-a="ped-modo" data-v="tablero" aria-pressed="${V().modo === 'tablero'}">${ic('columnas', 'ch')} Producción</button></div>
    <button class="btn prim solo-escritorio" data-ir="nueva">${ic('vender')} Nueva venta</button>`,
  render(S) {
    const v = V(), L = filtrar(S), fk = S.q.f || 'activos';
    const cuenta = k => D().ventas.filter(FILTROS_PED[k].f).length;
    const filtros = `<div class="desliza" style="margin-bottom:10px">${['activos', 'por-preparar', 'produccion', 'por-entregar', 'atrasados', 'por-cobrar', 'entregados', 'anulados', 'todos'].map(k => `<button class="chip" aria-pressed="${fk === k}" data-ir="pedidos" data-q='{"f":"${k}"}'>${FILTROS_PED[k].t}<span class="num">${cuenta(k)}</span></button>`).join('')}</div>
      <div class="acciones" style="margin-bottom:12px">
        <div class="buscador">${ic('buscar')}<input class="entrada" type="search" placeholder="Buscar cliente, número, producto o personalización" value="${esc(v.q)}" data-in="ped-buscar"></div>
        <select class="entrada" style="width:auto" data-cambio="ped-f" data-c="canal" aria-label="Canal"><option value="">Todos los canales</option>${opciones(D().catalogos.canales, v.canal)}</select>
        <select class="entrada" style="width:auto" data-cambio="ped-f" data-c="resp" aria-label="Responsable"><option value="">Cualquier responsable</option>${opciones(['Fernando', 'Carolina'], v.resp)}</select>
        <input class="entrada solo-escritorio" style="width:auto" type="date" value="${esc(v.desde)}" data-cambio="ped-f" data-c="desde" aria-label="Desde">
        <input class="entrada solo-escritorio" style="width:auto" type="date" value="${esc(v.hasta)}" data-cambio="ped-f" data-c="hasta" aria-label="Hasta">
        <button class="btn-ic" data-a="ped-csv" aria-label="Exportar a Excel" title="Exportar a Excel">${ic('descargar')}</button>
      </div>`;
    if (v.modo === 'tablero' && window.innerWidth > 860) {
      const cols = ESTADOS_OP.filter(e => e !== 'Entregado');
      const T = D().ventas.filter(x => cols.includes(x.estadoOp)).filter(x => L.includes(x) || fk === 'activos');
      return filtros + `<div class="tablero">${cols.map(e => { const C = T.filter(x => x.estadoOp === e); return `<div class="columna"><h3>${esc(e)}<span class="num">${C.length}</span></h3>${C.map(x => `<button class="tarjeta-ped" data-a="ped-abrir" data-id="${esc(x.id)}">
        <div style="display:flex;justify-content:space-between;gap:8px"><b style="font-weight:500">${esc(x.clienteNombre)}</b><span class="mini ter">${esc(x.id)}</span></div>
        <div class="chico sec" style="margin:3px 0">${esc(itemsDe(x.id).map(i => i.cant + '× ' + i.descripcion).join(', ')).slice(0, 90)}</div>
        <div class="mini" style="display:flex;justify-content:space-between">${entregaTxt(x) || '<span class="ter">Sin fecha</span>'}${etqFin(x.estadoFin)}</div></button>`).join('') || '<div class="mini ter" style="padding:6px">Vacío</div>'}</div>`; }).join('')}</div>`;
    }
    if (!L.length) return filtros + `<div class="panel"><div class="vacio">${ic('pedidos')}<div>No hay pedidos con este filtro.</div></div></div>`;
    return filtros + `<div class="panel"><ul class="lista">${L.map(x => `<li><button class="renglon" data-a="ped-abrir" data-id="${esc(x.id)}">
      <span class="inicial ${CLASE_OP[x.estadoOp] || ''}" aria-hidden="true">${esc(iniciales(x.clienteNombre))}</span>
      <span class="prin"><b>${esc(x.clienteNombre)} <span class="ter mini" style="font-weight:400">${esc(x.id)}</span></b>
        <span>${esc(itemsDe(x.id).map(i => i.cant + '× ' + i.descripcion).join(', '))}</span>
        <span class="mini">${fecha(x.fecha)} · ${esc(x.canal)}${x.responsable ? ' · ' + esc(x.responsable) : ''}${x.fechaEntrega ? ' · ' : ''}${entregaTxt(x)}</span>
        <span style="display:flex;gap:4px;flex-wrap:wrap;margin-top:5px">${etqOp(x.estadoOp)}${x.origen !== 'ml' ? etqFin(x.estadoFin) : '<span class="etq cobre sin">Mercado Libre</span>'}</span></span>
      <span class="der"><div class="num">${pesos(x.total)}</div>${x.origen !== 'ml' && x.estadoOp !== 'Anulado' && x.total - x.cobrado > 0.009 ? `<div class="mini" style="color:var(--aviso)">debe ${pesos(x.total - x.cobrado)}</div>` : ''}</span></button></li>`).join('')}</ul></div>`;
  },
  acciones: {
    'ped-modo': el => { V().modo = el.dataset.v; pintar(); },
    'ped-buscar': el => { V().q = el.value; clearTimeout(V()._t); V()._t = setTimeout(() => { const pos = el.selectionStart; pintar(); const n = document.querySelector('[data-in=ped-buscar]'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } }, 250); },
    'ped-f': el => { V()[el.dataset.c] = el.value; pintar(); },
    'ped-csv': () => {
      const L = filtrar(S);
      descargarCSV('Pedidos ' + hoyISO(), ['Número', 'Fecha', 'Cliente', 'Canal', 'Vendedor', 'Responsable', 'Entrega', 'Estado operativo', 'Estado de cobro', 'Productos', 'Subtotal', 'Descuento', 'Total', 'Cobrado', 'Saldo'],
        L.map(v => [v.id, v.fecha.slice(0, 10), v.clienteNombre, v.canal, v.vendedor, v.responsable, v.fechaEntrega, v.estadoOp, v.estadoFin, itemsDe(v.id).map(i => i.cant + 'x ' + i.descripcion).join(' | '), v.subtotal, v.descuento, v.total, v.cobrado, saldo(v)]));
    },
    'ped-abrir': el => abrirVenta(el.dataset.id)
  }
};

/* ---------- ficha de la venta ---------- */
let fichaActual = null;
export function abrirVenta(id, o) {
  const v = venta(id);
  if (!v) return aviso('No encontré la venta ' + id + '. Puede que todavía no se haya sincronizado.', 'error');
  if (fichaActual) fichaActual.cerrar(true);
  fichaActual = abrirCapa({ titulo: 'Venta ' + v.id, lado: true, cuerpo: fichaHTML(v, o), pie: pieHTML(v), alCerrar: () => { fichaActual = null; } });
}
function refrescarFicha(id) { if (!fichaActual) return; const v = venta(id); if (!v) return fichaActual.cerrar(true); fichaActual.actualizar(fichaHTML(v)); fichaActual.pie(pieHTML(v)); }

function fichaHTML(v, o) {
  const I = itemsDe(v.id), P = pagosDe(v.id), c = cliente(v.clienteId) || {}, s = saldo(v);
  const sig = SIGUIENTE[v.estadoOp];
  return `${o && o.recien ? `<div class="banda ok">${ic('check')}<div>Venta registrada. El stock quedó <b>reservado</b>; se descuenta al pasar a producción.</div></div>` : ''}
  <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px">${etqOp(v.estadoOp)}${etqFin(v.estadoFin)}${v.origen === 'ml' ? '<span class="etq cobre sin">Mercado Libre</span>' : ''}${v.origen === 'migrada' ? '<span class="etq sin">Sistema anterior</span>' : ''}</div>
  ${v.estadoOp === 'Anulado' ? `<div class="banda error">${ic('alerta')}<div>Anulada: ${esc(v.motivoAnulacion)}</div></div>` : ''}
  <div class="cifras" style="margin-bottom:14px">
    <div class="cifra"><div class="e">Total</div><div class="v">${money(v.total)}</div></div>
    <div class="cifra"><div class="e">Cobrado</div><div class="v">${money(v.cobrado)}</div></div>
    <div class="cifra"><div class="e">Saldo</div><div class="v" style="${s > 0 ? 'color:var(--aviso)' : ''}">${money(Math.max(0, s))}</div></div>
  </div>
  ${v.estadoOp !== 'Anulado' && sig ? `<div class="panel" style="margin-bottom:14px"><div class="cuerpo">
    <div class="chico sec" style="margin-bottom:8px">Estado de producción</div>
    <button class="btn prim ancho" data-a="ped-estado" data-id="${esc(v.id)}" data-v="${esc(sig)}">Pasar a ${esc(sig)}</button>
    <div class="desliza" style="margin-top:10px">${ESTADOS_OP.map(e => `<button class="chip" aria-pressed="${e === v.estadoOp}" data-a="ped-estado" data-id="${esc(v.id)}" data-v="${esc(e)}">${esc(e)}</button>`).join('')}</div>
    ${v.stockModo === 'reserva' ? `<div class="mini ter" style="margin-top:8px">${ic('info', 'ch')} Al pasar a En producción (o después) se descuenta el stock reservado.</div>` : ''}</div></div>` : ''}
  <h3 style="margin:4px 0 6px">Cliente</h3>
  <div style="margin-bottom:12px"><b style="font-weight:500">${esc(v.clienteNombre)}</b>${c.telefono ? ` · <a href="https://wa.me/${esc(c.telefono.replace(/^0/, '598'))}" target="_blank" rel="noopener">${esc(c.telefono)}</a>` : ''}
    <div class="chico sec">${esc(v.canal)} · vendió ${esc(v.vendedor || '—')} · responsable ${esc(v.responsable || '—')}</div>
    <div class="chico sec">Ingresó ${fecha(v.fecha, true)}${v.fechaEntrega ? ' · entrega comprometida ' + fecha(v.fechaEntrega) : ' · sin fecha de entrega'}</div></div>
  <h3 style="margin:4px 0 6px">Productos</h3>
  <ul class="lista" style="margin-bottom:12px">${I.map(i => { const p = producto(i.productoId); return `<li style="padding:8px 0;display:flex;gap:10px">
    <div style="flex:1"><b style="font-weight:500">${i.cant} × ${esc(i.descripcion)}</b>${i.variante ? `<span class="sec"> · ${esc(i.variante)}</span>` : ''}
      ${i.personalizacion ? `<div class="chico">Personalización: ${esc(i.personalizacion)}</div>` : ''}
      <div class="mini ter">${p ? (p.tipo === 'kit' ? 'Kit' : 'Stock ' + esc(p.id)) + (i.consumido ? ' · descontado' : v.stockModo === 'reserva' ? ' · reservado' : '') : 'Sin producto del stock'}${i.costoUnit ? ' · costo ' + pesos(i.costoUnit) + (i.costoOrigen && /estimado/.test(i.costoOrigen) ? ' (estimado)' : '') : ' · sin costo'}</div>
      ${i.conciliar ? `<button class="btn chico" style="margin-top:6px" data-a="conc-linea" data-id="${esc(v.id)}" data-l="${i.linea}">${ic('enlace', 'ch')} Indicar producto del stock</button>` : ''}</div>
    <div class="num">${pesos(i.cant * i.precioUnit)}</div></li>`; }).join('')}</ul>
  <div class="totales" style="margin-bottom:14px"><span class="sec">Subtotal</span><span class="num">${pesos(v.subtotal)}</span>${v.descuento ? `<span class="sec">Descuento</span><span class="num">− ${pesos(v.descuento)}</span>` : ''}<span class="tot">Total</span><span class="tot num">${pesos(v.total)}</span></div>
  ${v.notas ? `<h3 style="margin:4px 0 6px">Observaciones</h3><p style="margin:0 0 12px;white-space:pre-wrap">${esc(v.notas)}</p>` : ''}
  <h3 style="margin:4px 0 6px">Cobros</h3>
  ${P.length ? `<ul class="lista" style="margin-bottom:12px">${P.map(p => `<li style="padding:8px 0;display:flex;gap:10px;align-items:center;${p.anulado ? 'opacity:.5;text-decoration:line-through' : ''}">
    <div style="flex:1"><b style="font-weight:500">${esc(p.tipo)}</b> · ${esc(p.medio)}<div class="mini ter">${fecha(p.fecha, true)} · ${esc(p.usuario)}${p.nota ? ' · ' + esc(p.nota) : ''}</div></div>
    <span class="num" style="${p.tipo === 'Reembolso' ? 'color:var(--error)' : ''}">${p.tipo === 'Reembolso' ? '− ' : ''}${pesos(p.monto)}</span>
    ${!p.anulado && v.origen !== 'ml' ? `<button class="btn-ic" data-a="ped-anular-pago" data-id="${esc(p.id)}" aria-label="Anular cobro">${ic('cerrar', 'ch')}</button>` : ''}</li>`).join('')}</ul>` : '<p class="chico sec" style="margin:0 0 12px">Todavía no hay cobros.</p>'}
  <button class="btn fant chico" data-a="ped-hist" data-id="${esc(v.id)}">${ic('historial', 'ch')} Ver historial de cambios</button>
  <div id="ped-hist"></div>`;
}
function pieHTML(v) {
  if (v.estadoOp === 'Anulado') return `<button class="btn" data-a="ped-comp" data-id="${esc(v.id)}">${ic('imprimir')} Comprobante</button>${saldo(v) < 0 || v.cobrado > 0 ? `<button class="btn" data-a="ped-cobro" data-id="${esc(v.id)}" data-t="Reembolso">Registrar reembolso</button>` : ''}`;
  return `<button class="btn" data-a="ped-mas" data-id="${esc(v.id)}">Más acciones</button>
    <button class="btn" data-a="ped-comp" data-id="${esc(v.id)}">${ic('imprimir')} Comprobante</button>
    ${saldo(v) > 0.009 && v.origen !== 'ml' ? `<button class="btn prim" data-a="ped-cobro" data-id="${esc(v.id)}">${ic('pesos')} Registrar cobro</button>` : ''}`;
}

export const accionesFicha = {
  'ped-estado': async el => {
    const v = venta(el.dataset.id), e = el.dataset.v;
    if (e === v.estadoOp) return;
    if (v.stockModo === 'reserva' && ['En producción', 'Terminado', 'Embalado', 'Despachado', 'Entregado'].includes(e)) {
      if (!(await confirmar({ titulo: 'Pasar a ' + e, texto: 'Se descuenta del stock lo reservado para esta venta. Volver a cambiar de estado no lo descuenta otra vez.', si: 'Pasar a ' + e }))) return;
    }
    await accion('cambiarEstado', { id: v.id, estadoOp: e, version: v.version }, { boton: el, ok: v.id + ': ' + e, etiqueta: 'El cambio de estado' });
    refrescarFicha(v.id);
  },
  'ped-cobro': el => {
    const v = venta(el.dataset.id), tipo0 = el.dataset.t || (v.cobrado ? 'Pago' : 'Seña'), s = Math.max(0, saldo(v));
    const c = abrirCapa({ titulo: tipo0 === 'Reembolso' ? 'Registrar reembolso' : 'Registrar cobro', cuerpo: `
      <p class="sec" style="margin-top:0">${esc(v.id)} · ${esc(v.clienteNombre)} · total ${pesos(v.total)} · cobrado ${pesos(v.cobrado)}</p>
      ${tipo0 !== 'Reembolso' ? `<div class="segmento" style="margin-bottom:12px"><button data-t="Seña" aria-pressed="${tipo0 === 'Seña'}">Seña</button><button data-t="Pago" aria-pressed="${tipo0 === 'Pago'}">Pago</button></div>` : ''}
      <div class="rejilla dos-movil">${campo('Importe', `<input class="entrada num" name="monto" inputmode="decimal" value="${tipo0 === 'Reembolso' ? v.cobrado : s}" autofocus>`, tipo0 === 'Reembolso' ? '' : 'Saldo pendiente: ' + pesos(s))}
      ${campo('Medio', `<select class="entrada" name="medio">${opciones(D().catalogos.medios.filter(m => m !== 'Mercado Libre'), 'Transferencia')}</select>`)}</div>
      ${campo('Fecha del cobro', `<input class="entrada" type="date" name="fecha" max="${hoyISO()}" value="${hoyISO()}">`, 'Los ingresos se cuentan en esta fecha.')}
      ${campo('Nota (opcional)', '<input class="entrada" name="nota">')}`,
      pie: `<button class="btn prim" data-ok>${tipo0 === 'Reembolso' ? 'Registrar reembolso' : 'Registrar cobro'}</button>`,
      alAbrir: (capa, cerrar) => {
        let tipo = tipo0;
        capa.addEventListener('click', async ev => {
          const t = ev.target.closest('[data-t]'); if (t) { tipo = t.dataset.t; capa.querySelectorAll('[data-t]').forEach(b => b.setAttribute('aria-pressed', b === t)); return; }
          const ok = ev.target.closest('[data-ok]'); if (!ok) return;
          const g = n => capa.querySelector(`[name=${n}]`).value;
          const monto = aNumero(g('monto'));
          if (!(monto > 0)) return aviso('Poné el importe.', 'error');
          if (tipo !== 'Reembolso' && monto > s + 0.009) return aviso('Supera el saldo pendiente (' + pesos(s) + ').', 'error');
          await accion('registrarPago', { ventaId: v.id, monto, medio: g('medio'), tipo, fecha: g('fecha'), nota: g('nota') }, { boton: ok, ok: tipo + ' registrado', etiqueta: 'El cobro' });
          cerrar(true); refrescarFicha(v.id);
        });
      } });
    void c;
  },
  'ped-anular-pago': async el => {
    const p = D().pagos.find(x => x.id === el.dataset.id);
    const m = await confirmar({ titulo: 'Anular cobro', texto: `Se anula el ${esc(p.tipo.toLowerCase())} de ${pesos(p.monto)}. Queda registrado quién y por qué.`, extra: campo('Motivo', '<input class="entrada" name="m">') + '<span class="err"></span>',
      si: 'Anular cobro', peligro: true, validar: c => c.querySelector('[name=m]').value.trim().length < 3 ? 'Escribí el motivo.' : '', devolver: c => c.querySelector('[name=m]').value.trim() });
    if (!m) return;
    await accion('anularPago', { id: p.id, motivo: m }, { ok: 'Cobro anulado' }); refrescarFicha(p.ventaId);
  },
  'ped-mas': el => {
    const v = venta(el.dataset.id);
    const c = abrirCapa({ titulo: 'Más acciones · ' + v.id, cuerpo: `<div style="display:grid;gap:8px">
      <button class="btn" style="justify-content:flex-start" data-x="editar">${ic('editar')} Editar venta</button>
      ${v.estadoOp === 'Entregado' || v.estadoOp === 'Despachado' ? `<button class="btn" style="justify-content:flex-start" data-x="devolucion">${ic('sync')} Registrar devolución</button>` : ''}
      ${cliente(v.clienteId) && cliente(v.clienteId).telefono ? `<button class="btn" style="justify-content:flex-start" data-x="wa">${ic('whatsapp')} Enviar resumen por WhatsApp</button>` : ''}
      <button class="btn peligro" style="justify-content:flex-start" data-x="anular">${ic('basura')} Anular venta</button></div>`,
      alAbrir: (capa, cerrar) => capa.addEventListener('click', ev => {
        const x = ev.target.closest('[data-x]'); if (!x) return; cerrar(true);
        if (x.dataset.x === 'editar') { if (fichaActual) fichaActual.cerrar(true); ir('nueva/' + encodeURIComponent(v.id)); }
        if (x.dataset.x === 'anular') anular(v);
        if (x.dataset.x === 'devolucion') devolucion(v);
        if (x.dataset.x === 'wa') { const tel = cliente(v.clienteId).telefono.replace(/^0/, '598'); window.open('https://wa.me/' + tel + '?text=' + encodeURIComponent(textoResumen(v)), '_blank', 'noopener'); }
      }) });
    void c;
  },
  'ped-comp': el => comprobante(venta(el.dataset.id)),
  'ped-hist': async el => {
    const box = document.getElementById('ped-hist');
    await conBoton(el, async () => {
      const H = await leer('historial', { entidad: 'Venta', entidadId: el.dataset.id, limite: 100 });
      box.innerHTML = H.length ? `<ul class="lista" style="margin-top:8px">${H.map(h => `<li style="padding:6px 0"><b style="font-weight:500">${esc(h.accion)}</b> · <span class="sec chico">${esc(h.usuario)} · ${fecha(h.fecha, true)}</span><div class="mini ter">${esc(resumirDetalle(h.detalle))}</div></li>`).join('')}</ul>` : '<p class="chico sec">Sin cambios registrados.</p>';
    });
  }
};
function resumirDetalle(d) { try { const o = JSON.parse(d); return Object.keys(o).map(k => k + ': ' + (typeof o[k] === 'object' ? JSON.stringify(o[k]) : o[k])).join(' · '); } catch (e) { return d; } }
function textoResumen(v) {
  return `Hola ${v.clienteNombre.split(' ')[0]}! Te paso el resumen de tu pedido ${v.id} en Pirí:\n` + itemsDe(v.id).map(i => `• ${i.cant} × ${i.descripcion}${i.personalizacion ? ' (' + i.personalizacion + ')' : ''}: ${pesos(i.cant * i.precioUnit)}`).join('\n') +
    (v.descuento ? `\nDescuento: −${pesos(v.descuento)}` : '') + `\nTotal: ${pesos(v.total)}\nPagado: ${pesos(v.cobrado)}\nSaldo: ${pesos(Math.max(0, saldo(v)))}` + (v.fechaEntrega ? `\nEntrega: ${fecha(v.fechaEntrega)}` : '');
}
async function anular(v) {
  const consumido = v.stockModo === 'consumido' || itemsDe(v.id).some(i => i.consumido && i.productoId);
  const r = await confirmar({ titulo: 'Anular venta ' + v.id, texto: 'La venta queda anulada y no se puede reactivar.' + (v.cobrado > 0 ? ` <b>Tiene ${pesos(v.cobrado)} cobrados:</b> registrá el reembolso después si corresponde.` : ''),
    extra: campo('Motivo', '<input class="entrada" name="m">') + (consumido ? `<div class="campo"><span class="et">La mercadería ya salió del stock. ¿Vuelve al stock?</span><div class="segmento"><button type="button" data-dv="1" aria-pressed="false">Sí, vuelve</button><button type="button" data-dv="0" aria-pressed="false">No (se usó o se perdió)</button></div></div>` : '') + '<span class="err"></span>',
    si: 'Anular venta', peligro: true,
    validar: c => { if (c.querySelector('[name=m]').value.trim().length < 3) return 'Escribí el motivo.'; if (consumido && !c.querySelector('[data-dv][aria-pressed=true]')) return 'Indicá si la mercadería vuelve al stock.'; return ''; },
    devolver: c => ({ m: c.querySelector('[name=m]').value.trim(), dv: consumido ? c.querySelector('[data-dv][aria-pressed=true]').dataset.dv === '1' : null }) });
  if (!r) return;
  await accion('anularVenta', { id: v.id, motivo: r.m, devolverStock: r.dv }, { ok: 'Venta anulada' });
  refrescarFicha(v.id);
}
document.addEventListener('click', ev => { const b = ev.target.closest('[data-dv]'); if (b) b.parentElement.querySelectorAll('[data-dv]').forEach(x => x.setAttribute('aria-pressed', x === b)); });
function devolucion(v) {
  const I = itemsDe(v.id);
  const c = abrirCapa({ titulo: 'Devolución · ' + v.id, cuerpo: `<p class="sec" style="margin-top:0">Indicá qué se devolvió. Si la mercadería está en condiciones, vuelve al stock.</p>
    ${I.map(i => `<div class="campo"><label>${esc(i.descripcion)} (vendidos ${i.cant})</label><input class="entrada num" data-linea="${i.linea}" inputmode="numeric" placeholder="0" style="max-width:120px"></div>`).join('')}
    <label style="display:flex;gap:8px;align-items:center;margin-bottom:12px"><input type="checkbox" name="stock" checked> Vuelve al stock</label>
    <div class="rejilla dos-movil">${campo('Reembolso', `<input class="entrada num" name="reemb" inputmode="decimal" placeholder="0">`, 'Cobrado: ' + pesos(v.cobrado))}${campo('Medio', `<select class="entrada" name="medio">${opciones(D().catalogos.medios, 'Transferencia')}</select>`)}</div>
    ${campo('Motivo', '<input class="entrada" name="motivo">')}`, pie: '<button class="btn prim" data-ok>Registrar devolución</button>',
    alAbrir: (capa, cerrar) => capa.querySelector('[data-ok]').onclick = async ev => {
      const lineas = Array.from(capa.querySelectorAll('[data-linea]')).map(x => ({ linea: Number(x.dataset.linea), cant: parseInt(x.value, 10) || 0 })).filter(x => x.cant > 0);
      const motivo = capa.querySelector('[name=motivo]').value.trim(), reembolso = aNumero(capa.querySelector('[name=reemb]').value) || 0;
      if (!lineas.length && !reembolso) return aviso('Indicá qué se devolvió o el reembolso.', 'error');
      if (motivo.length < 3) return aviso('Escribí el motivo.', 'error');
      await accion('devolucion', { id: v.id, lineas, volverAStock: capa.querySelector('[name=stock]').checked, reembolso, medio: capa.querySelector('[name=medio]').value, motivo }, { boton: ev.target, ok: 'Devolución registrada' });
      cerrar(true); refrescarFicha(v.id);
    } });
  void c;
}

/* ---------- comprobante no fiscal (imprimir o guardar como PDF) ---------- */
function comprobante(v) {
  const cfg = D().config, I = itemsDe(v.id), P = pagosDe(v.id).filter(p => !p.anulado);
  let area = document.getElementById('area-impresion');
  if (!area) { area = document.createElement('div'); area.id = 'area-impresion'; area.className = 'solo-impresion'; document.body.append(area); }
  area.innerHTML = `<div class="comprobante">
    <div class="enc-c"><div><b>Pirí</b><div style="font-size:12px;letter-spacing:.18em;text-transform:uppercase">${esc(cfg['Nombre del negocio'] || 'Diseño Láser')}</div></div>
      <div style="text-align:right"><div style="font-size:18px">Comprobante ${esc(v.id)}</div><div>${fecha(v.fecha, true)}</div></div></div>
    <p><b>Cliente:</b> ${esc(v.clienteNombre)}${v.fechaEntrega ? ' · <b>Entrega:</b> ' + fecha(v.fechaEntrega) : ''}</p>
    <table class="tabla"><thead><tr><th>Producto</th><th class="num">Cant.</th><th class="num">Precio</th><th class="num">Importe</th></tr></thead>
      <tbody>${I.map(i => `<tr><td>${esc(i.descripcion)}${i.variante ? ' · ' + esc(i.variante) : ''}${i.personalizacion ? `<div style="font-size:12px">${esc(i.personalizacion)}</div>` : ''}</td><td class="num">${i.cant}</td><td class="num">${pesos(i.precioUnit)}</td><td class="num">${pesos(i.cant * i.precioUnit)}</td></tr>`).join('')}</tbody>
      <tfoot>${v.descuento ? `<tr><td colspan="3">Descuento</td><td class="num">− ${pesos(v.descuento)}</td></tr>` : ''}<tr><td colspan="3">Total</td><td class="num">${pesos(v.total)}</td></tr>
      ${P.map(p => `<tr><td colspan="3" style="font-weight:400">${esc(p.tipo)} ${fecha(p.fecha)} · ${esc(p.medio)}</td><td class="num" style="font-weight:400">${p.tipo === 'Reembolso' ? '− ' : ''}${pesos(p.monto)}</td></tr>`).join('')}
      <tr><td colspan="3">Saldo</td><td class="num">${pesos(Math.max(0, saldo(v)))}</td></tr></tfoot></table>
    <p style="font-size:12px;margin-top:24px">${esc(cfg['Comprobante: pie'] || 'Comprobante no fiscal.')}</p></div>`;
  setTimeout(() => window.print(), 50);
}

Object.assign(mod.acciones, accionesFicha);
export default mod;
