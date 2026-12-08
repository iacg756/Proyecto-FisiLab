import { useRef, useState } from 'react';
import { Alert } from 'react-native';

import { useAuth } from '../context/AuthContext';
import Button from './Button';

export default function LogoutButton() {
  const { logout } = useAuth();
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);

  async function onPress() {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    try {
      await logout();
    } catch {
      Alert.alert('No se pudo cerrar sesión', 'Intenta nuevamente.');
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return (
    <Button
      title={busy ? 'Saliendo…' : 'Salir'}
      onPress={onPress}
      loading={busy}
      disabled={busy}
      compact
      variant="secondary"
      accessibilityLabel="Cerrar sesión"
    />
  );
}
