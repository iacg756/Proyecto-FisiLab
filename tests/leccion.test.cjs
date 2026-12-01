/* global __dirname */
const assert = require('node:assert/strict');
const path = require('node:path');
const test = require('node:test');
const { createLoader } = require('./loadSource.cjs');

const leccion = {
  id: 3,
  titulo: 'Segunda Ley de Newton',
  definicion: 'La fuerza neta es igual a la masa por la aceleración.\nF = m · a.',
  ejemplo: 'Una masa de 2 kg con aceleración de 3 m/s² recibe una fuerza de 6 N.',
  tieneCuestionario: false,
  cuestionarioId: null,
  estadoEstudiante: 'PENDIENTE',
};
const settle = () => new Promise(setImmediate);

function elementos(node, predicate) {
  if (Array.isArray(node)) return node.flatMap((child) => elementos(child, predicate));
  if (!node?.props) return [];
  return [
    ...(predicate(node.props) ? [node.props] : []),
    ...elementos(node.props.children, predicate),
  ];
}

// Usa la pantalla y useRemoteData reales; sustituye solo React/nativo y el transporte.
function abrirPantalla(request, params = { leccionId: 3 }, { home = false } = {}) {
  let memoria = [];
  let cursor = 0;
  let key;
  let effects = [];
  let updates = 0;
  let focused = true;
  const navigations = [];
  const sameDeps = (a, b) =>
    a?.length === b.length && b.every((value, i) => Object.is(value, a[i]));
  function cleanup() {
    memoria.forEach((slot) => slot?.cleanup?.());
  }
  const load = createLoader({
    react: {
      useRef(current) {
        const index = cursor++;
        if (!(index in memoria)) memoria[index] = { current };
        return memoria[index];
      },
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
      useAuth: () => ({ request, usuario: { nombreCompleto: 'Estudiante de prueba' } }),
    },
    '@react-navigation/native': {
      useIsFocused: () => focused,
      useNavigation: () => ({ navigate: (...args) => navigations.push(args) }),
    },
  });
  const Screen = home
    ? load('src/modules/fisica/index.js').FisicaHomeScreen
    : load('src/modules/fisica/screens/LeccionDetalleScreen.jsx').default;
  function render() {
    cursor = 0;
    let tree = Screen({
      route: { params },
      navigation: { navigate: (...args) => navigations.push(args) },
    });
    if (typeof tree.type === 'function') {
      if (key !== tree.key) {
        cleanup();
        memoria = [];
        key = tree.key;
      }
      cursor = 0;
      tree = tree.type(tree.props);
    }
    effects.splice(0).forEach((effect) => effect());
    return tree;
  }
  return {
    render,
    navigations,
    updates: () => updates,
    cleanup,
    focus: (value) => {
      focused = value;
      return render();
    },
    change: (nextParams) => {
      params = nextParams;
      return render();
    },
    button: (title) => elementos(render(), (props) => props.title === title)[0],
    has: (predicate) => elementos(render(), predicate).length > 0,
    text: () =>
      elementos(render(), (props) => props.children != null)
        .flatMap((props) => props.children)
        .filter((child) => typeof child === 'string')
        .join(' '),
  };
}

test('carga GET /lecciones/:id con Bearer y presenta definición y ejemplo reales de la respuesta', async () => {
  const { createApiClient } = createLoader()('src/shared/services/apiClient.js');
  const calls = [];
  let finish;
  const client = createApiClient({
    fetchImpl: async (url, options) => {
      calls.push({
        path: new URL(url).pathname,
        method: options.method,
        headers: options.headers,
        body: options.body,
      });
      await new Promise((resolve) => {
        finish = resolve;
      });
      return { ok: true, json: async () => ({ status: 'success', data: leccion }) };
    },
  });
  const screen = abrirPantalla((url, options) => client(url, { ...options, token: 'test-token' }));
  assert.ok(screen.has((props) => props.accessibilityLabel === 'Cargando lección'));
  await settle();
  assert.equal(calls[0].path, '/api/lecciones/3');
  assert.equal(calls[0].method, 'GET');
  assert.equal(calls[0].headers.Authorization, 'Bearer test-token');
  assert.equal(calls[0].body, undefined);
  finish();
  await settle();
  assert.ok(screen.text().includes(leccion.definicion));
  assert.ok(screen.text().includes(leccion.ejemplo));
  assert.equal(screen.button('Abrir cuestionario'), undefined);
  assert.match(screen.text(), /no tiene cuestionario/);
});

