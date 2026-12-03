/* global __dirname */
const assert = require('node:assert/strict');
const path = require('node:path');
const test = require('node:test');
const { createLoader } = require('./loadSource.cjs');

const docente = { id: 1, rol: 'DOCENTE' };
const alumno = {
  estudianteId: 2,
  nombreCompleto: 'Estudiante de prueba',
  username: 'alumno-test',
  totalUnidades: 8,
  unidadesEstudiadas: 3,
  porcentajeAvance: 37.5,
  promedioNotas: 4.36,
};
const curso = { curso: { id: 1, nombre: 'Curso A' }, totalEstudiantes: 1, estudiantes: [alumno] };
const settle = () => new Promise(setImmediate);

function elementos(node, predicate) {
  if (Array.isArray(node)) return node.flatMap((child) => elementos(child, predicate));
  if (!node?.props) return [];
  return [
    ...(predicate(node.props) ? [node.props] : []),
    ...elementos(node.props.children, predicate),
  ];
}

// Ejecuta pantalla, ficha, validación y useRemoteData reales con transporte controlado.
function abrirPantalla(
  request,
  {
    usuario: initialUser = docente,
    params: initialParams = { cursoId: 1 },
    detalle = false,
    reporte = false,
  } = {},
) {
  let usuario = initialUser;
  let params = initialParams;
  let memoria = [];
  let cursor = 0;
  let identity;
  let updates = 0;
  const effects = [];
  const navigations = [];
  const sameDeps = (a, b) =>
    a?.length === b.length && b.every((value, i) => Object.is(value, a[i]));
  function cleanup() {
    memoria.forEach((slot) => slot?.cleanup?.());
  }
  const load = createLoader({
    react: {
      useState(initial) {
        const slots = memoria,
          index = cursor++;
        if (!(index in slots)) slots[index] = { value: initial };
        return [
          slots[index].value,
          (value) => {
            updates += 1;
            slots[index].value = typeof value === 'function' ? value(slots[index].value) : value;
          },
        ];
      },
      useEffect(effect, deps) {
        const slots = memoria,
          index = cursor++;
        if (sameDeps(slots[index]?.deps, deps)) return;
        effects.push(() => {
          slots[index]?.cleanup?.();
          slots[index] = { deps, cleanup: effect() };
        });
      },
    },
    'react-native': new Proxy(
      {},
      { get: (_, name) => (name === 'StyleSheet' ? { create: (value) => value } : name) },
    ),
    [path.resolve(__dirname, '../src/shared/context/AuthContext.jsx')]: {
      useAuth: () => ({ usuario, request }),
    },
  });
  const source = load('src/app/screens/CursoEstudiantesScreen.jsx');
  const Screen = reporte
    ? load('src/app/screens/EstudianteLeccionScreen.jsx').default
    : detalle
      ? source.EstudianteDetalleScreen
      : source.default;
  function expand(tree) {
    if (Array.isArray(tree)) return tree.map(expand);
    if (!tree?.props) return tree;
    if (typeof tree.type === 'function')
      return { ...tree, props: { ...tree.props, children: expand(tree.type(tree.props)) } };
    return { ...tree, props: { ...tree.props, children: expand(tree.props.children) } };
  }
  function render() {
    const nextIdentity = `${usuario?.id}-${usuario?.rol}-${params?.cursoId}-${params?.estudianteId}-${params?.leccionId}`;
    if (nextIdentity !== identity) {
      cleanup();
      memoria = [];
      identity = nextIdentity;
    }
    cursor = 0;
    const tree = expand(
      Screen({ route: { params }, navigation: { navigate: (...args) => navigations.push(args) } }),
    );
    effects.splice(0).forEach((effect) => effect());
    return tree;
  }
  return {
    render,
    cleanup,
    navigations,
    updates: () => updates,
    changeParams: (next) => {
      params = next;
      return render();
    },
    changeUser: (next) => {
      usuario = next;
      return render();
    },
    button: (title) => elementos(render(), (props) => props.title === title)[0],
    has: (predicate) => elementos(render(), predicate).length > 0,
    text: () =>
      elementos(render(), (props) => props.children != null)
        .flatMap((props) => props.children)
        .filter((item) => typeof item === 'string' || typeof item === 'number')
        .join(' ')
        .replace(/\s+/g, ' '),
  };
}

