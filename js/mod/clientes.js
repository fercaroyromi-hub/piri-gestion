/* Clientes · ficha con historial de compras, personalizaciones, pagos y saldo. Detección y unión de duplicados. */
import { esc, ic, pesos, money, fecha, norm, iniciales, etqOp, etqFin } from '../util.js';
import { D, saldo, itemsDe, pagosDe } from '../datos.js';
import { S, accion, pintar } from '../app.js';
import { abrirCapa, aviso, confirmar, campo } from '../ui.js';
import { abrirVenta } from './pedidos.js';

const V = () => S.vista.cli || (S.vista.cli = { q: '', orden: 'reciente' });
function resumen(c) {
  const vs = D().ventas.filter(v => v.clienteId === c.id && v.estadoOp !== 'Anulado');
  return { vs, total: vs.reduce((s, v) => s + v.total, 0), saldo: vs.filter(v => v.origen !== 'ml').reduce((s, v) => s + Math.max(0, saldo(v)), 0), ultima: vs.reduce((m, v) => v.fecha > m ? v.fecha : m, '') };
}
function posiblesDuplicados() {
  const por = {}; D().clientes.forEach(c => { const k = norm(c.nombre).split(' ').slice(0, 2).join(' '); (por[k] = por[k] || []).push(c); });
  return Object.values(por).filter(g => g.length > 1);
}

