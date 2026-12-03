import { useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';

import { colors, spacing, typography } from '../../../config/theme';
import Button from '../../../shared/components/Button';

// Solo se permiten enlaces web; no ejecutamos esquemas externos arbitrarios.
export function esEnlaceVideoValido(enlace) {
  if (typeof enlace !== 'string') return false;
  return /^https?:\/\/[^\s/]+/i.test(enlace.trim());
}

export default function VideoLinkButton({ linkVideo, titulo = 'Video educativo' }) {
  const [abriendo, setAbriendo] = useState(false);
  const [error, setError] = useState('');

  // Los videos son opcionales: no muestran un botón inútil si no hay enlace.
  if (!linkVideo) return null;
  const valido = esEnlaceVideoValido(linkVideo);

  async function abrirVideo() {
    if (abriendo || !valido) return;
    setAbriendo(true);
    setError('');
    try {
      const url = linkVideo.trim();
      const disponible = await Linking.canOpenURL(url);
      if (!disponible) throw new Error('No se encontró una aplicación para abrir este video.');
      await Linking.openURL(url);
    } catch (err) {
      setError(err?.message || 'No se pudo abrir el video. Comprueba tu conexión.');
    } finally {
      setAbriendo(false);
    }
  }

  return (
    <View style={styles.container}>
      {valido ? (
        <Button
          title={abriendo ? 'Abriendo video…' : 'Ver video educativo'}
          variant="secondary"
          onPress={abrirVideo}
          loading={abriendo}
          accessibilityLabel={`Abrir video: ${titulo}`}
        />
      ) : (
        <Text style={styles.error} accessibilityRole="alert">
          El enlace del video no es válido.
        </Text>
      )}
      {!!error && <Text style={styles.error} accessibilityRole="alert">{error}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.sm },
  error: { color: colors.error, fontSize: typography.body, lineHeight: 24 },
});
