export async function marcarLeccionEstudiada(request, leccion) {
  if (
    !Number.isSafeInteger(leccion?.id) ||
    leccion.id <= 0 ||
    leccion.tieneCuestionario !== false
  ) {
    throw new Error('Solo puedes marcar manualmente una lección sin cuestionario.');
  }

  const progreso = await request(`/lecciones/${leccion.id}/marcar-estudiado`, { body: {} });
  if (
    progreso?.leccionId !== leccion.id ||
    progreso.estado !== 'ESTUDIADO' ||
    typeof progreso.unidadCompletada !== 'boolean'
  ) {
    throw new Error('No se pudo confirmar el estado de la lección. Intenta nuevamente.');
  }
  return progreso;
}
