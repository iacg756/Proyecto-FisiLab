/* global __dirname */
const assert = require('node:assert/strict');
const path = require('node:path');
const test = require('node:test');
const { createLoader } = require('./loadSource.cjs');

const load = createLoader();
const { createApiClient } = load('src/shared/services/apiClient.js');
const { iniciarCuestionario, responderCuestionario, finalizarCuestionario } = load(
  'src/modules/fisica/services/cuestionarioService.js',
);

function preguntasDePrueba() {
  return Array.from({ length: 5 }, (_, i) => ({
    id: i + 1,
    orden: i + 1,
    enunciado: `Pregunta ${i + 1}`,
    opciones: Array.from({ length: 4 }, (_, j) => ({
      id: i * 4 + j + 1,
      texto: `Opción ${j + 1}`,
    })),
  }));
}

const resultado = {
  intentoId: 12,
  aciertos: 3,
  totalPreguntas: 5,
  calificacion: 4.6,
  aprobado: false,
};

test('iniciar, responder y finalizar usan el contrato HTTP y el mismo intento', async () => {
  const llamadas = [];
  const respuestas = [
    { intentoId: 12, preguntas: preguntasDePrueba().reverse() },
    { preguntaId: 1, esCorrecta: false },
    resultado,
  ];
  const client = createApiClient({
    fetchImpl: async (url, options) => {
      llamadas.push({
        path: new URL(url).pathname,
        method: options.method,
        authorization: options.headers.Authorization,
        body: JSON.parse(options.body),
      });
      return { ok: true, json: async () => ({ status: 'success', data: respuestas.shift() }) };
    },
  });
  const request = (url, options) => client(url, { ...options, token: 'jwt-de-prueba' });

  const intento = await iniciarCuestionario(request, 6);
  assert.equal(intento.intentoId, 12);
  assert.deepEqual(
    intento.preguntas.map(({ id }) => id),
    [1, 2, 3, 4, 5],
  );
  await responderCuestionario(request, intento.intentoId, intento.preguntas[0].id, 2);
  assert.deepEqual(await finalizarCuestionario(request, intento.intentoId), resultado);
  assert.deepEqual(
    llamadas,
    [
      ['/api/cuestionarios/6/iniciar', {}],
      ['/api/intentos/12/responder', { preguntaId: 1, opcionSeleccionadaId: 2 }],
      ['/api/intentos/12/finalizar', {}],
    ].map(([path, body]) => ({
      path,
      body,
      method: 'POST',
      authorization: 'Bearer jwt-de-prueba',
    })),
  );
});

test('rechaza intentos sin cinco preguntas o sin cuatro opciones únicas por pregunta', async () => {
  const completas = preguntasDePrueba();
  const incompleta = { ...completas[0], opciones: completas[0].opciones.slice(1) };
  const duplicada = { ...completas[0], opciones: Array(4).fill(completas[0].opciones[0]) };
  for (const preguntas of [
    completas.slice(1),
    [incompleta, ...completas.slice(1)],
    [duplicada, ...completas.slice(1)],
  ]) {
    await assert.rejects(
      iniciarCuestionario(async () => ({ intentoId: 12, preguntas }), 6),
      /preguntas|opciones|IDs repetidos/,
    );
  }
});

test('un error o resultado incompleto al finalizar no produce aciertos', async () => {
  await assert.rejects(
    finalizarCuestionario(async () => {
      throw new Error('Sin conexión');
    }, 12),
    /Sin conexión/,
  );
  await assert.rejects(
    finalizarCuestionario(async () => ({ intentoId: 12 }), 12),
    /resultado válido/,
  );
  assert.equal(
    (await finalizarCuestionario(async () => ({ ...resultado, aciertos: 0 }), 12)).aciertos,
    0,
  );
});

