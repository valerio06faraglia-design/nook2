import type { SecretNook } from '../lib/types';
import { idb } from '../lib/storage';

/**
 * Archivio dei Secret Nook.
 * Oggi: solo su questo dispositivo (IndexedDB), quindi gli altri utenti non li vedono.
 * Per renderli pubblici basterà creare un'altra implementazione di questa
 * interfaccia collegata a un database online, con moderazione.
 */
export interface SecretRepository {
  readonly shared: boolean;
  list(): Promise<SecretNook[]>;
  save(s: SecretNook): Promise<void>;
  remove(id: string): Promise<void>;
  clear(): Promise<void>;
}

export const localSecretRepo: SecretRepository = {
  shared: false,
  async list() {
    const all = await idb.getAll<SecretNook>('secrets');
    return all.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },
  async save(s) { await idb.put('secrets', s); },
  async remove(id) { await idb.delete('secrets', id); },
  async clear() { await idb.clear('secrets'); },
};
