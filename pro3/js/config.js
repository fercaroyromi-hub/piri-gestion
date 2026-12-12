/* Configuración de la app. La dirección del servidor NO es un secreto (todo exige sesión),
   pero cambia entre el entorno de pruebas y producción. */
export const CONFIG = {
  VERSION: '3.0.0-rc1',
  API: 'https://script.google.com/macros/s/AKfycbxGGRY1CVoLM0U4gqTOed6Gcz8TOYDFK9sN5_E2lc5-JCp9n89WIjalrtD9WFXg0WVz/exec',
  ENTORNO: 'pruebas',                // 'pruebas' muestra una franja; 'produccion' no
  CADA_PING_MS: 45000,               // cada cuánto se pregunta si hay cambios
  TIEMPO_ESPERA_MS: 45000
};
// Permite apuntar a otro servidor para pruebas sin tocar el código: ?api=URL (se recuerda en este dispositivo)
try {
  const q = new URLSearchParams(location.search).get('api');
  if (q && /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$|^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//.test(q)) localStorage.setItem('piri3.api', q);
  const g = localStorage.getItem('piri3.api');
  if (g) CONFIG.API = g;
} catch (e) { /* almacenamiento no disponible */ }
