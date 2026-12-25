import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

/** iOS ha llegado a rechazar valores de más de 2048 bytes, así que la sesión se guarda en partes. */
const CHUNK_SIZE = 1000;

type Pointer = { slot: 'a' | 'b'; chunks: number };

async function readPointer(key: string): Promise<Pointer | null> {
  const raw = await SecureStore.getItemAsync(key);
  if (!raw) return null;
  const [slot, chunks] = raw.split(':');
  return { slot: slot === 'b' ? 'b' : 'a', chunks: Number(chunks) };
}

async function deleteChunks(key: string, pointer: Pointer) {
  for (let i = 0; i < pointer.chunks; i++) {
    await SecureStore.deleteItemAsync(`${key}.${pointer.slot}.${i}`);
  }
}

/**
 * Almacén cifrado del sistema (Keychain / Keystore) para la sesión.
 * El valor nuevo se escribe completo antes de cambiar el puntero: si la app se
 * cierra a la mitad, la sesión anterior sigue siendo legible.
 */
const nativeStorage = {
  async getItem(key: string) {
    const pointer = await readPointer(key);
    if (!pointer) return null;
    let value = '';
    for (let i = 0; i < pointer.chunks; i++) {
      const chunk = await SecureStore.getItemAsync(`${key}.${pointer.slot}.${i}`);
      if (chunk === null) return null;
      value += chunk;
    }
    return value;
  },
  async setItem(key: string, value: string) {
    const previous = await readPointer(key);
    const slot = previous?.slot === 'a' ? 'b' : 'a';
    const chunks = Math.ceil(value.length / CHUNK_SIZE);
    for (let i = 0; i < chunks; i++) {
      const part = value.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE);
      await SecureStore.setItemAsync(`${key}.${slot}.${i}`, part);
    }
    await SecureStore.setItemAsync(key, `${slot}:${chunks}`);
    if (previous) await deleteChunks(key, previous);
  },
  async removeItem(key: string) {
    const pointer = await readPointer(key);
    await SecureStore.deleteItemAsync(key);
    if (pointer) await deleteChunks(key, pointer);
  },
};

/** SecureStore no existe en web; ahí se usa localStorage solo para desarrollo. */
const webStorage = {
  async getItem(key: string) {
    return typeof localStorage === 'undefined' ? null : localStorage.getItem(key);
  },
  async setItem(key: string, value: string) {
    if (typeof localStorage !== 'undefined') localStorage.setItem(key, value);
  },
  async removeItem(key: string) {
    if (typeof localStorage !== 'undefined') localStorage.removeItem(key);
  },
};

export const secureStorage = Platform.OS === 'web' ? webStorage : nativeStorage;
