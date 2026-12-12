/* Ventas · registrar (y editar) una venta.
   Computadora: catálogo a la izquierda, detalle a la derecha. Celular: dos pasos que conservan lo cargado.
   El borrador se guarda en el dispositivo mientras se completa (no se pierde si se corta la conexión o se cierra la app). */
import { esc, ic, pesos, money, norm, uid, hoyISO, fotoURL, aNumero } from '../util.js';
import { D, producto, nombreProd, buscarProductos, itemsDe, venta } from '../datos.js';
import { S, accion, ir, pintar } from '../app.js';
import { abrirCapa, aviso, confirmar, campo, opciones } from '../ui.js';

const LS = 'piri3.borrador';
let B = null;
function nuevo() { return { id: uid(), lineas: [], cliente: { id: '', nombre: '', telefono: '' }, canal: 'WhatsApp', vendedor: S.usuario.nombre, responsable: S.usuario.nombre, fechaEntrega: '', notas: '', descTipo: '$', descValor: '', pago: { monto: '', medio: 'Transferencia', tipo: 'Seña' }, paso: 1, cat: '', q: '' }; }
function cargarBorrador(editId) {
  if (editId) {
    if (B && B.editId === editId) return;
    const v = venta(editId); if (!v) { B = nuevo(); return; }
    B = Object.assign(nuevo(), { editId, version: v.version, stockModo: v.stockModo, canal: v.canal, vendedor: v.vendedor, responsable: v.responsable, fechaEntrega: v.fechaEntrega, notas: v.notas,
      cliente: { id: v.clienteId, nombre: v.clienteNombre, telefono: '' }, descTipo: '$', descValor: v.descuento || '',
      lineas: itemsDe(v.id).map(i => ({ k: uid(), productoId: i.productoId, descripcion: i.descripcion, variante: i.variante, cant: i.cant, precioUnit: i.precioUnit, precioLista: (producto(i.productoId) || {}).precio || i.precioUnit, personalizacion: i.personalizacion, libre: !i.productoId, costoUnit: i.costoUnit })) });
    return;
  }
  if (!B || B.editId) {
    try { B = JSON.parse(localStorage.getItem(LS) || 'null'); } catch (e) { B = null; }
    if (!B || B.editId) B = nuevo();
  }
  try { const pref = JSON.parse(localStorage.getItem('piri3.cliente-preferido') || 'null'); if (pref) { B.cliente = pref; localStorage.removeItem('piri3.cliente-preferido'); guardarBorrador(); } } catch (e) {}
}
function guardarBorrador() { if (B && !B.editId) localStorage.setItem(LS, JSON.stringify(B)); }
function descartarBorrador() { localStorage.removeItem(LS); B = null; }

/* ---------- cálculos ---------- */
const subtotal = () => B.lineas.reduce((s, l) => s + (Number(l.cant) || 0) * (Number(l.precioUnit) || 0), 0);
function descuento() { const v = aNumero(B.descValor) || 0, st = subtotal(); return Math.round((B.descTipo === '%' ? st * v / 100 : v) * 100) / 100; }
const total = () => Math.round((subtotal() - descuento()) * 100) / 100;

/* agrupa variantes del mismo producto para el catálogo */
function grupos() {
  const G = new Map();
  D().productos.filter(p => p.activo).forEach(p => {
    const k = p.tipo === 'kit' ? 'kit:' + p.id : norm(p.nombre) + '|' + norm(p.categoria);
    if (!G.has(k)) G.set(k, { k, nombre: p.nombre, categoria: p.categoria, tipo: p.tipo, vars: [] });
    G.get(k).vars.push(p);
  });
  return Array.from(G.values());
}

