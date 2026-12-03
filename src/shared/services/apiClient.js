import { API_BASE_URL } from '../../config/apiConfig';

const MENSAJE_INTERRUPCION = 'La solicitud se interrumpió o tardó demasiado. Intenta nuevamente.';
const MENSAJE_RED = 'No se pudo conectar con el servidor. Revisa tu conexión e intenta nuevamente.';

function errorHttp(status, payload) {
  const detalle = typeof payload?.message === 'string' ? payload.message : '';
  const codigo = typeof payload?.error === 'string' ? payload.error : '';
  const sessionExpired =
    status === 401 ||
    (status === 403 &&
      /token.*(inválido|invalido|no es válido|no es valido|expir|venc)|jwt.*(expired|invalid)/i.test(
        `${codigo} ${detalle}`,
      ));
  let message = detalle || `No se pudo completar la solicitud (${status}).`;
  if (sessionExpired) message = 'Tu sesión ya no es válida. Vuelve a iniciar sesión.';
  else if (status === 403) message = 'No tienes permiso para acceder a este recurso.';
  else if (status === 404) message = 'No se encontró el recurso solicitado.';
  return Object.assign(new Error(message), { status, sessionExpired });
}

export function createApiClient({ baseURL = API_BASE_URL, fetchImpl = fetch } = {}) {
  return async function request(path, { token, body, signal } = {}) {
    const controller = new AbortController();
    const abort = () => controller.abort();
    if (signal?.aborted) controller.abort();
    signal?.addEventListener('abort', abort);
    const timeout = setTimeout(abort, 45000);
    try {
      const response = await fetchImpl(`${baseURL}${path}`, {
        method: body === undefined ? 'GET' : 'POST',
        headers: {
          Accept: 'application/json',
          ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        signal: controller.signal,
      }).catch(() => {
        throw new Error(controller.signal.aborted ? MENSAJE_INTERRUPCION : MENSAJE_RED);
      });
      const payload = await response.json().catch(() => null);
      if (controller.signal.aborted) throw new Error(MENSAJE_INTERRUPCION);
      if (!response.ok) {
        throw errorHttp(response.status, payload);
      }
      if (payload?.status !== 'success' || !Object.hasOwn(payload, 'data')) {
        throw new Error('El servidor devolvió una respuesta no válida.');
      }
      return payload.data;
    } finally {
      clearTimeout(timeout);
      signal?.removeEventListener('abort', abort);
    }
  };
}

export const apiRequest = createApiClient();
