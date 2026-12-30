import { useEffect, useState } from "react";

import { errorStatus } from "@/features/auth/components/FormParts";

type State<T> =
  { status: "loading" } | { status: "error"; code: number } | { status: "ready"; data: T };

/** Loads again when `key` changes or on retry; a late answer for an old key is ignored. */
export function useLoad<T>(key: string, load: (key: string) => Promise<T>) {
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<{ id: string; state: State<T> } | null>(null);
  const id = `${key}#${attempt}`;

  useEffect(() => {
    let active = true;
    load(key).then(
      (data) => active && setLoaded({ id, state: { status: "ready", data } }),
      (e) => {
        // A 401 is already redirecting to login from apiFetch; keep loading until then.
        const code = errorStatus(e);
        if (active && code !== 401) setLoaded({ id, state: { status: "error", code } });
      },
    );
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `id` covers `key`; `load` is inline
  }, [id]);

  const state: State<T> = loaded?.id === id ? loaded.state : { status: "loading" };
  return {
    state,
    retry: () => setAttempt((n) => n + 1),
    setData: (update: (data: T) => T) =>
      setLoaded((current) =>
        current?.state.status === "ready"
          ? { ...current, state: { status: "ready", data: update(current.state.data) } }
          : current,
      ),
  };
}
