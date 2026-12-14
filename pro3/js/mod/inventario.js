/* Inventario · vista visual agrupada (con fotos y variantes) o tabla administrativa.
   Toda modificación de stock genera un movimiento auditable. */
import { esc, ic, pesos, money, norm, fecha, fotoURL, descargarCSV, hoyISO, aNumero } from '../util.js';
import { D, producto, nombreProd, bajoStock, buscarProductos } from '../datos.js';
import { S, accion, pintar } from '../app.js';
import { abrirCapa, aviso, confirmar, campo, opciones, conBoton } from '../ui.js';
import { leer } from '../api.js';

const V = () => S.vista.inv || (S.vista.inv = { modo: 'visual', q: '', cat: '', abiertos: {} });
function lista(S) {
  const v = V(), f = S.q.f || '';
  let L = D().productos.filter(p => p.tipo !== 'kit' && (f === 'inactivos' ? !p.activo : p.activo));   // los kits están en Catálogo › Kits y combos
  if (v.cat) L = L.filter(p => p.categoria === v.cat);
  if (f === 'reponer') L = L.filter(bajoStock);
  if (f === 'sin-stock') L = L.filter(p => p.tipo !== 'kit' && p.disponible <= 0);
  if (v.q) L = buscarProductos(v.q, L);
  return L.sort((a, b) => (a.categoria + a.nombre + a.variante).localeCompare(b.categoria + b.nombre + b.variante, 'es'));
}
function estadoStock(p) {
  if (p.tipo === 'kit') return `<span class="etq ${p.disponible > 0 ? 'ok' : 'aviso'}">${p.disponible > 0 ? 'Se arman ' + p.disponible : 'Faltan componentes'}</span>`;
  if (p.disponible <= 0) return '<span class="etq error">Sin stock</span>';
  if (p.stockMin && p.disponible <= p.stockMin) return '<span class="etq aviso">Reponer</span>';
  return '<span class="etq ok">OK</span>';
}

