/* Mercado Pago · dinero disponible y a liberar, con ORIGEN y FECHA de cada dato. Sin simular conexiones que no existen. */
import { esc, ic, pesos, money, fecha, relativo, hoyISO, aNumero } from '../util.js';
import { D } from '../datos.js';
import { accion } from '../app.js';
import { abrirCapa, aviso, campo } from '../ui.js';

const EST = { approved: 'Aprobado', pending: 'Pendiente', in_process: 'En proceso', rejected: 'Rechazado', refunded: 'Devuelto', cancelled: 'Cancelado', charged_back: 'Contracargo' };

export default {
  id: 'mp', titulo: 'Mercado Pago',
  cabecera: () => `${D().mp.conectado ? `<button class="btn" data-a="mp-sync">${ic('sync')} Actualizar cobros</button>` : ''}<button class="btn prim" data-a="mp-saldo">${ic('editar')} Cargar saldo</button>`,
  render() {
    const m = D().mp, s = m.saldo, viejo = s && (Date.now() - new Date(s.fecha).getTime()) > 2 * 864e5;
    const M = m.movimientos || [];
    return `
    <div class="banda info">${ic('info')}<div>Mercado Pago no ofrece una consulta automática del saldo disponible. El saldo se carga a mano (por ejemplo desde la app de Mercado Pago) y queda registrado quién lo cargó y cuándo. ${m.conectado ? 'Los cobros sí se leen automáticamente.' : 'La lectura automática de cobros todavía no está configurada.'}</div></div>
    ${viejo ? `<div class="banda aviso">${ic('reloj')}<div>El último saldo cargado es de ${esc(relativo(s.fecha))}: puede no estar al día.</div></div>` : ''}
    <div class="panel" style="margin-bottom:14px"><div class="cuerpo"><div class="cifras">
      <div class="cifra"><div class="e">Dinero disponible</div><div class="v grande">${s ? money(s.disponible) : '<span class="ter">Sin dato</span>'}</div><div class="d">${s ? esc(s.origen) + ' · ' + fecha(s.fecha, true) + ' · ' + esc(s.usuario) : 'Cargá el saldo para verlo acá'}</div></div>
      <div class="cifra"><div class="e">A liberar (dato cargado)</div><div class="v">${s ? money(s.aLiberar) : '—'}</div><div class="d">${s ? fecha(s.fecha, true) : ''}</div></div>
      <div class="cifra"><div class="e">A liberar (estimado por API)</div><div class="v">${m.aLiberarEstimado ? money(m.aLiberarEstimado.monto) : '—'}</div><div class="d">${m.aLiberarEstimado ? m.aLiberarEstimado.cobros + ' cobros · ' + esc(m.aLiberarEstimado.origen) + ' · ' + esc(relativo(m.aLiberarEstimado.fecha)) : m.conectado ? 'Sin cobros pendientes de liberar' : 'Requiere conexión con la API'}</div></div>
    </div></div></div>
    <p class="mini ter">El dinero de Mercado Pago es el mismo que ya figura como venta o cobro: en Finanzas no se suma otra vez.</p>
    <div class="columnas"><div>
      <section class="panel"><div class="enc"><h2>Cobros recibidos</h2><span class="sec chico">${m.ultimaSincronizacion ? 'Actualizado ' + esc(relativo(m.ultimaSincronizacion.fecha)) + ' · ' + esc(m.ultimaSincronizacion.estado) : ''}</span></div>
      ${M.length ? `<div class="tabla-env"><table class="tabla"><thead><tr><th>Fecha</th><th>Detalle</th><th>Estado</th><th class="num">Bruto</th><th class="num">Comisión</th><th class="num">Neto</th><th>Liberación</th></tr></thead><tbody>${M.map(x => `<tr><td>${fecha(x.fecha, true)}</td><td class="chico">${esc(x.descripcion || x.id)}${x.externo ? `<div class="mini ter">${esc(x.externo)}</div>` : ''}</td><td>${esc(EST[x.estado] || x.estado)}</td><td class="num">${pesos(x.bruto)}</td><td class="num">${pesos(x.comision)}</td><td class="num">${pesos(x.neto)}</td><td>${x.liberacion ? (new Date(x.liberacion) > new Date() ? '<span class="etq aviso">' + fecha(x.liberacion) + '</span>' : fecha(x.liberacion)) : '—'}</td></tr>`).join('')}</tbody></table></div>`
        : `<div class="vacio">${ic('mp')}<div>${m.conectado ? 'No hay cobros en los últimos días.' : 'Sin conexión automática con Mercado Pago.'}</div></div>`}</section>
    </div><div>
      <section class="panel"><div class="enc"><h2>Historial de saldos</h2></div>${m.historialSaldos.length ? `<ul class="lista">${m.historialSaldos.map(h => `<li style="padding:9px 18px"><div style="display:flex;justify-content:space-between"><b class="num">${pesos(h.disponible)}</b><span class="sec chico">${fecha(h.fecha, true)}</span></div><div class="mini ter">A liberar ${pesos(h.aLiberar)} · ${esc(h.origen)} · ${esc(h.usuario)}${h.nota ? ' · ' + esc(h.nota) : ''}</div></li>`).join('')}</ul>` : '<div class="vacio chico">Sin saldos cargados.</div>'}</section>
    </div></div>`;
  },
  acciones: {
    'mp-sync': el => accion('sincronizarMP', {}, { boton: el, ok: 'Cobros de Mercado Pago actualizados' }),
    'mp-saldo': () => {
      const c = abrirCapa({ titulo: 'Cargar saldo de Mercado Pago', cuerpo: `<p class="sec" style="margin-top:0">Copiá los importes tal como los ves en la app de Mercado Pago. Se guarda con tu usuario y la fecha del dato; nunca borra los anteriores.</p>
        <div class="rejilla dos-movil">${campo('Dinero disponible', '<input class="entrada num" name="disp" inputmode="decimal" autofocus>')}${campo('A liberar', '<input class="entrada num" name="lib" inputmode="decimal" placeholder="0">')}</div>
        <div class="rejilla dos-movil">${campo('Fecha del dato', `<input class="entrada" type="date" name="fecha" max="${hoyISO()}" value="${hoyISO()}">`)}${campo('Hora', `<input class="entrada" type="time" name="hora" value="${new Date().toTimeString().slice(0, 5)}">`)}</div>
        ${campo('Nota (opcional)', '<input class="entrada" name="nota" placeholder="Captura de pantalla, informe…">')}`,
        pie: '<button class="btn prim" data-ok>Guardar saldo</button>',
        alAbrir: (capa, cerrar) => capa.querySelector('[data-ok]').onclick = async ev => {
          const g = n => capa.querySelector(`[name=${n}]`).value.trim(), d = aNumero(g('disp'));
          if (g('disp') === '' || isNaN(d) || d < 0) return aviso('Escribí el dinero disponible.', 'error');
          await accion('registrarSaldoMP', { disponible: d, aLiberar: aNumero(g('lib')) || 0, fecha: g('fecha'), hora: g('hora'), nota: g('nota') }, { boton: ev.target, ok: 'Saldo guardado' }); cerrar(true);
        } });
      void c;
    }
  }
};