test('solo muestra acceso al cuestionario si el detalle lo habilita y tiene un ID válido', async () => {
  for (const cuestionarioId of [1, null, 0, '1']) {
    const calls = [];
    const screen = abrirPantalla(async (url) => {
      calls.push(url);
      return { ...leccion, tieneCuestionario: true, cuestionarioId };
    });
    screen.render();
    await settle();
    if (cuestionarioId === 1) {
      screen.button('Abrir cuestionario').onPress();
      assert.deepEqual(screen.navigations, [
        ['Cuestionario', { cuestionarioId: 1, titulo: leccion.titulo }],
      ]);
    } else {
      assert.equal(screen.button('Abrir cuestionario'), undefined);
      assert.match(screen.text(), /cuestionario.*no está disponible/);
    }
    // Consultar o navegar no inicia intentos ni escribe progreso.
    assert.deepEqual(calls, ['/lecciones/3']);
  }
});

test('tieneCuestionario false prevalece aunque la respuesta contenga un ID de cuestionario', async () => {
  const screen = abrirPantalla(async () => ({ ...leccion, cuestionarioId: 1 }));
  screen.render();
  await settle();
  assert.equal(screen.button('Abrir cuestionario'), undefined);
});

test('ID ausente o inválido no consulta API y permite volver a Física', async () => {
  for (const leccionId of [undefined, null, 0, -1, 1.5, '3', Number.MAX_SAFE_INTEGER + 1]) {
    let requests = 0;
    const screen = abrirPantalla(
      async () => {
        requests += 1;
      },
      { leccionId },
    );
    assert.match(screen.text(), /No se recibió una lección válida/);
    screen.button('Volver a Física').onPress();
    await settle();
    assert.equal(requests, 0);
    assert.deepEqual(screen.navigations, [['Fisica']]);
  }
});

test('un error 404 o de conexión muestra Reintentar y puede recuperarse', async () => {
  for (const message of ['Lección no encontrada', 'Sin conexión']) {
    let calls = 0;
    const screen = abrirPantalla(async () => {
      if (++calls === 1) throw new Error(message);
      return leccion;
    });
    screen.render();
    await settle();
    assert.ok(screen.text().includes(message));
    assert.equal(screen.button('Abrir cuestionario'), undefined);
    screen.button('Reintentar').onPress();
    screen.render();
    await settle();
    assert.ok(screen.text().includes(leccion.titulo));
    assert.equal(calls, 2);
  }
});

test('respuesta incompleta o de otra lección no habilita cuestionario', async () => {
  for (const data of [
    null,
    {},
    { ...leccion, id: 9 },
    { ...leccion, definicion: null },
    { ...leccion, ejemplo: undefined },
    { ...leccion, tieneCuestionario: 'true' },
  ]) {
    const screen = abrirPantalla(async () => data);
    screen.render();
    await settle();
    assert.match(screen.text(), /No se pudo interpretar/);
    assert.ok(screen.button('Reintentar'));
    assert.equal(screen.button('Abrir cuestionario'), undefined);
  }
});

test('definición o ejemplo vacíos se identifican sin inventar contenido', async () => {
  const screen = abrirPantalla(async () => ({ ...leccion, definicion: ' ', ejemplo: '' }));
  screen.render();
  await settle();
  assert.match(screen.text(), /No hay una definición disponible/);
  assert.match(screen.text(), /No hay un ejemplo disponible/);
});