test('lista estudiantes y métricas del curso seleccionado mediante GET autenticado', async () => {
  const { createApiClient } = createLoader()('src/shared/services/apiClient.js');
  const calls = [];
  let finish;
  const client = createApiClient({
    fetchImpl: async (url, options) => {
      calls.push({
        path: new URL(url).pathname,
        method: options.method,
        authorization: options.headers.Authorization,
        body: options.body,
      });
      if (calls.length === 1)
        await new Promise((resolve) => {
          finish = resolve;
        });
      return { ok: true, json: async () => ({ status: 'success', data: curso }) };
    },
  });
  const screen = abrirPantalla((url, options) => client(url, { ...options, token: 'jwt-test' }));
  assert.ok(screen.has((props) => props.accessibilityLabel === 'Cargando estudiantes'));
  await settle();
  finish();
  await settle();
  assert.match(screen.text(), /Curso A/);
  assert.match(screen.text(), /Estudiante de prueba/);
  assert.match(screen.text(), /Avance general: 37,5 %/);
  assert.match(screen.text(), /Promedio de notas: 4,36/);
  assert.match(screen.text(), /Unidades estudiadas: 3 de 8/);
  screen.button('Ver detalle').onPress();
  assert.deepEqual(screen.navigations, [['EstudianteDetalle', { cursoId: 1, estudianteId: 2 }]]);
  screen.button('Actualizar estudiantes').onPress();
  screen.render();
  await settle();
  assert.deepEqual(
    calls,
    Array.from({ length: 2 }, () => ({
      path: '/api/docente/cursos/1/estudiantes',
      method: 'GET',
      authorization: 'Bearer jwt-test',
      body: undefined,
    })),
  );
  assert.equal(
    screen.has((props) => typeof props.onChangeText === 'function'),
    false,
  );
});

test('0 % y promedio 0 se muestran, mientras un promedio nulo indica Sin notas', async () => {
  for (const [promedioNotas, expected] of [
    [0, '0'],
    [null, 'Sin notas'],
  ]) {
    const screen = abrirPantalla(async () => ({
      ...curso,
      estudiantes: [{ ...alumno, porcentajeAvance: 0, promedioNotas }],
    }));
    screen.render();
    await settle();
    assert.match(screen.text(), /Avance general: 0 %/);
    assert.ok(screen.text().includes('Promedio de notas: ' + expected));
    assert.ok(!screen.text().includes('NaN'));
  }
});

test('curso vacío real no necesita totalUnidades y permite actualizar sin inventar alumnos', async () => {
  let calls = 0;
  const screen = abrirPantalla(async () =>
    ++calls === 1 ? { curso: curso.curso, totalEstudiantes: 0, estudiantes: [] } : curso,
  );
  screen.render();
  await settle();
  assert.match(screen.text(), /Este curso no tiene estudiantes/);
  assert.equal(screen.button('Ver detalle'), undefined);
  screen.button('Actualizar estudiantes').onPress();
  screen.render();
  await settle();
  assert.match(screen.text(), /Estudiante de prueba/);
  assert.ok(!screen.text().includes('Este curso no tiene estudiantes'));
});

