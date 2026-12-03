
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useIsFocused, useNavigation } from '@react-navigation/native';
import { APP_SLUG } from '../../config/appConfig';
import { colors, spacing } from '../../config/theme';
import ActionButton from '../../shared/components/ActionButton';
import Button from '../../shared/components/Button';
import { useAuth } from '../../shared/context/AuthContext';
import useRemoteData from '../../shared/hooks/useRemoteData';
import { tieneCuestionario } from './services/cuestionarioService';

export { default as CuestionarioScreen } from './screens/CuestionarioScreen';

function etiquetaEstado(estado) {
  if (estado === 'ESTUDIADO') return 'Estudiado';
  if (estado === 'PENDIENTE') return 'Pendiente';
  return 'Estado no informado';
}

function etiquetaEstadoUnidad(estado) {
  if (estado === 'ESTUDIADO') return 'Completada';
  if (estado === 'PENDIENTE') return 'En progreso';
  return 'Estado no informado';
}

function estiloEstado(estado) {
  if (estado === 'ESTUDIADO') return styles.estudiado;
  if (estado === 'PENDIENTE') return styles.pendiente;
  return styles.estadoNoInformado;
}

export function FisicaHomeScreen() {
  const navigation = useNavigation();
  const focused = useIsFocused();
  const { usuario } = useAuth();

  const { data, loading, error, retry } = useRemoteData(
    `/contenidos/${APP_SLUG}`,
    focused
  );

  const valid = data?.slug === APP_SLUG && Array.isArray(data?.unidades);

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Text accessibilityRole="header" style={styles.title}>
        Física
      </Text>

      <Text style={styles.body}>
        Hola, {usuario.nombreCompleto}
      </Text>

      {loading ? (
        <ActivityIndicator accessibilityLabel="Cargando Física" />
      ) : error ? (
        <>
          <Text accessibilityRole="alert" style={styles.error}>
            {error}
          </Text>
          <ActionButton title="Reintentar" onPress={retry} />
        </>
      ) : !valid ? (
        <>
          <Text style={styles.error}>
            No se pudo interpretar el contenido de Física.
          </Text>
          <ActionButton title="Reintentar" onPress={retry} />
        </>
      ) : (
        <>
          {!!data.resumen && (
            <Text style={styles.body}>
              {data.resumen}
            </Text>
          )}

          {/* FIS-14: Progreso del estudiante */}
          <Button
            title="Ver mi progreso"
            variant="secondary"
            onPress={() => navigation.navigate('Progreso')}
          />

          {/* FIS-15: Glosario de Física */}
          <Button
            title="Abrir glosario de Física"
            variant="secondary"
            onPress={() => navigation.navigate('Glosario')}
          />

          <Text style={styles.heading}>Unidades</Text>

          {data.unidades.length === 0 && (
            <Text style={styles.body}>
              Aún no hay unidades disponibles.
            </Text>
          )}

          {data.unidades.map((unidad) => (
            <View key={unidad.id} style={styles.card}>
              <View style={styles.unidadHeader}>
                <Text style={styles.tituloUnidad}>
                  {unidad.titulo}
                </Text>

                <Text
                  style={estiloEstado(
                    unidad.estadoUnidad ?? unidad.estado
                  )}
                >
                  {etiquetaEstadoUnidad(
                    unidad.estadoUnidad ?? unidad.estado
                  )}
                </Text>
              </View>

              {!!unidad.descripcion && (
                <Text style={styles.body}>
                  {unidad.descripcion}
                </Text>
              )}

              {(unidad.lecciones || []).length === 0 ? (
                <Text style={styles.body}>
                  No hay lecciones disponibles.
                </Text>
              ) : (
                (unidad.lecciones || []).map((leccion) => (
                  <View key={leccion.id}>
                    <Pressable
                      style={({ pressed }) => [
                        styles.leccion,
                        pressed && styles.leccionPresionada,
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel={`Abrir lección ${leccion.titulo}`}
                      onPress={() =>
                        navigation.navigate('LeccionDetalle', {
                          leccionId: leccion.id,
                        })
                      }
                    >
                      <View style={styles.leccionContenido}>
                        <Text style={styles.nombreLeccion}>
                          {leccion.titulo}
                        </Text>

                        <Text style={estiloEstado(leccion.estado)}>
                          {etiquetaEstado(leccion.estado)}
                        </Text>
                      </View>

                      <Text style={styles.flecha}>›</Text>
                    </Pressable>

                    {tieneCuestionario(leccion) && (
                      <Button
                        title="Abrir cuestionario"
                        variant="secondary"
                        accessibilityLabel={`Abrir cuestionario de ${leccion.titulo}`}
                        onPress={() =>
                          navigation.navigate('Cuestionario', {
                            cuestionarioId: leccion.cuestionarioId,
                            titulo: leccion.titulo,
                          })
                        }
                      />
                    )}
                  </View>
                ))
              )}
            </View>
          ))}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: {
    flexGrow: 1,
    padding: spacing.lg,
    gap: spacing.md,
    backgroundColor: colors.background,
  },

  title: {
    fontSize: 28,
    fontWeight: '700',
    color: colors.text,
  },

  heading: {
    fontSize: 20,
    fontWeight: '600',
    color: colors.text,
  },

  body: {
    fontSize: 16,
    color: colors.textSecondary,
    lineHeight: 24,
  },

  card: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: spacing.md,
    gap: spacing.sm,
  },

  error: {
    color: colors.error,
  },

  unidadHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },

  leccion: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },

  leccionContenido: {
    flex: 1,
    gap: spacing.xs,
  },

  nombreLeccion: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.text,
  },

  estudiado: {
    fontSize: 16,
    color: colors.primary,
    fontWeight: '600',
  },

  pendiente: {
    fontSize: 16,
    color: colors.textSecondary,
  },

  estadoNoInformado: {
    fontSize: 16,
    color: colors.error,
  },

  tituloUnidad: {
    flex: 1,
    fontSize: 20,
    fontWeight: '600',
    color: colors.text,
  },

  leccionPresionada: {
    opacity: 0.6,
  },

  flecha: {
    fontSize: 28,
    color: colors.primary,
    marginLeft: spacing.sm,
  },
});