function catalogoHTML() {
  const G = grupos(), cats = Array.from(new Set(G.map(g => g.categoria))).sort();
  let L = G;
  if (B.cat) L = L.filter(g => g.categoria === B.cat);
  if (B.q) { const ids = new Set(buscarProductos(B.q, D().productos).map(p => p.id)); L = L.filter(g => g.vars.some(v => ids.has(v.id))); }
  return `
  <div class="acciones" style="margin-bottom:10px">
    <div class="buscador">${ic('buscar')}<input class="entrada" type="search" placeholder="Buscar por nombre, código, color o categoría" value="${esc(B.q)}" data-in="ven-buscar" aria-label="Buscar productos"></div>
    <button class="btn" data-a="ven-libre">${ic('editar')} A medida</button>
  </div>
  <div class="desliza" style="margin-bottom:12px"><button class="chip" aria-pressed="${!B.cat}" data-a="ven-cat" data-v="">Todo</button>${cats.map(c => `<button class="chip" aria-pressed="${B.cat === c}" data-a="ven-cat" data-v="${esc(c)}">${esc(c)}</button>`).join('')}</div>
  <div id="ven-grid">${gridHTML(L)}</div>`;
}
function gridHTML(L) {
  if (!L.length) return `<div class="vacio">${ic('buscar')}<div>No encontré productos con esa búsqueda.</div><button class="btn" data-a="ven-libre" style="margin-top:10px">Cargar un producto a medida</button></div>`;
  return `<div class="catalogo-grid">${L.map(g => {
    const precios = g.vars.map(v => v.precio).filter(Boolean), disp = g.vars.reduce((s, v) => s + Math.max(0, v.disponible || 0), 0);
    const f = fotoURL(g.vars.map(v => v.fotos).find(Boolean), 300);
    return `<button class="prod-tarj" data-a="ven-elegir" data-k="${esc(g.k)}">
      <span class="foto">${f ? `<img loading="lazy" src="${esc(f)}" alt="">` : ic('foto')}</span>
      <b>${esc(g.nombre)}</b>
      <span class="pie-t"><span class="num">${precios.length ? pesos(Math.min(...precios)) : 'Sin precio'}</span><span>${g.vars.length > 1 ? g.vars.length + ' variantes' : (disp > 0 ? disp + ' disp.' : 'A pedido')}</span></span></button>`;
  }).join('')}</div>`;
}

