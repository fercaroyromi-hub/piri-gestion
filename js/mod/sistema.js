/* Sistema · Configuración, Seguridad, Copias de respaldo e Historial de operaciones */
import { esc, ic, fecha, relativo } from '../util.js';
import { D } from '../datos.js';
import { S, accion, pintar } from '../app.js';
import { leer } from '../api.js';
import { abrirCapa, aviso, confirmar, campo, conBoton } from '../ui.js';
import { CONFIG } from '../config.js';

const cache = {};
async function traer(clave, accion2, datos) {
  if (cache[clave] && cache[clave].t > Date.now() - 20000) return;
  cache[clave] = { t: Date.now(), cargando: true };
  try { cache[clave] = { t: Date.now(), datos: await leer(accion2, datos) }; } catch (e) { cache[clave] = { t: Date.now(), error: e.message }; }
  if (['seguridad', 'respaldos', 'historial'].includes(S.ruta)) pintar();
}
const cargando = '<div class="panel"><div class="vacio">' + ic('sync') + '<div>Cargando…</div></div></div>';

const config = {
  id: 'config', titulo: 'Configuración',
  render() {
    const c = D().config, d = D();
    const campos = [['Nombre del negocio', 'text'], ['WhatsApp catálogo', 'text'], ['Mostrar cantidades en catálogo', 'sino'], ['Mercado Libre desde', 'date'], ['Días para entregas próximas', 'number'], ['Descuento máximo sin autorización (%)', 'number'], ['Comprobante: pie', 'text'], ['Respaldos a conservar', 'number']];
    const ayuda = { 'WhatsApp catálogo': 'Ejemplo: Caro: 59899000000, Fer: 59898000000', 'Mercado Libre desde': 'Las órdenes anteriores a esta fecha quedan como históricas y no tocan el stock.', 'Mostrar cantidades en catálogo': 'Si es No, el catálogo solo dice "Disponible" o "A pedido".' };
    return `<div class="columnas"><div>
      <section class="panel"><div class="enc"><h2>Ajustes del negocio</h2></div><div class="cuerpo" id="cfg-form">
        ${campos.map(([k, t]) => campo(k, t === 'sino' ? `<select class="entrada" name="${esc(k)}"><option ${/^s/i.test(c[k]) ? 'selected' : ''}>Sí</option><option ${/^s/i.test(c[k]) ? '' : 'selected'}>No</option></select>` : `<input class="entrada" type="${t}" name="${esc(k)}" value="${esc(c[k] || '')}">`, ayuda[k] || '')).join('')}
        ${d.usuario.admin ? `<button class="btn prim" data-a="cfg-guardar">Guardar ajustes</button>` : '<p class="chico sec">Solo un administrador puede cambiar estos ajustes.</p>'}
      </div></section></div><div>
      <section class="panel"><div class="enc"><h2>Conexiones</h2></div><div class="cuerpo"><div class="totales" style="gap:10px 12px">
        <span>Servidor</span><span><span class="etq ok">Conectado</span></span>
        <span>Mercado Libre (directo)</span><span>${d.ml.conectado ? '<span class="etq ok">Configurado</span>' : '<span class="etq aviso">Falta configurar</span>'}</span>
        <span>Mercado Pago (cobros)</span><span>${d.mp.conectado ? '<span class="etq ok">Configurado</span>' : '<span class="etq aviso">Falta configurar</span>'}</span>
        <span>Asistente avanzado (Gemini)</span><span>${d.asistente && d.asistente.avanzado ? '<span class="etq ok">Configurado</span>' : '<span class="etq sin">No conectado</span>'}</span>
        <span>Bot de Telegram</span><span><span class="etq sin">Independiente</span></span></div>
        <p class="mini ter">Las claves de Mercado Libre, Mercado Pago y Gemini se guardan solo en el servidor (Propiedades del script). La app nunca las ve.</p></div></section>
      <section class="panel"><div class="enc"><h2>Esta app</h2></div><div class="cuerpo"><div class="totales"><span class="sec">Versión de la app</span><span>${esc(CONFIG.VERSION)}</span><span class="sec">Versión del servidor</span><span>${esc(d.version)}</span><span class="sec">Entorno</span><span>${CONFIG.ENTORNO === 'pruebas' ? 'Pruebas' : 'Producción'}</span><span class="sec">Datos</span><span>${esc(relativo(S.ultimaCarga))}</span></div>
        <div class="acciones" style="margin-top:12px"><button class="btn" data-a="tema">${ic('luna')} Cambiar apariencia</button><button class="btn" data-a="cfg-recargar">${ic('sync')} Actualizar la app</button></div></div></section>
    </div></div>`;
  },
  acciones: {
    'cfg-guardar': el => { const valores = {}; document.querySelectorAll('#cfg-form [name]').forEach(i => valores[i.name] = i.value.trim()); return accion('guardarConfig', { valores }, { boton: el, ok: 'Ajustes guardados' }); },
    'cfg-recargar': async () => { if ('serviceWorker' in navigator) { const r = await navigator.serviceWorker.getRegistration(); if (r) await r.update(); } location.reload(); }
  }
};