test('cambiar de lección cancela la anterior e impide mostrar su respuesta tardía', async () => {
  const pending = [];
  const screen = abrirPantalla(
    (url, options) =>
      new Promise((resolve) => pending.push({ url, signal: options.signal, resolve })),
  );
  screen.render();
  await settle();
  screen.change({ leccionId: 4 });
  assert.equal(pending[0].signal.aborted, true);
  assert.ok(screen.has((props) => props.accessibilityLabel === 'Cargando lección'));
  await settle();
  pending[1].resolve({ ...leccion, id: 4, titulo: 'Otra lección' });
  await settle();
  pending[0].resolve(leccion);
  await settle();
  assert.match(screen.text(), /Otra lección/);
  assert.ok(!screen.text().includes(leccion.titulo));
  screen.cleanup();
});

test('salir durante la carga cancela la petición y evita actualizar la pantalla desmontada', async () => {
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
  screen.cleanup();
  const updates = screen.updates();
  assert.equal(signal.aborted, true);
  finish(leccion);
  await settle();
  assert.equal(screen.updates(), updates);
});

test('marcar estudiada envía POST autenticado y cambia el estado solo tras confirmación de API', async () => {
  const { createApiClient } = createLoader()('src/shared/services/apiClient.js');
  const calls = [];
  let finish;
  const client = createApiClient({
    fetchImpl: async (url, options) => {
      calls.push({
        path: new URL(url).pathname,
        method: options.method,
        headers: options.headers,
        body: options.body,
      });
      if (options.method === 'POST') {
        await new Promise((resolve) => {
          finish = resolve;
        });
        return {
          ok: true,
          json: async () => ({
            status: 'success',
            data: { leccionId: 3, estado: 'ESTUDIADO', unidadCompletada: true },
          }),
        };
      }
      return { ok: true, json: async () => ({ status: 'success', data: leccion }) };
    },
  });
  const screen = abrirPantalla((url, options) => client(url, { ...options, token: 'jwt-test' }));
  screen.render();
  await settle();
  assert.match(screen.text(), /Estado: Pendiente/);
  const staleButton = screen.button('Marcar como estudiada');
  const saving = staleButton.onPress();
  staleButton.onPress();
  assert.match(screen.text(), /Estado: Pendiente/);
  assert.equal(screen.button('Guardando…').loading, true);
  assert.equal(calls.length, 2);
  assert.equal(calls[1].path, '/api/lecciones/3/marcar-estudiado');
  assert.equal(calls[1].method, 'POST');
  assert.equal(calls[1].headers.Authorization, 'Bearer jwt-test');
  assert.deepEqual(JSON.parse(calls[1].body), {});
  finish();
  await saving;
  assert.match(screen.text(), /Estado: Estudiado/);
  assert.match(screen.text(), /Unidad completada/);
  assert.equal(screen.button('Lección estudiada').disabled, true);
  await staleButton.onPress();
  assert.equal(calls.length, 2);
});

test('con cuestionario no hay marcado manual, ni siquiera si su ID está ausente', async () => {
  for (const cuestionarioId of [1, null]) {
    const screen = abrirPantalla(async () => ({
      ...leccion,
      tieneCuestionario: true,
      cuestionarioId,
    }));
    screen.render();
    await settle();
    assert.equal(screen.button('Marcar como estudiada'), undefined);
  }
  const { marcarLeccionEstudiada } = createLoader()(
    'src/modules/fisica/services/leccionService.js',
  );
  let writes = 0;
  for (const data of [
    { ...leccion, tieneCuestionario: true },
    { ...leccion, tieneCuestionario: undefined },
    { ...leccion, id: -1 },
  ]) {
    await assert.rejects(
      marcarLeccionEstudiada(async () => {
        writes += 1;
      }, data),
      /Solo puedes marcar/,
    );
  }
  assert.equal(writes, 0);
});

