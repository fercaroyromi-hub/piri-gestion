/* Compras y proveedores · compras con estado de recepción, reposiciones pendientes, proveedores y gastos */
import { esc, ic, pesos, money, fecha, hoyISO, descargarCSV, aNumero } from '../util.js';
import { D, producto, nombreProd, bajoStock } from '../datos.js';
import { S, accion, pintar } from '../app.js';
import { abrirCapa, aviso, confirmar, campo, opciones } from '../ui.js';

const V = () => S.vista.com || (S.vista.com = { tab: 'compras', est: '' });
const CLASE = { 'Pedida': 'aviso', 'Recibida parcial': 'info', 'Recibida': 'ok', 'Anulada': 'error' };
const itemsCompra = id => D().compraItems.filter(i => i.compraId === id);

export default {
  id: 'compras', titulo: 'Compras y proveedores',
  cabecera: () => { const t = V().tab; return t === 'compras' ? `<button class="btn prim" data-a="com-nueva">${ic('sumar')} Nueva compra</button>` : t === 'proveedores' ? `<button class="btn prim" data-a="com-prov">${ic('sumar')} Proveedor</button>` : `<button class="btn prim" data-a="com-gasto">${ic('sumar')} Gasto</button>`; },
  render() {
    const v = V();
    const tabs = `<div class="segmento" style="margin-bottom:14px">${[['compras', 'Compras'], ['proveedores', 'Proveedores'], ['gastos', 'Gastos']].map(([k, t]) => `<button data-a="com-tab" data-v="${k}" aria-pressed="${v.tab === k}">${t}</button>`).join('')}</div>`;
    if (v.tab === 'proveedores') {
      const P = D().proveedores;
      return tabs + (P.length ? `<div class="panel"><ul class="lista">${P.map(p => { const n = D().compras.filter(c => c.proveedorId === p.id && c.estado !== 'Anulada'); return `<li><button class="renglon" data-a="com-prov" data-id="${esc(p.id)}"><span class="prin"><b>${esc(p.nombre)}</b><span>${esc([p.contacto, p.telefono, p.email].filter(Boolean).join(' · ') || 'Sin datos de contacto')}${p.productos ? ' · ' + esc(p.productos) : ''}</span></span><span class="der"><div class="num">${pesos(n.reduce((s, c) => s + c.total, 0))}</div><div class="mini ter">${n.length} compras</div></span></button></li>`; }).join('')}</ul></div>`
        : `<div class="panel"><div class="vacio">${ic('compras')}<div>Todavía no hay proveedores cargados.</div></div></div>`);
    }
    if (v.tab === 'gastos') {
      const G = D().gastos.slice().sort((a, b) => a.fecha < b.fecha ? 1 : -1), mes = hoyISO().slice(0, 7);
      const delMes = G.filter(g => !g.anulado && g.fecha.slice(0, 7) === mes);
      return tabs + `<div class="panel" style="margin-bottom:14px"><div class="cuerpo"><div class="cifras"><div class="cifra"><div class="e">Gastos de este mes</div><div class="v">${money(delMes.reduce((s, g) => s + g.monto, 0))}</div><div class="d">${delMes.length} gastos</div></div></div></div></div>
        ${G.length ? `<div class="panel"><ul class="lista">${G.map(g => `<li><div class="renglon" style="cursor:default;${g.anulado ? 'opacity:.5;text-decoration:line-through' : ''}"><span class="prin"><b>${esc(g.concepto)}</b><span>${esc(g.categoria)} · ${fecha(g.fecha)} · ${esc(g.usuario)}${g.ref ? ' · ' + esc(g.ref) : ''}</span></span><span class="der num">${pesos(g.monto)}</span>${!g.anulado ? `<button class="btn-ic" data-a="com-anular-gasto" data-id="${esc(g.id)}" aria-label="Anular gasto">${ic('cerrar', 'ch')}</button>` : ''}</div></li>`).join('')}</ul></div>` : `<div class="panel"><div class="vacio">Sin gastos registrados.</div></div>`}`;
    }
    const reponer = D().productos.filter(bajoStock);
    const C = D().compras.filter(c => !v.est || c.estado === v.est).sort((a, b) => a.fecha < b.fecha ? 1 : -1);
    const pendientes = D().compras.filter(c => c.estado === 'Pedida' || c.estado === 'Recibida parcial');
    return tabs + `<div class="columnas"><div>
      <div class="desliza" style="margin-bottom:10px">${['', 'Pedida', 'Recibida parcial', 'Recibida', 'Anulada'].map(e => `<button class="chip" data-a="com-est" data-v="${e}" aria-pressed="${v.est === e}">${e || 'Todas'}</button>`).join('')}<button class="chip" data-a="com-csv">${ic('descargar', 'ch')} Excel</button></div>
      ${C.length ? `<div class="panel"><ul class="lista">${C.map(c => `<li><button class="renglon" data-a="com-abrir" data-id="${esc(c.id)}"><span class="prin"><b>${esc(c.proveedorNombre || 'Sin proveedor')} <span class="mini ter" style="font-weight:400">${esc(c.id)}</span></b><span>${fecha(c.fecha)}${c.referencia ? ' · ' + esc(c.referencia) : ''} · ${esc(itemsCompra(c.id).map(i => i.cant + '× ' + nombreProd(producto(i.productoId))).join(', ') || c.notas)}</span></span>
        <span class="der"><div class="num">${pesos(c.total)}</div><span class="etq ${CLASE[c.estado] || ''}">${esc(c.estado)}</span></span></button></li>`).join('')}</ul></div>` : `<div class="panel"><div class="vacio">${ic('compras')}<div>No hay compras con este filtro.</div></div></div>`}
    </div><div>
      <section class="panel"><div class="enc"><h2>Reposiciones pendientes</h2></div>${reponer.length ? `<ul class="lista">${reponer.map(p => `<li><button class="renglon" data-a="com-nueva" data-p="${esc(p.id)}"><span class="prin"><b>${esc(nombreProd(p))}</b><span>Disponible ${p.disponible} · mínimo ${p.stockMin}${p.reservado ? ' · reservado ' + p.reservado : ''}</span></span>${ic('sumar', 'ch')}</button></li>`).join('')}</ul>` : '<div class="vacio chico">Ningún producto por debajo del mínimo.</div>'}</section>
      <section class="panel"><div class="enc"><h2>Por recibir</h2></div>${pendientes.length ? `<ul class="lista">${pendientes.map(c => `<li><button class="renglon" data-a="com-abrir" data-id="${esc(c.id)}"><span class="prin"><b>${esc(c.proveedorNombre || c.id)}</b><span>${fecha(c.fecha)} · ${esc(c.estado)}</span></span><span class="num">${pesos(c.total)}</span></button></li>`).join('')}</ul>` : '<div class="vacio chico">Nada pendiente de recibir.</div>'}</section>
    </div></div>`;
  },
  acciones: {
    'com-tab': el => { V().tab = el.dataset.v; pintar(); },
    'com-est': el => { V().est = el.dataset.v; pintar(); },
    'com-csv': () => descargarCSV('Compras ' + hoyISO(), ['Número', 'Fecha', 'Proveedor', 'Referencia', 'Estado', 'Productos', 'Gastos', 'Total'], D().compras.map(c => [c.id, c.fecha, c.proveedorNombre, c.referencia, c.estado, itemsCompra(c.id).map(i => i.cant + 'x ' + nombreProd(producto(i.productoId)) + ' a ' + i.costoUnit).join(' | ') || c.notas, c.gastos, c.total])),
    'com-nueva': el => formCompra(el.dataset.p),
    'com-abrir': el => abrirCompra(el.dataset.id),
    'com-prov': el => formProveedor(D().proveedores.find(p => p.id === el.dataset.id)),
    'com-gasto': () => {
      const c = abrirCapa({ titulo: 'Nuevo gasto', cuerpo: campo('Concepto', '<input class="entrada" name="concepto" autofocus placeholder="Publicidad en Instagram, envíos, luz del taller…">') +
        `<div class="rejilla dos-movil">${campo('Importe', '<input class="entrada num" name="monto" inputmode="decimal">')}${campo('Categoría', `<select class="entrada" name="categoria">${opciones(D().catalogos.categoriasGasto, 'Otros')}</select>`)}</div>` + campo('Fecha', `<input class="entrada" type="date" name="fecha" max="${hoyISO()}" value="${hoyISO()}">`),
        pie: '<button class="btn prim" data-ok>Guardar gasto</button>',
        alAbrir: (capa, cerrar) => capa.querySelector('[data-ok]').onclick = async ev => {
          const g = n => capa.querySelector(`[name=${n}]`).value.trim(), monto = aNumero(g('monto'));
          if (!g('concepto')) return aviso('Escribí el concepto.', 'error'); if (!(monto > 0)) return aviso('Escribí el importe.', 'error');
          await accion('guardarGasto', { concepto: g('concepto'), monto, categoria: g('categoria'), fecha: g('fecha') }, { boton: ev.target, ok: 'Gasto registrado', etiqueta: 'El gasto' }); cerrar(true);
        } });
      void c;
    },
    'com-anular-gasto': async el => {
      const m = await confirmar({ titulo: 'Anular gasto', texto: 'El gasto deja de contar en Finanzas. Queda registrado.', extra: campo('Motivo', '<input class="entrada" name="m">') + '<span class="err"></span>', si: 'Anular', peligro: true,
        validar: c => c.querySelector('[name=m]').value.trim().length < 3 ? 'Escribí el motivo.' : '', devolver: c => c.querySelector('[name=m]').value.trim() });
      if (m) await accion('anularGasto', { id: el.dataset.id, motivo: m }, { ok: 'Gasto anulado' });
    }
  }
};