const seguridad = {
  id: 'seguridad', titulo: 'Seguridad',
  render() {
    const u = D().usuario;
    if (u.admin) traer('usuarios', 'usuarios');
    const x = cache.usuarios || {};
    return `<div class="columnas"><div>
      <section class="panel"><div class="enc"><h2>Mi cuenta</h2></div><div class="cuerpo">
        <p style="margin-top:0"><b>${esc(u.nombre)}</b> · usuario <code>${esc(u.usuario)}</code> · ${u.admin ? 'Administrador' : 'Operador'}</p>
        <div class="acciones"><button class="btn" data-a="seg-clave">${ic('candado')} Cambiar mi clave</button><button class="btn" data-a="seg-cerrar">${ic('salir')} Cerrar mis otras sesiones</button></div></div></section>
      ${u.admin ? (x.datos ? `<section class="panel"><div class="enc"><h2>Usuarios</h2></div><ul class="lista">${x.datos.usuarios.map(k => `<li><div class="renglon" style="cursor:default"><span class="avatar">${esc(k.nombre[0])}</span><span class="prin"><b>${esc(k.nombre)}</b><span>${esc(k.usuario)} · ${k.admin ? 'Administrador' : 'Operador'} · ${k.activo ? (k.tieneClave ? 'último acceso ' + (k.ultimoAcceso ? relativo(k.ultimoAcceso) : 'nunca') : 'sin clave todavía') : 'desactivado'}${k.bloqueadoHasta && new Date(k.bloqueadoHasta) > new Date() ? ' · bloqueado por intentos' : ''}</span></span>
          ${k.id !== u.id ? `<button class="btn chico" data-a="seg-rest" data-id="${esc(k.id)}">Restablecer clave</button><button class="btn chico ${k.activo ? 'peligro' : ''}" data-a="seg-act" data-id="${esc(k.id)}" data-v="${k.activo ? '0' : '1'}">${k.activo ? 'Desactivar' : 'Activar'}</button>` : ''}</div></li>`).join('')}</ul></section>
        <section class="panel"><div class="enc"><h2>Sesiones abiertas</h2><button class="btn chico peligro" data-a="seg-cerrar-todas">Cerrar todas las demás</button></div><ul class="lista">${x.datos.sesiones.map(s => { const k = x.datos.usuarios.find(y => y.id === s.uid) || {}; return `<li style="padding:9px 18px"><b style="font-weight:500">${esc(k.nombre || s.uid)}</b>${s.actual ? ' <span class="etq ok sin">Esta</span>' : ''}<div class="mini ter">${esc(s.disp || 'Dispositivo desconocido')} · desde ${fecha(s.desde, true)}</div></li>`; }).join('')}</ul></section>`
        : x.error ? `<div class="banda error">${esc(x.error)}</div>` : cargando) : ''}
    </div><div>
      <section class="panel"><div class="enc"><h2>Cómo se protege la información</h2></div><div class="cuerpo chico">
        <ul style="margin:0;padding-left:18px;display:grid;gap:6px">
          <li>Cada persona entra con su usuario y su clave. La clave se guarda cifrada (huella con sal) en el servidor.</li>
          <li>5 intentos fallidos bloquean ese usuario 15 minutos, sin afectar al otro.</li>
          <li>Todo dato y toda operación se validan en el servidor. Sin sesión válida no se entrega ningún dato.</li>
          <li>Las sesiones vencen tras 30 días sin uso y se pueden cerrar desde acá.</li>
          <li>Las claves de Mercado Libre, Mercado Pago y Gemini viven solo en el servidor.</li>
          <li>Cada operación queda en el Historial con usuario y fecha. Nada se borra: se anula.</li>
          <li>Al cerrar sesión se borran los datos guardados en este dispositivo.</li>
        </ul></div></section>
    </div></div>`;
  },
  acciones: {
    'seg-clave': () => {
      const c = abrirCapa({ titulo: 'Cambiar mi clave', cuerpo: campo('Clave actual', '<input class="entrada" type="password" name="actual" autocomplete="current-password" autofocus>') + campo('Clave nueva', '<input class="entrada" type="password" name="nueva" autocomplete="new-password">', 'Mínimo 8 caracteres, con letras y números.') + campo('Repetir clave nueva', '<input class="entrada" type="password" name="rep" autocomplete="new-password">') + '<p class="mini ter">Al cambiarla se cierran tus otras sesiones.</p>',
        pie: '<button class="btn prim" data-ok>Cambiar clave</button>',
        alAbrir: (capa, cerrar) => capa.querySelector('[data-ok]').onclick = async ev => {
          const g = n => capa.querySelector(`[name=${n}]`).value;
          if (g('nueva') !== g('rep')) return aviso('Las claves nuevas no coinciden.', 'error');
          await accion('cambiarClave', { actual: g('actual'), nueva: g('nueva') }, { boton: ev.target, ok: 'Clave cambiada' }); cerrar(true);
        } });
      void c;
    },
    'seg-cerrar': el => accion('cerrarSesiones', {}, { boton: el, ok: 'Se cerraron tus otras sesiones' }),
    'seg-cerrar-todas': async el => { if (await confirmar({ titulo: 'Cerrar sesiones', texto: 'Se cierran todas las sesiones abiertas, de todos los usuarios, menos esta.', si: 'Cerrar', peligro: true })) { await accion('cerrarSesiones', { todos: true }, { boton: el, ok: 'Sesiones cerradas' }); cache.usuarios = null; pintar(); } },
    'seg-rest': async el => {
      if (!(await confirmar({ titulo: 'Restablecer clave', texto: 'Se borra la clave de ese usuario y se cierran sus sesiones. Vas a recibir un código de un solo uso para que elija una nueva.', si: 'Restablecer', peligro: true }))) return;
      const r = await accion('restablecerUsuario', { id: el.dataset.id }, { boton: el, sinPintar: true });
      cache.usuarios = null;
      abrirCapa({ titulo: 'Código para crear la clave', cuerpo: `<p>Pasale este código por un medio seguro. Lo usa en "Primera vez: crear mi clave".</p><p class="num" style="font-size:26px;letter-spacing:.1em;text-align:center">${esc(r.codigo)}</p>` });
      pintar();
    },
    'seg-act': async el => { if (await confirmar({ titulo: el.dataset.v === '1' ? 'Activar usuario' : 'Desactivar usuario', texto: el.dataset.v === '1' ? 'Podrá volver a entrar.' : 'No podrá entrar y se cierran sus sesiones. Sus datos y su historial se conservan.', si: 'Confirmar', peligro: el.dataset.v !== '1' })) { await accion('activarUsuario', { id: el.dataset.id, activo: el.dataset.v === '1' }, { boton: el, ok: 'Listo' }); cache.usuarios = null; pintar(); } }
  }
};

