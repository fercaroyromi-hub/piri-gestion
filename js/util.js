/* Utilidades: escape, formatos, íconos, fechas, exportación */
export const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const attr = esc;
export const norm = s => String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9ñ ]+/g, ' ').replace(/\s+/g, ' ').trim();
export const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now() + '-' + Math.random()).replace(/[^a-zA-Z0-9]/g, '').slice(0, 32);

const nf0 = new Intl.NumberFormat('es-UY', { maximumFractionDigits: 0 });
const nf2 = new Intl.NumberFormat('es-UY', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
export const pesos = n => '$ ' + (Number.isInteger(Math.round(Number(n || 0) * 100) / 100) ? nf0 : nf2).format(Number(n || 0));
export const numero = n => nf2.format(Number(n || 0));
export const money = n => `<span class="num">${pesos(n)}</span>`;

/* Fechas en hora de Montevideo (UTC−3, sin horario de verano) */
export const hoyISO = () => new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
export const sumarDias = (iso, d) => { const x = new Date(iso + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + d); return x.toISOString().slice(0, 10); };
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
export const MESES_LARGOS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export const DIAS = ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'];
export function localISO(iso) { if (!iso) return ''; const d = new Date(iso); if (isNaN(d)) return String(iso).slice(0, 10); return new Date(d.getTime() - 3 * 3600e3).toISOString(); }
export function fecha(iso, conHora) {
  if (!iso) return '—';
  const s = String(iso).length === 10 ? iso + 'T12:00:00' : localISO(iso);
  const [a, m, d] = s.slice(0, 10).split('-');
  const base = Number(d) + ' ' + MESES[Number(m) - 1] + (a !== hoyISO().slice(0, 4) ? ' ' + a : '');
  return conHora && String(iso).length > 10 ? base + ' · ' + s.slice(11, 16) : base;
}
export function relativo(iso) {
  if (!iso) return '';
  const min = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (min < 1) return 'recién'; if (min < 60) return 'hace ' + min + ' min';
  const h = Math.round(min / 60); if (h < 24) return 'hace ' + h + ' h';
  return fecha(iso);
}
export function diasHasta(iso) { return Math.round((new Date(iso + 'T12:00:00Z') - new Date(hoyISO() + 'T12:00:00Z')) / 864e5); }

/* Íconos lineales propios (trazo 1.6, 24×24) */
const P = {
  inicio: 'M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5v-6h-4v6H5a1 1 0 0 1-1-1z',
  vender: 'M12 5v14M5 12h14',
  pedidos: 'M9 4h6l1 2h3v15H5V6h3zM9 11h6M9 15h4',
  agenda: 'M5 6h14v15H5zM5 10h14M9 3v4M15 3v4',
  inventario: 'M4 8l8-4 8 4v9l-8 4-8-4zM4 8l8 4 8-4M12 12v9',
  compras: 'M3 6h11v10H3zM14 9h4l3 3v4h-7M7 19a2 2 0 1 0 0-.01M17 19a2 2 0 1 0 0-.01',
  clientes: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM3 20c.5-3.5 3-5.5 6-5.5s5.5 2 6 5.5M16 4.5a3.3 3.3 0 0 1 0 6.3M18 14.6c1.7.6 2.7 2.4 3 5.4',
  finanzas: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  ml: 'M3 9l2-5h14l2 5M3 9v11h18V9M3 9h18M9 20v-6h6v6',
  mp: 'M4 7h16v12H4zM4 11h16M16 15h2',
  catalogo: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  asistente: 'M4 5h16v11H9l-4 4v-4H4zM8 10h8M8 13h5',
  config: 'M4 7h10M18 7h2M4 17h4M12 17h8M16 5v4M10 15v4',
  seguridad: 'M12 3l8 3v5c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V6zM9 12l2 2 4-4',
  respaldos: 'M4 6c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3zM4 6v6c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6',
  historial: 'M12 7v5l3 2M3.5 12a8.5 8.5 0 1 0 2.5-6M3 4v4h4',
  mas: 'M5 7h14M5 12h14M5 17h14', buscar: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4', cerrar: 'M6 6l12 12M18 6 6 18',
  sumar: 'M12 5v14M5 12h14', restar: 'M5 12h14', derecha: 'M9 5l7 7-7 7', izquierda: 'M15 5l-7 7 7 7', abajo: 'M5 9l7 7 7-7',
  check: 'M5 12.5l4.5 4.5L19 7', alerta: 'M12 4 2.5 20h19zM12 10v4M12 17v.01', info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5M12 8v.01',
  editar: 'M4 20h4L19 9l-4-4L4 16zM13 7l4 4', imprimir: 'M7 8V4h10v4M5 18H3v-8h18v8h-2M7 14h10v6H7z', descargar: 'M12 4v11M7 10l5 5 5-5M4 20h16',
  sync: 'M20 11a8 8 0 0 0-14.5-4.5L4 8M4 4v4h4M4 13a8 8 0 0 0 14.5 4.5L20 16M20 20v-4h-4', salir: 'M14 4h5v16h-5M10 8l-4 4 4 4M6 12h10',
  luna: 'M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z', sol: 'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
  foto: 'M4 6h16v13H4zM8 13l3-3 5 5M15 11a1.5 1.5 0 1 0 0-.01', basura: 'M5 7h14M10 4h4M7 7l1 13h8l1-13', ojo: 'M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12zM12 14.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  lista: 'M8 6h12M8 12h12M8 18h12M4 6v.01M4 12v.01M4 18v.01', columnas: 'M4 4h5v16H4zM10 4h5v10h-5zM16 4h4v13h-4z', tabla: 'M4 5h16v14H4zM4 10h16M4 15h16M10 5v14',
  cuadricula: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z', enlace: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
  whatsapp: 'M4 20l1.3-4A8 8 0 1 1 8 18.7zM9 9c0 3 2.5 6 6 6l1-1.5-2-1-1 .8c-1-.4-2-1.4-2.3-2.3l.8-1-1-2z', pesos: 'M12 3v18M16 7c-1-1.3-2.4-2-4-2-2.2 0-4 1.3-4 3s1.8 2.6 4 3 4 1.3 4 3-1.8 3-4 3c-1.8 0-3.3-.8-4.2-2',
  caja: 'M3 8h18v12H3zM3 8l2-4h14l2 4M10 12h4', camion: 'M3 6h11v10H3zM14 9h4l3 3v4h-7', reloj: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
  usuario: 'M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c.6-4 3.8-6 8-6s7.4 2 8 6', candado: 'M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3',
  nube: 'M7 18a5 5 0 0 1-.6-10A6 6 0 0 1 18 9a4.5 4.5 0 0 1-.5 9z', sinnube: 'M3 3l18 18M7 18a5 5 0 0 1-1.6-9.7M9.5 5.6A6 6 0 0 1 18 9a4.5 4.5 0 0 1 2 8.5',
  filtro: 'M4 5h16l-6 8v6l-4-2v-4z', copiar: 'M8 8h12v12H8zM4 16V4h12', ajuste: 'M12 3v18M5 9h14M7 15h10', tag: 'M4 4h8l8 8-8 8-8-8zM8 8v.01'
};
export const ic = (n, cls) => `<svg class="ic ${cls || ''}" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n] || P.info}"/></svg>`;

/* Clases visuales de los estados */
export const CLASE_OP = { 'Pendiente de preparación': 'aviso', 'En producción': 'info', 'Terminado': 'cobre', 'Embalado': 'cobre', 'Despachado': 'info', 'Entregado': 'ok', 'Anulado': 'error' };
export const CLASE_FIN = { 'Pendiente de cobro': 'aviso', 'Parcialmente cobrado': 'info', 'Cobrado': 'ok', 'Reembolsado': 'error' };
export const etqOp = e => `<span class="etq ${CLASE_OP[e] || ''}">${esc(e)}</span>`;
export const etqFin = e => `<span class="etq ${CLASE_FIN[e] || ''}">${esc(e)}</span>`;

/* Exportar CSV compatible con Excel (separador ; y BOM). Evita fórmulas inyectadas. */
export function descargarCSV(nombre, columnas, filas) {
  const celda = v => { let t = v == null ? '' : String(v); if (/^[=+\-@]/.test(t)) t = "'" + t; return /[;"\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; };
  const txt = '﻿' + [columnas].concat(filas).map(r => r.map(celda).join(';')).join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([txt], { type: 'text/csv;charset=utf-8' }));
  a.download = nombre.replace(/[^\wáéíóúñ .-]/gi, '') + '.csv';
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}
export const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
export function fotoURL(fotos, tam) {
  const id = String(fotos || '').split(',')[0].trim();
  if (!id) return '';
  if (/^https?:/.test(id)) return id;
  return 'https://lh3.googleusercontent.com/d/' + encodeURIComponent(id) + '=w' + (tam || 300);
}
export const iniciales = n => String(n || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(x => x[0]).join('').toUpperCase();
/** Convierte lo que escribe una persona en número: acepta "1.500,50", "1500,5", "1500.5" y "$ 1.500". */
export function aNumero(s) {
  let t = String(s == null ? '' : s).trim().replace(/[\s$]/g, '').replace('−', '-');
  if (!t) return NaN;
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
  else if (/^\-?\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
  return Number(t);
}
