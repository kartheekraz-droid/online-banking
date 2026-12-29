import { useCallback, useEffect, useState } from 'react';
import { api } from './api.js';

export function useData(path) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  const reload = useCallback(
    () =>
      api(path).then(
        (result) => {
          setData(result);
          setError('');
        },
        (err) => setError(err.message),
      ),
    [path],
  );

  useEffect(() => {
    reload();
  }, [reload]);

  return { data, error, reload };
}
