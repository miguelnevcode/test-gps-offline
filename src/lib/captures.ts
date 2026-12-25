import AsyncStorage from '@react-native-async-storage/async-storage';

import { supabase } from '@/lib/supabase';

const TABLE = 'poc_gps_captures';
const COLUMNS =
  'id, latitude, longitude, accuracy_m, altitude_m, kind, scenarios, readings_count, elapsed_ms, position_age_ms, is_mocked, network_type, is_internet_reachable, is_airplane_mode, device, captured_at, synced_at';
const REQUEST_TIMEOUT_MS = 20_000;
const MAX_ROWS = 500;

/** Condiciones que la app detecta sola al capturar. */
export type Scenario = 'Modo avión' | 'Tras reinicio';
export type CaptureKind = 'current' | 'last_known';

/** Mismos nombres que las columnas de la tabla, para no traducir entre los dos. */
export type CaptureRow = {
  id: string;
  latitude: number;
  longitude: number;
  accuracy_m: number | null;
  altitude_m: number | null;
  kind: CaptureKind;
  scenarios: string[];
  readings_count: number;
  elapsed_ms: number | null;
  position_age_ms: number | null;
  is_mocked: boolean | null;
  network_type: string | null;
  is_internet_reachable: boolean | null;
  is_airplane_mode: boolean | null;
  device: string | null;
  captured_at: string;
  /** Vacío = todavía no llega al servidor. */
  synced_at: string | null;
};

/** Lo que se guarda en el teléfono: la fila más lo que falta por hacer con ella. */
export type Capture = CaptureRow & {
  /** Borrada en el teléfono, pendiente de borrarse en Supabase. */
  deleted_at?: string | null;
  /** Motivo si Supabase rechazó la captura. */
  sync_error?: string | null;
};

// --- Teléfono ---

const localKey = (userId: string) => `gps-captures:${userId}`;

export async function loadLocal(userId: string): Promise<Capture[]> {
  const raw = await AsyncStorage.getItem(localKey(userId));
  return raw ? JSON.parse(raw) : [];
}

export async function saveLocal(userId: string, captures: Capture[]) {
  await AsyncStorage.setItem(localKey(userId), JSON.stringify(captures));
}

// --- Supabase ---

async function withTimeout<T>(run: (signal: AbortSignal) => PromiseLike<T>): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await run(controller.signal);
  } finally {
    clearTimeout(timer);
  }
}

function toRow(capture: Capture) {
  // synced_at y created_by los pone el servidor.
  const { synced_at, deleted_at, sync_error, ...row } = capture;
  return row;
}

/** Si el id ya existe se ignora: reintentar un envío nunca duplica. */
function insertRows(captures: Capture[]) {
  return withTimeout((signal) =>
    supabase
      .from(TABLE)
      .upsert(captures.map(toRow), { onConflict: 'id', ignoreDuplicates: true })
      .abortSignal(signal)
  );
}

/** Un código de Postgres (5 caracteres) es un rechazo; sin él, fue la red o la sesión. */
const isRejection = (error: { code?: string }) => /^(22|23|42)/.test(error.code ?? '');

export type UploadResult = { uploaded: string[]; rejected: Record<string, string> };

export async function uploadCaptures(captures: Capture[]): Promise<UploadResult> {
  const result: UploadResult = { uploaded: [], rejected: {} };
  if (captures.length === 0) return result;

  const { error } = await insertRows(captures);
  if (!error) {
    result.uploaded = captures.map((capture) => capture.id);
    return result;
  }
  if (!isRejection(error)) throw new Error(error.message);

  // Una captura inválida no debe detener a las demás: se envían de una en una.
  for (const capture of captures) {
    const { error: rowError } = await insertRows([capture]);
    if (!rowError) result.uploaded.push(capture.id);
    else if (isRejection(rowError)) result.rejected[capture.id] = rowError.message;
    else throw new Error(rowError.message);
  }
  return result;
}

/** Borrado lógico: la fila se oculta, pero no se elimina de la base. */
export async function deleteRemote(captures: Capture[]) {
  for (const capture of captures) {
    const { error } = await withTimeout((signal) =>
      supabase
        .from(TABLE)
        .update({ deleted_at: capture.deleted_at })
        .eq('id', capture.id)
        .abortSignal(signal)
    );
    if (error) throw new Error(error.message);
  }
}

export async function fetchRemote(): Promise<CaptureRow[]> {
  const { data, error } = await withTimeout((signal) =>
    supabase
      .from(TABLE)
      .select(COLUMNS)
      .is('deleted_at', null)
      .order('captured_at', { ascending: false })
      .limit(MAX_ROWS)
      .abortSignal(signal)
  );
  if (error) throw new Error(error.message);
  return data as CaptureRow[];
}

/** Une lo que hay en Supabase con lo que el teléfono todavía no ha subido o borrado. */
export function mergeRemote(local: Capture[], remote: CaptureRow[]): Capture[] {
  const pending = local.filter((capture) => !capture.synced_at || capture.deleted_at);
  const pendingIds = new Set(pending.map((capture) => capture.id));
  return [...pending, ...remote.filter((row) => !pendingIds.has(row.id))].sort((a, b) =>
    Date.parse(b.captured_at) - Date.parse(a.captured_at)
  );
}