const mod = {
  id: 'inventario', titulo: 'Inventario',
  cabecera: () => `<div class="segmento solo-escritorio"><button data-a="inv-modo" data-v="visual" aria-pressed="${V().modo === 'visual'}">${ic('cuadricula', 'ch')} Visual</button><button data-a="inv-modo" data-v="tabla" aria-pressed="${V().modo === 'tabla'}">${ic('tabla', 'ch')} Tabla</button></div>
    <button class="btn prim" data-a="inv-nuevo">${ic('sumar')} Producto</button>`,
  render(S) {
    const v = V(), f = S.q.f || '', P = D().productos.filter(p => p.activo && p.tipo !== 'kit');
    const cats = Array.from(new Set(P.map(p => p.categoria))).sort();
    const valor = P.reduce((s, p) => s + (p.valor || 0), 0), reponer = P.filter(bajoStock).length, sinCosto = P.filter(p => p.tipo !== 'kit' && !p.costo).length;
    const L = lista(S);
    const cab = `<div class="panel" style="margin-bottom:14px"><div class="cuerpo"><div class="cifras">
      <div class="cifra"><div class="e">Valor del inventario (a costo)</div><div class="v">${money(valor)}</div>${sinCosto ? `<div class="d">${sinCosto} productos sin costo no suman</div>` : ''}</div>
      <div class="cifra"><div class="e">Productos activos</div><div class="v num">${P.length}</div></div>
      <div class="cifra"><div class="e">Para reponer</div><div class="v num" style="${reponer ? 'color:var(--aviso)' : ''}">${reponer}</div></div>
      <div class="cifra"><div class="e">Unidades reservadas</div><div class="v num">${P.reduce((s, p) => s + (p.reservado || 0), 0)}</div></div></div></div></div>
      <div class="desliza" style="margin-bottom:10px">${[['', 'Todos'], ['reponer', 'Para reponer'], ['sin-stock', 'Sin stock'], ['inactivos', 'Dados de baja']].map(([k, t]) => `<button class="chip" aria-pressed="${f === k}" data-ir="inventario" ${k ? `data-q='{"f":"${k}"}'` : ''}>${t}</button>`).join('')}</div>
      <div class="acciones" style="margin-bottom:12px"><div class="buscador">${ic('buscar')}<input class="entrada" type="search" placeholder="Buscar por nombre, código, color o categoría" value="${esc(v.q)}" data-in="inv-q"></div>
      <select class="entrada" style="width:auto" data-cambio="inv-cat" aria-label="Categoría"><option value="">Todas las categorías</option>${opciones(cats, v.cat)}</select>
      <button class="btn" data-a="inv-movs">${ic('historial')} Movimientos</button><button class="btn-ic" data-a="inv-csv" aria-label="Exportar a Excel">${ic('descargar')}</button></div>`;
    if (!L.length) return cab + `<div class="panel"><div class="vacio">${ic('inventario')}<div>No hay productos con este filtro.</div></div></div>`;
    if (v.modo === 'tabla' && window.innerWidth > 860) return cab + `<div class="panel tabla-env"><table class="tabla"><thead><tr><th>Código</th><th>Producto</th><th>Variante</th><th>Categoría</th><th class="num">Físico</th><th class="num">Reservado</th><th class="num">Disponible</th><th class="num">Mínimo</th><th class="num">Costo</th><th class="num">Precio</th><th class="num">Valor</th><th>Estado</th></tr></thead>
      <tbody>${L.map(p => `<tr class="clic" data-a="inv-abrir" data-id="${esc(p.id)}"><td>${esc(p.sku || p.id)}</td><td>${esc(p.nombre)}</td><td>${esc(p.variante)}</td><td>${esc(p.categoria)}</td>
        <td class="num">${p.tipo === 'kit' ? '—' : p.fisico}</td><td class="num">${p.tipo === 'kit' ? '—' : p.reservado || ''}</td><td class="num"><b>${p.disponible}</b></td><td class="num">${p.stockMin || ''}</td>
        <td class="num">${p.tipo === 'kit' ? (p.costoCalculado != null ? pesos(p.costoCalculado) : '—') : p.costo ? pesos(p.costo) : '<span class="ter">—</span>'}</td><td class="num">${p.precio ? pesos(p.precio) : '—'}</td><td class="num">${p.valor ? pesos(p.valor) : ''}</td><td>${estadoStock(p)}</td></tr>`).join('')}</tbody></table></div>`;
    // vista visual: agrupada por producto, variantes desplegables
    const G = new Map();
    L.forEach(p => { const k = p.tipo === 'kit' ? p.id : norm(p.nombre + '|' + p.categoria); if (!G.has(k)) G.set(k, []); G.get(k).push(p); });
    return cab + `<div class="panel"><ul class="lista">${Array.from(G.entries()).map(([k, vs]) => {
      const p0 = vs[0], f = fotoURL(vs.map(x => x.fotos).find(Boolean), 120), tot = vs.reduce((s, x) => s + x.disponible, 0), abierto = v.abiertos[k] || vs.length === 1;
      const varios = vs.length > 1;
      return `<li><button class="renglon" data-a="${varios ? 'inv-tog' : 'inv-abrir'}" data-k="${esc(k)}" data-id="${esc(p0.id)}">
        <span class="foto">${f ? `<img loading="lazy" src="${esc(f)}" alt="">` : ic('foto')}</span>
        <span class="prin"><b>${esc(p0.nombre)}</b><span>${esc(p0.categoria)}${varios ? ' · ' + vs.length + ' variantes' : p0.variante ? ' · ' + esc(p0.variante) : ''}${p0.precio ? ' · ' + pesos(p0.precio) : ''}</span></span>
        <span class="der"><div class="num" style="font-size:17px">${tot}</div><div class="mini ter">disponible</div></span>${varios ? ic(abierto ? 'abajo' : 'derecha', 'ch') : estadoStock(p0)}</button>
        ${varios && abierto ? `<ul class="lista" style="background:var(--sup2)">${vs.map(x => `<li><button class="renglon" style="padding-left:74px;min-height:46px" data-a="inv-abrir" data-id="${esc(x.id)}"><span class="prin"><b>${esc(x.variante || '(sin variante)')}</b><span>Físico ${x.fisico} · reservado ${x.reservado || 0}${x.stockMin ? ' · mínimo ' + x.stockMin : ''}</span></span><span class="der num">${x.disponible}</span>${estadoStock(x)}</button></li>`).join('')}</ul>` : ''}</li>`;
    }).join('')}</ul></div>`;
  },
  acciones: {
    'inv-modo': el => { V().modo = el.dataset.v; pintar(); },
    'inv-q': el => { V().q = el.value; clearTimeout(V()._t); V()._t = setTimeout(() => { const p = el.selectionStart; pintar(); const n = document.querySelector('[data-in=inv-q]'); if (n) { n.focus(); n.setSelectionRange(p, p); } }, 250); },
    'inv-cat': el => { V().cat = el.value; pintar(); },
    'inv-tog': el => { const v = V(); v.abiertos[el.dataset.k] = !v.abiertos[el.dataset.k]; pintar(); },
    'inv-abrir': el => abrirProducto(el.dataset.id),
    'inv-nuevo': () => formProducto(null, 'simple'),
    'inv-csv': () => descargarCSV('Inventario ' + hoyISO(), ['Código', 'Producto', 'Variante', 'Categoría', 'Tipo', 'Físico', 'Reservado', 'Disponible', 'Mínimo', 'Costo', 'Precio', 'Valor'],
      lista(S).map(p => [p.sku || p.id, p.nombre, p.variante, p.categoria, p.tipo, p.fisico, p.reservado, p.disponible, p.stockMin, p.tipo === 'kit' ? p.costoCalculado : p.costo, p.precio, p.valor])),
    'inv-movs': () => movimientos(null)
  }
};

