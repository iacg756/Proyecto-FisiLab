import { ActivityIndicator, ScrollView, StyleSheet, Text } from 'react-native';

import { ROLES } from '../../config/roles';
import { colors, spacing, typography } from '../../config/theme';
import Button from '../../shared/components/Button';
import Card from '../../shared/components/Card';
import { useAuth } from '../../shared/context/AuthContext';
import {
  esIdValido,
  formatearMetrica,
  normalizarAuditoriaLeccion,
} from '../../shared/features/teacher-dashboard/estudiantes';
import useRemoteData from '../../shared/hooks/useRemoteData';

export default function EstudianteLeccionScreen({ route, navigation }) {
  const { usuario } = useAuth();
  const { estudianteId, leccionId } = route.params ?? {};
  if (usuario?.rol !== ROLES.DOCENTE) {
    return (
      <Text accessibilityRole="alert" style={styles.error}>
        Acceso exclusivo para docentes.
      </Text>
    );
  }
  if (!esIdValido(estudianteId) || !esIdValido(leccionId)) {
    return (
      <ScrollView contentContainerStyle={styles.page}>
        <Text accessibilityRole="alert" style={styles.error}>
          No se recibió un estudiante o una lección válida.
        </Text>
        <Button title="Volver" onPress={() => navigation.goBack()} />
      </ScrollView>
    );
  }
  return (
    <AuditoriaLeccion
      key={`${usuario.id}-${estudianteId}-${leccionId}`}
      estudianteId={estudianteId}
      leccionId={leccionId}
      navigation={navigation}
    />
  );
}

function AuditoriaLeccion({ estudianteId, leccionId, navigation }) {
  const { data, loading, error, retry } = useRemoteData(
    `/docente/estudiantes/${estudianteId}/lecciones/${leccionId}`,
  );
  const informe = normalizarAuditoriaLeccion(data, estudianteId, leccionId);
  const message = error || (!informe && 'No se pudo interpretar el reporte de la lección.');
  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Text accessibilityRole="header" style={styles.heading}>
        Reporte de la lección
      </Text>
      {loading ? (
        <ActivityIndicator
          color={colors.primary}
          accessibilityLabel="Cargando reporte de la lección"
        />
      ) : message ? (
        <>
          <Text accessibilityRole="alert" style={styles.error}>
            {message}
          </Text>
          <Button title="Reintentar" onPress={retry} />
        </>
      ) : (
        <>
          <Card style={styles.card}>
            <Text accessibilityRole="header" style={styles.heading}>
              {informe.titulo}
            </Text>
            <Text style={styles.body}>{informe.nombre}</Text>
            <Text style={styles.body}>Solo lectura</Text>
            <Text style={styles.body}>Nota vigente: {formatearMetrica(informe.notaVigente)}</Text>
            <Text style={styles.body}>Aciertos: {informe.aciertos ?? 'No disponible'}</Text>
            <Text style={styles.body}>Errores: {informe.errores ?? 'No disponible'}</Text>
            {informe.tieneCuestionario === false && (
              <Text style={styles.body}>Esta lección no tiene cuestionario.</Text>
            )}
          </Card>
          {informe.preguntas.length > 0 && (
            <Text accessibilityRole="header" style={styles.heading}>
              Detalle de respuestas
            </Text>
          )}
          {informe.preguntas.map((pregunta) => (
            <Card key={pregunta.id} style={styles.card}>
              <Text style={styles.heading}>{pregunta.enunciado}</Text>
              {typeof pregunta.acerto === 'boolean' && (
                <Text style={styles.body}>{pregunta.acerto ? 'Correcta' : 'Incorrecta'}</Text>
              )}
              <Text style={styles.body}>
                Respuesta del estudiante: {pregunta.dada || 'Sin respuesta registrada'}
              </Text>
              {!!pregunta.correcta && (
                <Text style={styles.body}>Respuesta correcta: {pregunta.correcta}</Text>
              )}
              {!!pregunta.solucion && <Text style={styles.body}>{pregunta.solucion}</Text>}
            </Card>
          ))}
        </>
      )}
      <Button title="Volver" variant="secondary" onPress={() => navigation.goBack()} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flexGrow: 1, padding: spacing.lg, gap: spacing.md, backgroundColor: colors.background },
  card: { gap: spacing.sm },
  heading: {
    flexShrink: 1,
    fontSize: typography.subtitle,
    fontWeight: typography.weights.bold,
    color: colors.text,
  },
  body: { flexShrink: 1, fontSize: typography.body, color: colors.textSecondary, lineHeight: 24 },
  error: { fontSize: typography.body, color: colors.error, lineHeight: 24 },
});
