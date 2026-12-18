/* Lecturas derivadas de los datos (sin red). Todo se calcula desde la foto que manda el servidor. */
import { S } from './app.js';
import { hoyISO, sumarDias, norm, localISO } from './util.js';

export const D = () => S.datos;
export const producto = id => D().productos.find(p => p.id === id);
export const nombreProd = p => p ? p.nombre + (p.variante ? ' · ' + p.variante : '') : '';
export const itemsDe = id => D().items.filter(i => i.ventaId === id).sort((a, b) => a.linea - b.linea);
export const pagosDe = id => D().pagos.filter(p => p.ventaId === id).sort((a, b) => a.fecha < b.fecha ? -1 : 1);
export const venta = id => D().ventas.find(v => v.id === id);
export const cliente = id => D().clientes.find(c => c.id === id);
export const saldo = v => Math.round((v.total - (v.cobrado || 0)) * 100) / 100;
export const activa = v => v.estadoOp !== 'Anulado';
export const ESTADOS_OP = ['Pendiente de preparación', 'En producción', 'Terminado', 'Embalado', 'Despachado', 'Entregado'];
export const POR_ENTREGAR = ['Terminado', 'Embalado', 'Despachado'];

/* Pedidos = lo que se hace en el taller. Las ventas de Mercado Libre se despachan y se siguen en Mercado Libre:
   se ven en Ventas y en la sección Mercado Libre, pero no llenan la lista de pedidos ni sus contadores. */
export const esPedido = v => v.origen !== 'ml';

/* filtros con nombre (usados por los indicadores de Inicio y por el asistente) */
export const FILTROS_PED = {
  'por-preparar': { t: 'Por preparar', f: v => esPedido(v) && v.estadoOp === 'Pendiente de preparación' },
  'produccion': { t: 'En producción', f: v => esPedido(v) && v.estadoOp === 'En producción' },
  'por-entregar': { t: 'Por entregar', f: v => esPedido(v) && POR_ENTREGAR.includes(v.estadoOp) },
  'atrasados': { t: 'Atrasados', f: v => esPedido(v) && v.fechaEntrega && v.fechaEntrega < hoyISO() && !['Entregado', 'Anulado', 'Despachado'].includes(v.estadoOp) },
  'por-cobrar': { t: 'Con saldo', f: v => esPedido(v) && activa(v) && saldo(v) > 0.009 },
  'activos': { t: 'Activos', f: v => esPedido(v) && !['Entregado', 'Anulado'].includes(v.estadoOp) },
  'entregados': { t: 'Entregados', f: v => esPedido(v) && v.estadoOp === 'Entregado' },
  'anulados': { t: 'Anulados', f: v => esPedido(v) && v.estadoOp === 'Anulado' },
  'todos': { t: 'Todos', f: v => esPedido(v) }
};
export const bajoStock = p => p.activo && p.tipo !== 'kit' && p.stockMin > 0 && p.disponible <= p.stockMin;
export const sinConciliar = () => D().items.filter(i => i.conciliar && (venta(i.ventaId) || {}).estadoOp !== 'Anulado');

/** Eventos de la agenda entre dos fechas: entregas de pedidos (automáticas), despachos ML y recordatorios. */
export function eventos(desde, hasta) {
  const L = [];
  D().ventas.forEach(v => {
    if (!v.fechaEntrega || v.estadoOp === 'Anulado' || v.estadoOp === 'Entregado') return;
    if (v.fechaEntrega >= desde && v.fechaEntrega <= hasta) L.push({ fecha: v.fechaEntrega, tipo: v.origen === 'ml' ? 'Despacho ML' : 'Entrega', titulo: v.id + ' · ' + v.clienteNombre, ref: v.id, atrasado: v.fechaEntrega < hoyISO(), estado: v.estadoOp });
  });
  D().ventas.forEach(v => {
    if (v.origen !== 'ml' || ['Despachado', 'Entregado', 'Anulado'].includes(v.estadoOp) || v.fechaEntrega) return;
    const f = localISO(v.fecha).slice(0, 10);
    // Solo órdenes recientes: pasado el plazo, Mercado Libre ya exigió el despacho (se sigue allá, no en la app).
    const lim = sumarDias(f, 2);
    if (lim < hoyISO()) return;
    if (lim >= desde && lim <= hasta) L.push({ fecha: lim, tipo: 'Despacho ML', titulo: v.id + ' · preparar envío', ref: v.id, estado: v.estadoOp });
  });
  D().agenda.forEach(a => { if (a.fecha >= desde && a.fecha <= hasta) L.push({ fecha: a.fecha, hora: a.hora, tipo: a.tipo || 'Recordatorio', titulo: a.titulo, id: a.id, hecho: a.hecho }); });
  return L.sort((a, b) => (a.fecha + (a.hora || '99')) < (b.fecha + (b.hora || '99')) ? -1 : 1);
}

export function buscarProductos(q, L) {
  const t = norm(q).split(' ').filter(Boolean);
  if (!t.length) return L;
  return L.filter(p => { const h = norm([p.nombre, p.variante, p.categoria, p.sku, p.id].join(' ')); return t.every(x => h.includes(x)); });
}
export function mesActual() { const h = hoyISO(); return { desde: h.slice(0, 7) + '-01', hasta: h }; }
export const enRango = (iso, desde, hasta) => { const d = localISO(iso).slice(0, 10); return d >= desde && d <= hasta; };