/* ---------- ficha del producto ---------- */
let ficha = null;
export function abrirProducto(id) {
  const p = producto(id); if (!p) return aviso('Producto no encontrado.', 'error');
  if (ficha) ficha.cerrar(true);
  ficha = abrirCapa({ titulo: nombreProd(p), lado: true, cuerpo: fichaHTML(p), pie: pieFicha(p), alCerrar: () => { ficha = null; } });
}
function refrescar(id) { if (ficha) { const p = producto(id); ficha.actualizar(fichaHTML(p)); ficha.pie(pieFicha(p)); } }
function fichaHTML(p) {
  const fotos = String(p.fotos || '').split(',').map(x => x.trim()).filter(Boolean);
  const r = p.personalizacion;
  return `<div style="display:flex;gap:8px;margin-bottom:14px;overflow-x:auto">${fotos.length ? fotos.map(f => `<span class="foto" style="width:110px;height:110px;position:relative"><img src="${esc(fotoURL(f, 300))}" alt=""><button class="btn-ic" style="position:absolute;top:2px;right:2px;background:var(--sup);width:28px;height:28px" data-a="inv-quitar-foto" data-id="${esc(p.id)}" data-f="${esc(f)}" aria-label="Quitar foto">${ic('cerrar', 'ch')}</button></span>`).join('') : ''}
    ${fotos.length < 3 ? `<label class="foto" style="width:110px;height:110px;cursor:pointer;flex-direction:column;gap:4px;font-size:12px">${ic('foto')}Agregar foto<input type="file" accept="image/*" hidden data-cambio="inv-foto" data-id="${esc(p.id)}"></label>` : ''}</div>
  <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px">${estadoStock(p)}<span class="etq sin">${esc(p.categoria)}</span>${p.enCatalogo ? '<span class="etq cobre sin">En catálogo</span>' : ''}${!p.activo ? '<span class="etq error sin">Dado de baja</span>' : ''}</div>
  ${p.tipo === 'kit' ? `<div class="cifras" style="margin-bottom:14px"><div class="cifra"><div class="e">Se pueden armar</div><div class="v num">${p.disponible}</div></div><div class="cifra"><div class="e">Costo (componentes)</div><div class="v">${p.costoCalculado != null ? money(p.costoCalculado) : '<span class="ter">incompleto</span>'}</div></div><div class="cifra"><div class="e">Precio</div><div class="v">${money(p.precio)}</div></div></div>
    <h3 style="margin:0 0 6px">Componentes</h3><ul class="lista" style="margin-bottom:12px">${(p.componentes || []).map(c => { const q = producto(c.productoId); return `<li style="padding:7px 0;display:flex;justify-content:space-between"><span>${c.cant} × ${esc(nombreProd(q) || c.productoId)}</span><span class="sec chico">disponible ${q ? q.disponible : '—'}</span></li>`; }).join('')}</ul>`
  : `<div class="cifras" style="margin-bottom:14px">
      <div class="cifra"><div class="e">Físico</div><div class="v num">${p.fisico}</div></div><div class="cifra"><div class="e">Reservado</div><div class="v num">${p.reservado || 0}</div></div>
      <div class="cifra"><div class="e">Disponible</div><div class="v num">${p.disponible}</div><div class="d">mínimo ${p.stockMin || 0}</div></div>
      <div class="cifra"><div class="e">Costo</div><div class="v">${p.costo ? money(p.costo) : '<span class="ter">sin cargar</span>'}</div></div><div class="cifra"><div class="e">Precio</div><div class="v">${p.precio ? money(p.precio) : '—'}</div></div>
      <div class="cifra"><div class="e">Valor</div><div class="v">${money(p.valor || 0)}</div></div></div>`}
  <div class="chico sec" style="margin-bottom:10px">Código: ${esc(p.sku || '—')} · ID ${esc(p.id)} · ${esc(p.unidad)}</div>
  ${p.descripcion ? `<p style="white-space:pre-wrap">${esc(p.descripcion)}</p>` : ''}
  ${r && r.grabable ? `<div class="banda info">${ic('editar')}<div><b>Personalización:</b> ${r.zonas.length ? 'se graba en ' + esc(r.zonas.join(', ')) : 'grabable'}${r.maxCaracteres ? ' · hasta ' + r.maxCaracteres + ' caracteres' : ''}${r.notas ? ' · ' + esc(r.notas) : ''}</div></div>` : ''}
  <div style="display:grid;gap:8px;margin-top:8px">
    ${p.tipo !== 'kit' ? `<button class="btn" style="justify-content:flex-start" data-a="inv-ingreso" data-id="${esc(p.id)}">${ic('camion')} Registrar ingreso de mercadería</button>
    <button class="btn" style="justify-content:flex-start" data-a="inv-ajustar" data-id="${esc(p.id)}">${ic('ajuste')} Ajustar stock</button>` : ''}
    <button class="btn" style="justify-content:flex-start" data-a="inv-desecho" data-id="${esc(p.id)}">${ic('basura')} Registrar desecho</button>
    ${!D().ml.conectado ? `<button class="btn" style="justify-content:flex-start" data-a="inv-vml" data-id="${esc(p.id)}">${ic('ml')} Vendí en Mercado Libre (registro manual)</button>` : ''}
    <button class="btn" style="justify-content:flex-start" data-a="inv-mov-prod" data-id="${esc(p.id)}">${ic('historial')} Consultar movimientos</button>
  </div>`;
}
function pieFicha(p) { return `<button class="btn prim" data-a="inv-editar" data-id="${esc(p.id)}">${ic('editar')} Editar producto</button>`; }

