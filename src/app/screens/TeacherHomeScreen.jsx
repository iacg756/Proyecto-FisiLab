import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ROLES } from '../../config/roles';
import { colors, spacing, typography } from '../../config/theme';
import Button from '../../shared/components/Button';
import Card from '../../shared/components/Card';
import { useAuth } from '../../shared/context/AuthContext';
import { normalizarCursos } from '../../shared/features/teacher-dashboard/cursos';
import useRemoteData from '../../shared/hooks/useRemoteData';

export default function TeacherHomeScreen({ navigation }) {
  const { usuario } = useAuth();
  // No se monta la consulta para otro rol, incluso si se abre esta pantalla directamente.
  if (usuario?.rol !== ROLES.DOCENTE) {
    return (
      <View style={styles.accessDenied}>
        <Text accessibilityRole="alert" style={styles.error}>
          Acceso exclusivo para docentes.
        </Text>
      </View>
    );
  }
  return <CursosDocente key={usuario.id} usuario={usuario} navigation={navigation} />;
}

function CursosDocente({ usuario, navigation }) {
  const { data, loading, error, retry } = useRemoteData('/docente/cursos');
  const cursos = normalizarCursos(data);
  const message = error || (cursos === null ? 'No se pudo interpretar la lista de cursos.' : '');
  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Text accessibilityRole="header" style={styles.title}>
        Panel docente
      </Text>
      <Text style={styles.body}>Hola, {usuario.nombreCompleto}</Text>
      <Text accessibilityRole="header" style={styles.heading}>
        Cursos asignados
      </Text>
      <Text style={styles.body}>Consulta de solo lectura</Text>
      {loading ? (
        <>
          <ActivityIndicator color={colors.primary} accessibilityLabel="Cargando cursos" />
          <Text style={styles.body} accessibilityLiveRegion="polite">
            Cargando tus cursos…
          </Text>
        </>
      ) : message ? (
        <>
          <Text accessibilityRole="alert" style={styles.error}>
            {message}
          </Text>
          <Button title="Reintentar" onPress={retry} />
        </>
      ) : cursos.length === 0 ? (
        <>
          <Card style={styles.card}>
            <Text style={styles.course}>No tienes cursos asignados.</Text>
            <Text style={styles.body}>Cuando se te asigne un curso, aparecerá aquí.</Text>
          </Card>
          <Button title="Actualizar cursos" variant="secondary" onPress={retry} />
        </>
      ) : (
        <>
          {cursos.map((curso) => (
            <Card
              key={curso.id}
              style={styles.card}
              accessibilityLabel={`Curso ${curso.nombre.trim()}`}
            >
              <Text style={styles.course}>{curso.nombre.trim()}</Text>
              <Button
                title="Ver estudiantes"
                variant="secondary"
                accessibilityLabel={`Ver estudiantes de ${curso.nombre.trim()}`}
                onPress={() => navigation.navigate('CursoEstudiantes', { cursoId: curso.id })}
              />
            </Card>
          ))}
          <Button title="Actualizar cursos" variant="secondary" onPress={retry} />
        </>
      )}
    </ScrollView>
  );
}
const styles = StyleSheet.create({
  page: { flexGrow: 1, padding: spacing.lg, gap: spacing.md, backgroundColor: colors.background },
  accessDenied: {
    flex: 1,
    justifyContent: 'center',
    padding: spacing.lg,
    gap: spacing.md,
    backgroundColor: colors.background,
  },
  title: { fontSize: typography.title, fontWeight: typography.weights.bold, color: colors.text },
  heading: {
    fontSize: typography.subtitle,
    fontWeight: typography.weights.bold,
    color: colors.text,
  },
  body: { fontSize: typography.body, color: colors.textSecondary, lineHeight: 24 },
  course: {
    flexShrink: 1,
    fontSize: typography.body,
    fontWeight: typography.weights.bold,
    color: colors.text,
  },
  card: { gap: spacing.sm },
  error: { fontSize: typography.body, color: colors.error, lineHeight: 24 },
});