const respaldos = {
  id: 'respaldos', titulo: 'Copias de respaldo',
  cabecera: () => D().usuario.admin ? `<button class="btn prim" data-a="resp-crear">${ic('respaldos')} Crear copia ahora</button>` : '',
  render() {
    if (!D().usuario.admin) return '<div class="banda aviso">Solo un administrador puede ver y restaurar copias.</div>';
    traer('respaldos', 'respaldos');
    const x = cache.respaldos || {};
    return `<div class="banda info">${ic('info')}<div>Todos los días a las 3 de la mañana se hace una copia automática completa de los datos en Google Drive (carpeta "Pirí Gestión · Respaldos"). Restaurar nunca borra: primero copia lo actual y después pasa a trabajar con una copia del respaldo elegido.</div></div>
      ${x.datos ? (x.datos.length ? `<div class="panel"><ul class="lista">${x.datos.map(r => `<li><div class="renglon" style="cursor:default"><span class="prin"><b>${esc(r.nombre)}</b><span>${fecha(r.fecha, true)}</span></span>
        <a class="btn chico" href="${esc(r.url)}" target="_blank" rel="noopener">Abrir</a><button class="btn chico peligro" data-a="resp-rest" data-id="${esc(r.id)}" data-n="${esc(r.nombre)}">Restaurar</button></div></li>`).join('')}</ul></div>` : `<div class="panel"><div class="vacio">Todavía no hay copias.</div></div>`)
        : x.error ? `<div class="banda error">${esc(x.error)}</div>` : cargando}`;
  },
  acciones: {
    'resp-crear': async el => { await accion('crearRespaldo', {}, { boton: el, ok: 'Copia creada' }); cache.respaldos = null; pintar(); },
    'resp-rest': async el => {
      const ok = await confirmar({ titulo: 'Restaurar copia', texto: `Vas a volver a los datos de <b>${esc(el.dataset.n)}</b>. Lo que se cargó después de esa copia deja de verse (queda guardado en otra copia que se crea antes de restaurar).`,
        extra: campo('Escribí RESTAURAR para confirmar', '<input class="entrada" name="c" autocapitalize="characters">') + '<span class="err"></span>', si: 'Restaurar', peligro: true,
        validar: c => c.querySelector('[name=c]').value.trim() !== 'RESTAURAR' ? 'Escribí RESTAURAR en mayúsculas.' : '' });
      if (!ok) return;
      await accion('restaurarRespaldo', { id: el.dataset.id, confirmacion: 'RESTAURAR' }, { boton: el, ok: 'Copia restaurada' }); cache.respaldos = null; pintar();
    }
  }
};