test('la ficha vuelve a consultar el curso y muestra el estudiante indicado sin aceptar métricas de navegación', async () => {
  const calls = [];
  const screen = abrirPantalla(
    async (url) => {
      calls.push(url);
      return {
        ...curso,
        estudiantes: [
          alumno,
          {
            ...alumno,
            estudianteId: 3,
            nombreCompleto: 'Otro estudiante',
            porcentajeAvance: 25,
            promedioNotas: null,
          },
        ],
      };
    },
    { detalle: true, params: { cursoId: 1, estudianteId: 3, promedioNotas: 7 } },
  );
  screen.render();
  await settle();
  assert.match(screen.text(), /Detalle del estudiante/);
  assert.match(screen.text(), /Otro estudiante/);
  assert.match(screen.text(), /Avance general: 25 %/);
  assert.match(screen.text(), /Promedio de notas: Sin notas/);
  assert.ok(!screen.text().includes('Estudiante de prueba'));
  assert.equal(screen.button('Ver detalle'), undefined);
  screen.button('Volver a estudiantes').onPress();
  assert.deepEqual(screen.navigations, [['CursoEstudiantes', { cursoId: 1 }]]);
  assert.deepEqual(calls, ['/docente/cursos/1/estudiantes']);
});

test('estudiante ausente en el curso no muestra una ficha de otro alumno', async () => {
  const screen = abrirPantalla(async () => curso, {
    detalle: true,
    params: { cursoId: 1, estudianteId: 9 },
  });
  screen.render();
  await settle();
  assert.match(screen.text(), /El estudiante no está disponible en este curso/);
  assert.ok(!screen.text().includes('Estudiante de prueba'));
  assert.ok(screen.button('Reintentar'));
});

test('la ficha ofrece las lecciones de Física y abre el reporte del alumno y la lección elegidos', async () => {
  const calls = [];
  const screen = abrirPantalla(
    async (url) => {
      calls.push(url);
      return url === '/contenidos/fisica'
        ? { slug: 'fisica', unidades: [{ lecciones: [{ id: 8, titulo: 'Movimiento' }] }] }
        : curso;
    },
    { detalle: true, params: { cursoId: 1, estudianteId: 2 } },
  );
  screen.render();
  await settle();
  screen.button('Ver lecciones de Física').onPress();
  screen.render();
  await settle();
  screen.button('Movimiento').onPress();
  assert.deepEqual(screen.navigations, [['EstudianteLeccion', { estudianteId: 2, leccionId: 8 }]]);
  assert.deepEqual(calls, ['/docente/cursos/1/estudiantes', '/contenidos/fisica']);
});

const auditoria = {
  estudiante: { id: 2, nombreCompleto: 'Estudiante de prueba' },
  leccion: { id: 8, titulo: 'Movimiento' },
  tieneCuestionario: true,
  notaVigente: '4.60',
  aciertosTotales: 3,
  desaciertosTotales: 2,
  detallePreguntas: [
    {
      preguntaId: 31,
      enunciado: '¿Cuál es la unidad de velocidad?',
      acerto: false,
      respuestaDadaTexto: 's',
      respuestaCorrectaTexto: 'm/s',
    },
  ],
};
const paramsAuditoria = { estudianteId: 2, leccionId: 8 };

test('reporte consulta con JWT mediante GET y muestra nota vigente, aciertos y errores de solo lectura', async () => {
  const { createApiClient } = createLoader()('src/shared/services/apiClient.js');
  const calls = [];
  const client = createApiClient({
    fetchImpl: async (url, options) => {
      calls.push([
        new URL(url).pathname,
        options.method,
        options.headers.Authorization,
        options.body,
      ]);
      return { ok: true, json: async () => ({ status: 'success', data: auditoria }) };
    },
  });
  const screen = abrirPantalla((url, options) => client(url, { ...options, token: 'jwt-test' }), {
    reporte: true,
    params: paramsAuditoria,
  });
  screen.render();
  await settle();
  assert.deepEqual(calls, [
    ['/api/docente/estudiantes/2/lecciones/8', 'GET', 'Bearer jwt-test', undefined],
  ]);
  assert.match(screen.text(), /Movimiento.*Estudiante de prueba.*Solo lectura/);
  assert.match(screen.text(), /Nota vigente: 4,6.*Aciertos: 3.*Errores: 2/);
  assert.match(screen.text(), /Incorrecta.*Respuesta del estudiante: s.*Respuesta correcta: m\/s/);
  assert.equal(
    screen.has((props) => typeof props.onChangeText === 'function'),
    false,
  );
});

