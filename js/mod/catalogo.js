/* Catálogo · qué se publica en el catálogo para clientes (independiente del área administrativa).
   El catálogo público lee del servidor solo: nombre, categoría, variante, precio, fotos, descripción, reglas de personalización
   y si hay disponibilidad. Nunca costos, clientes ni datos internos. */
import { esc, ic, pesos, fotoURL } from '../util.js';
import { D, nombreProd } from '../datos.js';
import { S, accion, pintar } from '../app.js';
import { aviso } from '../ui.js';
import { CONFIG } from '../config.js';
import { abrirProducto, formProducto } from './inventario.js';

const V = () => S.vista.cat || (S.vista.cat = { ver: 'publicados' });
/* El catálogo para clientes es la vitrina de siempre (catalogo.html, la misma dirección que ya conocen los clientes).
   El catálogo nuevo de la 3.0 (carpeta catalogo/) queda guardado pero no se usa. */
const urlPublica = () => 'https://catalogo.pirilaser.pages.dev/';

export default {
  id: 'catalogo', titulo: 'Catálogo',
  cabecera: () => `<a class="btn" href="${esc(urlPublica())}" target="_blank" rel="noopener">${ic('ojo')} Ver catálogo</a><button class="btn prim" data-a="cat-copiar">${ic('enlace')} Copiar enlace</button>`,
  render() {
    const v = V(), P = D().productos.filter(p => p.activo && p.tipo !== 'kit');
    const K = D().productos.filter(p => p.activo && p.tipo === 'kit').sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
    const pub = P.filter(p => p.enCatalogo), L = v.ver === 'publicados' ? pub : P.filter(p => !p.enCatalogo);
    const sinFoto = pub.filter(p => !p.fotos).length, sinPrecio = pub.filter(p => !p.precio).length, sinPerso = pub.filter(p => !(p.personalizacion && p.personalizacion.grabable)).length;
    return `
    <div class="panel" style="margin-bottom:14px"><div class="cuerpo"><div class="cifras">
      <div class="cifra"><div class="e">Publicados</div><div class="v num">${pub.length}</div><div class="d">de ${P.length} productos activos</div></div>
      <div class="cifra"><div class="e">Sin foto</div><div class="v num" style="${sinFoto ? 'color:var(--aviso)' : ''}">${sinFoto}</div></div>
      <div class="cifra"><div class="e">Sin precio</div><div class="v num">${sinPrecio}</div><div class="d">se muestran como "Consultar precio"</div></div>
      <div class="cifra"><div class="e">Sin reglas de grabado</div><div class="v num">${sinPerso}</div><div class="d">no se indica qué se puede grabar</div></div>
    </div></div></div>
    <section class="panel" style="margin-bottom:14px"><div class="enc"><h2>Kits y combos</h2><button class="btn chico prim" data-a="cat-kit-nuevo">${ic('sumar', 'ch')} Kit</button></div>
      ${K.length ? `<ul class="lista">${K.map(p => { const f = fotoURL(p.fotos, 120); return `<li><button class="renglon" data-a="cat-editar" data-id="${esc(p.id)}">
        <span class="foto">${f ? `<img loading="lazy" src="${esc(f)}" alt="">` : ic('foto')}</span>
        <span class="prin"><b>${esc(p.nombre)}</b><span>${p.precio ? pesos(p.precio) : 'Sin precio'} · ${(p.componentes || []).length} ${(p.componentes || []).length === 1 ? 'pieza' : 'piezas'}</span></span>
        <span class="etq ${p.disponible > 0 ? 'ok' : 'aviso'}">${p.disponible > 0 ? 'Se arman ' + p.disponible : 'Faltan piezas'}</span></button></li>`; }).join('')}</ul>`
      : `<div class="cuerpo"><div class="vacio chico">Todavía no hay kits. Un kit se arma con productos del inventario (por ejemplo, lapicera + estuche).</div></div>`}
      <div class="cuerpo chico sec" style="padding-top:0">Los kits no tienen stock propio: se arman con la mercadería del inventario y, al venderlos, descuentan esas piezas.</div></section>
    <div class="banda info">${ic('info')}<div>Los clientes ven la vitrina de siempre (<b>Ver catálogo</b>), que muestra lo publicado en Mercado Libre. La lista de abajo es interna: publicar u ocultar aquí no cambia la vitrina.</div></div>
    <div class="segmento" style="margin-bottom:12px"><button data-a="cat-ver" data-v="publicados" aria-pressed="${v.ver === 'publicados'}">Publicados</button><button data-a="cat-ver" data-v="ocultos" aria-pressed="${v.ver === 'ocultos'}">No publicados</button></div>
    ${L.length ? `<div class="panel"><ul class="lista">${L.map(p => { const f = fotoURL(p.fotos, 120); return `<li><div class="renglon" style="cursor:default">
      <span class="foto">${f ? `<img loading="lazy" src="${esc(f)}" alt="">` : ic('foto')}</span>
      <span class="prin"><b>${esc(nombreProd(p))}</b><span>${esc(p.categoria)} · ${p.precio ? pesos(p.precio) : 'Consultar precio'} · ${p.disponible > 0 ? 'Disponible' : 'A pedido'}${p.personalizacion && p.personalizacion.grabable ? ' · se graba en ' + esc((p.personalizacion.zonas || []).join(', ') || 'sí') : ''}</span></span>
      <button class="btn chico" data-a="cat-editar" data-id="${esc(p.id)}">Editar</button>
      <button class="btn chico ${p.enCatalogo ? '' : 'prim'}" data-a="cat-tog" data-id="${esc(p.id)}">${p.enCatalogo ? 'Ocultar' : 'Publicar'}</button></div></li>`; }).join('')}</ul></div>` : `<div class="panel"><div class="vacio">${ic('catalogo')}<div>No hay productos en esta lista.</div></div></div>`}`;
  },
  acciones: {
    'cat-ver': el => { V().ver = el.dataset.v; pintar(); },
    'cat-editar': el => abrirProducto(el.dataset.id),
    'cat-kit-nuevo': () => formProducto(null, 'kit'),
    'cat-tog': el => { const p = D().productos.find(x => x.id === el.dataset.id); accion('guardarProducto', Object.assign({}, p, { enCatalogo: !p.enCatalogo }), { boton: el, ok: p.enCatalogo ? 'Oculto del catálogo' : 'Publicado en el catálogo' }); },
    'cat-copiar': async () => { try { await navigator.clipboard.writeText(urlPublica()); aviso('Enlace del catálogo copiado'); } catch (e) { aviso('No se pudo copiar: ' + urlPublica(), 'error'); } }
  }
};
