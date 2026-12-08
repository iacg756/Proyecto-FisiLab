// apiClient ya extrae el campo data de la respuesta de la API.
export function normalizarCursos(data) {
  const cursos = Array.isArray(data) ? data : data?.cursos;
  if (!Array.isArray(cursos)) return null;

  const ids = new Set();
  for (const curso of cursos) {
    if (
      !Number.isSafeInteger(curso?.id) ||
      curso.id <= 0 ||
      typeof curso.nombre !== 'string' ||
      !curso.nombre.trim() ||
      ids.has(curso.id)
    )
      return null;
    ids.add(curso.id);
  }
  return cursos;
}
