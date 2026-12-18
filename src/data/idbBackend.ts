import { openDB, type IDBPDatabase } from 'idb';
import type { Backend } from './backend';
import { COLLECTIONS } from './backend';

/**
 * Armazenamento local no navegador (IndexedDB).
 * USO EXCLUSIVAMENTE DEMONSTRATIVO, com pacientes fictícios. Não é banco de dados definitivo
 * para informações clínicas reais: não há criptografia em repouso, controle de acesso no servidor
 * nem sincronização entre dispositivos.
 */
export function createIdbBackend(dbName = 'luisblack-gestao-vocal-demo'): Backend {
  let dbp: Promise<IDBPDatabase> | null = null;
  const db = () =>
    (dbp ??= openDB(dbName, 1, {
      upgrade(d) {
        for (const c of COLLECTIONS) if (!d.objectStoreNames.contains(c)) d.createObjectStore(c, { keyPath: 'id' });
        if (!d.objectStoreNames.contains('blobs')) d.createObjectStore('blobs');
      },
    }));
  return {
    kind: 'demo',
    async loadAll(cols) {
      const d = await db();
      const out: Record<string, any[]> = {};
      for (const c of cols) out[c] = await d.getAll(c);
      return out;
    },
    async put(col, rec) {
      await (await db()).put(col, rec);
    },
    async remove(col, id) {
      await (await db()).delete(col, id);
    },
    async putBlob(key, blob) {
      await (await db()).put('blobs', blob, key);
    },
    async getBlob(key) {
      return (await db()).get('blobs', key);
    },
    async removeBlob(key) {
      await (await db()).delete('blobs', key);
    },
    async clearAll() {
      const d = await db();
      for (const c of [...COLLECTIONS, 'blobs']) await d.clear(c);
    },
  };
}