test('una lección ya estudiada se muestra completada y no se envía otra marca', async () => {
  const calls = [];
  const screen = abrirPantalla(async (url) => {
    calls.push(url);
    return { ...leccion, estadoEstudiante: 'ESTUDIADO' };
  });
  screen.render();
  await settle();
  const button = screen.button('Lección estudiada');
  assert.equal(button.disabled, true);
  await button.onPress();
  assert.match(screen.text(), /Estado: Estudiado/);
  assert.deepEqual(calls, ['/lecciones/3']);
});

test('rechazo 400, 403 o fallo de red conserva Pendiente y permite reintentar', async () => {
  for (const status of [400, 403, undefined]) {
    let writes = 0;
    const message =
      status === 400
        ? 'Esta lección posee cuestionario'
        : status === 403
          ? 'No tienes permiso'
          : 'Sin conexión';
    const screen = abrirPantalla(async (url) => {
      if (!url.endsWith('/marcar-estudiado')) return leccion;
      if (++writes === 1) throw Object.assign(new Error(message), { status });
      return { leccionId: 3, estado: 'ESTUDIADO', unidadCompletada: false };
    });
    screen.render();
    await settle();
    await screen.button('Marcar como estudiada').onPress();
    assert.ok(screen.text().includes(message));
    assert.match(screen.text(), /Estado: Pendiente/);
    assert.equal(screen.button('Lección estudiada'), undefined);
    await screen.button('Marcar como estudiada').onPress();
    assert.match(screen.text(), /Estado: Estudiado/);
    assert.ok(!screen.text().includes(message));
  }
});

test('respuesta de marcado incompleta o de otra lección no muestra éxito', async () => {
  for (const result of [
    null,
    {},
    { leccionId: 4, estado: 'ESTUDIADO', unidadCompletada: false },
    { leccionId: 3, estado: 'PENDIENTE', unidadCompletada: false },
    { leccionId: 3, estado: 'ESTUDIADO' },
  ]) {
    const screen = abrirPantalla(async (url) =>
      url.endsWith('/marcar-estudiado') ? result : leccion,
    );
    screen.render();
    await settle();
    await screen.button('Marcar como estudiada').onPress();
    assert.match(screen.text(), /No se pudo confirmar/);
    assert.match(screen.text(), /Estado: Pendiente/);
    assert.equal(screen.button('Lección estudiada'), undefined);
  }
});

test('salir durante el marcado no actualiza una pantalla desmontada ni otra lección', async () => {
  let finish;
  const screen = abrirPantalla((url) =>
    url.endsWith('/marcar-estudiado')
      ? new Promise((resolve) => {
          finish = resolve;
        })
      : Promise.resolve({ ...leccion, id: Number(url.split('/').pop()) }),
  );
  screen.render();
  await settle();
  const pending = screen.button('Marcar como estudiada').onPress();
  screen.change({ leccionId: 4 });
  await settle();
  const updates = screen.updates();
  finish({ leccionId: 3, estado: 'ESTUDIADO', unidadCompletada: false });
  await pending;
  assert.equal(screen.updates(), updates);
  assert.match(screen.text(), /Estado: Pendiente/);
  assert.ok(screen.button('Marcar como estudiada'));
  screen.cleanup();
});

test('volver a Física recarga el progreso de la API y actualiza lección y unidad', async () => {
  let state = 'PENDIENTE';
  const calls = [];
  const screen = abrirPantalla(
    async (url) => {
      calls.push(url);
      return {
        slug: 'fisica',
        unidades: [
          {
            id: 3,
            titulo: 'Dinámica',
            estadoUnidad: state,
            lecciones: [{ ...leccion, estado: state }],
          },
        ],
      };
    },
    {},
    { home: true },
  );
  screen.render();
  await settle();
  assert.match(screen.text(), /Pendiente/);
  screen.focus(false);
  await settle();
  assert.equal(calls.length, 1);
  state = 'ESTUDIADO';
  screen.focus(true);
  await settle();
  assert.match(screen.text(), /Estudiado/);
  assert.match(screen.text(), /Completada/);
  assert.deepEqual(calls, ['/contenidos/fisica', '/contenidos/fisica']);
  screen.cleanup();
});
