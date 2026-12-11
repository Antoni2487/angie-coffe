// Desarrollo: la API se busca en el mismo host que sirve la página (puerto 5080),
// así el link del QR funciona desde un celular en la misma red.
const host = typeof location !== 'undefined' ? location.hostname : 'localhost';

export const environment = {
  production: false,
  apiUrl: `http://${host}:5080/api`,
  /** Vacío = usar el origen actual de la página para armar los links de los QR. */
  publicUrl: ''
};