function detalleHTML() {
  const st = subtotal(), de = descuento(), tot = total(), pago = Number(B.pago.monto) || 0;
  const C = D().clientes;
  return `
  <section class="panel detalle">
    <div class="enc"><h2>${B.editId ? 'Editar venta ' + esc(B.editId) : 'Venta'}</h2>${B.lineas.length && !B.editId ? `<button class="btn fant chico" data-a="ven-vaciar">Vaciar</button>` : ''}</div>
    <div class="cuerpo">
      ${B.editId && B.stockModo !== 'reserva' ? `<div class="banda info">${ic('info')}<div>Esta venta ya descontó stock: se pueden cambiar precios, datos y entrega, pero no productos ni cantidades.</div></div>` : ''}
      ${B.lineas.length ? B.lineas.map(l => `<div class="linea-venta">
        <div><b style="font-weight:500">${esc(l.descripcion)}</b>${l.variante ? `<span class="sec"> · ${esc(l.variante)}</span>` : ''}${l.libre ? ' <span class="etq sin">A medida</span>' : ''}
          ${l.personalizacion ? `<div class="chico sec">Personalización: ${esc(l.personalizacion)}</div>` : ''}
          ${l.precioLista && Number(l.precioUnit) !== Number(l.precioLista) ? `<div class="mini ter">Precio de lista ${pesos(l.precioLista)}</div>` : ''}</div>
        <div style="text-align:right" class="num">${pesos(l.cant * l.precioUnit)}</div>
        <div class="acciones"><span class="cant"><button data-a="ven-cant" data-k="${l.k}" data-d="-1" aria-label="Menos">−</button><input value="${esc(l.cant)}" inputmode="numeric" data-in="ven-cant-in" data-k="${l.k}" aria-label="Cantidad"><button data-a="ven-cant" data-k="${l.k}" data-d="1" aria-label="Más">+</button></span>
          <span class="chico sec">× <input class="entrada num" style="width:96px;min-height:34px;display:inline-block;padding:4px 8px" inputmode="decimal" value="${esc(l.precioUnit)}" data-in="ven-precio" data-k="${l.k}" aria-label="Precio unitario"></span></div>
        <div style="text-align:right"><button class="btn-ic" data-a="ven-linea" data-k="${l.k}" aria-label="Editar línea">${ic('editar', 'ch')}</button><button class="btn-ic" data-a="ven-quitar" data-k="${l.k}" aria-label="Quitar">${ic('basura', 'ch')}</button></div>
      </div>`).join('') : `<div class="vacio chico">${ic('tag')}<div>Elegí productos del catálogo.</div></div>`}
      <div class="separador"></div>
      <div class="totales">
        <span class="sec">Subtotal</span><span class="num">${pesos(st)}</span>
        <span class="sec" style="display:flex;gap:6px;align-items:center">Descuento <span class="segmento" style="transform:scale(.9)"><button data-a="ven-dtipo" data-v="$" aria-pressed="${B.descTipo === '$'}">$</button><button data-a="ven-dtipo" data-v="%" aria-pressed="${B.descTipo === '%'}">%</button></span></span>
        <span><input class="entrada num" style="width:100px;min-height:34px;padding:4px 8px" inputmode="decimal" value="${esc(B.descValor)}" data-in="ven-desc" aria-label="Descuento"></span>
        ${de ? `<span class="sec">Descuento aplicado</span><span class="num">− ${pesos(de)}</span>` : ''}
        <span class="tot">Total</span><span class="tot num" id="ven-total">${pesos(tot)}</span>
      </div>
    </div>
  </section>
  <section class="panel">
    <div class="enc"><h2>Cliente y entrega</h2></div>
    <div class="cuerpo">
      <div class="campo" style="position:relative"><label>Cliente</label>
        <input class="entrada" name="cliente" autocomplete="off" placeholder="Nombre o teléfono" value="${esc(B.cliente.nombre)}" data-in="ven-cliente" aria-autocomplete="list">
        <div id="ven-sug" class="panel" style="position:absolute;left:0;right:0;top:100%;z-index:5;display:none;max-height:220px;overflow:auto"></div>
        ${B.cliente.id ? `<span class="ayuda">${ic('check', 'ch')} Cliente registrado (${esc(B.cliente.id)})</span>` : B.cliente.nombre ? '<span class="ayuda">Se registra como cliente nuevo.</span>' : ''}</div>
      ${!B.cliente.id ? campo('Teléfono (opcional)', `<input class="entrada" name="tel" inputmode="tel" value="${esc(B.cliente.telefono)}" data-in="ven-tel">`, 'Sirve para no duplicar clientes.') : ''}
      <div class="rejilla">
        ${campo('Canal', `<select class="entrada" data-cambio="ven-campo" data-c="canal">${opciones(D().catalogos.canales.filter(c => c !== 'Mercado Libre'), B.canal)}</select>`)}
        ${campo('Entrega comprometida', `<input class="entrada" type="date" min="${hoyISO()}" value="${esc(B.fechaEntrega)}" data-cambio="ven-campo" data-c="fechaEntrega">`)}
        ${campo('Vendió', `<select class="entrada" data-cambio="ven-campo" data-c="vendedor">${opciones(['Fernando', 'Carolina'], B.vendedor)}</select>`)}
        ${campo('Responsable', `<select class="entrada" data-cambio="ven-campo" data-c="responsable">${opciones(['Fernando', 'Carolina'], B.responsable)}</select>`)}
      </div>
      ${campo('Observaciones', `<textarea class="entrada" rows="2" data-in="ven-notas">${esc(B.notas)}</textarea>`)}
    </div>
  </section>
  ${B.editId ? '' : `<section class="panel">
    <div class="enc"><h2>Cobro</h2></div>
    <div class="cuerpo">
      <div class="segmento" style="margin-bottom:12px"><button data-a="ven-ptipo" data-v="Seña" aria-pressed="${B.pago.tipo === 'Seña'}">Seña</button><button data-a="ven-ptipo" data-v="Pago" aria-pressed="${B.pago.tipo === 'Pago'}">Pago</button><button data-a="ven-ptipo" data-v="Nada" aria-pressed="${B.pago.tipo === 'Nada'}">Sin cobro</button></div>
      ${B.pago.tipo !== 'Nada' ? `<div class="rejilla dos-movil">
        ${campo('Importe cobrado', `<input class="entrada num" inputmode="decimal" value="${esc(B.pago.monto)}" data-in="ven-pmonto" placeholder="0">`)}
        ${campo('Medio', `<select class="entrada" data-cambio="ven-pmedio">${opciones(D().catalogos.medios.filter(m => m !== 'Mercado Libre'), B.pago.medio)}</select>`)}
      </div>
      <div class="acciones"><button class="btn chico" data-a="ven-ptodo">Cobrar el total</button></div>` : ''}
      <div class="totales" style="margin-top:12px"><span class="sec">Cobrado ahora</span><span class="num">${pesos(B.pago.tipo === 'Nada' ? 0 : pago)}</span><span><b>Saldo pendiente</b></span><span class="num" id="ven-saldo"><b>${pesos(Math.max(0, tot - (B.pago.tipo === 'Nada' ? 0 : pago)))}</b></span></div>
    </div>
  </section>`}
  <div class="acciones" style="margin-top:16px">
    ${B.editId ? `<button class="btn" data-a="ven-cancelar-edicion">Cancelar</button>` : ''}
    <button class="btn prim ancho" style="min-height:48px;flex:1" data-a="ven-confirmar">${B.editId ? 'Guardar cambios' : 'Confirmar venta'} · <span class="num">${pesos(tot)}</span></button>
  </div>
  <span class="err" id="ven-err"></span>`;
}

