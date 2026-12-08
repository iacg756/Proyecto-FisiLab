import { ScrollView, StyleSheet, Text, View, ActivityIndicator } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { APP_SLUG } from '../../../config/appConfig';
import { colors, spacing, typography } from '../../../config/theme';
import Button from '../../../shared/components/Button';
import Card from '../../../shared/components/Card';
import useRemoteData from '../../../shared/hooks/useRemoteData';

function textoEstado(estado) {
  if (estado === 'ESTUDIADO') return 'Estudiado';
  if (estado === 'PENDIENTE') return 'Pendiente';
  return 'Estado no informado';
}

export default function ProgresoScreen() {
  const focused = useIsFocused();
  const { data, loading, error, retry } = useRemoteData(`/contenidos/${APP_SLUG}`, focused);
  const unidades = Array.isArray(data?.unidades) ? data.unidades : [];
  const lecciones = unidades.flatMap((u) => u.lecciones || []);
  const estudiadas = lecciones.filter((l) => l.estado === 'ESTUDIADO').length;
  const completas = unidades.filter((u) => (u.estadoUnidad ?? u.estado) === 'ESTUDIADO').length;
  const porcentaje = lecciones.length ? Math.round((estudiadas / lecciones.length) * 100) : 0;

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Text accessibilityRole="header" style={styles.title}>
        Mi progreso en Física
      </Text>
      {loading ? (
        <View style={styles.state}>
          <ActivityIndicator color={colors.primary} accessibilityLabel="Cargando progreso" />
          <Text style={styles.body}>Cargando progreso de Física…</Text>
        </View>
      ) : error || data?.slug !== APP_SLUG || !Array.isArray(data?.unidades) ? (
        <>
          <Text accessibilityRole="alert" style={styles.error}>
            {error || 'No se pudo cargar el progreso.'}
          </Text>
          <Button title="Reintentar" onPress={retry} />
        </>
      ) : (
        <>
          <Card style={styles.card}>
            <Text style={styles.body}>
              Unidades completadas: {completas} de {unidades.length}
            </Text>
            <Text style={styles.body}>
              Lecciones estudiadas: {estudiadas} de {lecciones.length}
            </Text>
            <Text style={styles.body}>Avance de lecciones: {porcentaje}%</Text>
            <View style={styles.barraFondo} accessibilityLabel={`Avance ${porcentaje} por ciento`}>
              <View style={[styles.barra, { width: `${porcentaje}%` }]} />
            </View>
          </Card>
          {unidades.length === 0 && (
            <Text style={styles.body}>Todavía no hay unidades disponibles.</Text>
          )}
          {unidades.map((unidad) => (
            <Card key={unidad.id} style={styles.card}>
              <Text style={styles.heading}>{unidad.titulo}</Text>
              {(unidad.lecciones || []).map((leccion) => (
                <View key={leccion.id} style={styles.fila}>
                  <Text style={styles.nombre}>{leccion.titulo}</Text>
                  <Text
                    style={
                      leccion.estado === 'ESTUDIADO'
                        ? styles.estadoEstudiado
                        : leccion.estado === 'PENDIENTE'
                          ? styles.estadoPendiente
                          : styles.estadoDesconocido
                    }
                  >
                    {textoEstado(leccion.estado)}
                  </Text>
                </View>
              ))}
            </Card>
          ))}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flexGrow: 1, padding: spacing.lg, gap: spacing.md, backgroundColor: colors.background },
  card: { gap: spacing.md },
  title: {
    fontSize: typography.title,
    fontWeight: typography.weights.bold,
    color: colors.text,
  },
  heading: {
    fontSize: typography.subtitle,
    fontWeight: typography.weights.bold,
    color: colors.text,
  },
  body: { fontSize: typography.body, color: colors.textSecondary },
  error: { fontSize: typography.body, color: colors.error },
  state: { gap: spacing.sm, alignItems: 'flex-start' },
  fila: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  nombre: { flex: 1, minWidth: 0, flexShrink: 1, fontSize: typography.body, color: colors.text },
  estadoEstudiado: {
    flexShrink: 1,
    fontSize: typography.body,
    fontWeight: typography.weights.bold,
    color: colors.primary,
  },
  estadoPendiente: { flexShrink: 1, fontSize: typography.body, color: colors.textSecondary },
  estadoDesconocido: { flexShrink: 1, fontSize: typography.body, color: colors.error },
  barraFondo: { height: 12, borderRadius: 8, backgroundColor: colors.border, overflow: 'hidden' },
  barra: { height: '100%', backgroundColor: colors.primary },
});