const accFicha = {
  'inv-editar': el => formProducto(producto(el.dataset.id)),
  'inv-mov-prod': el => movimientos(el.dataset.id),
  'inv-ajustar': el => {
    const p = producto(el.dataset.id);
    const c = abrirCapa({ titulo: 'Ajustar stock · ' + nombreProd(p), cuerpo: `<div class="segmento" style="margin-bottom:12px"><button data-m="conteo" aria-pressed="true">Conté y hay…</button><button data-m="dif" aria-pressed="false">Sumar o restar</button></div>
      <p class="sec chico" style="margin-top:0">Stock físico actual: <b class="num">${p.fisico}</b></p>
      ${campo('Cantidad', '<input class="entrada num" name="cant" inputmode="decimal" autofocus>', 'En "Conté y hay" escribí lo que contaste. En "Sumar o restar" usá − para restar (por ejemplo −2).')}
      ${campo('Motivo', '<input class="entrada" name="motivo" placeholder="Conteo mensual, error de carga…">')}`, pie: '<button class="btn prim" data-ok>Guardar ajuste</button>',
      alAbrir: (capa, cerrar) => { let modo = 'conteo';
        capa.addEventListener('click', async ev => {
          const m = ev.target.closest('[data-m]'); if (m) { modo = m.dataset.m; capa.querySelectorAll('[data-m]').forEach(b => b.setAttribute('aria-pressed', b === m)); return; }
          const ok = ev.target.closest('[data-ok]'); if (!ok) return;
          const cant = String(aNumero(capa.querySelector('[name=cant]').value)), motivo = capa.querySelector('[name=motivo]').value.trim();
          if (cant === '' || isNaN(Number(cant))) return aviso('Escribí la cantidad.', 'error');
          if (!motivo) return aviso('Escribí el motivo.', 'error');
          await accion('ajustarStock', { productoId: p.id, modo, cantidad: Number(cant), motivo }, { boton: ok, ok: 'Stock ajustado' }); cerrar(true); refrescar(p.id);
        }); } });
    void c;
  },
  'inv-desecho': el => {
    const p = producto(el.dataset.id);
    const c = abrirCapa({ titulo: 'Registrar desecho · ' + nombreProd(p), cuerpo: `${campo('Cantidad', '<input class="entrada num" name="cant" inputmode="numeric" value="1" autofocus>')}
      <div class="campo"><span class="et">Motivo</span><div class="chips">${['Error de grabado', 'Vino fallado', 'Se rompió', 'Muestra'].map(x => `<button class="chip" data-mot="${x}" aria-pressed="false">${x}</button>`).join('')}</div></div>
      ${campo('Detalle (opcional)', '<input class="entrada" name="det">')}`, pie: '<button class="btn prim peligro" data-ok>Registrar desecho</button>',
      alAbrir: (capa, cerrar) => { let mot = '';
        capa.addEventListener('click', async ev => {
          const m = ev.target.closest('[data-mot]'); if (m) { mot = m.dataset.mot; capa.querySelectorAll('[data-mot]').forEach(b => b.setAttribute('aria-pressed', b === m)); return; }
          const ok = ev.target.closest('[data-ok]'); if (!ok) return;
          const cant = Number(capa.querySelector('[name=cant]').value), det = capa.querySelector('[name=det]').value.trim();
          if (!(cant > 0)) return aviso('Revisá la cantidad.', 'error');
          if (!mot && !det) return aviso('Elegí o escribí el motivo.', 'error');
          await accion('desecho', { productoId: p.id, cantidad: cant, motivo: [mot, det].filter(Boolean).join(': ') }, { boton: ok, ok: 'Desecho registrado' }); cerrar(true); refrescar(p.id);
        }); } });
    void c;
  },
  'inv-vml': async el => {
    const p = producto(el.dataset.id);
    const n = await confirmar({ titulo: 'Venta en Mercado Libre · ' + nombreProd(p), texto: 'Solo para cuando la conexión con Mercado Libre no está activa: descuenta las unidades del stock como un ajuste auditado. El dinero se ve en Mercado Libre, no acá.',
      extra: campo('Unidades vendidas', '<input class="entrada num" name="n" inputmode="numeric" value="1">') + '<span class="err"></span>', si: 'Descontar',
      validar: c => !(parseInt(c.querySelector('[name=n]').value, 10) >= 1) ? 'Poné cuántas vendiste.' : '', devolver: c => parseInt(c.querySelector('[name=n]').value, 10) });
    if (!n) return;
    const comps = p.tipo === 'kit' ? p.componentes.map(c => ({ id: c.productoId, cant: c.cant * n })) : [{ id: p.id, cant: n }];
    for (const c of comps) await accion('ajustarStock', { productoId: c.id, modo: 'dif', cantidad: -c.cant, motivo: 'Venta en Mercado Libre registrada a mano' + (p.tipo === 'kit' ? ' (kit ' + p.nombre + ')' : '') }, { boton: el, sinPintar: true });
    aviso('Mercado Libre: bajaron ' + n + ' de ' + nombreProd(p)); pintar(); refrescar(p.id);
  },
  'inv-ingreso': el => {
    const p = producto(el.dataset.id), prov = D().proveedores;
    const c = abrirCapa({ titulo: 'Ingreso de mercadería · ' + nombreProd(p), cuerpo: `<div class="rejilla dos-movil">${campo('Cantidad', '<input class="entrada num" name="cant" inputmode="decimal" autofocus>')}${campo('Costo unitario', `<input class="entrada num" name="costo" inputmode="decimal" value="${p.costo || ''}">`, 'Actualiza el costo del producto.')}</div>
      ${campo('Proveedor', `<select class="entrada" name="prov"><option value="">Sin indicar</option>${prov.map(x => `<option value="${esc(x.id)}">${esc(x.nombre)}</option>`).join('')}</select>`)}
      ${campo('Factura o referencia (opcional)', '<input class="entrada" name="ref">')}
      <p class="mini ter">Se registra como una compra recibida. Para compras con varios productos o que todavía no llegaron, usá Compras y proveedores.</p>`,
      pie: '<button class="btn prim" data-ok>Registrar ingreso</button>',
      alAbrir: (capa, cerrar) => capa.querySelector('[data-ok]').onclick = async ev => {
        const g = n => capa.querySelector(`[name=${n}]`).value.trim();
        const cant = aNumero(g('cant')), costo = aNumero(g('costo'));
        if (!(cant > 0)) return aviso('Escribí la cantidad.', 'error');
        if (g('costo') === '' || costo < 0) return aviso('Escribí el costo unitario.', 'error');
        await accion('guardarCompra', { proveedorId: g('prov'), referencia: g('ref'), items: [{ productoId: p.id, cant, costoUnit: costo }], recibirTodo: true }, { boton: ev.target, ok: 'Ingreso registrado' });
        cerrar(true); refrescar(p.id);
      } });
    void c;
  },
  'inv-foto': async el => {
    const file = el.files[0]; if (!file) return;
    let fuente = file;
    if (await confirmar({ titulo: 'Foto profesional', texto: '¿Querés que la app quite el fondo, corrija la luz y centre el producto sobre fondo blanco? La primera vez descarga el recortador (puede tardar).', si: 'Sí, mejorarla', no: 'Usarla como está' })) {
      try { aviso('Mejorando la foto…'); const m = await import('../../foto-pro.js'); const r = await m.fotoProfesional(file, () => {}); fuente = r.pro || r.simple || file; }
      catch (e) { aviso('No se pudo mejorar; se usa la foto original.', 'error'); }
    }
    const datos = await reducirImagen(fuente, 1400);
    await accion('subirFoto', { productoId: el.dataset.id, imagen: datos }, { ok: 'Foto agregada' });
    refrescar(el.dataset.id);
  },
  'inv-quitar-foto': async el => {
    if (!(await confirmar({ titulo: 'Quitar foto', texto: 'La foto deja de mostrarse en la app y en el catálogo.', si: 'Quitar', peligro: true }))) return;
    await accion('quitarFoto', { productoId: el.dataset.id, fotoId: el.dataset.f }, { ok: 'Foto quitada' }); refrescar(el.dataset.id);
  }
};
function reducirImagen(file, lado) {
  return new Promise((res, rej) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => { const k = Math.min(1, lado / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); res(c.toDataURL('image/jpeg', .85)); };
    img.onerror = () => rej(new Error('No se pudo leer la imagen.')); img.src = url;
  });
}

