/* Ventas · registro comercial: qué se vendió, cuánto se cobró y cuánto falta, por período */
import { esc, ic, pesos, money, fecha, hoyISO, etqFin, etqOp, norm, descargarCSV, sumarDias } from '../util.js';
import { D, saldo, itemsDe, enRango } from '../datos.js';
import { S, pintar } from '../app.js';
import { abrirVenta } from './pedidos.js';

const V = () => S.vista.ven || (S.vista.ven = { per: 'mes', desde: '', hasta: '', q: '', canal: '', cobro: '' });
function rango() {
  const v = V(), h = hoyISO();
  if (v.per === 'hoy') return [h, h];
  if (v.per === '7') return [sumarDias(h, -6), h];
  if (v.per === 'mes') return [h.slice(0, 7) + '-01', h];
  if (v.per === 'anio') return [h.slice(0, 4) + '-01-01', h];
  return [v.desde || '2000-01-01', v.hasta || h];
}
/* Órdenes de Mercado Libre anteriores a la fecha de inicio (históricas): se muestran como ventas reales,
   solo para ver y sumar. No son pedidos y no tocan el stock. */
function ventasHistoricasML() {
  const ya = {}; D().ventas.forEach(x => ya[x.id] = 1);
  return ((D().ml && D().ml.ordenes) || []).filter(o => !o.ventaId && !ya['ML-' + o.orderId] && !/cancel|invalid/.test(o.estado)).map(o => ({
    id: 'ML-' + o.orderId, orderId: o.orderId, historica: true, fecha: o.fecha, clienteNombre: 'ML ' + (o.comprador || o.orderId), canal: 'Mercado Libre',
    vendedor: 'Mercado Libre', origen: 'ml', estadoOp: 'Entregado', estadoFin: 'Cobrado', subtotal: o.bruto, descuento: 0, total: o.bruto, cobrado: o.bruto,
    _desc: (o.items || []).map(i => i.cant + '× ' + i.titulo).join(', ')
  }));
}
const descDe = x => x.historica ? x._desc : itemsDe(x.id).map(i => i.cant + '× ' + i.descripcion).join(', ');
const abrirDe = x => x.historica ? `data-a="ml-orden" data-id="${esc(x.orderId)}"` : `data-a="ven2-abrir" data-id="${esc(x.id)}"`;

function lista() {
  const v = V(), [d, h] = rango(), q = norm(v.q);
  return D().ventas.concat(ventasHistoricasML()).filter(x => enRango(x.fecha, d, h) && (!v.canal || x.canal === v.canal) && (!v.cobro || x.estadoFin === v.cobro)
    && (!q || norm(x.id + ' ' + x.clienteNombre + ' ' + descDe(x)).includes(q))).sort((a, b) => a.fecha < b.fecha ? 1 : -1);
}