const mod = {
  id: 'clientes', titulo: 'Clientes',
  cabecera: () => `<button class="btn prim" data-a="cli-nuevo">${ic('sumar')} Cliente</button>`,
  render() {
    const v = V(), q = norm(v.q), dig = v.q.replace(/\D/g, '');
    let L = D().clientes.map(c => Object.assign({ r: resumen(c) }, c)).filter(c => !q || norm(c.nombre).includes(q) || (dig.length >= 3 && c.telefono.includes(dig)));
    L.sort((a, b) => v.orden === 'total' ? b.r.total - a.r.total : v.orden === 'saldo' ? b.r.saldo - a.r.saldo : v.orden === 'nombre' ? a.nombre.localeCompare(b.nombre, 'es') : (a.r.ultima < b.r.ultima ? 1 : -1));
    const dups = posiblesDuplicados();
    return `${dups.length ? `<div class="banda aviso">${ic('clientes')}<div style="flex:1">Hay ${dups.length} grupos de clientes con nombres parecidos. Revisalos para no tener fichas duplicadas.</div><button class="btn chico" data-a="cli-dups">Revisar</button></div>` : ''}
    <div class="acciones" style="margin-bottom:12px"><div class="buscador">${ic('buscar')}<input class="entrada" type="search" placeholder="Buscar por nombre o teléfono" value="${esc(v.q)}" data-in="cli-q"></div>
      <select class="entrada" style="width:auto" data-cambio="cli-orden" aria-label="Ordenar">${[['reciente', 'Última compra'], ['total', 'Más compras'], ['saldo', 'Con saldo'], ['nombre', 'Nombre']].map(([k, t]) => `<option value="${k}" ${v.orden === k ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
    ${L.length ? `<div class="panel"><ul class="lista">${L.slice(0, 300).map(c => `<li><button class="renglon" data-a="cli-abrir" data-id="${esc(c.id)}"><span class="avatar">${esc(iniciales(c.nombre))}</span>
      <span class="prin"><b>${esc(c.nombre)}</b><span>${esc(c.telefono || 'Sin teléfono')} · ${c.r.vs.length} compras${c.r.ultima ? ' · última ' + fecha(c.r.ultima) : ''}</span></span>
      <span class="der"><div class="num">${pesos(c.r.total)}</div>${c.r.saldo > 0 ? `<div class="mini" style="color:var(--aviso)">debe ${pesos(c.r.saldo)}</div>` : ''}</span></button></li>`).join('')}</ul></div>` : `<div class="panel"><div class="vacio">${ic('clientes')}<div>No encontré clientes.</div></div></div>`}`;
  },
  acciones: {
    'cli-q': el => { V().q = el.value; clearTimeout(V()._t); V()._t = setTimeout(() => { const p = el.selectionStart; pintar(); const n = document.querySelector('[data-in=cli-q]'); if (n) { n.focus(); n.setSelectionRange(p, p); } }, 250); },
    'cli-orden': el => { V().orden = el.value; pintar(); },
    'cli-abrir': el => abrirCliente(el.dataset.id),
    'cli-nuevo': () => formCliente(null),
    'cli-dups': () => {
      const G = posiblesDuplicados();
      const c = abrirCapa({ titulo: 'Posibles duplicados', cuerpo: G.map(g => `<div class="panel" style="margin-bottom:10px"><div class="cuerpo">${g.map(x => `<div style="display:flex;justify-content:space-between;gap:8px;padding:4px 0"><span><b style="font-weight:500">${esc(x.nombre)}</b> <span class="sec chico">${esc(x.id)} · ${esc(x.telefono || 'sin teléfono')} · ${resumen(x).vs.length} compras</span></span></div>`).join('')}
        <div class="acciones" style="margin-top:8px">${g.slice(1).map(x => `<button class="btn chico" data-unir="${esc(g[0].id)}|${esc(x.id)}">Unir ${esc(x.id)} en ${esc(g[0].id)}</button>`).join('')}</div></div></div>`).join('') + '<p class="mini ter">Unir pasa todas las ventas del duplicado a la ficha principal. Si son personas distintas, no hagas nada.</p>',
        alAbrir: (capa, cerrar) => capa.addEventListener('click', async ev => { const b = ev.target.closest('[data-unir]'); if (!b) return; const [a, d] = b.dataset.unir.split('|');
          if (await confirmar({ titulo: 'Unir clientes', texto: `Las ventas de ${esc(d)} pasan a ${esc(a)} y la ficha ${esc(d)} queda inactiva.`, si: 'Unir' })) { await accion('unirClientes', { principal: a, duplicado: d }, { ok: 'Clientes unidos' }); cerrar(true); } }) });
      void c;
    }
  }
};

function abrirCliente(id) {
  const c = D().clientes.find(x => x.id === id), r = resumen(c);
  const perso = r.vs.flatMap(v => itemsDe(v.id).filter(i => i.personalizacion).map(i => ({ v, i })));
  const pagos = r.vs.flatMap(v => pagosDe(v.id).filter(p => !p.anulado).map(p => Object.assign({ venta: v.id }, p))).sort((a, b) => a.fecha < b.fecha ? 1 : -1);
  const pend = r.vs.filter(v => !['Entregado', 'Anulado'].includes(v.estadoOp));
  const x = abrirCapa({ titulo: c.nombre, lado: true, cuerpo: `
    <p style="margin:0 0 12px">${c.telefono ? `<a href="https://wa.me/${esc(c.telefono.replace(/^0/, '598'))}" target="_blank" rel="noopener">${ic('whatsapp', 'ch')} ${esc(c.telefono)}</a>` : '<span class="sec">Sin teléfono</span>'}${c.email ? ' · ' + esc(c.email) : ''}</p>
    <div class="cifras" style="margin-bottom:14px"><div class="cifra"><div class="e">Compró</div><div class="v">${money(r.total)}</div><div class="d">${r.vs.length} compras</div></div><div class="cifra"><div class="e">Saldo pendiente</div><div class="v" style="${r.saldo ? 'color:var(--aviso)' : ''}">${money(r.saldo)}</div></div></div>
    ${c.notas ? `<div class="banda info">${ic('info')}<div>${esc(c.notas)}</div></div>` : ''}
    ${pend.length ? `<h3 style="margin:0 0 6px">Pedidos pendientes</h3><ul class="lista" style="margin-bottom:12px">${pend.map(v => `<li><button class="renglon" style="padding:8px 0" data-a="cli-venta" data-id="${esc(v.id)}"><span class="prin"><b>${esc(v.id)}</b><span>${esc(itemsDe(v.id).map(i => i.cant + '× ' + i.descripcion).join(', '))}</span></span>${etqOp(v.estadoOp)}</button></li>`).join('')}</ul>` : ''}
    <h3 style="margin:0 0 6px">Historial de compras</h3>${r.vs.length ? `<ul class="lista" style="margin-bottom:12px">${r.vs.slice().sort((a, b) => a.fecha < b.fecha ? 1 : -1).map(v => `<li><button class="renglon" style="padding:8px 0" data-a="cli-venta" data-id="${esc(v.id)}"><span class="prin"><b>${fecha(v.fecha)} · ${esc(v.id)}</b><span>${esc(itemsDe(v.id).map(i => i.cant + '× ' + i.descripcion).join(', '))}</span></span><span class="der"><div class="num">${pesos(v.total)}</div>${v.origen !== 'ml' ? etqFin(v.estadoFin) : ''}</span></button></li>`).join('')}</ul>` : '<p class="sec chico">Sin compras.</p>'}
    ${perso.length ? `<h3 style="margin:0 0 6px">Personalizaciones anteriores</h3><ul class="lista" style="margin-bottom:12px">${perso.map(({ v, i }) => `<li style="padding:6px 0"><b style="font-weight:500">${esc(i.descripcion)}</b>: ${esc(i.personalizacion)} <span class="mini ter">(${fecha(v.fecha)})</span></li>`).join('')}</ul>` : ''}
    ${pagos.length ? `<h3 style="margin:0 0 6px">Pagos registrados</h3><ul class="lista">${pagos.slice(0, 30).map(p => `<li style="padding:6px 0;display:flex;justify-content:space-between"><span>${fecha(p.fecha)} · ${esc(p.tipo)} · ${esc(p.medio)} <span class="mini ter">${esc(p.venta)}</span></span><span class="num">${p.tipo === 'Reembolso' ? '− ' : ''}${pesos(p.monto)}</span></li>`).join('')}</ul>` : ''}`,
    pie: `<button class="btn" data-a="cli-vender" data-id="${esc(c.id)}">${ic('vender')} Nueva venta</button><button class="btn prim" data-a="cli-editar" data-id="${esc(c.id)}">${ic('editar')} Editar</button>` });
  void x;
}
function formCliente(c) {
  const x = abrirCapa({ titulo: c ? 'Editar cliente' : 'Nuevo cliente', cuerpo: campo('Nombre', `<input class="entrada" name="nombre" value="${esc(c ? c.nombre : '')}" autofocus>`) +
    `<div class="rejilla">${campo('Teléfono', `<input class="entrada" name="telefono" inputmode="tel" value="${esc(c ? c.telefono : '')}">`, 'Se usa para reconocer al cliente y no duplicarlo.')}${campo('Correo', `<input class="entrada" type="email" name="email" value="${esc(c ? c.email : '')}">`)}</div>` +
    campo('Observaciones comerciales', `<textarea class="entrada" name="notas" rows="3">${esc(c ? c.notas : '')}</textarea>`),
    pie: '<button class="btn prim" data-ok>Guardar</button>',
    alAbrir: (capa, cerrar) => capa.querySelector('[data-ok]').onclick = async ev => {
      const g = n => capa.querySelector(`[name=${n}]`).value.trim();
      if (!g('nombre')) return aviso('Falta el nombre.', 'error');
      await accion('guardarCliente', { id: c ? c.id : '', nombre: g('nombre'), telefono: g('telefono'), email: g('email'), notas: g('notas') }, { boton: ev.target, ok: 'Cliente guardado' }); cerrar(true);
    } });
  void x;
}
const acc = {
  'cli-venta': el => abrirVenta(el.dataset.id),
  'cli-editar': el => formCliente(D().clientes.find(x => x.id === el.dataset.id)),
  'cli-vender': el => { const c = D().clientes.find(x => x.id === el.dataset.id); try { const b = JSON.parse(localStorage.getItem('piri3.borrador') || 'null'); if (!b || !b.lineas.length) localStorage.removeItem('piri3.borrador'); } catch (e) {}
    localStorage.setItem('piri3.cliente-preferido', JSON.stringify({ id: c.id, nombre: c.nombre, telefono: c.telefono })); location.hash = '#/nueva'; }
};
Object.assign(mod.acciones, acc);
export default mod;