function formCompra(productoInicial) {
  const prods = D().productos.filter(p => p.activo && p.tipo !== 'kit').sort((a, b) => nombreProd(a).localeCompare(nombreProd(b), 'es'));
  let filas = [{ productoId: productoInicial || (prods[0] && prods[0].id), cant: '', costoUnit: productoInicial ? (producto(productoInicial).costo || '') : '' }];
  const filasHTML = () => filas.map((f, i) => `<div class="acciones" style="margin-bottom:6px"><select class="entrada" style="flex:2;min-width:180px" data-i="${i}" data-k="productoId">${prods.map(p => `<option value="${esc(p.id)}" ${p.id === f.productoId ? 'selected' : ''}>${esc(nombreProd(p))}</option>`).join('')}</select>
    <input class="entrada num" style="width:90px" placeholder="Cant." inputmode="decimal" data-i="${i}" data-k="cant" value="${esc(f.cant)}"><input class="entrada num" style="width:110px" placeholder="Costo u." inputmode="decimal" data-i="${i}" data-k="costoUnit" value="${esc(f.costoUnit)}">
    <button class="btn-ic" data-q="${i}" aria-label="Quitar">${ic('cerrar', 'ch')}</button></div>`).join('');
  const total = capa => { const g = aNumero(capa.querySelector('[name=gastos]').value) || 0; return filas.reduce((s, f) => s + (Number(f.cant) || 0) * (Number(f.costoUnit) || 0), 0) + g; };
  const c = abrirCapa({ titulo: 'Nueva compra', ancha: true, cuerpo: `<div class="rejilla" style="--cols:3">${campo('Proveedor', `<select class="entrada" name="prov"><option value="">Sin indicar</option>${D().proveedores.map(p => `<option value="${esc(p.id)}">${esc(p.nombre)}</option>`).join('')}</select>`)}
      ${campo('Fecha', `<input class="entrada" type="date" name="fecha" max="${hoyISO()}" value="${hoyISO()}">`)}${campo('Factura o referencia', '<input class="entrada" name="ref">')}</div>
    <div class="campo"><span class="et">Productos</span><div id="com-filas">${filasHTML()}</div><button class="btn chico" data-mas>${ic('sumar', 'ch')} Otro producto</button></div>
    <div class="rejilla">${campo('Gastos adicionales (envío, aduana…)', '<input class="entrada num" name="gastos" inputmode="decimal" placeholder="0">')}<div class="campo"><span class="et">Total</span><div class="num" style="font-size:20px" id="com-total">${pesos(0)}</div></div></div>
    <label style="display:flex;gap:8px;align-items:center"><input type="checkbox" name="recibida"> Ya la recibí (suma el stock ahora)</label>
    <p class="mini ter">Si no la recibiste todavía, queda "Pedida" y el stock se suma cuando registres la recepción.</p>`,
    pie: '<button class="btn prim" data-ok>Guardar compra</button>',
    alAbrir: (capa, cerrar) => {
      const sync = () => { capa.querySelectorAll('[data-i]').forEach(e => filas[Number(e.dataset.i)][e.dataset.k] = e.value); capa.querySelector('#com-total').textContent = pesos(total(capa)); };
      capa.addEventListener('input', sync); capa.addEventListener('change', ev => { const e = ev.target.closest('[data-k=productoId]'); if (e) { const f = filas[Number(e.dataset.i)]; f.productoId = e.value; if (!f.costoUnit) { f.costoUnit = producto(e.value).costo || ''; capa.querySelector('#com-filas').innerHTML = filasHTML(); } } sync(); });
      capa.addEventListener('click', async ev => {
        if (ev.target.closest('[data-mas]')) { sync(); filas.push({ productoId: prods[0] && prods[0].id, cant: '', costoUnit: '' }); capa.querySelector('#com-filas').innerHTML = filasHTML(); return; }
        const q = ev.target.closest('[data-q]'); if (q) { sync(); filas.splice(Number(q.dataset.q), 1); capa.querySelector('#com-filas').innerHTML = filasHTML(); sync(); return; }
        const ok = ev.target.closest('[data-ok]'); if (!ok) return;
        sync();
        const items = filas.filter(f => Number(f.cant) > 0).map(f => ({ productoId: f.productoId, cant: aNumero(f.cant), costoUnit: aNumero(f.costoUnit) }));
        if (!items.length) return aviso('Indicá al menos un producto con cantidad.', 'error');
        if (items.some(i => isNaN(i.costoUnit) || String(filas.find(f => f.productoId === i.productoId).costoUnit) === '')) return aviso('Falta el costo unitario de algún producto.', 'error');
        const g = n => capa.querySelector(`[name=${n}]`);
        await accion('guardarCompra', { proveedorId: g('prov').value, fecha: g('fecha').value, referencia: g('ref').value.trim(), gastos: aNumero(g('gastos').value) || 0, items, recibirTodo: g('recibida').checked }, { boton: ok, ok: 'Compra registrada' });
        cerrar(true);
      });
    } });
  void c;
}

