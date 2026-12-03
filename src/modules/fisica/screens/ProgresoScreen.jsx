import { ScrollView, StyleSheet, Text, View, ActivityIndicator } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { APP_SLUG } from '../../../config/appConfig';
import { colors, spacing, typography } from '../../../config/theme';
import Button from '../../../shared/components/Button';
import Card from '../../../shared/components/Card';
import useRemoteData from '../../../shared/hooks/useRemoteData';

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
      <Text accessibilityRole="header" style={styles.title}>Mi progreso en Física</Text>
      {loading ? (
        <ActivityIndicator color={colors.primary} accessibilityLabel="Cargando progreso" />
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
            <Text style={styles.body}>Unidades completadas: {completas} de {unidades.length}</Text>
            <Text style={styles.body}>Lecciones estudiadas: {estudiadas} de {lecciones.length}</Text>
            <Text style={styles.body}>Avance de lecciones: {porcentaje}%</Text>
            <View style={styles.barraFondo} accessibilityLabel={`Avance ${porcentaje} por ciento`}>
              <View style={[styles.barra, { width: `${porcentaje}%` }]} />
            </View>
          </Card>
          {unidades.length === 0 && <Text style={styles.body}>Todavía no hay unidades disponibles.</Text>}
          {unidades.map((unidad) => (
            <Card key={unidad.id} style={styles.card}>
              <Text style={styles.heading}>{unidad.titulo}</Text>
              {(unidad.lecciones || []).map((leccion) => (
                <View key={leccion.id} style={styles.fila}>
                  <Text style={styles.nombre}>{leccion.titulo}</Text>
                  <Text style={styles.body}>
                    {leccion.estado === 'ESTUDIADO' ? 'Estudiado' : 'Pendiente'}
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
  title: { fontSize: typography.title, fontWeight: '700', color: colors.text },
  heading: { fontSize: typography.subtitle, fontWeight: '700', color: colors.text },
  body: { fontSize: typography.body, color: colors.textSecondary },
  error: { fontSize: typography.body, color: colors.error },
  fila: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm },
  nombre: { flex: 1, fontSize: typography.body, color: colors.text },
  barraFondo: { height: 12, borderRadius: 8, backgroundColor: colors.border, overflow: 'hidden' },
  barra: { height: '100%', backgroundColor: colors.primary },
});
