import { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';

import { APP_SLUG } from '../../config/appConfig';
import { ROLES } from '../../config/roles';
import { colors, spacing, typography } from '../../config/theme';
import Button from '../../shared/components/Button';
import Card from '../../shared/components/Card';
import { useAuth } from '../../shared/context/AuthContext';
import {
  esIdValido,
  formatearMetrica,
  normalizarEstudiantesCurso,
} from '../../shared/features/teacher-dashboard/estudiantes';
import useRemoteData from '../../shared/hooks/useRemoteData';

export default function CursoEstudiantesScreen({ route, navigation, detalle = false }) {
  const { usuario } = useAuth();
  const { cursoId, estudianteId } = route.params ?? {};
  if (usuario?.rol !== ROLES.DOCENTE) {
    return (
      <View style={styles.state}>
        <Text accessibilityRole="alert" style={styles.error}>
          Acceso exclusivo para docentes.
        </Text>
      </View>
    );
  }
  if (!esIdValido(cursoId) || (detalle && !esIdValido(estudianteId))) {
    return (
      <View style={styles.state}>
        <Text accessibilityRole="alert" style={styles.error}>
          No se recibió un curso o estudiante válido.
        </Text>
        <Button title="Volver a cursos" onPress={() => navigation.navigate('Docente')} />
      </View>
    );
  }
  return (
    <EstudiantesCurso
      key={`${usuario.id}-${cursoId}-${detalle ? estudianteId : 'lista'}`}
      cursoId={cursoId}
      estudianteId={detalle ? estudianteId : null}
      navigation={navigation}
    />
  );
}

export function EstudianteDetalleScreen(props) {
  return <CursoEstudiantesScreen {...props} detalle />;
}

function EstudiantesCurso({ cursoId, estudianteId, navigation }) {
  const { data, loading, error, retry } = useRemoteData(`/docente/cursos/${cursoId}/estudiantes`);
  const [verLecciones, setVerLecciones] = useState(false);
  const curso = normalizarEstudiantesCurso(data, cursoId);
  const estudiante = curso?.estudiantes.find((item) => item.estudianteId === estudianteId);
  const message =
    error ||
    (!curso
      ? 'No se pudo interpretar la lista de estudiantes.'
      : estudianteId && !estudiante
        ? 'El estudiante no está disponible en este curso.'
        : '');
  if (loading) {
    return (
      <View style={styles.state}>
        <ActivityIndicator color={colors.primary} accessibilityLabel="Cargando estudiantes" />
        <Text style={styles.body}>Cargando información del curso…</Text>
      </View>
    );
  }
  if (message) {
    return (
      <View style={styles.state}>
        <Text accessibilityRole="alert" style={styles.error}>
          {message}
        </Text>
        <Button title="Reintentar" onPress={retry} />
        <Button
          title="Volver a cursos"
          variant="secondary"
          onPress={() => navigation.navigate('Docente')}
        />
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Text accessibilityRole="header" style={styles.title}>
        {estudianteId ? 'Detalle del estudiante' : 'Estudiantes del curso'}
      </Text>
      <Text style={styles.heading}>{curso.curso.nombre.trim()}</Text>
      <Text style={styles.body}>Avance y promedio generales · Solo lectura</Text>
      {estudianteId ? (
        <>
          <FichaEstudiante estudiante={estudiante} />
          {verLecciones ? (
            <LeccionesDeFisica estudianteId={estudianteId} navigation={navigation} />
          ) : (
            <Button title="Ver lecciones de Física" onPress={() => setVerLecciones(true)} />
          )}
        </>
      ) : curso.estudiantes.length === 0 ? (
        <Card style={styles.card}>
          <Text style={styles.heading}>Este curso no tiene estudiantes.</Text>
          <Text style={styles.body}>Los estudiantes aparecerán aquí cuando estén inscritos.</Text>
        </Card>
      ) : (
        curso.estudiantes.map((item) => (
          <FichaEstudiante
            key={item.estudianteId}
            estudiante={item}
            onDetalle={() =>
              navigation.navigate('EstudianteDetalle', { cursoId, estudianteId: item.estudianteId })
            }
          />
        ))
      )}
      <Button
        title={estudianteId ? 'Actualizar detalle' : 'Actualizar estudiantes'}
        variant="secondary"
        onPress={retry}
      />
      {estudianteId && (
        <Button
          title="Volver a estudiantes"
          variant="secondary"
          onPress={() => navigation.navigate('CursoEstudiantes', { cursoId })}
        />
      )}
    </ScrollView>
  );
}

function LeccionesDeFisica({ estudianteId, navigation }) {
  const { data, loading, error, retry } = useRemoteData(`/contenidos/${APP_SLUG}`);
  if (loading) {
    return (
      <ActivityIndicator color={colors.primary} accessibilityLabel="Cargando lecciones de Física" />
    );
  }
  if (error || data?.slug !== APP_SLUG || !Array.isArray(data.unidades)) {
    return (
      <>
        <Text accessibilityRole="alert" style={styles.error}>
          {error || 'No se pudo interpretar la lista de lecciones de Física.'}
        </Text>
        <Button title="Reintentar lecciones" onPress={retry} />
      </>
    );
  }
  const lecciones = data.unidades
    .flatMap((unidad) => (Array.isArray(unidad?.lecciones) ? unidad.lecciones : []))
    .filter(
      (leccion) =>
        esIdValido(leccion?.id) && typeof leccion.titulo === 'string' && leccion.titulo.trim(),
    );
  return (
    <>
      <Text accessibilityRole="header" style={styles.heading}>
        Reportes por lección de Física
      </Text>
      {lecciones.length === 0 && <Text style={styles.body}>No hay lecciones disponibles.</Text>}
      {lecciones.map(({ id, titulo }) => (
        <Button
          key={id}
          title={titulo.trim()}
          accessibilityLabel={`Ver reporte de ${titulo.trim()}`}
          variant="secondary"
          onPress={() => navigation.navigate('EstudianteLeccion', { estudianteId, leccionId: id })}
        />
      ))}
    </>
  );
}

function FichaEstudiante({ estudiante, onDetalle }) {
  return (
    <Card style={styles.card} accessibilityLabel={`Estudiante ${estudiante.nombreCompleto}`}>
      <Text accessibilityRole="header" style={styles.heading}>
        {estudiante.nombreCompleto}
      </Text>
      <Text style={styles.body}>Usuario: {estudiante.username}</Text>
      <Text style={styles.body}>
        Avance general: {formatearMetrica(estudiante.porcentajeAvance)} %
      </Text>
      <Text style={styles.body}>
        Promedio de notas: {formatearMetrica(estudiante.promedioNotas)}
      </Text>
      <Text style={styles.body}>
        Unidades estudiadas: {estudiante.unidadesEstudiadas} de {estudiante.totalUnidades}
      </Text>
      {onDetalle && (
        <Button
          title="Ver detalle"
          accessibilityLabel={`Ver detalle de ${estudiante.nombreCompleto}`}
          onPress={onDetalle}
        />
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  page: { flexGrow: 1, padding: spacing.lg, gap: spacing.md, backgroundColor: colors.background },
  state: {
    flex: 1,
    justifyContent: 'center',
    padding: spacing.lg,
    gap: spacing.md,
    backgroundColor: colors.background,
  },
  card: { gap: spacing.sm },
  title: { fontSize: typography.title, fontWeight: typography.weights.bold, color: colors.text },
  heading: {
    flexShrink: 1,
    fontSize: typography.subtitle,
    fontWeight: typography.weights.bold,
    color: colors.text,
  },
  body: { flexShrink: 1, fontSize: typography.body, color: colors.textSecondary, lineHeight: 24 },
  error: { fontSize: typography.body, color: colors.error, lineHeight: 24 },
});