function abrirPantalla(request) {
  const memoria = [];
  const efectos = [];
  let cursor = 0;
  function mismaDependencia(actuales, nuevas) {
    return (
      actuales?.length === nuevas.length &&
      nuevas.every((value, i) => Object.is(value, actuales[i]))
    );
  }
  const loadScreen = createLoader({
    react: {
      useState(initial) {
        const index = cursor++;
        if (!(index in memoria)) memoria[index] = initial;
        return [
          memoria[index],
          (value) => {
            memoria[index] = typeof value === 'function' ? value(memoria[index]) : value;
          },
        ];
      },
      useRef(current) {
        const index = cursor++;
        memoria[index] ??= { current };
        return memoria[index];
      },
      useCallback(callback, deps) {
        const index = cursor++;
        if (!mismaDependencia(memoria[index]?.deps, deps)) memoria[index] = { callback, deps };
        return memoria[index].callback;
      },
      useEffect(effect, deps) {
        const index = cursor++;
        if (mismaDependencia(memoria[index]?.deps, deps)) return;
        efectos.push(() => {
          memoria[index]?.cleanup?.();
          memoria[index] = { deps, cleanup: effect() };
        });
      },
    },
    'react-native': {
      Pressable: 'Pressable',
      ScrollView: 'ScrollView',
      StyleSheet: { create: (styles) => styles },
      Text: 'Text',
    },
    [path.resolve(__dirname, '../src/shared/context/AuthContext.jsx')]: {
      useAuth: () => ({ request }),
    },
  });
  const Screen = loadScreen('src/modules/fisica/screens/CuestionarioScreen.jsx').default;
  function render() {
    cursor = 0;
    const tree = Screen({ route: { params: { cuestionarioId: 6 } } });
    efectos.splice(0).forEach((effect) => effect());
    return tree;
  }
  function elementos(node, predicate) {
    if (Array.isArray(node)) return node.flatMap((child) => elementos(child, predicate));
    if (!node?.props) return [];
    return [
      ...(predicate(node.props) ? [node.props] : []),
      ...elementos(node.props.children, predicate),
    ];
  }
  return {
    boton: (title) => elementos(render(), (props) => props.title === title)[0],
    opciones: () => elementos(render(), (props) => props.accessibilityRole === 'radio'),
    texto: () =>
      elementos(render(), (props) => props.style && props.children != null)
        .flatMap((props) => props.children)
        .filter((child) => typeof child === 'string' || typeof child === 'number')
        .join(' ')
        .replace(/\s+/g, ' '),
  };
}

test('no confirma sin selección y reintenta una confirmación únicamente con la opción bloqueada', async () => {
  const envios = [];
  const pantalla = abrirPantalla(async (url, { body }) => {
    if (url.endsWith('/iniciar')) return { intentoId: 12, preguntas: preguntasDePrueba() };
    envios.push(body);
    if (envios.length === 1) throw new Error('Se perdió la conexión');
    throw Object.assign(
      new Error('Esta pregunta ya ha sido confirmada y no puede ser modificada'),
      {
        status: 400,
      },
    );
  });

  await pantalla.boton('Iniciar cuestionario').onPress();
  assert.doesNotMatch(pantalla.texto(), /Tiempo restante/);
  const confirmar = pantalla.boton('Confirmar respuesta');
  assert.equal(confirmar.disabled, true);
  confirmar.onPress();
  assert.equal(envios.length, 0);
  assert.equal(pantalla.opciones().length, 4);
  pantalla.opciones()[1].onPress();
  pantalla.boton('Confirmar respuesta').onPress();
  await new Promise(setImmediate);
  assert.ok(pantalla.opciones().every((opcion) => opcion.disabled));
  pantalla.opciones()[0].onPress();
  pantalla.boton('Reintentar envío').onPress();
  await new Promise(setImmediate);
  assert.deepEqual(envios, Array(2).fill({ preguntaId: 1, opcionSeleccionadaId: 2 }));
  assert.ok(pantalla.boton('Reintentar envío'));
  assert.match(pantalla.texto(), /ya ha sido confirmada/);
  assert.ok(pantalla.opciones().every((opcion) => opcion.disabled));
  assert.equal(pantalla.opciones().length, 4);
});

test('al agotarse el tiempo bloquea las opciones y solicita un resultado a la API', async (t) => {
  t.mock.timers.enable({ apis: ['Date', 'setInterval', 'setTimeout'] });
  const llamadas = [];
  const pantalla = abrirPantalla(async (url) => {
    llamadas.push(url);
    if (url.endsWith('/iniciar')) {
      return { intentoId: 12, preguntas: preguntasDePrueba(), tiempoLimiteSegundos: 2 };
    }
    return { ...resultado, aciertos: 0, calificacion: 1 };
  });

  await pantalla.boton('Iniciar cuestionario').onPress();
  assert.match(pantalla.texto(), /Tiempo restante:.*0:02/);
  pantalla.opciones()[0].onPress();
  const confirmar = pantalla.boton('Confirmar respuesta');
  t.mock.timers.tick(2000);
  confirmar.onPress();
  assert.equal(pantalla.opciones().length, 0);
  assert.match(pantalla.texto(), /Se agotó el tiempo/);
  t.mock.timers.tick(1);
  await new Promise(setImmediate);
  assert.deepEqual(llamadas, ['/cuestionarios/6/iniciar', '/intentos/12/finalizar']);
  assert.match(pantalla.texto(), /Aciertos:.*0.*de.*5/);
});