function repintar() { guardarBorrador(); pintar(); }
function linea(k) { return B.lineas.find(l => l.k === k); }

function elegirProducto(g) {
  const vars = g.vars;
  let sel = vars.length === 1 ? vars[0] : (vars.find(v => v.disponible > 0) || vars[0]), cant = 1;
  const reglas = () => sel.personalizacion && sel.personalizacion.grabable ? sel.personalizacion : null;
  const cuerpo = () => {
    const r = reglas(), f = fotoURL(sel.fotos, 600);
    return `<div style="display:grid;grid-template-columns:120px 1fr;gap:14px;align-items:start;margin-bottom:14px">
      <span class="foto grande">${f ? `<img src="${esc(f)}" alt="">` : ic('foto')}</span>
      <div><b style="font-weight:600">${esc(g.nombre)}</b><div class="sec chico">${esc(g.categoria)}${sel.sku ? ' · ' + esc(sel.sku) : ''}</div>
      <div class="num" style="font-size:20px;margin-top:6px">${sel.precio ? pesos(sel.precio) : 'Sin precio de lista'}</div>
      <div class="chico ${sel.disponible > 0 ? 'sec' : ''}" style="${sel.disponible > 0 ? '' : 'color:var(--aviso)'}">${sel.tipo === 'kit' ? 'Se pueden armar ' + sel.disponible : 'Disponible ' + sel.disponible + (sel.reservado ? ' (reservado ' + sel.reservado + ')' : '')}</div></div></div>
      ${vars.length > 1 ? `<div class="campo"><span class="et">Variante</span><div class="chips">${vars.map(v => `<button class="chip" aria-pressed="${v.id === sel.id}" data-var="${v.id}">${esc(v.variante || v.nombre)} <span class="num">${v.disponible}</span></button>`).join('')}</div></div>` : ''}
      <div class="rejilla dos-movil">
        ${campo('Cantidad', `<span class="cant"><button data-c="-1">−</button><input name="cant" value="${cant}" inputmode="numeric"><button data-c="1">+</button></span>`)}
        ${campo('Precio unitario', `<input class="entrada num" name="precio" inputmode="decimal" value="${sel.precio || ''}">`, sel.precio ? 'Lista: ' + pesos(sel.precio) : 'Este producto no tiene precio cargado.')}
      </div>
      ${campo('Personalización' + (r ? '' : ' (opcional)'), `<textarea class="entrada" name="perso" rows="2" ${r && r.maxCaracteres ? `maxlength="${r.maxCaracteres}"` : ''} placeholder="${r && r.zonas.length ? 'Zonas: ' + esc(r.zonas.join(', ')) : 'Texto, nombre, logo…'}"></textarea>`, r ? [r.zonas.length ? 'Se graba en: ' + r.zonas.join(', ') : '', r.maxCaracteres ? 'Máximo ' + r.maxCaracteres + ' caracteres' : '', r.notas].filter(Boolean).join(' · ') : '')}
      ${sel.disponible < cant ? `<div class="banda aviso">${ic('alerta')}<div>No alcanza el stock disponible. La venta igual se registra y queda reservada; para producirla vas a necesitar reponer.</div></div>` : ''}`;
  };
  const c = abrirCapa({ titulo: 'Agregar a la venta', cuerpo: cuerpo(), pie: `<button class="btn fant" data-cerrar2>Cancelar</button><button class="btn prim" data-ok>Agregar</button>`,
    alAbrir: (capa, cerrar) => {
      capa.addEventListener('click', ev => {
        const v = ev.target.closest('[data-var]'); if (v) { sel = vars.find(x => x.id === v.dataset.var); const p = capa.querySelector('[name=perso]').value; capa.querySelector('.cuerpo').innerHTML = cuerpo(); capa.querySelector('[name=perso]').value = p; return; }
        const b = ev.target.closest('[data-c]'); if (b) { const i = capa.querySelector('[name=cant]'); i.value = Math.max(1, (parseInt(i.value, 10) || 1) + Number(b.dataset.c)); cant = Number(i.value); return; }
        if (ev.target.closest('[data-cerrar2]')) return cerrar(true);
        if (ev.target.closest('[data-ok]')) {
          const n = parseInt(capa.querySelector('[name=cant]').value, 10), pr = aNumero(capa.querySelector('[name=precio]').value);
          if (!(n >= 1)) return aviso('Revisá la cantidad.', 'error');
          if (!(pr > 0)) return aviso('Poné el precio de venta.', 'error');
          const perso = capa.querySelector('[name=perso]').value.trim();
          const ex = B.lineas.find(l => l.productoId === sel.id && l.precioUnit === pr && l.personalizacion === perso);
          if (ex) ex.cant += n; else B.lineas.push({ k: uid(), productoId: sel.id, descripcion: sel.nombre, variante: sel.variante, cant: n, precioUnit: pr, precioLista: sel.precio, personalizacion: perso, libre: false });
          cerrar(true); repintar(); aviso('Agregado: ' + nombreProd(sel) + ' × ' + n);
        }
      });
    } });
  void c;
}