test('reporte no consulta para un rol distinto de docente o IDs inválidos', async () => {
  for (const options of [
    { usuario: { id: 2, rol: 'ESTUDIANTE' }, params: paramsAuditoria },
    { params: { ...paramsAuditoria, leccionId: 0 } },
  ]) {
    let calls = 0;
    const screen = abrirPantalla(
      async () => {
        calls += 1;
      },
      { reporte: true, ...options },
    );
    assert.match(screen.text(), /Acceso exclusivo|lección válida/);
    await settle();
    assert.equal(calls, 0);
  }
});

test('reporte distingue ceros de métricas ausentes y descarta datos de otro estudiante', async () => {
  for (const [data, expected] of [
    [{ ...auditoria, notaVigente: 0, aciertosTotales: 0 }, /Nota vigente: 0.*Aciertos: 0/],
    [
      {
        ...auditoria,
        tieneCuestionario: false,
        notaVigente: null,
        aciertosTotales: null,
        desaciertosTotales: null,
        detallePreguntas: null,
      },
      /Nota vigente: Sin notas.*Aciertos: No disponible.*Errores: No disponible/,
    ],
    [{ ...auditoria, estudiante: { ...auditoria.estudiante, id: 3 } }, /No se pudo interpretar/],
  ]) {
    const screen = abrirPantalla(async () => data, { reporte: true, params: paramsAuditoria });
    screen.render();
    await settle();
    assert.match(screen.text(), expected);
  }
});

test('reporte informa 403, 404 o red caída y permite volver a consultar', async () => {
  const { createApiClient } = createLoader()('src/shared/services/apiClient.js');
  for (const [status, expected] of [
    [403, /No tienes permiso/],
    [404, /No se encontró/],
    [null, /Revisa tu conexión/],
  ]) {
    let calls = 0;
    const client = createApiClient({
      fetchImpl: async () => {
        if (++calls > 1)
          return { ok: true, json: async () => ({ status: 'success', data: auditoria }) };
        if (status === null) throw new TypeError('Network request failed');
        return { ok: false, status, json: async () => ({}) };
      },
    });
    const screen = abrirPantalla(client, { reporte: true, params: paramsAuditoria });
    screen.render();
    await settle();
    assert.match(screen.text(), expected);
    assert.doesNotMatch(screen.text(), /Nota vigente/);
    screen.button('Reintentar').onPress();
    screen.render();
    await settle();
    assert.match(screen.text(), /Nota vigente: 4,6/);
  }
});

test('solo DOCENTE accede a lista y detalle, sin peticiones para otros roles', async () => {
  for (const usuario of [null, { id: 2, rol: 'ESTUDIANTE' }, { id: 3, rol: 'ADMIN' }]) {
    for (const detalle of [false, true]) {
      let calls = 0;
      const screen = abrirPantalla(
        async () => {
          calls += 1;
          return curso;
        },
        { usuario, detalle, params: { cursoId: 1, estudianteId: 2 } },
      );
      assert.match(screen.text(), /Acceso exclusivo para docentes/);
      await settle();
      assert.equal(calls, 0);
    }
  }
});

test('IDs inválidos no generan solicitudes y permiten volver al panel', async () => {
  for (const [detalle, params] of [
    [false, {}],
    [false, { cursoId: 0 }],
    [false, { cursoId: '1' }],
    [true, { cursoId: 1 }],
    [true, { cursoId: 1, estudianteId: -1 }],
  ]) {
    let calls = 0;
    const screen = abrirPantalla(
      async () => {
        calls += 1;
        return curso;
      },
      { detalle, params },
    );
    assert.match(screen.text(), /No se recibió un curso o estudiante válido/);
    screen.button('Volver a cursos').onPress();
    await settle();
    assert.equal(calls, 0);
    assert.deepEqual(screen.navigations, [['Docente']]);
  }
});