test('la quinta respuesta finaliza automáticamente, sin botón adicional, y permite recuperar un fallo', async () => {
  const respuestas = [];
  let finalizaciones = 0;
  const pantalla = abrirPantalla(async (url, { body }) => {
    if (url.endsWith('/iniciar')) return { intentoId: 12, preguntas: preguntasDePrueba() };
    if (url.endsWith('/responder')) {
      respuestas.push(body);
      return { preguntaId: body.preguntaId, esCorrecta: false };
    }
    finalizaciones += 1;
    if (finalizaciones === 1) throw new Error('Sin conexión al finalizar');
    return resultado;
  });

  await pantalla.boton('Iniciar cuestionario').onPress();
  for (let i = 0; i < 5; i += 1) {
    assert.match(pantalla.texto(), new RegExp(`Pregunta ${i + 1} de 5`));
    pantalla.opciones()[0].onPress();
    pantalla.boton('Confirmar respuesta').onPress();
    await new Promise(setImmediate);
    if (i !== 4) pantalla.boton('Siguiente pregunta').onPress();
  }
  assert.deepEqual(
    respuestas.map(({ preguntaId }) => preguntaId),
    [1, 2, 3, 4, 5],
  );
  assert.equal(finalizaciones, 1);
  assert.equal(pantalla.boton('Finalizar cuestionario'), undefined);
  assert.match(pantalla.texto(), /Sin conexión al finalizar/);
  assert.doesNotMatch(pantalla.texto(), /Aciertos/);
  await pantalla.boton('Reintentar obtener resultado').onPress();
  assert.equal(finalizaciones, 2);
  assert.match(pantalla.texto(), /Aciertos:.*3.*de.*5/);
});

test('la quinta respuesta muestra resultados sin pedir otra acción cuando la API responde', async () => {
  let finalizaciones = 0;
  const pantalla = abrirPantalla(async (url, { body }) => {
    if (url.endsWith('/iniciar')) return { intentoId: 12, preguntas: preguntasDePrueba() };
    if (url.endsWith('/responder')) return { preguntaId: body.preguntaId, esCorrecta: true };
    finalizaciones += 1;
    return { ...resultado, aciertos: 5, calificacion: 7, aprobado: true };
  });
  await pantalla.boton('Iniciar cuestionario').onPress();
  for (let i = 0; i < 5; i += 1) {
    pantalla.opciones()[0].onPress();
    pantalla.boton('Confirmar respuesta').onPress();
    await new Promise(setImmediate);
    if (i !== 4) pantalla.boton('Siguiente pregunta').onPress();
  }
  assert.equal(finalizaciones, 1);
  assert.equal(pantalla.boton('Finalizar cuestionario'), undefined);
  assert.equal(pantalla.boton('Continuar a resultados'), undefined);
  assert.match(pantalla.texto(), /Cuestionario aprobado/);
  assert.match(pantalla.texto(), /Aciertos:.*5.*de.*5/);
});

test('el cuestionario informa rechazos HTTP y red caída sin abrir un intento ni mostrar aciertos', async () => {
  for (const [status, message] of [
    [401, /Vuelve a iniciar sesión/],
    [403, /No tienes permiso/],
    [404, /No se encontró/],
    [null, /Revisa tu conexión/],
  ]) {
    const request = createApiClient({
      fetchImpl: async () => {
        if (status === null) throw new TypeError('Network request failed');
        return { ok: false, status, json: async () => ({}) };
      },
    });
    const pantalla = abrirPantalla(request);
    await pantalla.boton('Iniciar cuestionario').onPress();
    assert.match(pantalla.texto(), message);
    assert.doesNotMatch(pantalla.texto(), /Aciertos/);
    assert.equal(pantalla.opciones().length, 0);
    assert.equal(pantalla.boton('Iniciar cuestionario').loading, false);
  }
});

test('el mensaje del cuestionario incompleto indica la cantidad real de preguntas', async () => {
  await assert.rejects(
    iniciarCuestionario(
      async () => ({ intentoId: 12, preguntas: preguntasDePrueba().slice(0, 3) }),
      6,
    ),
    /tiene 3 de 5 preguntas.*Swagger/,
  );
});

test('el mensaje indica exactamente qué pregunta tiene opciones incompletas', async () => {
  const preguntas = preguntasDePrueba();
  preguntas[2].opciones = preguntas[2].opciones.slice(0, 2);
  await assert.rejects(
    iniciarCuestionario(async () => ({ intentoId: 12, preguntas }), 6),
    /pregunta 3.*2 de 4 opciones/,
  );
});
