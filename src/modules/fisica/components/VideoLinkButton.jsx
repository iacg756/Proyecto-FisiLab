import { Alert, Linking } from 'react-native';

import Button from '../../../shared/components/Button';

export default function VideoLinkButton({ url }) {
  // Comprueba que sea un enlace válido de YouTube.
  function esVideoValido(enlace) {
    if (typeof enlace !== 'string') return false;

    const texto = enlace.trim();

    if (!texto.startsWith('https://')) return false;

    const coincidencia = texto.match(
      /^https:\/\/(?:www\.|m\.)?(?:youtube\.com\/watch\?v=|youtu\.be\/)([a-zA-Z0-9_-]{11})(?:[&#?].*)?$/,
    );

    return !!coincidencia;
  }

  if (!esVideoValido(url)) return null;

  async function abrirVideo() {
    try {
      await Linking.openURL(url.trim());
    } catch {
      Alert.alert('Error', 'No se pudo abrir el video explicativo.');
    }
  }

  return <Button title="Ver video explicativo" variant="secondary" onPress={abrirVideo} />;
}
