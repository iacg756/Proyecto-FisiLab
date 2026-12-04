import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { APP_SLUG } from '../../../config/appConfig';
import { colors, radius, spacing, typography } from '../../../config/theme';
import Button from '../../../shared/components/Button';
import Card from '../../../shared/components/Card';
import useRemoteData from '../../../shared/hooks/useRemoteData';
import VideoLinkButton from '../components/VideoLinkButton';

// La API devuelve "data" ya extraído por apiClient.
function extraerTerminos(data) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.terminos)) return data.terminos;
  if (Array.isArray(data?.conceptos)) return data.conceptos;
  if (Array.isArray(data?.resultados)) return data.resultados;
  if (Array.isArray(data?.glosario)) return data.glosario;
  return null;
}

export default function GlosarioScreen() {
  const [busqueda, setBusqueda] = useState('');
  const [consulta, setConsulta] = useState('');

  // Evita enviar una petición por cada tecla, sin perder el texto escrito.
  useEffect(() => {
    const timeout = setTimeout(() => setConsulta(busqueda.trim()), 350);
    return () => clearTimeout(timeout);
  }, [busqueda]);

  const path = `/glosarios/${APP_SLUG}?q=${encodeURIComponent(consulta)}`;
  const { data, loading, error, retry } = useRemoteData(path);
  const terminos = extraerTerminos(data);
  const buscando = consulta !== busqueda.trim();

  return (
    <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
      <Text accessibilityRole="header" style={styles.title}>
        Glosario de Física
      </Text>

      <Text style={styles.body}>
        Consulta conceptos, definiciones y videos explicativos de Física.
      </Text>

      <Text style={styles.label}>Buscar término</Text>

      <TextInput
        value={busqueda}
        onChangeText={setBusqueda}
        placeholder="Ej.: fuerza, energía, aceleración"
        placeholderTextColor={colors.textSecondary}
        style={styles.input}
        autoCorrect={false}
        autoCapitalize="none"
        returnKeyType="search"
        accessibilityLabel="Buscar término de Física"
      />

      {!!busqueda && (
        <Button title="Limpiar búsqueda" variant="secondary" onPress={() => setBusqueda('')} />
      )}

      {loading || buscando ? (
        <View style={styles.estado}>
          <ActivityIndicator color={colors.primary} accessibilityLabel="Buscando términos" />
          <Text style={styles.body}>Buscando términos…</Text>
        </View>
      ) : error || !terminos ? (
        <View style={styles.estado}>
          <Text style={styles.error} accessibilityRole="alert">
            {error || 'El servidor devolvió un formato de glosario no reconocido.'}
          </Text>
          <Button title="Reintentar" onPress={retry} />
        </View>
      ) : terminos.length === 0 ? (
        <Text style={styles.body} accessibilityLiveRegion="polite">
          {consulta
            ? 'No se encontraron términos con esa búsqueda.'
            : 'Aún no hay términos disponibles.'}
        </Text>
      ) : (
        <>
          <Text style={styles.body} accessibilityLiveRegion="polite">
            {terminos.length}{' '}
            {terminos.length === 1 ? 'concepto encontrado' : 'conceptos encontrados'}
          </Text>

          {terminos.map((item, index) => {
            const nombre = item?.concepto ?? item?.termino ?? item?.nombre;
            const tematica = item?.tematica;
            const definicion = item?.definicion;

            if (typeof nombre !== 'string' || typeof definicion !== 'string') {
              return (
                <Card key={item?.id ?? index} style={styles.card}>
                  <Text style={styles.error}>Este concepto contiene datos incompletos.</Text>
                </Card>
              );
            }

            return (
              <Card key={item.id ?? `${nombre}-${index}`} style={styles.card}>
                {typeof tematica === 'string' && !!tematica.trim() && (
                  <Text style={styles.body}>{tematica.trim()}</Text>
                )}

                <Text accessibilityRole="header" style={styles.heading}>
                  {nombre}
                </Text>

                <Text selectable style={styles.body}>
                  {definicion}
                </Text>

                {/* Botón de video: solo aparece si linkVideo es válido */}
                <VideoLinkButton url={item?.linkVideo} />
              </Card>
            );
          })}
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
    fontSize: typography.title,
    fontWeight: typography.weights.bold,
    color: colors.text,
  },
  heading: {
    flexShrink: 1,
    fontSize: typography.subtitle,
    fontWeight: typography.weights.bold,
    color: colors.text,
  },
  body: {
    flexShrink: 1,
    fontSize: typography.body,
    lineHeight: 24,
    color: colors.textSecondary,
  },
  label: {
    fontSize: typography.body,
    fontWeight: typography.weights.bold,
    color: colors.text,
  },
  input: {
    width: '100%',
    minHeight: 48,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    fontSize: typography.body,
    color: colors.text,
  },
  card: {
    gap: spacing.md,
  },
  estado: {
    gap: spacing.sm,
  },
  error: {
    color: colors.error,
    fontSize: typography.body,
    lineHeight: 24,
    flexShrink: 1,
  },
});
