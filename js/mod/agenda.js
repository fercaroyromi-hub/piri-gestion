/* Agenda · entregas de pedidos (automáticas por su fecha), despachos de Mercado Libre y recordatorios */
import { esc, ic, fecha, hoyISO, sumarDias, MESES_LARGOS, DIAS } from '../util.js';
import { eventos } from '../datos.js';
import { S, accion, pintar } from '../app.js';
import { abrirCapa, aviso, campo } from '../ui.js';
import { abrirVenta } from './pedidos.js';

const V = () => S.vista.ag || (S.vista.ag = { modo: window.innerWidth > 860 ? 'mes' : 'semana', ref: hoyISO() });
const lunes = iso => { const d = new Date(iso + 'T12:00:00Z'); return sumarDias(iso, -((d.getUTCDay() + 6) % 7)); };

function evHTML(e) {
  const clase = e.atrasado ? 'error' : e.tipo === 'Recordatorio' ? '' : e.tipo === 'Despacho ML' ? 'cobre' : 'info';
  return `<li><div class="renglon" ${e.ref ? `data-a="ag-ped" data-id="${esc(e.ref)}"` : ''} style="${e.hecho ? 'opacity:.5' : ''}">
    ${e.id ? `<input type="checkbox" ${e.hecho ? 'checked' : ''} data-cambio="ag-hecho" data-id="${esc(e.id)}" aria-label="Hecho" style="width:20px;height:20px">` : ''}
    <span class="prin"><b>${esc(e.titulo)}</b><span>${e.hora ? esc(e.hora) + ' · ' : ''}${esc(e.tipo)}${e.estado ? ' · ' + esc(e.estado) : ''}${e.atrasado ? ' · atrasado' : ''}</span></span>
    <span class="etq ${clase} sin">${esc(e.tipo)}</span></div></li>`;
}

