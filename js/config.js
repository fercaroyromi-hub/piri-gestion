/* Configuración de la app. La dirección del servidor NO es un secreto (todo exige sesión),
   pero cambia entre el entorno de pruebas y producción. */
export const CONFIG = {
  VERSION: '3.0.0',
  API: 'https://script.google.com/macros/s/AKfycbwAG-MtmjaH3Li5aHksgcsd3sdQ24fcJgdZKo4cntm79RlU8jlQOjE13wT5--cZs_uSeg/exec',
  ENTORNO: 'produccion',                // 'pruebas' muestra una franja; 'produccion' no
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

// Separación de entornos: si este dispositivo usó otro servidor (por ejemplo, el de pruebas en /pro3/),
// se borran la sesión, los datos guardados y la cola de ese otro servidor para que nunca se mezclen. La apariencia se conserva.
try {
  if (localStorage.getItem('piri3.servidor') !== CONFIG.API) {
    Object.keys(localStorage).filter(k => k.indexOf('piri3.') === 0 && k !== 'piri3.tema' && k !== 'piri3.api').forEach(k => localStorage.removeItem(k));
    localStorage.setItem('piri3.servidor', CONFIG.API);
  }
} catch (e) { /* almacenamiento no disponible */ }
