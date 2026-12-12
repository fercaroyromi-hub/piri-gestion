/* Mercado Libre · conexión, órdenes, publicaciones vinculadas al stock y conciliación de ventas pendientes */
import { esc, ic, pesos, money, fecha, relativo, norm } from '../util.js';
import { D, producto, nombreProd, venta, itemsDe, sinConciliar, enRango, mesActual } from '../datos.js';
import { S, accion, pintar } from '../app.js';
import { abrirCapa, aviso, confirmar, campo } from '../ui.js';
import { abrirVenta } from './pedidos.js';

const ESTADO_ENVIO = { ready_to_ship: 'Listo para enviar', shipped: 'En camino', delivered: 'Entregado', pending: 'Pendiente', handling: 'En preparación', not_delivered: 'No entregado', cancelled: 'Cancelado' };

function selectorProducto(id) {
  const P = D().productos.filter(p => p.activo).sort((a, b) => nombreProd(a).localeCompare(nombreProd(b), 'es'));
  return `<div class="buscador" style="margin-bottom:8px">${ic('buscar')}<input class="entrada" type="search" placeholder="Buscar producto o kit" data-filtro-prod></div>
    <select class="entrada" name="${id || 'producto'}" size="7" style="height:auto">${P.map(p => `<option value="${esc(p.id)}">${esc(nombreProd(p))}${p.tipo === 'kit' ? ' (kit)' : ' · disp. ' + p.disponible}</option>`).join('')}</select>`;
}
document.addEventListener('input', ev => {
  const f = ev.target.closest('[data-filtro-prod]'); if (!f) return;
  const q = norm(f.value), sel = f.closest('.cuerpo, .panel, .capa').querySelector('select[size]');
  Array.from(sel.options).forEach(o => o.hidden = q && !norm(o.textContent).includes(q));
});

/** Indicar a qué producto corresponde una línea (de ML o del sistema anterior). */
export function conciliarLinea(ventaId, linea) {
  const v = venta(ventaId), it = itemsDe(ventaId).find(i => i.linea === Number(linea));
  if (!it) return;
  const migrada = it.conciliar === 'migrado-sin-descontar';
  const c = abrirCapa({ titulo: 'Conciliar venta ' + v.id, cuerpo: `<p style="margin-top:0"><b>${it.cant} × ${esc(it.descripcion)}</b>${it.variante ? ' · ' + esc(it.variante) : ''}<br><span class="sec chico">${esc(v.clienteNombre)} · ${fecha(v.fecha)}</span></p>
    ${campo('¿Qué producto del stock es?', selectorProducto())}
    ${migrada ? `<div class="campo"><span class="et">Esta venta es del sistema anterior y nunca descontó stock. ¿Descontarlo ahora?</span>
      <div class="segmento"><button type="button" data-dv="0" aria-pressed="true">No, ya no corresponde</button><button type="button" data-dv="1" aria-pressed="false">Sí, descontar ${it.cant}</button></div></div>` : ''}
    ${v.origen === 'ml' ? '<p class="mini ter">Se recuerda para las próximas ventas de esta publicación.</p>' : ''}`,
    pie: `<button class="btn fant" data-ignorar>No es un producto del stock</button><button class="btn prim" data-ok>Confirmar</button>`,
    alAbrir: (capa, cerrar) => capa.addEventListener('click', async ev => {
      if (ev.target.closest('[data-ignorar]')) {
        if (!(await confirmar({ titulo: 'Sin producto del stock', texto: 'La línea queda como trabajo a medida: no reserva ni descuenta stock.', si: 'Confirmar' }))) return;
        await accion('conciliarLinea', { ventaId, linea, accion: 'ignorar' }, { ok: 'Línea conciliada' }); return cerrar(true);
      }
      const ok = ev.target.closest('[data-ok]'); if (!ok) return;
      const pid = capa.querySelector('select[size]').value; if (!pid) return aviso('Elegí un producto.', 'error');
      const desc = migrada && capa.querySelector('[data-dv][aria-pressed=true]').dataset.dv === '1';
      await accion('conciliarLinea', { ventaId, linea, productoId: pid, descontar: desc }, { boton: ok, ok: 'Línea conciliada' }); cerrar(true);
    }) });
  void c;
}

/* publicaciones de ML vistas en ventas pendientes */
function publicacionesSinVincular() {
  const M = new Map();
  D().items.filter(i => i.conciliar === 'ml-sin-vincular').forEach(i => { const k = i.externo; if (!M.has(k)) M.set(k, { k, titulo: i.descripcion, variante: i.variante, n: 0 }); M.get(k).n += i.cant; });
  return Array.from(M.values());
}

