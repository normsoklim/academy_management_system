import { useEffect, useRef, useState } from "react";

import { errorStatus } from "@/features/auth/components/FormParts";

/**
 * Loads again when `key` changes or on retry. `refresh` reloads quietly, keeping what is on screen.
 */
export function useLoad<T>(key: string, load: () => Promise<T>) {
  const [attempt, setAttempt] = useState(0);
  const [version, setVersion] = useState(0);
  const [loaded, setLoaded] = useState<{ key: string; data?: T; status?: number } | null>(null);
  const requestKey = `${key}#${attempt}`;
  const loader = useRef(load);
  useEffect(() => {
    loader.current = load;
  });

  useEffect(() => {
    let active = true;
    loader.current().then(
      (data) => active && setLoaded({ key: requestKey, data }),
      (e) => {
        if (active && errorStatus(e) !== 401)
          setLoaded({ key: requestKey, status: errorStatus(e) });
      },
    );
    return () => {
      active = false;
    };
  }, [requestKey, version]);

  const current = loaded?.key === requestKey ? loaded : null;
  return {
    data: current?.data,
    /** The HTTP status of a failed load, 0 for a network failure. */
    error: current?.status,
    retry: () => setAttempt((n) => n + 1),
    refresh: () => setVersion((n) => n + 1),
    set: (update: (data: T) => T) =>
      setLoaded((c) => (c?.data === undefined ? c : { ...c, data: update(c.data) })),
  };
}