const historial = {
  id: 'historial', titulo: 'Historial de operaciones',
  cabecera: () => `<button class="btn" data-a="hist-act">${ic('sync')} Actualizar</button>`,
  render() {
    traer('historial', 'historial', { limite: 500 }); traer('sync', 'sincronizaciones');
    const x = cache.historial || {}, y = cache.sync || {};
    return `<div class="columnas"><div><section class="panel"><div class="enc"><h2>Operaciones</h2><span class="sec chico">últimas 500</span></div>
      ${x.datos ? `<div class="tabla-env"><table class="tabla"><thead><tr><th>Fecha</th><th>Usuario</th><th>Operación</th><th>Sobre</th></tr></thead><tbody>${x.datos.map(h => `<tr><td style="white-space:nowrap">${fecha(h.fecha, true)}</td><td>${esc(h.usuario)}</td><td>${esc(h.accion)}<div class="mini ter" style="max-width:380px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(h.detalle)}</div></td><td>${esc(h.entidad)} ${esc(h.entidadId)}</td></tr>`).join('')}</tbody></table></div>` : x.error ? `<div class="banda error">${esc(x.error)}</div>` : cargando}</section></div>
      <div><section class="panel"><div class="enc"><h2>Sincronizaciones</h2></div>${y.datos ? (y.datos.length ? `<ul class="lista">${y.datos.slice(0, 60).map(s => `<li style="padding:8px 18px"><b style="font-weight:500">${esc(s.proceso)}</b> <span class="etq ${s.estado === 'OK' ? 'ok' : 'error'} sin">${esc(s.estado)}</span><div class="mini ter">${fecha(s.fecha, true)} · ${esc(s.detalle).slice(0, 160)}</div></li>`).join('')}</ul>` : '<div class="vacio chico">Sin sincronizaciones.</div>') : cargando}</section></div></div>`;
  },
  acciones: { 'hist-act': () => { cache.historial = null; cache.sync = null; pintar(); } }
};

export default { modulos: [config, seguridad, respaldos, historial], acciones: Object.assign({}, config.acciones, seguridad.acciones, respaldos.acciones, historial.acciones) };
void conBoton;