const ml = {
  id: 'ml', titulo: 'Mercado Libre',
  cabecera: () => `<button class="btn prim" data-a="ml-sync">${ic('sync')} Sincronizar ahora</button>`,
  render() {
    const m = D().ml, us = m.ultimaSincronizacion, { desde, hasta } = mesActual();
    const O = m.ordenes.slice().sort((a, b) => a.fecha < b.fecha ? 1 : -1), mes = O.filter(o => !/cancel/.test(o.estado) && enRango(o.fecha, desde, hasta));
    const sv = publicacionesSinVincular(), pend = sinConciliar();
    let det = {}; try { det = us ? JSON.parse(us.detalle) : {}; } catch (e) {}
    return `
    ${!m.conectado ? `<div class="banda aviso">${ic('enlace')}<div><b>La conexión directa con Mercado Libre todavía no está configurada.</b> Mientras tanto las ventas llegan desde la PC (si está configurada) o no llegan. Para conectarla hay que cargar las claves de la aplicación de Mercado Libre en el servidor (ver la guía de instalación). Nunca se cargan en esta app.</div></div>`
      : us && us.estado === 'ERROR' ? `<div class="banda error">${ic('alerta')}<div><b>La última sincronización falló</b> ${esc(relativo(us.fecha))}: ${esc(det.error || '')}</div></div>` : ''}
    <div class="panel" style="margin-bottom:14px"><div class="cuerpo"><div class="cifras">
      <div class="cifra"><div class="e">Conexión</div><div class="v" style="font-size:16px">${m.conectado ? '<span class="etq ok">Directa (API)</span>' : '<span class="etq aviso">Sin conexión directa</span>'}</div><div class="d">${us ? 'Última: ' + esc(us.proceso) + ' ' + esc(relativo(us.fecha)) + ' · ' + esc(us.estado) : 'Nunca sincronizado'}</div></div>
      <div class="cifra"><div class="e">Ventas del mes</div><div class="v">${money(mes.reduce((s, o) => s + o.bruto, 0))}</div><div class="d">${mes.length} órdenes</div></div>
      <div class="cifra"><div class="e">Comisiones + envíos</div><div class="v">${money(mes.reduce((s, o) => s + o.comision + o.envio, 0))}</div></div>
      <div class="cifra"><div class="e">Neto del mes</div><div class="v">${money(mes.reduce((s, o) => s + o.neto, 0))}</div></div>
    </div></div></div>
    ${pend.length ? `<div class="banda aviso">${ic('enlace')}<div style="flex:1"><b>${pend.length} ${pend.length === 1 ? 'línea' : 'líneas'} de venta sin producto del stock.</b> Hasta que se indique el producto no se puede descontar.</div><button class="btn chico" data-ir="conciliar">Conciliar</button></div>` : ''}
    <div class="columnas"><div>
      <section class="panel"><div class="enc"><h2>Órdenes</h2><span class="sec chico">${O.length}</span></div>
      ${O.length ? `<ul class="lista">${O.slice(0, 120).map(o => `<li><button class="renglon" data-a="ml-orden" data-id="${esc(o.orderId)}">
        <span class="prin"><b>${esc((o.items || []).map(i => i.cant + '× ' + i.titulo).join(', ') || o.orderId)}</b><span>${fecha(o.fecha, true)} · ${esc(o.comprador)} · ${esc(o.orderId)}${o.envioEstado ? ' · ' + esc(ESTADO_ENVIO[o.envioEstado] || o.envioEstado) : ''}</span></span>
        <span class="der"><div class="num">${pesos(o.bruto)}</div><div class="mini ter">neto ${pesos(o.neto)}</div>
        ${/cancel/.test(o.estado) ? '<span class="etq error">Cancelada</span>' : o.conciliado === 'histórico' ? '<span class="etq sin">Histórica</span>' : o.conciliado === 'pendiente' ? '<span class="etq aviso">Sin conciliar</span>' : '<span class="etq ok">Conciliada</span>'}</span></button></li>`).join('')}</ul>` : `<div class="vacio">${ic('ml')}<div>Todavía no hay órdenes.</div></div>`}</section>
    </div><div>
      <section class="panel"><div class="enc"><h2>Publicaciones sin vincular</h2></div>${sv.length ? `<ul class="lista">${sv.map(p => `<li><button class="renglon" data-a="ml-vincular" data-k="${esc(p.k)}" data-t="${esc(p.titulo)}"><span class="prin"><b>${esc(p.titulo)}</b><span>${esc(p.variante || 'sin variante')} · ${p.n} unidades pendientes</span></span>${ic('enlace', 'ch')}</button></li>`).join('')}</ul>` : '<div class="vacio chico">Todas las publicaciones vendidas están vinculadas.</div>'}</section>
      <section class="panel"><div class="enc"><h2>Vínculos guardados</h2><span class="sec chico">${m.vinculos.length}</span></div>${m.vinculos.length ? `<ul class="lista">${m.vinculos.map(x => `<li><button class="renglon" data-a="ml-vincular" data-k="${esc(x.mlItemId + '|' + x.variationId)}" data-t="${esc(x.titulo)}"><span class="prin"><b>${esc(x.titulo || x.mlItemId)}</b><span>${esc(x.mlItemId)}${x.variationId ? ' / ' + esc(x.variationId) : ''} → ${esc(nombreProd(producto(x.productoId)) || x.productoId)}</span></span></button></li>`).join('')}</ul>` : '<div class="vacio chico">Sin vínculos todavía.</div>'}</section>
    </div></div>`;
  },
  acciones: {
    'ml-sync': async el => {
      if (!D().ml.conectado) return aviso('Primero hay que configurar la conexión directa (claves en el servidor).', 'error');
      const r = await accion('sincronizarML', {}, { boton: el });
      if (r) aviso(`Listo: ${r.nuevas} nuevas, ${r.actualizadas} actualizadas${r.avisos && r.avisos.length ? ' · ' + r.avisos.length + ' avisos' : ''}`);
    },
    'ml-orden': el => {
      const o = D().ml.ordenes.find(x => x.orderId === el.dataset.id);
      if (o.ventaId) return abrirVenta(o.ventaId);
      const c = abrirCapa({ titulo: 'Orden ' + o.orderId, cuerpo: `<p class="sec" style="margin-top:0">${fecha(o.fecha, true)} · ${esc(o.comprador)} · ${o.conciliado === 'histórico' ? 'Orden histórica (anterior a la fecha de inicio): no toca el stock.' : ''}</p>
        <ul class="lista">${(o.items || []).map(i => `<li style="padding:6px 0;display:flex;justify-content:space-between"><span>${i.cant} × ${esc(i.titulo)}${i.variante ? ' · ' + esc(i.variante) : ''}</span><span class="num">${pesos(i.cant * i.precio)}</span></li>`).join('')}</ul>
        <div class="totales" style="margin-top:10px"><span>Bruto</span><span class="num">${pesos(o.bruto)}</span><span class="sec">Comisión</span><span class="num">− ${pesos(o.comision)}</span><span class="sec">Envío a cargo</span><span class="num">− ${pesos(o.envio)}</span>${o.reembolso ? `<span class="sec">Reembolso</span><span class="num">− ${pesos(o.reembolso)}</span>` : ''}<span class="tot">Neto</span><span class="tot num">${pesos(o.neto)}</span></div>
        <p class="mini ter">Origen del dato: ${esc(o.origenDato)} · actualizado ${fecha(o.actualizado, true)}</p>` });
      void c;
    },
    'ml-vincular': el => {
      const [itemId, variationId] = el.dataset.k.split('|');
      const c = abrirCapa({ titulo: 'Vincular publicación', cuerpo: `<p style="margin-top:0"><b>${esc(el.dataset.t)}</b><br><span class="sec chico">${esc(itemId)}${variationId ? ' · variante ' + esc(variationId) : ''}</span></p>${campo('Producto o kit del stock', selectorProducto())}<p class="mini ter">Se aplica a las ventas pendientes de esta publicación y a las futuras.</p>`,
        pie: '<button class="btn prim" data-ok>Vincular</button>',
        alAbrir: (capa, cerrar) => capa.querySelector('[data-ok]').onclick = async ev => {
          const pid = capa.querySelector('select[size]').value; if (!pid) return aviso('Elegí un producto.', 'error');
          const r = await accion('vincularML', { mlItemId: itemId, variationId: variationId || '', productoId: pid, titulo: el.dataset.t }, { boton: ev.target });
          aviso('Vinculado' + (r && r.lineas ? ': ' + r.lineas + ' líneas conciliadas' : '')); cerrar(true);
        } });
      void c;
    },
    'conc-linea': el => conciliarLinea(el.dataset.id, el.dataset.l)
  }
};