async function movimientos(productoId) {
  const p = productoId && producto(productoId);
  const c = abrirCapa({ titulo: p ? 'Movimientos · ' + nombreProd(p) : 'Movimientos de stock', ancha: true, cuerpo: '<div class="vacio">Cargando…</div>' });
  try {
    const M = await leer('movimientos', { productoId, limite: 500 });
    c.actualizar(M.length ? `<div class="tabla-env"><table class="tabla"><thead><tr><th>Fecha</th>${p ? '' : '<th>Producto</th>'}<th>Tipo</th><th class="num">Cantidad</th><th>Detalle</th><th>Usuario</th><th></th></tr></thead><tbody>${M.map(m => `<tr>
      <td>${fecha(m.fecha, true)}</td>${p ? '' : `<td>${esc(nombreProd(producto(m.productoId)) || m.productoId)}</td>`}<td>${esc(m.tipo)}</td><td class="num" style="color:${m.cant < 0 ? 'var(--error)' : 'var(--ok)'}">${m.cant > 0 ? '+' : ''}${m.cant}</td>
      <td class="chico">${esc(m.nota)}${m.ref ? ` <span class="ter">(${esc(m.ref)})</span>` : ''}</td><td class="chico">${esc(m.usuario)}</td>
      <td>${['Ajuste', 'Desecho', 'Ingreso', 'Saldo inicial'].includes(m.tipo) && !/^MIG/.test(m.id) ? `<button class="btn chico fant" data-a="inv-anular-mov" data-id="${esc(m.id)}">Anular</button>` : ''}</td></tr>`).join('')}</tbody></table></div><p class="mini ter">Se muestran los últimos 500 movimientos. Nada se borra: para corregir se anula con un movimiento inverso.</p>` : '<div class="vacio">Sin movimientos.</div>');
  } catch (e) { c.actualizar(`<div class="banda error">${ic('alerta')}<div>${esc(e.message)}</div></div>`); }
}
accFicha['inv-anular-mov'] = async el => {
  const m = await confirmar({ titulo: 'Anular movimiento', texto: 'Se crea un movimiento inverso. El original queda registrado.', extra: campo('Motivo', '<input class="entrada" name="m">') + '<span class="err"></span>', si: 'Anular', peligro: true,
    validar: c => c.querySelector('[name=m]').value.trim().length < 3 ? 'Escribí el motivo.' : '', devolver: c => c.querySelector('[name=m]').value.trim() });
  if (!m) return;
  await accion('anularMovimiento', { id: el.dataset.id, motivo: m }, { ok: 'Movimiento anulado', boton: el });
  el.closest('tr').style.opacity = .5; el.remove();
};

