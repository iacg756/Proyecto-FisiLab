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
  return leccion.tieneCuestionario === true && esId(leccion.cuestionarioId);
}

export async function iniciarCuestionario(request, cuestionarioId) {
  if (!esId(cuestionarioId)) throw new Error('El cuestionario no está disponible.');

  const intento = await request(`/cuestionarios/${cuestionarioId}/iniciar`, { body: {} });
  const preguntas = intento?.preguntas;
  if (
    !esId(intento?.intentoId) ||
    !Array.isArray(preguntas) ||
    preguntas.length !== TOTAL_PREGUNTAS ||
    !tieneIdsUnicos(preguntas) ||
    !preguntas.every(esPreguntaValida)
  ) {
    throw new Error('La API no entregó un intento con cinco preguntas de cuatro opciones.');
  }

  return {
    ...intento,
    preguntas: [...preguntas].sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0)),
  };
}

export async function responderCuestionario(request, intentoId, preguntaId, opcionSeleccionadaId) {
  const body = { preguntaId, opcionSeleccionadaId };
  try {
    const respuesta = await request(`/intentos/${intentoId}/responder`, { body });
    if (
      respuesta?.preguntaId !== preguntaId ||
      typeof respuesta.esCorrecta !== 'boolean' ||
      !tieneTexto(respuesta.explicacion) ||
      !esId(respuesta.opcionCorrectaId)
    ) {
      throw new Error('No se pudo verificar la respuesta. Reintenta con la misma opción.');
    }
    return respuesta;
  } catch (error) {
    // La API confirma que ya existe una respuesta aunque se haya perdido la primera respuesta HTTP.
    if (
      error.status !== 400 ||
      error.message !== 'Esta pregunta ya ha sido confirmada y no puede ser modificada'
    ) {
      throw error;
    }

    return { preguntaId, confirmacionDuplicada: true };
  }
}

export async function finalizarCuestionario(request, intentoId) {
  const resultado = await request(`/intentos/${intentoId}/finalizar`, { body: {} });
  if (
    resultado?.intentoId !== intentoId ||
    resultado.totalPreguntas !== TOTAL_PREGUNTAS ||
    !Number.isInteger(resultado.aciertos) ||
    resultado.aciertos < 0 ||
    resultado.aciertos > TOTAL_PREGUNTAS ||
    !Number.isFinite(resultado.calificacion) ||
    typeof resultado.aprobado !== 'boolean' ||
    resultado.aprobado !== resultado.aciertos >= 4 ||
    !Array.isArray(resultado.retroalimentacion) ||
    !resultado.retroalimentacion.every(
      (item) =>
        esId(item?.preguntaId) &&
        typeof item.acerto === 'boolean' &&
        esId(item.opcionCorrectaId) &&
        tieneTexto(item.solucion),
    )
  ) {
    throw new Error('La API no devolvió un resultado válido. Intenta finalizar nuevamente.');
  }
  return resultado;
}
