import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { colors, radius, spacing, typography } from '../../../config/theme';
import Button from '../../../shared/components/Button';
import Card from '../../../shared/components/Card';
import { useAuth } from '../../../shared/context/AuthContext';
import {
  finalizarCuestionario,
  iniciarCuestionario,
  responderCuestionario,
} from '../services/cuestionarioService';

function segundosRestantes(limite) {
  return Math.max(0, Math.ceil((limite - Date.now()) / 1000));
}

function mostrarTiempo(segundos) {
  return `${Math.floor(segundos / 60)}:${String(segundos % 60).padStart(2, '0')}`;
}

function textoOpcion(pregunta, opcionId) {
  return pregunta?.opciones?.find((opcion) => opcion.id === opcionId)?.texto ?? 'No disponible';
}

export default function CuestionarioScreen({ navigation, route }) {
  const { request } = useAuth();
  const { cuestionarioId, titulo } = route.params ?? {};
  const [intento, setIntento] = useState(null);
  const [limite, setLimite] = useState(null);
  const [segundos, setSegundos] = useState(null);
  const [indice, setIndice] = useState(0);
  const [seleccion, setSeleccion] = useState(null);
  const [opcionPendiente, setOpcionPendiente] = useState(null);
  const [retroalimentacion, setRetroalimentacion] = useState(null);
  const [resultado, setResultado] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const operacion = useRef(false);
  const finalizacionSolicitada = useRef(false);

  const ejecutar = useCallback(async (accion) => {
    if (operacion.current) return;
    operacion.current = true;
    setOcupado(true);
    setError('');
    try {
      await accion();
    } catch (fallo) {
      setError(
        typeof fallo?.message === 'string' && fallo.message
          ? fallo.message
          : 'Ocurrió un error. Intenta nuevamente.',
      );
    } finally {
      operacion.current = false;
      setOcupado(false);
    }
  }, []);

  const iniciar = () =>
    ejecutar(async () => {
      const nuevo = await iniciarCuestionario(request, cuestionarioId);
      const duracion = nuevo.tiempoLimiteSegundos;
      setIntento(nuevo);
      setIndice(0);
      setSeleccion(null);
      setOpcionPendiente(null);
      setRetroalimentacion(null);
      setResultado(null);
      finalizacionSolicitada.current = false;
      if (Number.isSafeInteger(duracion) && duracion > 0) {
        setLimite(Date.now() + duracion * 1000);
        setSegundos(duracion);
      } else {
        setLimite(null);
        setSegundos(null);
      }
    });

  const pregunta = intento?.preguntas?.[indice];
  const vencido = segundos === 0;
  const finalizar = useCallback(
    () =>
      ejecutar(async () => {
        if (!intento) return;
        // Si el backend rechaza un intento incompleto por tiempo, dejamos reintentar.
        const final = await finalizarCuestionario(request, intento.intentoId);
        finalizacionSolicitada.current = true;
        setResultado(final);
      }),
    [ejecutar, intento, request],
  );

  useEffect(() => {
    if (limite === null || resultado || vencido) return;
    const reloj = setInterval(() => setSegundos(segundosRestantes(limite)), 250);
    return () => clearInterval(reloj);
  }, [limite, resultado, vencido]);

  useEffect(() => {
    if (!intento || !vencido || ocupado || resultado || finalizacionSolicitada.current) return;
    finalizacionSolicitada.current = true;
    // Un único intento automático; si falla, el botón permite reintentar manualmente.
    void ejecutar(async () => {
      setResultado(await finalizarCuestionario(request, intento.intentoId));
    });
  }, [intento, vencido, ocupado, resultado, ejecutar, request]);

  function confirmar() {
    const opcion = opcionPendiente ?? seleccion;
    if (!pregunta || opcion === null || retroalimentacion || operacion.current || vencido) return;
    if (limite !== null && segundosRestantes(limite) === 0) {
      setSegundos(0);
      return;
    }

    void ejecutar(async () => {
      // Si falla el HTTP, se conserva la misma opción para evitar cambiarla.
      setOpcionPendiente(opcion);
      const respuesta = await responderCuestionario(
        request,
        intento.intentoId,
        pregunta.id,
        opcion,
      );
      setRetroalimentacion(respuesta);
      setOpcionPendiente(null);
      if (indice === intento.preguntas.length - 1) {
        // La última respuesta se guardó: pedimos el resultado sin otro botón.
        finalizacionSolicitada.current = true;
        setResultado(await finalizarCuestionario(request, intento.intentoId));
      }
    });
  }

  function avanzar() {
    if (!retroalimentacion || ocupado || vencido) return;
    setIndice((actual) => actual + 1);
    setSeleccion(null);
    setRetroalimentacion(null);
    setOpcionPendiente(null);
  }

  function seleccionar(opcionId) {
    if (ocupado || opcionPendiente !== null || retroalimentacion || vencido) return;
    setSeleccion(opcionId);
  }

  const ultimaRespondida =
    intento && indice === intento.preguntas.length - 1 && !!retroalimentacion;
  const puedeConfirmar = seleccion !== null && !ocupado && !retroalimentacion && !vencido;
  const tituloIntento = intento?.leccion?.titulo ?? titulo;
  const errores = Array.isArray(resultado?.retroalimentacion)
    ? resultado.retroalimentacion.filter(
        (r) => r?.acerto === false && Number.isSafeInteger(r.preguntaId),
      )
    : null;

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <Text accessibilityRole="header" style={styles.title}>
        {(typeof tituloIntento === 'string' && tituloIntento) || 'Cuestionario de Física'}
      </Text>
      {segundos !== null && !resultado && (
        <Text style={styles.body}>Tiempo restante: {mostrarTiempo(segundos)}</Text>
      )}

      {intento && !resultado && !vencido && pregunta && (
        <Card style={styles.card}>
          <Text style={styles.body}>
            Pregunta {indice + 1} de {intento.preguntas.length}
          </Text>
          <Text accessibilityRole="header" style={styles.question}>
            {pregunta.enunciado}
          </Text>
          {pregunta.opciones.map((opcion) => {
            const seleccionada = opcion.id === seleccion;
            const bloqueada = ocupado || opcionPendiente !== null || !!retroalimentacion;
            return (
              <Pressable
                key={opcion.id}
                accessibilityRole="radio"
                accessibilityState={{ checked: seleccionada, disabled: bloqueada }}
                disabled={bloqueada}
                onPress={() => seleccionar(opcion.id)}
                style={[styles.option, seleccionada && styles.selected]}
              >
                <Text style={styles.optionText}>{opcion.texto}</Text>
              </Pressable>
            );
          })}
          {retroalimentacion ? (
            <View style={styles.feedback}>
              <Text
                style={[
                  styles.question,
                  { color: retroalimentacion.esCorrecta ? colors.primary : colors.error },
                ]}
              >
                {retroalimentacion.esCorrecta ? '¡Respuesta correcta!' : 'Respuesta incorrecta'}
              </Text>
              {!retroalimentacion.esCorrecta && (
                <Text style={styles.body}>
                  Correcta: {textoOpcion(pregunta, retroalimentacion.opcionCorrectaId)}
                </Text>
              )}
              {typeof retroalimentacion.explicacion === 'string' &&
                !!retroalimentacion.explicacion && (
                  <Text style={styles.body}>{retroalimentacion.explicacion}</Text>
                )}
            </View>
          ) : (
            <Text style={styles.body}>
              {opcionPendiente === null
                ? 'Después de confirmar, no podrás cambiar tu respuesta.'
                : 'La opción queda bloqueada. Si falla el envío, no elijas otra opción.'}
            </Text>
          )}
        </Card>
      )}

      {resultado && (
        <Card style={styles.card}>
          <Text accessibilityRole="header" style={styles.question}>
            {resultado.aprobado ? 'Cuestionario aprobado' : 'Cuestionario no aprobado'}
          </Text>
          <Text style={styles.body}>
            Aciertos: {resultado.aciertos} de {resultado.totalPreguntas}
          </Text>
          <Text style={styles.body}>Calificación: {resultado.calificacion}</Text>
          <Text accessibilityRole="header" style={styles.question}>
            Revisar errores
          </Text>
          {errores === null ? (
            <Text style={styles.body}>El detalle de respuestas no está disponible.</Text>
          ) : errores.length === 0 ? (
            <Text style={styles.body}>No hay respuestas incorrectas registradas.</Text>
          ) : (
            errores.map((r) => {
              const p = intento?.preguntas.find((item) => item.id === r.preguntaId);
              const enunciado = typeof r.enunciado === 'string' ? r.enunciado : p?.enunciado;
              return (
                <View key={r.preguntaId} style={styles.errorItem}>
                  <Text style={styles.optionText}>{enunciado || `Pregunta ${r.preguntaId}`}</Text>
                  <Text style={styles.body}>
                    Tu respuesta: {textoOpcion(p, r.opcionSeleccionadaId)}
                  </Text>
                  <Text style={styles.body}>Correcta: {textoOpcion(p, r.opcionCorrectaId)}</Text>
                  {typeof r.solucion === 'string' && !!r.solucion && (
                    <Text style={styles.body}>Solución: {r.solucion}</Text>
                  )}
                </View>
              );
            })
          )}
        </Card>
      )}

      {!!error && (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      )}

      {resultado ? (
        <>
          <Button title="Reintentar cuestionario" loading={ocupado} onPress={iniciar} />
          <Button title="Volver a Física" variant="secondary" onPress={() => navigation.goBack()} />
        </>
      ) : !intento ? (
        <>
          <Text style={styles.body}>Responde cinco preguntas de opción única.</Text>
          <Button title="Iniciar cuestionario" loading={ocupado} onPress={iniciar} />
        </>
      ) : vencido || ultimaRespondida ? (
        <>
          <Text style={styles.body}>
            {vencido
              ? 'Se agotó el tiempo.'
              : ocupado
                ? 'Calculando resultado…'
                : 'La respuesta se guardó. No se pudo cargar el resultado.'}
          </Text>
          {!ocupado && <Button title="Reintentar obtener resultado" onPress={finalizar} />}
        </>
      ) : retroalimentacion ? (
        <Button title="Siguiente pregunta" onPress={avanzar} />
      ) : (
        <Button
          title={opcionPendiente === null ? 'Confirmar respuesta' : 'Reintentar envío'}
          disabled={!puedeConfirmar}
          loading={ocupado}
          onPress={confirmar}
        />
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, gap: spacing.md },
  card: { gap: spacing.md },
  title: {
    flexShrink: 1,
    color: colors.text,
    fontSize: typography.title,
    fontWeight: typography.weights.bold,
  },
  question: {
    color: colors.text,
    flexShrink: 1,
    fontSize: typography.subtitle,
    fontWeight: typography.weights.bold,
  },
  body: { flexShrink: 1, color: colors.textSecondary, fontSize: typography.body, lineHeight: 24 },
  option: {
    minHeight: 48,
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  selected: { borderWidth: 2, borderColor: colors.primary, backgroundColor: colors.background },
  optionText: { color: colors.text, fontSize: typography.body },
  feedback: {
    padding: spacing.md,
    gap: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.background,
  },
  errorItem: {
    paddingVertical: spacing.md,
    gap: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  error: { color: colors.error, fontSize: typography.body },
});
