import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';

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

export default function CuestionarioScreen({ navigation, route }) {
  const { request } = useAuth();
  const { cuestionarioId, titulo } = route.params ?? {};
  const [intento, setIntento] = useState(null);
  const [limite, setLimite] = useState(null);
  const [segundos, setSegundos] = useState(null);
  const [indice, setIndice] = useState(0);
  const [seleccion, setSeleccion] = useState(null);
  const [opcionPendiente, setOpcionPendiente] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [resultado, setResultado] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const operacion = useRef(false);
  const siguienteIndice = useRef(0);
  const finalizacionSolicitada = useRef(false);

  const ejecutar = useCallback(async (accion) => {
    if (operacion.current) return;
    operacion.current = true;
    setOcupado(true);
    setError('');
    try {
      await accion();
    } catch (error) {
      setError(error.message);
    } finally {
      operacion.current = false;
      setOcupado(false);
    }
  }, []);

  const cargarIntento = useCallback(async () => {
    const nuevoIntento = await iniciarCuestionario(request, cuestionarioId);
    const duracion = nuevoIntento.tiempoLimiteSegundos;
    setLimite(Number.isSafeInteger(duracion) && duracion > 0 ? Date.now() + duracion * 1000 : null);
    setSegundos(Number.isSafeInteger(duracion) && duracion > 0 ? duracion : null);
    setIntento(nuevoIntento);
  }, [cuestionarioId, request]);

  const iniciar = () =>
    ejecutar(async () => {
      siguienteIndice.current = 0;
      finalizacionSolicitada.current = false;
      setIndice(0);
      setSeleccion(null);
      setOpcionPendiente(null);
      setFeedback(null);
      setResultado(null);
      setIntento(null);
      setLimite(null);
      setSegundos(null);
      await cargarIntento();
    });

  const pregunta = intento?.preguntas[indice];
  const vencido = segundos === 0;
  const finalizar = useCallback(
    () =>
      ejecutar(async () => {
        finalizacionSolicitada.current = true;
        setResultado(await finalizarCuestionario(request, intento.intentoId));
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
    const tarea = setTimeout(() => {
      if (!finalizacionSolicitada.current) void finalizar();
    }, 0);
    return () => clearTimeout(tarea);
  }, [intento, vencido, ocupado, resultado, finalizar]);

  function confirmar() {
    const opcion = opcionPendiente ?? seleccion;
    if (!pregunta || opcion === null || indice !== siguienteIndice.current) return;
    if (limite !== null && segundosRestantes(limite) === 0) {
      setSegundos(0);
      return;
    }

    void ejecutar(async () => {
      // Si se pierde la respuesta HTTP, el reintento conserva exactamente la misma opción.
      setOpcionPendiente(opcion);
      const respuesta = await responderCuestionario(
        request,
        intento.intentoId,
        pregunta.id,
        opcion,
      );
      setOpcionPendiente(null);
      setFeedback(respuesta);
    });
  }

  function avanzar() {
    if (!feedback || indice >= intento.preguntas.length - 1) return;
    siguienteIndice.current += 1;
    setIndice(siguienteIndice.current);
    setSeleccion(null);
    setFeedback(null);
  }

  function seleccionar(opcionId) {
    if (operacion.current || opcionPendiente !== null || indice !== siguienteIndice.current) return;
    setSeleccion(opcionId);
  }

  return (
    <ScrollView key={pregunta?.id} style={styles.page} contentContainerStyle={styles.content}>
      <Text accessibilityRole="header" style={styles.title}>
        {intento?.leccion?.titulo || titulo || 'Cuestionario de Física'}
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
            const correcta = feedback?.opcionCorrectaId === opcion.id;
            const incorrectaSeleccionada =
              feedback && !feedback.confirmacionDuplicada && !feedback.esCorrecta && seleccionada;
            const bloqueada = ocupado || opcionPendiente !== null || feedback !== null;
            return (
              <Pressable
                key={opcion.id}
                accessibilityRole="radio"
                accessibilityState={{ checked: seleccionada, disabled: bloqueada }}
                disabled={bloqueada}
                onPress={() => seleccionar(opcion.id)}
                style={[
                  styles.option,
                  seleccionada && styles.selected,
                  correcta && styles.correctOption,
                  incorrectaSeleccionada && styles.incorrectOption,
                ]}
              >
                <Text style={styles.optionText}>{opcion.texto}</Text>
              </Pressable>
            );
          })}
          <Text style={styles.body}>
            {feedback?.confirmacionDuplicada
              ? 'La API ya registró esta respuesta. La explicación se mostrará en el resumen final.'
              : feedback
                ? feedback.esCorrecta
                  ? `¡Correcto! ${feedback.explicacion}`
                  : `Incorrecto. ${feedback.explicacion}`
                : opcionPendiente === null
                  ? 'Después de confirmar, no podrás cambiar tu respuesta.'
                  : 'La opción queda bloqueada. Si falla el envío, reintenta con la misma opción.'}
          </Text>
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
          {resultado.retroalimentacion
            .filter((item) => !item.acerto)
            .map((item) => {
              const preguntaResultado = intento?.preguntas.find(
                (entry) => entry.id === item.preguntaId,
              );
              const opcionMarcada = preguntaResultado?.opciones.find(
                (opcion) => opcion.id === item.opcionSeleccionadaId,
              );
              const opcionCorrecta = preguntaResultado?.opciones.find(
                (opcion) => opcion.id === item.opcionCorrectaId,
              );
              return (
                <Text key={item.preguntaId} style={styles.body}>
                  {item.enunciado || preguntaResultado?.enunciado}
                  {'\n'}Tu respuesta: {opcionMarcada?.texto || 'Sin respuesta'}
                  {'\n'}Respuesta correcta: {opcionCorrecta?.texto || 'Ver solución'}
                  {'\n'}Solución: {item.solucion}
                </Text>
              );
            })}
          {resultado.retroalimentacion.every((item) => item.acerto) && (
            <Text style={styles.body}>No hubo respuestas incorrectas.</Text>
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
      ) : vencido || !pregunta ? (
        <>
          <Text style={styles.body}>
            {vencido ? 'Se agotó el tiempo.' : 'Respuestas enviadas.'}
          </Text>
          <Button title="Finalizar cuestionario" loading={ocupado} onPress={finalizar} />
        </>
      ) : feedback ? (
        <Button
          title={
            indice === intento.preguntas.length - 1
              ? 'Finalizar cuestionario'
              : 'Siguiente pregunta'
          }
          loading={ocupado}
          onPress={indice === intento.preguntas.length - 1 ? finalizar : avanzar}
        />
      ) : (
        <Button
          title={opcionPendiente === null ? 'Confirmar respuesta' : 'Reintentar envío'}
          disabled={seleccion === null}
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
  title: { color: colors.text, fontSize: typography.title, fontWeight: typography.weights.bold },
  question: {
    color: colors.text,
    fontSize: typography.subtitle,
    fontWeight: typography.weights.bold,
  },
  body: { color: colors.textSecondary, fontSize: typography.body },
  option: {
    minHeight: 48,
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  selected: { borderWidth: 2, borderColor: colors.primary, backgroundColor: colors.background },
  correctOption: { borderColor: colors.primary, borderWidth: 2 },
  incorrectOption: { borderColor: colors.error, borderWidth: 2 },
  optionText: { color: colors.text, fontSize: typography.body },
  error: { color: colors.error, fontSize: typography.body },
});