function abrirCompra(id) {
  const c0 = D().compras.find(c => c.id === id), I = itemsCompra(id);
  const abierta = c0.estado === 'Pedida' || c0.estado === 'Recibida parcial';
  const c = abrirCapa({ titulo: 'Compra ' + id, lado: true, cuerpo: `<div style="margin-bottom:12px"><span class="etq ${CLASE[c0.estado]}">${esc(c0.estado)}</span></div>
    <p style="margin:0 0 12px"><b>${esc(c0.proveedorNombre || 'Sin proveedor')}</b><br><span class="sec chico">${fecha(c0.fecha)}${c0.referencia ? ' · ' + esc(c0.referencia) : ''} · cargó ${esc(c0.usuario)}</span></p>
    ${I.length ? `<table class="tabla"><thead><tr><th>Producto</th><th class="num">Pedido</th><th class="num">Recibido</th><th class="num">Costo u.</th>${abierta ? '<th class="num">Recibo ahora</th>' : ''}</tr></thead><tbody>${I.map(i => `<tr><td>${esc(nombreProd(producto(i.productoId)))}</td><td class="num">${i.cant}</td><td class="num">${i.recibido}</td><td class="num">${pesos(i.costoUnit)}</td>${abierta ? `<td class="num"><input class="entrada num" style="width:80px;min-height:32px" data-linea="${i.linea}" value="${i.cant - i.recibido}" inputmode="decimal"></td>` : ''}</tr>`).join('')}</tbody></table>`
      : `<p class="chico sec">${esc(c0.notas)}</p>`}
    <div class="totales" style="margin-top:12px">${c0.gastos ? `<span class="sec">Gastos adicionales</span><span class="num">${pesos(c0.gastos)}</span>` : ''}<span class="tot">Total</span><span class="tot num">${pesos(c0.total)}</span></div>
    ${c0.notas && I.length ? `<p class="chico sec">${esc(c0.notas)}</p>` : ''}
    <div style="margin-top:12px">${c0.foto ? `<a class="btn chico" href="${esc(c0.foto)}" target="_blank" rel="noopener">${ic('foto', 'ch')} Ver factura</a> ` : ''}<label class="btn chico">${ic('foto', 'ch')} ${c0.foto ? 'Cambiar' : 'Adjuntar'} foto de la factura<input type="file" accept="image/*" hidden data-foto-compra></label></div>`,
    pie: abierta ? `${c0.estado === 'Pedida' ? '<button class="btn peligro" data-anular>Anular</button>' : ''}<button class="btn" data-parcial>Recibir lo indicado</button><button class="btn prim" data-todo>Recibir todo</button>` : '',
    alAbrir: (capa, cerrar) => { capa.addEventListener('change', async ev => {
      const inp = ev.target.closest('[data-foto-compra]'); if (!inp || !inp.files[0]) return;
      const datos = await new Promise((res, rej) => { const img = new Image(), url = URL.createObjectURL(inp.files[0]); img.onload = () => { const k = Math.min(1, 1800 / Math.max(img.width, img.height)), cv = document.createElement('canvas'); cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k); cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height); URL.revokeObjectURL(url); res(cv.toDataURL('image/jpeg', .82)); }; img.onerror = () => rej(new Error('No se pudo leer la imagen.')); img.src = url; });
      await accion('fotoCompra', { id, imagen: datos }, { ok: 'Factura adjuntada' }); cerrar(true); abrirCompra(id);
    });
    capa.addEventListener('click', async ev => {
      const b = ev.target.closest('[data-todo],[data-parcial],[data-anular]'); if (!b) return;
      if (b.hasAttribute('data-anular')) {
        const m = await confirmar({ titulo: 'Anular compra', texto: 'Solo se puede anular si no se recibió nada.', extra: campo('Motivo', '<input class="entrada" name="m">') + '<span class="err"></span>', si: 'Anular', peligro: true, validar: x => x.querySelector('[name=m]').value.trim().length < 3 ? 'Escribí el motivo.' : '', devolver: x => x.querySelector('[name=m]').value.trim() });
        if (m) { await accion('anularCompra', { id, motivo: m }, { ok: 'Compra anulada' }); cerrar(true); } return;
      }
      const datos = b.hasAttribute('data-todo') ? { id, todo: true } : { id, lineas: Array.from(capa.querySelectorAll('[data-linea]')).map(x => ({ linea: Number(x.dataset.linea), cant: aNumero(x.value) || 0 })).filter(x => x.cant > 0) };
      await accion('recibirCompra', datos, { boton: b, ok: 'Recepción registrada: el stock se actualizó' }); cerrar(true);
    }); } });
  void c;
}

