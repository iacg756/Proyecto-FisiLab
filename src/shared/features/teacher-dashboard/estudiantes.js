export function esIdValido(value) {
  return Number.isSafeInteger(value) && value > 0;
}

function numero(value) {
  if (typeof value !== 'number' && (typeof value !== 'string' || !value.trim())) return null;
  const result = Number(value);
  return Number.isFinite(result) ? result : null;
}

export function normalizarEstudiantesCurso(data, cursoId) {
  if (
    !esIdValido(cursoId) ||
    data?.curso?.id !== cursoId ||
    typeof data.curso.nombre !== 'string' ||
    !data.curso.nombre.trim() ||
    !Array.isArray(data.estudiantes)
  )
    return null;
  const ids = new Set();
  const estudiantes = [];
  for (const item of data.estudiantes) {
    if (
      !esIdValido(item?.estudianteId) ||
      ids.has(item.estudianteId) ||
      typeof item.nombreCompleto !== 'string' ||
      !item.nombreCompleto.trim() ||
      typeof item.username !== 'string' ||
      !item.username.trim()
    )
      return null;
    const porcentajeAvance = numero(item.porcentajeAvance);
    const promedioNotas = item.promedioNotas === null ? null : numero(item.promedioNotas);
    const unidadesEstudiadas = numero(item.unidadesEstudiadas);
    // Producción entrega el total por alumno; el contrato inicial lo ubicaba en el curso.
    const totalUnidades = numero(
      Object.hasOwn(item, 'totalUnidades') ? item.totalUnidades : data.totalUnidades,
    );
    if (
      porcentajeAvance === null ||
      porcentajeAvance < 0 ||
      porcentajeAvance > 100 ||
      (item.promedioNotas !== null && (promedioNotas === null || promedioNotas < 0)) ||
      !Number.isSafeInteger(totalUnidades) ||
      totalUnidades < 0 ||
      !Number.isSafeInteger(unidadesEstudiadas) ||
      unidadesEstudiadas < 0 ||
      unidadesEstudiadas > totalUnidades
    )
      return null;
    ids.add(item.estudianteId);
    estudiantes.push({
      estudianteId: item.estudianteId,
      nombreCompleto: item.nombreCompleto.trim(),
      username: item.username.trim(),
      porcentajeAvance,
      promedioNotas,
      unidadesEstudiadas,
      totalUnidades,
    });
  }
  return { curso: data.curso, estudiantes };
}

export function formatearMetrica(value) {
  return value === null ? 'Sin notas' : value.toLocaleString('es-BO', { maximumFractionDigits: 2 });
}
