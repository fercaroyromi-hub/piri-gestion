/* Inicio · centro de operaciones: ¿qué necesita atención hoy? */
import { esc, ic, pesos, money, hoyISO, sumarDias, fecha } from '../util.js';
import { D, FILTROS_PED, saldo, bajoStock, sinConciliar, eventos, mesActual, enRango } from '../datos.js';
import { accion } from '../app.js';

function indicador(v, e, ir, q, atencion, icono) {
  return `<button class="indicador ${atencion && v ? 'atencion' : ''}" data-ir="${ir}" ${q ? `data-q='${JSON.stringify(q)}'` : ''}><span class="v">${v}</span><span class="e">${icono ? ic(icono, 'ch') : ''}${esc(e)}</span></button>`;
}

export default {
  id: 'inicio', titulo: S => 'Hola, ' + S.usuario.nombre,
  cabecera: () => `<button class="btn prim solo-escritorio" data-ir="nueva">${ic('vender')} Registrar venta</button>`,
  render(S) {
    const d = D(), V = d.ventas, h = hoyISO();
    const cuenta = k => V.filter(FILTROS_PED[k].f).length;
    const conSaldo = V.filter(FILTROS_PED['por-cobrar'].f), totSaldo = conSaldo.reduce((s, v) => s + saldo(v), 0);
    const bajo = d.productos.filter(bajoStock).length, conc = sinConciliar().length;
    const prox = eventos(h, sumarDias(h, 7)).filter(e => !e.hecho);
    const atras = cuenta('atrasados');

    const { desde, hasta } = mesActual();
    const dir = V.filter(v => v.estadoOp !== 'Anulado' && v.origen !== 'ml' && enRango(v.fecha, desde, hasta));
    const mlo = d.ml.ordenes.filter(o => !/cancel/.test(o.estado) && enRango(o.fecha, desde, hasta));
    const tDir = dir.reduce((s, v) => s + v.total, 0), tML = mlo.reduce((s, o) => s + o.bruto, 0);
    const alertas = d.alertas.filter(a => !a.revisada);

    return `
    <button class="btn prim ancho solo-movil" data-ir="nueva" style="min-height:48px;margin-bottom:14px">${ic('vender')} Registrar venta</button>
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
        <section class="panel">
          <div class="enc"><h2>Este mes</h2><button class="btn fant chico" data-ir="finanzas">Finanzas ${ic('derecha', 'ch')}</button></div>
          <div class="cuerpo">
            <div class="cifras">
              <div class="cifra"><div class="e">Ventas directas</div><div class="v">${money(tDir)}</div><div class="d">${dir.length} ventas</div></div>
              <div class="cifra"><div class="e">Mercado Libre</div><div class="v">${money(tML)}</div><div class="d">${mlo.length} órdenes</div></div>
            </div>
            <div class="separador"></div>
            <div class="cifra"><div class="e">Total registrado</div><div class="v grande">${money(tDir + tML)}</div></div>
          </div>
        </section>
        <section class="panel">
          <div class="enc"><h2>Próximos compromisos</h2><button class="btn fant chico" data-ir="agenda">Agenda ${ic('derecha', 'ch')}</button></div>
          ${prox.length ? `<ul class="lista">${prox.slice(0, 6).map(e => `<li><button class="renglon" ${e.ref ? `data-a="ped-abrir" data-id="${esc(e.ref)}"` : 'data-ir="agenda"'}>
            <span class="prin"><b>${esc(e.titulo)}</b><span>${esc(e.tipo)} · ${fecha(e.fecha)}${e.hora ? ' · ' + esc(e.hora) : ''}${e.estado ? ' · ' + esc(e.estado) : ''}</span></span></button></li>`).join('')}</ul>`
            : '<div class="vacio chico">Sin compromisos en los próximos 7 días.</div>'}
        </section>
      </div>
    </div>`;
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