function formProveedor(p) {
  const compras = p ? D().compras.filter(c => c.proveedorId === p.id) : [];
  const c = abrirCapa({ titulo: p ? p.nombre : 'Nuevo proveedor', cuerpo: `<div class="rejilla">${campo('Nombre', `<input class="entrada" name="nombre" value="${esc(p ? p.nombre : '')}" autofocus>`)}${campo('Contacto', `<input class="entrada" name="contacto" value="${esc(p ? p.contacto : '')}">`)}
    ${campo('Teléfono', `<input class="entrada" name="telefono" inputmode="tel" value="${esc(p ? p.telefono : '')}">`)}${campo('Correo', `<input class="entrada" name="email" type="email" value="${esc(p ? p.email : '')}">`)}</div>
    ${campo('Qué nos vende', `<input class="entrada" name="productos" value="${esc(p ? p.productos : '')}">`)}${campo('Notas', `<textarea class="entrada" name="notas" rows="2">${esc(p ? p.notas : '')}</textarea>`)}
    ${compras.length ? `<h3 style="margin:8px 0 6px">Historial de compras</h3><ul class="lista">${compras.map(x => `<li style="padding:6px 0;display:flex;justify-content:space-between"><span>${fecha(x.fecha)} · ${esc(x.id)} · ${esc(x.estado)}</span><span class="num">${pesos(x.total)}</span></li>`).join('')}</ul>` : ''}`,
    pie: '<button class="btn prim" data-ok>Guardar</button>',
    alAbrir: (capa, cerrar) => capa.querySelector('[data-ok]').onclick = async ev => {
      const g = n => capa.querySelector(`[name=${n}]`).value.trim();
      if (!g('nombre')) return aviso('Falta el nombre.', 'error');
      await accion('guardarProveedor', { id: p ? p.id : '', nombre: g('nombre'), contacto: g('contacto'), telefono: g('telefono'), email: g('email'), productos: g('productos'), notas: g('notas') }, { boton: ev.target, ok: 'Proveedor guardado' }); cerrar(true);
    } });
  void c;
}