/* ---------- alta / edición de producto ---------- */
/* tipoNuevo: 'simple' (desde Inventario) o 'kit' (desde Catálogo › Kits y combos). Al editar se usa el tipo del producto. */
export function formProducto(p, tipoNuevo) {
  const P = D().productos, cats = Array.from(new Set(P.map(x => x.categoria))).sort();
  const r = (p && p.personalizacion) || { grabable: false, zonas: [], maxCaracteres: '', notas: '' };
  let comps = p && p.componentes ? p.componentes.map(x => Object.assign({}, x)) : [];
  let tipo = p ? p.tipo : (tipoNuevo || 'simple');
  const simples = P.filter(x => x.activo && x.tipo !== 'kit');
  const compHTML = () => `${comps.map((c, i) => `<div class="acciones" style="margin-bottom:6px"><select class="entrada" style="flex:1" data-ci="${i}" data-cp>${simples.map(x => `<option value="${esc(x.id)}" ${x.id === c.productoId ? 'selected' : ''}>${esc(nombreProd(x))}</option>`).join('')}</select><input class="entrada num" style="width:80px" data-ci="${i}" data-cc value="${esc(c.cant)}" inputmode="decimal"><button class="btn-ic" data-cq="${i}" aria-label="Quitar">${ic('cerrar', 'ch')}</button></div>`).join('')}<button class="btn chico" data-cmas>${ic('sumar', 'ch')} Componente</button>`;
  const cuerpo = () => `
    ${!p && !tipoNuevo ? `<div class="segmento" style="margin-bottom:14px"><button data-tipo="simple" aria-pressed="${tipo === 'simple'}">Producto</button><button data-tipo="kit" aria-pressed="${tipo === 'kit'}">Kit (combo)</button></div>` : ''}
    <div class="rejilla">${campo('Nombre', `<input class="entrada" name="nombre" value="${esc(p ? p.nombre : '')}" autofocus>`)}${campo('Variante / color', `<input class="entrada" name="variante" value="${esc(p ? p.variante : '')}" placeholder="Negro, Blanco, 1 L…">`)}
    ${campo('Categoría', `<input class="entrada" name="categoria" list="inv-cats" value="${esc(p ? p.categoria : '')}"><datalist id="inv-cats">${cats.map(c => `<option value="${esc(c)}">`).join('')}</datalist>`)}${campo('Código interno (SKU)', `<input class="entrada" name="sku" value="${esc(p ? p.sku : '')}">`)}</div>
    <div class="rejilla" style="--cols:3">${tipo !== 'kit' ? campo('Costo unitario', `<input class="entrada num" name="costo" inputmode="decimal" value="${esc(p ? p.costo || '' : '')}">`) : ''}${campo('Precio de venta', `<input class="entrada num" name="precio" inputmode="decimal" value="${esc(p ? p.precio || '' : '')}">`)}${tipo !== 'kit' ? campo('Stock mínimo', `<input class="entrada num" name="stockMin" inputmode="numeric" value="${esc(p ? p.stockMin || '' : '')}">`) : ''}</div>
    ${!p && tipo !== 'kit' ? campo('Stock inicial', '<input class="entrada num" name="stockInicial" inputmode="decimal" placeholder="0">', 'Queda registrado como movimiento "Saldo inicial".') : ''}
    ${tipo === 'kit' ? `<div class="campo"><span class="et">Componentes</span><div id="inv-comps">${compHTML()}</div><span class="ayuda">Al vender el kit se reservan y descuentan estos productos.</span></div>` : ''}
    ${campo('Descripción (catálogo)', `<textarea class="entrada" name="descripcion" rows="2">${esc(p ? p.descripcion : '')}</textarea>`)}
    <label style="display:flex;gap:8px;align-items:center;margin-bottom:12px"><input type="checkbox" name="enCatalogo" ${p && p.enCatalogo ? 'checked' : ''}> Mostrar en el catálogo público</label>
    <details ${r.grabable ? 'open' : ''} style="margin-bottom:12px"><summary style="cursor:pointer;font-weight:500">Reglas de personalización</summary><div style="padding-top:10px">
      <label style="display:flex;gap:8px;align-items:center;margin-bottom:10px"><input type="checkbox" name="grabable" ${r.grabable ? 'checked' : ''}> Este producto se personaliza</label>
      ${campo('Dónde se graba', `<input class="entrada" name="zonas" value="${esc((r.zonas || []).join(', '))}" placeholder="Frente, tapa, base">`, 'Separadas por coma. Solo lo que realmente se puede grabar en este producto.')}
      <div class="rejilla">${campo('Máximo de caracteres', `<input class="entrada num" name="maxCaracteres" inputmode="numeric" value="${esc(r.maxCaracteres || '')}">`)}${campo('Notas', `<input class="entrada" name="notasP" value="${esc(r.notas || '')}">`)}</div></div></details>
    ${p ? `<label style="display:flex;gap:8px;align-items:center"><input type="checkbox" name="activo" ${p.activo ? 'checked' : ''}> Producto activo (desmarcá para darlo de baja sin perder su historia)</label>` : ''}`;
  const c = abrirCapa({ titulo: p ? 'Editar producto' : 'Nuevo producto', ancha: true, cuerpo: cuerpo(), pie: `<button class="btn prim" data-ok>${p ? 'Guardar cambios' : 'Crear producto'}</button>`,
    sucio: capa => !!capa.querySelector('[name=nombre]').value && !capa.dataset.guardado,
    alAbrir: (capa, cerrar) => {
      const leerComps = () => capa.querySelectorAll('[data-cp]').forEach(s => { const i = Number(s.dataset.ci); comps[i].productoId = s.value; comps[i].cant = Number(capa.querySelector(`[data-cc][data-ci="${i}"]`).value) || 1; });
      capa.addEventListener('click', async ev => {
        const t = ev.target.closest('[data-tipo]'); if (t) { tipo = t.dataset.tipo; capa.querySelector('.cuerpo').innerHTML = cuerpo(); return; }
        if (ev.target.closest('[data-cmas]')) { leerComps(); comps.push({ productoId: simples[0] && simples[0].id, cant: 1 }); capa.querySelector('#inv-comps').innerHTML = compHTML(); return; }
        const q = ev.target.closest('[data-cq]'); if (q) { leerComps(); comps.splice(Number(q.dataset.cq), 1); capa.querySelector('#inv-comps').innerHTML = compHTML(); return; }
        const ok = ev.target.closest('[data-ok]'); if (!ok) return;
        if (tipo === 'kit') leerComps();
        const g = n => { const e = capa.querySelector(`[name=${n}]`); return e ? (e.type === 'checkbox' ? e.checked : e.value.trim()) : undefined; };
        if (!g('nombre')) return aviso('Falta el nombre.', 'error');
        if (tipo === 'kit' && !comps.length) return aviso('Agregá los componentes del kit.', 'error');
        const n = x => x === '' || x == null ? '' : aNumero(x);
        const datos = { id: p ? p.id : '', tipo, nombre: g('nombre'), variante: g('variante'), categoria: g('categoria'), sku: g('sku'), costo: n(g('costo')), precio: n(g('precio')), stockMin: n(g('stockMin')),
          stockInicial: n(g('stockInicial')), descripcion: g('descripcion'), enCatalogo: g('enCatalogo'), activo: p ? g('activo') : true, fotos: p ? p.fotos : '',
          personalizacion: { grabable: g('grabable'), zonas: String(g('zonas') || '').split(',').map(x => x.trim()).filter(Boolean), maxCaracteres: n(g('maxCaracteres')) || 0, notas: g('notasP') },
          componentes: tipo === 'kit' ? comps : undefined };
        if (p && p.costo && datos.costo !== '' && datos.costo !== p.costo && !(await confirmar({ titulo: 'Cambiar el costo', texto: `El costo pasa de ${pesos(p.costo)} a ${pesos(datos.costo)}. Las ventas ya registradas conservan su costo; solo afecta a las nuevas.`, si: 'Cambiar costo' }))) return;
        const r = await accion('guardarProducto', datos, { boton: ok, ok: p ? 'Producto actualizado' : 'Producto creado' });
        capa.dataset.guardado = '1'; cerrar(true); abrirProducto(r.id || (p && p.id));
      });
    } });
  void c;
}
Object.assign(mod.acciones, accFicha);
export default mod;