test('rechazos HTTP y fallos de conexión se distinguen de un curso vacío y se pueden reintentar', async () => {
  for (const status of [403, 404, 500, undefined]) {
    let calls = 0;
    const message = status ? 'La consulta fue rechazada' : 'Sin conexión';
    const screen = abrirPantalla(async () => {
      if (++calls === 1) throw Object.assign(new Error(message), { status });
      return curso;
    });
    screen.render();
    await settle();
    assert.ok(screen.text().includes(message));
    assert.ok(!screen.text().includes('Este curso no tiene estudiantes'));
    screen.button('Reintentar').onPress();
    screen.render();
    await settle();
    assert.match(screen.text(), /Estudiante de prueba/);
  }
});

test('respuesta incompleta, de otro curso o con métricas inválidas no muestra notas falsas', async () => {
  const invalid = [
    null,
    {},
    { ...curso, curso: { id: 2, nombre: 'Otro curso' } },
    { ...curso, estudiantes: {} },
  ];
  for (const change of [
    { porcentajeAvance: null },
    { porcentajeAvance: 101 },
    { porcentajeAvance: -1 },
    { porcentajeAvance: 'desconocido' },
    { promedioNotas: undefined },
    { promedioNotas: -1 },
    { unidadesEstudiadas: 9 },
    { totalUnidades: undefined },
    { estudianteId: 0 },
    { nombreCompleto: '' },
  ])
    invalid.push({ ...curso, estudiantes: [{ ...alumno, ...change }] });
  invalid.push({ ...curso, estudiantes: [alumno, alumno] });
  for (const data of invalid) {
    const screen = abrirPantalla(async () => data);
    screen.render();
    await settle();
    assert.match(screen.text(), /No se pudo interpretar/);
    assert.equal(screen.button('Ver detalle'), undefined);
    assert.ok(!screen.text().includes('Promedio de notas:'));
  }
});

test('admite decimales serializados y el total de unidades del contrato inicial', () => {
  const { normalizarEstudiantesCurso } = createLoader()(
    'src/shared/features/teacher-dashboard/estudiantes.js',
  );
  const { totalUnidades, ...withoutTotal } = alumno;
  const result = normalizarEstudiantesCurso(
    {
      ...curso,
      totalUnidades,
      estudiantes: [
        {
          ...withoutTotal,
          porcentajeAvance: '37.5',
          promedioNotas: '4.36',
          unidadesEstudiadas: '3',
        },
      ],
    },
    1,
  );
  assert.equal(result.estudiantes[0].porcentajeAvance, 37.5);
  assert.equal(result.estudiantes[0].promedioNotas, 4.36);
  assert.equal(result.estudiantes[0].totalUnidades, 8);
});

test('cambiar de curso cancela la lectura y descarta la respuesta anterior', async () => {
  const pending = [];
  const screen = abrirPantalla(
    (url, options) =>
      new Promise((resolve) => pending.push({ url, signal: options.signal, resolve })),
  );
  screen.render();
  await settle();
  screen.changeParams({ cursoId: 2 });
  assert.equal(pending[0].signal.aborted, true);
  await settle();
  pending[1].resolve({ curso: { id: 2, nombre: 'Curso B' }, estudiantes: [] });
  await settle();
  pending[0].resolve(curso);
  await settle();
  assert.match(screen.text(), /Curso B/);
  assert.match(screen.text(), /Este curso no tiene estudiantes/);
  assert.ok(!screen.text().includes('Estudiante de prueba'));
  screen.cleanup();
});

test('cerrar sesión durante la consulta impide aplicar una respuesta tardía', async () => {
  let finish, signal;
  const screen = abrirPantalla(
    (url, options) =>
      new Promise((resolve) => {
        finish = resolve;
        signal = options.signal;
      }),
  );
  screen.render();
  await settle();
  screen.changeUser(null);
  const updates = screen.updates();
  assert.equal(signal.aborted, true);
  finish(curso);
  await settle();
  assert.equal(screen.updates(), updates);
  assert.match(screen.text(), /Acceso exclusivo para docentes/);
});
