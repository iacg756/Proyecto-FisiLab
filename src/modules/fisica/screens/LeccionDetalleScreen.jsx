import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';

import { colors, spacing, typography } from '../../../config/theme';
import Button from '../../../shared/components/Button';
import Card from '../../../shared/components/Card';
import { useAuth } from '../../../shared/context/AuthContext';
import useRemoteData from '../../../shared/hooks/useRemoteData';
import { tieneCuestionario } from '../services/cuestionarioService';
import { marcarLeccionEstudiada } from '../services/leccionService';

function textoEstado(estado) {
  if (estado === 'ESTUDIADO') return 'Estado: Estudiado';
  if (estado === 'PENDIENTE') return 'Estado: Pendiente';
  return 'Estado: No informado';
}

export default function LeccionDetalleScreen({ route, navigation }) {
  const leccionId = route.params?.leccionId;
  if (!Number.isSafeInteger(leccionId) || leccionId <= 0) {
    return (
      <View style={styles.state}>
        <Text accessibilityRole="alert" style={styles.error}>
          No se recibió una lección válida.
        </Text>
        <Button title="Volver a Física" onPress={() => navigation.navigate('Fisica')} />
      </View>
    );
  }
  // Una lección nueva descarta la respuesta y cancela la carga de la anterior.
  return <LeccionDetalle key={leccionId} leccionId={leccionId} navigation={navigation} />;
}

function LeccionDetalle({ leccionId, navigation }) {
  const { request } = useAuth();
  const { data, loading, error, retry } = useRemoteData(`/lecciones/${leccionId}`);
  const [progreso, setProgreso] = useState(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const submission = useRef('idle');
  const active = useRef(false);
  const estado = progreso?.estado ?? data?.estadoEstudiante;

  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);

  async function marcarEstudiada() {
    if (
      submission.current !== 'idle' ||
      data?.tieneCuestionario !== false ||
      estado === 'ESTUDIADO'
    )
      return;
    submission.current = 'saving';
    setSaving(true);
    setSaveError('');
    try {
      const registrado = await marcarLeccionEstudiada(request, data);
      if (!active.current) return;
      submission.current = 'saved';
      setProgreso(registrado);
    } catch (error) {
      if (active.current)
        setSaveError(error.message || 'No se pudo registrar el avance. Intenta nuevamente.');
    } finally {
      if (submission.current === 'saving') submission.current = 'idle';
      if (active.current) setSaving(false);
    }
  }
  const valid =
    data?.id === leccionId &&
    typeof data.titulo === 'string' &&
    data.titulo.trim().length > 0 &&
    typeof data.definicion === 'string' &&
    typeof data.ejemplo === 'string' &&
    typeof data.tieneCuestionario === 'boolean';

  if (loading) {
    return (
      <View style={styles.state}>
        <ActivityIndicator color={colors.primary} accessibilityLabel="Cargando lección" />
        <Text style={styles.body}>Cargando lección…</Text>
      </View>
    );
  }
  if (error || !valid) {
    const message = error || 'No se pudo interpretar el contenido de la lección.';
    return (
      <View style={styles.state}>
        <Text accessibilityRole="alert" style={styles.error}>
          {message}
        </Text>
        <Button title="Reintentar" onPress={retry} />
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Text accessibilityRole="header" style={styles.title}>
        {data.titulo}
      </Text>
      <Text style={styles.body} accessibilityLiveRegion="polite">
        {textoEstado(estado)}
      </Text>
      <Card style={styles.section}>
        <Text accessibilityRole="header" style={styles.heading}>
          Definición
        </Text>
        <Text selectable style={styles.body}>
          {data.definicion.trim() || 'No hay una definición disponible.'}
        </Text>
      </Card>
      <Card style={styles.section}>
        <Text accessibilityRole="header" style={styles.heading}>
          Ejemplo
        </Text>
        <Text selectable style={styles.body}>
          {data.ejemplo.trim() || 'No hay un ejemplo disponible.'}
        </Text>
      </Card>
      {tieneCuestionario(data) ? (
        <Button
          title="Abrir cuestionario"
          accessibilityLabel={`Abrir cuestionario de ${data.titulo}`}
          onPress={() =>
            navigation.navigate('Cuestionario', {
              cuestionarioId: data.cuestionarioId,
              titulo: data.titulo,
            })
          }
        />
      ) : data.tieneCuestionario ? (
        <Text accessibilityRole="alert" style={styles.body}>
          El cuestionario de esta lección no está disponible.
        </Text>
      ) : (
        <>
          <Text style={styles.body}>Esta lección no tiene cuestionario.</Text>
          {!!saveError && (
            <Text accessibilityRole="alert" style={styles.error}>
              {saveError}
            </Text>
          )}
          {!!progreso && (
            <Text style={styles.body} accessibilityLiveRegion="polite">
              {progreso.unidadCompletada
                ? 'Lección estudiada. ¡Unidad completada!'
                : 'Lección marcada como estudiada.'}
            </Text>
          )}
          <Button
            title={
              estado === 'ESTUDIADO'
                ? 'Lección estudiada'
                : saving
                  ? 'Guardando…'
                  : 'Marcar como estudiada'
            }
            onPress={marcarEstudiada}
            loading={saving}
            disabled={estado === 'ESTUDIADO'}
          />
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flexGrow: 1, padding: spacing.lg, gap: spacing.lg, backgroundColor: colors.background },
  state: {
    flex: 1,
    padding: spacing.lg,
    gap: spacing.md,
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
  section: { gap: spacing.sm },
  title: { fontSize: typography.title, fontWeight: typography.weights.bold, color: colors.text },
  heading: {
    fontSize: typography.subtitle,
    fontWeight: typography.weights.bold,
    color: colors.text,
  },
  body: { flexShrink: 1, fontSize: typography.body, lineHeight: 26, color: colors.textSecondary },
  error: { fontSize: typography.body, lineHeight: 24, color: colors.error },
});
