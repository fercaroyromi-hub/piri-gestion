/* Asistente Pirí · consultas sobre ventas, stock, producción, cobros y agenda con datos reales.
   Solo lectura: nunca registra ni modifica nada. Siempre indica período y origen del dato. */
import { esc, ic } from '../util.js';
import { D } from '../datos.js';
import { S, pintar } from '../app.js';
import { leer } from '../api.js';

const V = () => S.vista.asis || (S.vista.asis = { charla: [], ocupado: false });

function respuestaHTML(r) {
  return `<div style="white-space:pre-wrap">${esc(r.texto)}</div>
    ${r.tabla && r.tabla.filas && r.tabla.filas.length ? `<div class="tabla-env" style="margin-top:10px"><table class="tabla"><thead><tr>${r.tabla.columnas.map(c => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${r.tabla.filas.map(f => `<tr>${f.map(x => `<td>${esc(x)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : ''}
    <div class="mini ter" style="margin-top:8px">${ic('info', 'ch')} ${esc(r.fuente || '')}${r.periodo ? ' · Período: ' + esc(r.periodo) : ''}</div>
    ${r.accion ? `<button class="btn chico" style="margin-top:8px" data-ir="${esc(r.accion.ir)}" ${r.accion.filtro ? `data-q='{"f":"${esc(r.accion.filtro)}"}'` : ''}>Ir a la sección ${ic('derecha', 'ch')}</button>` : ''}`;
}

export default {
  id: 'asistente', titulo: 'Asistente',
  render() {
    const v = V(), a = D().asistente || { sugerencias: [] };
    return `<div style="max-width:780px">
      <div class="banda info">${ic('info')}<div>Respondo con los datos de Pirí Gestión y te digo de qué período y fuente salen. Solo consulto: no registro ventas, cobros ni cambios de stock. ${a.avanzado ? 'Asistente avanzado (Gemini) conectado.' : 'Por ahora respondo consultas frecuentes; el asistente avanzado (Gemini) no está conectado.'}</div></div>
      <div id="asis-charla">${v.charla.map(m => m.de === 'yo' ? `<div style="display:flex;justify-content:flex-end;margin:10px 0"><div class="panel" style="background:var(--cobre-suave);border-color:transparent;padding:10px 14px;max-width:85%">${esc(m.texto)}</div></div>`
        : `<div class="panel" style="margin:10px 0"><div class="cuerpo">${m.error ? `<span style="color:var(--error)">${esc(m.error)}</span>` : respuestaHTML(m.r)}</div></div>`).join('')}
        ${v.ocupado ? '<div class="panel" style="margin:10px 0"><div class="cuerpo sec">Consultando…</div></div>' : ''}</div>
      ${!v.charla.length ? `<div class="chips" style="margin:14px 0">${a.sugerencias.map(s => `<button class="chip" data-a="asis-sug" data-v="${esc(s)}">${esc(s)}</button>`).join('')}</div>` : ''}
      <form id="asis-form" class="acciones" style="margin-top:14px" onsubmit="return false"><input class="entrada" style="flex:1" name="q" placeholder="Escribí tu consulta" autocomplete="off" aria-label="Consulta"><button class="btn prim" data-a="asis-enviar" ${v.ocupado ? 'disabled' : ''}>Preguntar</button></form>
    </div>`;
  },
  montar(c) { const i = c.querySelector('[name=q]'); if (i && window.innerWidth > 860) i.focus(); c.querySelector('#asis-form').onsubmit = ev => { ev.preventDefault(); enviar(i.value); }; },
  acciones: {
    'asis-sug': el => enviar(el.dataset.v),
    'asis-enviar': () => enviar(document.querySelector('#asis-form [name=q]').value)
  }
};
async function enviar(texto) {
  const v = V(); texto = String(texto || '').trim();
  if (!texto || v.ocupado) return;
  v.charla.push({ de: 'yo', texto }); v.ocupado = true; pintar();
  try { v.charla.push({ de: 'asis', r: await leer('asistente', { pregunta: texto }) }); }
  catch (e) { v.charla.push({ de: 'asis', error: e.message }); }
  finally { v.ocupado = false; pintar(); window.scrollTo(0, document.body.scrollHeight); }
}