function editarLinea(l, esNueva) {
  const c = abrirCapa({ titulo: l.libre ? 'Producto a medida' : 'Editar línea', cuerpo: `
    ${campo('Descripción', `<input class="entrada" name="desc" value="${esc(l.descripcion)}" ${l.libre ? '' : 'readonly'}>`)}
    <div class="rejilla dos-movil">${campo('Cantidad', `<input class="entrada num" name="cant" inputmode="numeric" value="${esc(l.cant)}">`)}${campo('Precio unitario', `<input class="entrada num" name="precio" inputmode="decimal" value="${esc(l.precioUnit)}">`)}</div>
    ${l.libre ? campo('Costo unitario (opcional)', `<input class="entrada num" name="costo" inputmode="decimal" value="${esc(l.costoUnit || '')}">`, 'Para que la ganancia sea real. Si no lo sabés, dejalo vacío.') : ''}
    ${campo('Personalización', `<textarea class="entrada" name="perso" rows="2">${esc(l.personalizacion || '')}</textarea>`)}`,
    pie: `<button class="btn prim" data-ok>Listo</button>`,
    alAbrir: (capa, cerrar) => capa.querySelector('[data-ok]').onclick = () => {
      const g = n => capa.querySelector(`[name=${n}]`);
      const cant = parseInt(g('cant').value, 10), pr = aNumero(g('precio').value);
      if (!(cant >= 1) || !(pr > 0) || !g('desc').value.trim()) return aviso('Revisá descripción, cantidad y precio.', 'error');
      Object.assign(l, { descripcion: g('desc').value.trim(), cant, precioUnit: pr, personalizacion: g('perso').value.trim() });
      if (l.libre) l.costoUnit = g('costo').value === '' ? '' : aNumero(g('costo').value);
      if (esNueva) B.lineas.push(l);
      cerrar(true); repintar();
    } });
  void c;
}

