import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';

export default function useRemoteData(path, enabled = true) {
  const { request } = useAuth();
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState({ loading: true, data: null, error: '' });
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    void Promise.resolve().then(() => {
      if (controller.signal.aborted) return;
      setState({ loading: true, data: null, error: '' });
      return request(path, { signal: controller.signal }).then(
        (data) => {
          if (!controller.signal.aborted) setState({ loading: false, data, error: '' });
        },
        (error) => {
          if (!controller.signal.aborted)
            setState({
              loading: false,
              data: null,
              error:
                typeof error?.message === 'string' && error.message
                  ? error.message
                  : 'No se pudo completar la consulta. Intenta nuevamente.',
            });
        },
      );
    });
    return () => controller.abort();
  }, [path, request, attempt, enabled]);
  return { ...state, retry: () => setAttempt((value) => value + 1) };
}