export default {
  id: 'agenda', titulo: 'Agenda',
  cabecera: () => `<button class="btn prim" data-a="ag-nuevo">${ic('sumar')} Recordatorio</button>`,
  render() {
    const v = V(), h = hoyISO();
    const nav = t => `<div class="acciones" style="margin-bottom:12px"><div class="segmento">${[['dia', 'Día'], ['semana', 'Semana'], ['mes', 'Mes']].map(([k, x]) => `<button data-a="ag-modo" data-v="${k}" aria-pressed="${v.modo === k}">${x}</button>`).join('')}</div>
      <button class="btn-ic" data-a="ag-mover" data-v="-1" aria-label="Anterior">${ic('izquierda')}</button><b style="min-width:160px;text-align:center">${t}</b><button class="btn-ic" data-a="ag-mover" data-v="1" aria-label="Siguiente">${ic('derecha')}</button>
      <button class="btn chico" data-a="ag-hoy">Hoy</button></div>`;
    const atrasados = eventos('2000-01-01', sumarDias(h, -1)).filter(e => e.atrasado);
    const bandaAtr = atrasados.length ? `<div class="banda error">${ic('reloj')}<div><b>${atrasados.length} pedidos atrasados.</b> ${atrasados.slice(0, 4).map(e => `<a href="#" data-a="ag-ped" data-id="${esc(e.ref)}">${esc(e.titulo)}</a>`).join(', ')}${atrasados.length > 4 ? '…' : ''}</div></div>` : '';
    if (v.modo === 'dia') {
      const E = eventos(v.ref, v.ref);
      return nav(fecha(v.ref) + (v.ref === h ? ' · hoy' : v.ref === sumarDias(h, 1) ? ' · mañana' : '')) + bandaAtr + `<div class="panel">${E.length ? `<ul class="lista">${E.map(evHTML).join('')}</ul>` : `<div class="vacio">${ic('agenda')}<div>Nada agendado.</div></div>`}</div>`;
    }
    if (v.modo === 'semana') {
      const l = lunes(v.ref), dias = Array.from({ length: 7 }, (_, i) => sumarDias(l, i));
      return nav(fecha(l) + ' – ' + fecha(dias[6])) + bandaAtr + dias.map(d => { const E = eventos(d, d); return `<section class="panel" style="margin-bottom:10px"><div class="enc"><h2 style="${d === h ? 'color:var(--cobre)' : ''}">${DIAS[(new Date(d + 'T12:00:00Z').getUTCDay() + 6) % 7]} ${fecha(d)}${d === h ? ' · hoy' : ''}</h2><span class="sec chico">${E.length || ''}</span></div>${E.length ? `<ul class="lista">${E.map(evHTML).join('')}</ul>` : '<div class="cuerpo chico ter">—</div>'}</section>`; }).join('');
    }
    const [a, m] = v.ref.split('-').map(Number), primero = `${a}-${String(m).padStart(2, '0')}-01`, ini = lunes(primero);
    const celdas = Array.from({ length: 42 }, (_, i) => sumarDias(ini, i));
    const E = eventos(celdas[0], celdas[41]);
    return nav(MESES_LARGOS[m - 1] + ' ' + a) + bandaAtr + `<div class="calendario">${DIAS.map(d => `<div class="cab">${d}</div>`).join('')}${celdas.map(d => { const ev = E.filter(e => e.fecha === d); return `<button class="dia ${d.slice(5, 7) !== String(m).padStart(2, '0') ? 'fuera' : ''} ${d === h ? 'hoy' : ''}" data-a="ag-dia" data-v="${d}">
      <span class="n">${Number(d.slice(8))}</span>${ev.slice(0, 3).map(e => `<span class="ev ${e.atrasado ? 'atr' : ''}">${esc(e.titulo)}</span>`).join('')}${ev.length > 3 ? `<span class="mini ter">+${ev.length - 3}</span>` : ''}${ev.length ? '<span class="pt solo-movil"></span>' : ''}</button>`; }).join('')}</div>`;
  },
  acciones: {
    'ag-modo': el => { V().modo = el.dataset.v; pintar(); },
    'ag-hoy': () => { V().ref = hoyISO(); pintar(); },
    'ag-dia': el => { V().ref = el.dataset.v; V().modo = 'dia'; pintar(); },
    'ag-mover': el => { const v = V(), n = Number(el.dataset.v); if (v.modo === 'dia') v.ref = sumarDias(v.ref, n); else if (v.modo === 'semana') v.ref = sumarDias(v.ref, 7 * n); else { const [a, m] = v.ref.split('-').map(Number); const d = new Date(Date.UTC(a, m - 1 + n, 1)); v.ref = d.toISOString().slice(0, 10); } pintar(); },
    'ag-ped': (el, ev) => { if (ev.target.closest('input')) return; abrirVenta(el.dataset.id); },
    'ag-hecho': el => accion('marcarRecordatorio', { id: el.dataset.id, hecho: el.checked }, { ok: el.checked ? 'Marcado como hecho' : 'Pendiente otra vez' }),
    'ag-nuevo': () => {
      const c = abrirCapa({ titulo: 'Nuevo recordatorio', cuerpo: campo('Qué hay que hacer', '<input class="entrada" name="titulo" autofocus>') +
        `<div class="rejilla dos-movil">${campo('Fecha', `<input class="entrada" type="date" name="fecha" value="${V().ref}">`)}${campo('Hora (opcional)', '<input class="entrada" type="time" name="hora">')}</div>` +
        '<p class="mini ter">Los pedidos con fecha de entrega aparecen solos en la agenda: no hace falta cargarlos acá.</p>',
        pie: '<button class="btn prim" data-ok>Guardar</button>',
        alAbrir: (capa, cerrar) => capa.querySelector('[data-ok]').onclick = async ev => {
          const g = n => capa.querySelector(`[name=${n}]`).value.trim();
          if (!g('titulo')) return aviso('Escribí qué hay que recordar.', 'error');
          await accion('guardarRecordatorio', { titulo: g('titulo'), fecha: g('fecha'), hora: g('hora') }, { boton: ev.target, ok: 'Recordatorio guardado', etiqueta: 'El recordatorio' });
          cerrar(true);
        } });
      void c;
    }
  }
};