const conciliar = {
  id: 'conciliar', titulo: 'Ventas pendientes de conciliación',
  render() {
    const L = sinConciliar();
    if (!L.length) return `<div class="panel"><div class="vacio">${ic('check')}<div>No hay ventas pendientes de conciliación.</div></div></div>`;
    return `<div class="banda info">${ic('info')}<div>Son líneas de venta que no tienen un producto del stock asignado: ventas de Mercado Libre de publicaciones todavía no vinculadas y ventas del sistema anterior que nunca descontaron stock. <b>Nada se descuenta sin tu confirmación.</b></div></div>
    <div class="panel"><ul class="lista">${L.map(i => { const v = venta(i.ventaId); return `<li><button class="renglon" data-a="conc-linea" data-id="${esc(i.ventaId)}" data-l="${i.linea}">
      <span class="prin"><b>${i.cant} × ${esc(i.descripcion)}</b><span>${esc(v.id)} · ${esc(v.clienteNombre)} · ${fecha(v.fecha)}</span></span>
      <span class="etq ${i.conciliar === 'migrado-sin-descontar' ? 'sin' : 'cobre sin'}">${i.conciliar === 'migrado-sin-descontar' ? 'Sistema anterior' : 'Mercado Libre'}</span>${ic('derecha', 'ch')}</button></li>`; }).join('')}</ul></div>`;
  },
  acciones: {}
};
export default ml;
export { conciliar };