export default {
  id: 'ventas', titulo: 'Ventas',
  cabecera: () => `<button class="btn prim" data-ir="nueva">${ic('vender')} Nueva venta</button>`,
  render() {
    const v = V(), L = lista(), act = L.filter(x => x.estadoOp !== 'Anulado');
    const tot = act.reduce((s, x) => s + x.total, 0), cob = act.reduce((s, x) => s + x.cobrado, 0), pend = act.filter(x => x.origen !== 'ml').reduce((s, x) => s + Math.max(0, saldo(x)), 0);
    return `
    <div class="acciones" style="margin-bottom:12px">
      <div class="segmento">${[['hoy', 'Hoy'], ['7', '7 días'], ['mes', 'Este mes'], ['anio', 'Este año'], ['otro', 'Otro']].map(([k, t]) => `<button data-a="ven2-per" data-v="${k}" aria-pressed="${v.per === k}">${t}</button>`).join('')}</div>
      ${v.per === 'otro' ? `<input class="entrada" style="width:auto" type="date" value="${esc(v.desde)}" data-cambio="ven2-f" data-c="desde" aria-label="Desde"><input class="entrada" style="width:auto" type="date" value="${esc(v.hasta)}" data-cambio="ven2-f" data-c="hasta" aria-label="Hasta">` : ''}
    </div>
    <div class="panel" style="margin-bottom:14px"><div class="cuerpo"><div class="cifras">
      <div class="cifra"><div class="e">Vendido</div><div class="v">${money(tot)}</div><div class="d">${act.length} ventas</div></div>
      <div class="cifra"><div class="e">Cobrado de esas ventas</div><div class="v">${money(cob)}</div></div>
      <div class="cifra"><div class="e">Pendiente de cobro</div><div class="v">${money(pend)}</div></div>
      <div class="cifra"><div class="e">Ticket promedio</div><div class="v">${money(act.length ? tot / act.length : 0)}</div></div>
    </div></div></div>
    <div class="acciones" style="margin-bottom:10px">
      <div class="buscador">${ic('buscar')}<input class="entrada" type="search" placeholder="Buscar cliente, número o producto" value="${esc(v.q)}" data-in="ven2-q"></div>
      <select class="entrada" style="width:auto" data-cambio="ven2-f" data-c="canal" aria-label="Canal"><option value="">Todos los canales</option>${D().catalogos.canales.map(c => `<option ${c === v.canal ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>
      <select class="entrada" style="width:auto" data-cambio="ven2-f" data-c="cobro" aria-label="Cobro"><option value="">Cualquier cobro</option>${D().catalogos.estadosFin.map(c => `<option ${c === v.cobro ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>
      <button class="btn" data-a="ven2-csv">${ic('descargar')} Excel</button>
    </div>
    ${!L.length ? `<div class="panel"><div class="vacio">${ic('tag')}<div>No hay ventas en este período.</div></div></div>` : window.innerWidth > 860 ? `<div class="panel tabla-env"><table class="tabla">
      <thead><tr><th>Número</th><th>Fecha</th><th>Cliente</th><th>Canal</th><th>Productos</th><th>Estado</th><th>Cobro</th><th class="num">Total</th><th class="num">Saldo</th></tr></thead>
      <tbody>${L.map(x => `<tr class="clic" ${abrirDe(x)} style="${x.estadoOp === 'Anulado' ? 'opacity:.55' : ''}"><td>${esc(x.id)}</td><td>${fecha(x.fecha)}</td><td>${esc(x.clienteNombre)}</td><td>${esc(x.canal)}</td>
        <td class="chico" style="max-width:260px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(descDe(x))}</td><td>${etqOp(x.estadoOp)}</td><td>${x.origen === 'ml' ? '<span class="etq cobre sin">ML</span>' : etqFin(x.estadoFin)}</td>
        <td class="num">${pesos(x.total)}</td><td class="num">${x.estadoOp === 'Anulado' || x.origen === 'ml' ? '—' : pesos(Math.max(0, saldo(x)))}</td></tr>`).join('')}</tbody>
      <tfoot><tr><td colspan="7">Total (sin anuladas)</td><td class="num">${pesos(tot)}</td><td class="num">${pesos(pend)}</td></tr></tfoot></table></div>`
      : `<div class="panel"><ul class="lista">${L.map(x => `<li><button class="renglon" ${abrirDe(x)} style="${x.estadoOp === 'Anulado' ? 'opacity:.55' : ''}"><span class="prin"><b>${esc(x.clienteNombre)}</b><span>${esc(x.id)} · ${fecha(x.fecha)} · ${esc(x.canal)}</span></span>
        <span class="der"><div class="num">${pesos(x.total)}</div>${x.origen === 'ml' ? '' : etqFin(x.estadoFin)}</span></button></li>`).join('')}</ul></div>`}`;
  },
  acciones: {
    'ven2-per': el => { V().per = el.dataset.v; pintar(); },
    'ven2-f': el => { V()[el.dataset.c] = el.value; pintar(); },
    'ven2-q': el => { V().q = el.value; clearTimeout(V()._t); V()._t = setTimeout(() => { const p = el.selectionStart; pintar(); const n = document.querySelector('[data-in=ven2-q]'); if (n) { n.focus(); n.setSelectionRange(p, p); } }, 250); },
    'ven2-abrir': el => abrirVenta(el.dataset.id),
    'ven2-csv': () => { const [d, h] = rango(); descargarCSV('Ventas ' + d + ' a ' + h, ['Número', 'Fecha', 'Cliente', 'Canal', 'Vendedor', 'Estado', 'Cobro', 'Subtotal', 'Descuento', 'Total', 'Cobrado', 'Saldo'],
      lista().map(x => [x.id, x.fecha.slice(0, 10), x.clienteNombre, x.canal, x.vendedor, x.estadoOp, x.estadoFin, x.subtotal, x.descuento, x.total, x.cobrado, Math.max(0, saldo(x))])); }
  }
};
