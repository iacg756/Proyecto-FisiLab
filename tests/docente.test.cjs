/* global __dirname */
const assert = require('node:assert/strict');
const path = require('node:path');
const test = require('node:test');
const { createLoader } = require('./loadSource.cjs');

const docente = { id: 1, rol: 'DOCENTE', nombreCompleto: 'Docente de prueba' };
const cursos = [
  { id: 1, nombre: '4to Medio A' },
  { id: 2, nombre: '4to Medio B' },
];
const settle = () => new Promise(setImmediate);

function elementos(node, predicate) {
  if (Array.isArray(node)) return node.flatMap((child) => elementos(child, predicate));
  if (!node?.props) return [];
  return [
    ...(predicate(node.props) ? [node.props] : []),
    ...elementos(node.props.children, predicate),
  ];
}

// Usa la pantalla, validación y hook reales; sustituye transporte y entorno nativo.
function abrirPantalla(request, initialUser = docente) {
  let usuario = initialUser;
  let memoria = [];
  let cursor = 0;
  let key;
  const effects = [];
  let updates = 0;
  const navigations = [];
  function cleanup() {
    memoria.forEach((slot) => slot?.cleanup?.());
  }
  const sameDeps = (a, b) =>
    a?.length === b.length && b.every((value, i) => Object.is(value, a[i]));
  const load = createLoader({
    react: {
      useState(initial) {
        const slots = memoria;
        const index = cursor++;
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
        const slots = memoria;
        const index = cursor++;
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
  const Screen = load('src/app/screens/TeacherHomeScreen.jsx').default;
  function render() {
    let tree = Screen({ navigation: { navigate: (...args) => navigations.push(args) } });
    if (typeof tree.type === 'function') {
      if (tree.key !== key) {
        cleanup();
        memoria = [];
        key = tree.key;
      }
      cursor = 0;
      tree = tree.type(tree.props);
      effects.splice(0).forEach((effect) => effect());
    } else if (key !== undefined) {
      cleanup();
      memoria = [];
      key = undefined;
    }
    return tree;
  }
  return {
    render,
    cleanup,
    navigations,
    updates: () => updates,
    changeUser: (next) => {
      usuario = next;
      return render();
    },
    text: () =>
      elementos(render(), (props) => props.children != null)
        .flatMap((props) => props.children)
        .filter((child) => typeof child === 'string')
        .join(' '),
    button: (title) => elementos(render(), (props) => props.title === title)[0],
    buttons: (title) => elementos(render(), (props) => props.title === title),
    has: (predicate) => elementos(render(), predicate).length > 0,
  };
}

test('solo DOCENTE puede consultar o ver cursos, incluso abriendo directamente la pantalla', async () => {
  for (const usuario of [null, { id: 2, rol: 'ESTUDIANTE' }, { id: 3, rol: 'ADMIN' }, {}]) {
    let calls = 0;
    const screen = abrirPantalla(async () => {
      calls += 1;
      return cursos;
    }, usuario);
    assert.match(screen.text(), /Acceso exclusivo para docentes/);
    await settle();
    assert.equal(calls, 0);
    assert.ok(!screen.text().includes('4to Medio'));
    assert.equal(screen.button('Actualizar cursos'), undefined);
  }
});

test('muestra carga, consulta GET autenticado y lista cursos sin acciones de escritura', async () => {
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
      return { ok: true, json: async () => ({ status: 'success', data: cursos }) };
    },
  });
  const screen = abrirPantalla((url, options) => client(url, { ...options, token: 'jwt-test' }));
  assert.ok(screen.has((props) => props.accessibilityLabel === 'Cargando cursos'));
  await settle();
  finish();
  await settle();
  assert.ok(screen.text().includes('4to Medio A'));
  assert.ok(screen.text().includes('4to Medio B'));
  assert.match(screen.text(), /solo lectura/);
  assert.equal(
    screen.has(
      (props) => typeof props.title === 'string' && /crear|editar|eliminar/i.test(props.title),
    ),
    false,
  );
  assert.equal(
    screen.has((props) => typeof props.onChangeText === 'function'),
    false,
  );
  screen.button('Actualizar cursos').onPress();
  screen.render();
  await settle();
  assert.deepEqual(
    calls,
    Array.from({ length: 2 }, () => ({
      path: '/api/docente/cursos',
      method: 'GET',
      authorization: 'Bearer jwt-test',
      body: undefined,
    })),
  );
});

test('sin cursos ofrece un mensaje claro y puede consultar una asignación posterior', async () => {
  let calls = 0;
  const screen = abrirPantalla(async () => (++calls === 1 ? [] : cursos));
  screen.render();
  await settle();
  assert.match(screen.text(), /No tienes cursos asignados/);
  assert.ok(!screen.text().includes('No se pudo'));
  screen.button('Actualizar cursos').onPress();
  screen.render();
  await settle();
  assert.ok(screen.text().includes('4to Medio A'));
  assert.ok(!screen.text().includes('No tienes cursos asignados'));
});

test('acepta el listado del contrato y el formato agrupado sin confundir lista vacía con error', async () => {
  for (const data of [cursos, { cursos }, [], { cursos: [] }]) {
    const screen = abrirPantalla(async () => data);
    screen.render();
    await settle();
    assert.ok(!screen.text().includes('No se pudo interpretar'));
    assert.ok(screen.button('Actualizar cursos'));
  }
});

test('rechaza cursos incompletos o IDs duplicados en lugar de mostrar filas vacías', async () => {
  for (const data of [
    null,
    {},
    [null],
    [{ id: 1 }],
    [{ id: 1, nombre: ' ' }],
    [{ id: '1', nombre: 'Curso' }],
    [{ id: 0, nombre: 'Curso' }],
    [cursos[0], cursos[0]],
  ]) {
    const screen = abrirPantalla(async () => data);
    screen.render();
    await settle();
    assert.match(screen.text(), /No se pudo interpretar la lista de cursos/);
    assert.ok(screen.button('Reintentar'));
    assert.ok(!screen.text().includes('No tienes cursos asignados'));
  }
});

test('un error HTTP o de conexión no se interpreta como falta de cursos y permite reintentar', async () => {
  for (const status of [403, 500, undefined]) {
    let calls = 0;
    const message = status ? 'El servidor rechazó la consulta' : 'Sin conexión';
    const screen = abrirPantalla(async () => {
      if (++calls === 1) throw Object.assign(new Error(message), { status });
      return cursos;
    });
    screen.render();
    await settle();
    assert.ok(screen.text().includes(message));
    assert.ok(!screen.text().includes('No tienes cursos asignados'));
    screen.button('Reintentar').onPress();
    screen.render();
    await settle();
    assert.ok(screen.text().includes('4to Medio A'));
    assert.equal(calls, 2);
  }
});

test('cambiar a estudiante durante la carga cancela la consulta y no muestra su respuesta tardía', async () => {
  let finish;
  let signal;
  const screen = abrirPantalla(
    (url, options) =>
      new Promise((resolve) => {
        finish = resolve;
        signal = options.signal;
      }),
  );
  screen.render();
  await settle();
  screen.changeUser({ id: 2, rol: 'ESTUDIANTE' });
  assert.equal(signal.aborted, true);
  const updates = screen.updates();
  finish(cursos);
  await settle();
  assert.equal(screen.updates(), updates);
  assert.match(screen.text(), /Acceso exclusivo para docentes/);
  assert.ok(!screen.text().includes('4to Medio A'));
});

test('cambiar de docente descarta los cursos de la sesión anterior', async () => {
  let calls = 0;
  const screen = abrirPantalla(async () =>
    ++calls === 1 ? cursos : [{ id: 3, nombre: 'Otro curso' }],
  );
  screen.render();
  await settle();
  assert.ok(screen.text().includes('4to Medio A'));
  screen.changeUser({ ...docente, id: 9, nombreCompleto: 'Otro docente' });
  assert.ok(screen.has((props) => props.accessibilityLabel === 'Cargando cursos'));
  await settle();
  assert.ok(screen.text().includes('Otro curso'));
  assert.ok(!screen.text().includes('4to Medio A'));
  assert.equal(calls, 2);
});

test('cada curso abre su lista de estudiantes con el ID correcto', async () => {
  const screen = abrirPantalla(async () => cursos);
  screen.render();
  await settle();
  screen.buttons('Ver estudiantes')[1].onPress();
  assert.deepEqual(screen.navigations, [['CursoEstudiantes', { cursoId: 2 }]]);
});