export default {
  id: 'nueva', titulo: S => S.arg ? 'Editar venta' : 'Registrar venta',
  cabecera: S => `<span class="solo-movil">${(cargarBorrador(S.arg), B.lineas.length) ? `<button class="btn chico" data-a="ven-paso" data-v="${B.paso === 1 ? 2 : 1}">${B.paso === 1 ? 'Continuar' : 'Productos'}</button>` : ''}</span>`,
  render(S) {
    cargarBorrador(S.arg);
    const movil = window.innerWidth <= 860;
    if (movil) {
      return `<div class="pasos"><i class="hecho"></i><i class="${B.paso === 2 ? 'hecho' : ''}"></i></div>` + (B.paso === 1
        ? catalogoHTML() + (B.lineas.length ? `<div style="position:sticky;bottom:calc(var(--alto-barra-movil) + 8px);margin-top:14px"><button class="btn prim ancho" style="min-height:50px;box-shadow:var(--sombra-capa)" data-a="ven-paso" data-v="2">${B.lineas.reduce((s, l) => s + l.cant, 0)} productos · <span class="num">${pesos(total())}</span> · Continuar</button></div>` : '')
        : detalleHTML());
    }
    return `<div class="venta-esc"><div>${catalogoHTML()}</div><div>${detalleHTML()}</div></div>`;
  },
  acciones: {
    'ven-buscar': el => { B.q = el.value; guardarBorrador(); const G = grupos(); const ids = new Set(buscarProductos(B.q, D().productos).map(p => p.id)); let L = B.cat ? G.filter(g => g.categoria === B.cat) : G; if (B.q) L = L.filter(g => g.vars.some(v => ids.has(v.id))); document.getElementById('ven-grid').innerHTML = gridHTML(L); },
    'ven-cat': el => { B.cat = el.dataset.v; repintar(); },
    'ven-elegir': el => { const g = grupos().find(x => x.k === el.dataset.k); if (B.editId && B.stockModo !== 'reserva') return aviso('Esta venta ya descontó stock: no se pueden agregar productos.', 'error'); if (g) elegirProducto(g); },
    'ven-libre': () => { if (B.editId && B.stockModo !== 'reserva') return aviso('Esta venta ya descontó stock: no se pueden agregar productos.', 'error'); editarLinea({ k: uid(), productoId: '', descripcion: '', variante: '', cant: 1, precioUnit: '', libre: true, personalizacion: '', costoUnit: '' }, true); },
    'ven-linea': el => { const l = linea(el.dataset.k); if (l) editarLinea(l); },
    'ven-quitar': el => { B.lineas = B.lineas.filter(l => l.k !== el.dataset.k); repintar(); },
    'ven-cant': el => { const l = linea(el.dataset.k); if (!l) return; l.cant = Math.max(1, l.cant + Number(el.dataset.d)); repintar(); },
    'ven-cant-in': el => { const l = linea(el.dataset.k), n = parseInt(el.value, 10); if (l && n >= 1) { l.cant = n; guardarBorrador(); actualizarTotales(); } },
    'ven-precio': el => { const l = linea(el.dataset.k), n = aNumero(el.value); if (l && n >= 0) { l.precioUnit = n; guardarBorrador(); actualizarTotales(); } },
    'ven-desc': el => { B.descValor = el.value; guardarBorrador(); actualizarTotales(); },
    'ven-dtipo': el => { B.descTipo = el.dataset.v; repintar(); },
    'ven-campo': el => { B[el.dataset.c] = el.value; guardarBorrador(); },
    'ven-notas': el => { B.notas = el.value; guardarBorrador(); },
    'ven-tel': el => { B.cliente.telefono = el.value; guardarBorrador(); },
    'ven-cliente': el => {
      B.cliente = { id: '', nombre: el.value, telefono: B.cliente.telefono }; guardarBorrador();
      const q = norm(el.value), dig = el.value.replace(/\D/g, ''), sug = document.getElementById('ven-sug');
      const L = q.length < 2 ? [] : D().clientes.filter(c => norm(c.nombre).includes(q) || (dig.length >= 4 && c.telefono.includes(dig))).slice(0, 8);
      sug.style.display = L.length ? 'block' : 'none';
      sug.innerHTML = `<ul class="lista">${L.map(c => `<li><button class="renglon" style="min-height:44px" data-a="ven-cli-sel" data-id="${esc(c.id)}"><span class="prin"><b>${esc(c.nombre)}</b><span>${esc(c.telefono || 'sin teléfono')}</span></span></button></li>`).join('')}</ul>`;
    },
    'ven-cli-sel': el => { const c = D().clientes.find(x => x.id === el.dataset.id); B.cliente = { id: c.id, nombre: c.nombre, telefono: c.telefono }; repintar(); },
    'ven-ptipo': el => { B.pago.tipo = el.dataset.v; repintar(); },
    'ven-pmonto': el => { B.pago.monto = el.value; guardarBorrador(); actualizarTotales(); },
    'ven-pmedio': el => { B.pago.medio = el.value; guardarBorrador(); },
    'ven-ptodo': () => { B.pago.monto = String(total()); B.pago.tipo = 'Pago'; repintar(); },
    'ven-paso': el => { B.paso = Number(el.dataset.v); repintar(); window.scrollTo(0, 0); },
    'ven-vaciar': async () => { if (await confirmar({ titulo: 'Vaciar la venta', texto: 'Se borra lo cargado en esta venta.', si: 'Vaciar', peligro: true })) { descartarBorrador(); cargarBorrador(); pintar(); } },
    'ven-cancelar-edicion': () => { const id = B.editId; B = null; ir('pedidos'); import('./pedidos.js').then(m => m.abrirVenta(id)); },
    'ven-confirmar': async el => {
      const err = m => { document.getElementById('ven-err').textContent = m; aviso(m, 'error'); };
      if (!B.lineas.length) return err('Agregá al menos un producto.');
      if (B.lineas.some(l => !(l.precioUnit > 0))) return err('Hay productos sin precio.');
      if (!B.cliente.nombre.trim()) return err('Falta el cliente.');
      const tot = total(), pago = B.pago.tipo === 'Nada' ? 0 : aNumero(B.pago.monto) || 0;
      if (tot <= 0) return err('El total tiene que ser mayor que cero.');
      if (pago > tot + 0.009) return err('Lo cobrado supera el total.');
      const items = B.lineas.map(l => ({ productoId: l.productoId, descripcion: l.descripcion, variante: l.variante, cant: l.cant, precioUnit: l.precioUnit, personalizacion: l.personalizacion, costoUnit: l.libre ? l.costoUnit : undefined }));
      const cli = B.cliente.id ? { clienteId: B.cliente.id } : { cliente: { nombre: B.cliente.nombre.trim(), telefono: B.cliente.telefono } };
      const comun = Object.assign({ canal: B.canal, vendedor: B.vendedor, responsable: B.responsable, fechaEntrega: B.fechaEntrega, notas: B.notas, descuento: descuento() }, cli);
      if (B.editId) {
        const r = await accion('editarVenta', Object.assign({ id: B.editId, version: B.version, items }, comun), { boton: el, ok: 'Cambios guardados', sinPintar: true });
        const id = B.editId; B = null; ir('pedidos'); import('./pedidos.js').then(m => m.abrirVenta(id)); void r; return;
      }
      const r = await accion('crearVenta', Object.assign({ items, pagos: pago ? [{ monto: pago, medio: B.pago.medio, tipo: B.pago.tipo === 'Pago' && pago >= tot - 0.009 ? 'Pago' : B.pago.tipo }] : [] }, comun), { boton: el, etiqueta: 'La venta', sinPintar: true });
      descartarBorrador();
      if (r && r.pendiente) { ir('pedidos'); return; }
      aviso('Venta ' + r.id + ' registrada');
      ir('pedidos'); setTimeout(() => import('./pedidos.js').then(m => m.abrirVenta(r.id, { recien: true })), 60);
    }
  }
};
function actualizarTotales() {
  const t = document.getElementById('ven-total'); if (t) t.textContent = pesos(total());
  const s = document.getElementById('ven-saldo'); if (s) s.innerHTML = '<b>' + pesos(Math.max(0, total() - (B.pago.tipo === 'Nada' ? 0 : aNumero(B.pago.monto) || 0))) + '</b>';
  const b = document.querySelector('[data-a=ven-confirmar] .num'); if (b) b.textContent = pesos(total());
}
void money;
