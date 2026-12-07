const TOTAL_PREGUNTAS = 5;
const OPCIONES_POR_PREGUNTA = 4;

function esId(value) {
  return Number.isSafeInteger(value) && value > 0;
}

function tieneTexto(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function tieneIdsUnicos(items) {
  const ids = items.map((item) => item?.id);
  return ids.every(esId) && new Set(ids).size === ids.length;
}

function esPreguntaValida(pregunta) {
  if (!pregunta || typeof pregunta !== 'object') return false;
  const { enunciado, opciones } = pregunta;
  return (
    tieneTexto(enunciado) &&
    Array.isArray(opciones) &&
    opciones.length === OPCIONES_POR_PREGUNTA &&
    tieneIdsUnicos(opciones) &&
    opciones.every((opcion) => tieneTexto(opcion.texto))
  );
}

export function tieneCuestionario(leccion) {
  return leccion?.tieneCuestionario === true && esId(leccion.cuestionarioId);
}

export async function iniciarCuestionario(request, cuestionarioId) {
  if (!esId(cuestionarioId)) throw new Error('El cuestionario no está disponible.');

  const intento = await request(`/cuestionarios/${cuestionarioId}/iniciar`, { body: {} });
  const preguntas = intento?.preguntas;
  if (!esId(intento?.intentoId)) {
    throw new Error('El servidor no devolvió un intento válido para este cuestionario.');
  }
  if (!Array.isArray(preguntas)) {
    throw new Error('El servidor no devolvió la lista de preguntas del cuestionario.');
  }
  if (preguntas.length !== TOTAL_PREGUNTAS) {
    throw new Error(
      `Este cuestionario tiene ${preguntas.length} de ${TOTAL_PREGUNTAS} preguntas. ` +
        'Faltan preguntas en el backend; deben completarse desde Swagger.',
    );
  }
  if (!tieneIdsUnicos(preguntas)) {
    throw new Error('El cuestionario tiene preguntas sin ID válido o con IDs repetidos.');
  }
  const posicionInvalida = preguntas.findIndex((pregunta) => !esPreguntaValida(pregunta));
  if (posicionInvalida !== -1) {
    const pregunta = preguntas[posicionInvalida];
    const cantidad = Array.isArray(pregunta?.opciones) ? pregunta.opciones.length : 0;
    throw new Error(
      `La pregunta ${posicionInvalida + 1} del cuestionario no tiene datos válidos ` +
        `(${cantidad} de ${OPCIONES_POR_PREGUNTA} opciones detectadas). ` +
        'Revisa sus opciones en el backend.',
    );
  }

  return {
    ...intento,
    preguntas: [...preguntas].sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0)),
  };
}

export async function responderCuestionario(request, intentoId, preguntaId, opcionSeleccionadaId) {
  if (!esId(intentoId) || !esId(preguntaId) || !esId(opcionSeleccionadaId)) {
    throw new Error('No se puede confirmar una respuesta inválida.');
  }
  const respuesta = await request(`/intentos/${intentoId}/responder`, {
    body: { preguntaId, opcionSeleccionadaId },
  });
  if (respuesta?.preguntaId !== preguntaId || typeof respuesta.esCorrecta !== 'boolean') {
    throw new Error('No se pudo verificar la respuesta. No avances sin confirmación.');
  }
  return respuesta;
}

export async function finalizarCuestionario(request, intentoId) {
  if (!esId(intentoId)) throw new Error('No existe un intento válido.');
  const resultado = await request(`/intentos/${intentoId}/finalizar`, { body: {} });
  if (
    resultado?.intentoId !== intentoId ||
    resultado.totalPreguntas !== TOTAL_PREGUNTAS ||
    !Number.isInteger(resultado.aciertos) ||
    resultado.aciertos < 0 ||
    resultado.aciertos > TOTAL_PREGUNTAS ||
    !Number.isFinite(resultado.calificacion) ||
    typeof resultado.aprobado !== 'boolean'
  ) {
    throw new Error('La API no devolvió un resultado válido. Intenta finalizar nuevamente.');
  }
  return resultado;
}
