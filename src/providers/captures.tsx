import * as Network from 'expo-network';
import { createContext, use, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import {
  deleteRemote,
  fetchRemote,
  loadLocal,
  mergeRemote,
  saveLocal,
  uploadCaptures,
  type Capture,
} from '@/lib/captures';
import { supabase } from '@/lib/supabase';

type CapturesContext = {
  /** Capturas visibles, de la más nueva a la más vieja. */
  captures: Capture[];
  /** Cambios que todavía no llegan a Supabase, incluidos los borrados. */
  pendingCount: number;
  isReady: boolean;
  isSyncing: boolean;
  syncError: string | null;
  add: (capture: Capture) => Promise<void>;
  remove: (id: string) => Promise<void>;
  sync: () => Promise<void>;
};

const Context = createContext<CapturesContext | null>(null);

const isPending = (capture: Capture) => !capture.synced_at || Boolean(capture.deleted_at);

/** Guarda primero en el teléfono y sincroniza con Supabase cuando hay internet. */
export function CapturesProvider({ userId, children }: { userId: string; children: React.ReactNode }) {
  const isOnline = Network.useNetworkState().isInternetReachable === true;
  const [all, setAll] = useState<Capture[]>([]);
  const [isReady, setIsReady] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);

  const latest = useRef<Capture[]>([]);
  const lastSave = useRef<Promise<void>>(Promise.resolve());
  const running = useRef(false);
  const runAgain = useRef(false);

  /** Aplica un cambio sobre la lista más reciente y espera a que quede guardado. */
  const commit = useCallback(
    (change: (current: Capture[]) => Capture[]) => {
      const next = change(latest.current);
      latest.current = next;
      setAll(next);
      const save = lastSave.current.catch(() => {}).then(() => saveLocal(userId, next));
      lastSave.current = save;
      return save;
    },
    [userId]
  );

  const syncOnce = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    if (!data.session) throw new Error('No se pudo renovar la sesión. Se intentará al volver la conexión.');

    const toUpload = latest.current.filter((c) => !c.synced_at && !c.deleted_at && !c.sync_error);
    const { uploaded, rejected } = await uploadCaptures(toUpload);
    if (uploaded.length > 0 || Object.keys(rejected).length > 0) {
      const now = new Date().toISOString();
      await commit((current) =>
        current.map((c) => {
          if (uploaded.includes(c.id)) return { ...c, synced_at: now };
          if (rejected[c.id]) return { ...c, sync_error: rejected[c.id] };
          return c;
        })
      );
    }

    const toDelete = latest.current.filter((c) => c.deleted_at);
    if (toDelete.length > 0) {
      await deleteRemote(toDelete);
      const deletedIds = new Set(toDelete.map((c) => c.id));
      await commit((current) => current.filter((c) => !deletedIds.has(c.id)));
    }

    const remote = await fetchRemote();
    await commit((current) => mergeRemote(current, remote));
  }, [commit]);

  const sync = useCallback(async () => {
    // Una sola sincronización a la vez; si llega otra, se repite al terminar.
    if (running.current) {
      runAgain.current = true;
      return;
    }
    running.current = true;
    setIsSyncing(true);
    try {
      do {
        runAgain.current = false;
        await syncOnce();
      } while (runAgain.current);
      setSyncError(null);
    } catch (error) {
      setSyncError(error instanceof Error ? error.message : String(error));
    } finally {
      running.current = false;
      setIsSyncing(false);
    }
  }, [syncOnce]);

  useEffect(() => {
    let active = true;
    loadLocal(userId)
      .catch(() => [] as Capture[])
      .then((stored) => {
        if (!active) return;
        latest.current = stored;
        setAll(stored);
        setIsReady(true);
      });
    return () => {
      active = false;
    };
  }, [userId]);

  // Sube y trae datos al abrir la app y cada vez que vuelve el internet.
  useEffect(() => {
    if (!isReady || !isOnline) return;
    const timer = setTimeout(sync, 0);
    return () => clearTimeout(timer);
  }, [isReady, isOnline, sync]);

  const add = useCallback(
    async (capture: Capture) => {
      await commit((current) => [capture, ...current]);
      if (isOnline) void sync();
    },
    [commit, isOnline, sync]
  );

  const remove = useCallback(
    async (id: string) => {
      const deletedAt = new Date().toISOString();
      await commit((current) =>
        current.map((c) => (c.id === id ? { ...c, deleted_at: deletedAt } : c))
      );
      if (isOnline) void sync();
    },
    [commit, isOnline, sync]
  );

  const value = useMemo(
    () => ({
      captures: all.filter((c) => !c.deleted_at),
      pendingCount: all.filter(isPending).length,
      isReady,
      isSyncing,
      syncError,
      add,
      remove,
      sync,
    }),
    [all, isReady, isSyncing, syncError, add, remove, sync]
  );
  return <Context value={value}>{children}</Context>;
}

export function useCaptures() {
  const value = use(Context);
  if (!value) throw new Error('useCaptures necesita CapturesProvider');
  return value;
}
