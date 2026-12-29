import { useSyncExternalStore } from 'react';
import type { AuditLog, BaseRecord, CollectionMap, CollectionName, Professional, Role } from '@/domain/types';
import { can } from '@/domain/permissions';
import { nowISO, uid } from '@/lib/format';
import type { Backend } from './backend';
import { COLLECTIONS } from './backend';

export interface SessionUser {
  id: string;
  name: string;
  role: Role;
  email: string;
  crfa?: string;
}

type Cache = { [K in CollectionName]: Map<string, CollectionMap[K]> };

class PermissionError extends Error {}
export class ProtectedRecordError extends Error {}

class Store {
  backend!: Backend;
  user: SessionUser | null = null;
  ready = false;
  private cache = Object.fromEntries(COLLECTIONS.map((c) => [c, new Map()])) as unknown as Cache;
  private snapshots = new Map<CollectionName, any[]>();
  private listeners = new Set<() => void>();
  private lastAudit = new Map<string, number>();
  saveState: { status: 'idle' | 'saving' | 'saved' | 'error'; at?: string; error?: string } = { status: 'idle' };

  async init(backend: Backend) {
    this.backend = backend;
    const all = await backend.loadAll(COLLECTIONS);
    for (const c of COLLECTIONS) {
      const m = new Map<string, any>();
      for (const r of all[c] ?? []) m.set(r.id, r);
      (this.cache as any)[c] = m;
    }
    this.snapshots.clear();
    this.ready = true;
    this.emit();
  }

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };

  private emit() {
    for (const l of this.listeners) l();
  }

  setUser(u: SessionUser | null) {
    this.user = u;
    this.snapshots.clear();
    this.emit();
  }

  /** Lista respeitando o perfil do usuário conectado. */
  list<K extends CollectionName>(col: K): CollectionMap[K][] {
    if (!can(this.user?.role, 'read', col) && col !== 'settings' && col !== 'professionals') return [];
    let s = this.snapshots.get(col);
    if (!s) {
      s = [...this.cache[col].values()];
      this.snapshots.set(col, s);
    }
    return s as CollectionMap[K][];
  }

  get<K extends CollectionName>(col: K, id: string | undefined): CollectionMap[K] | undefined {
    if (!id) return undefined;
    if (!can(this.user?.role, 'read', col) && col !== 'settings' && col !== 'professionals') return undefined;
    return this.cache[col].get(id);
  }

  /** Acesso sem filtro de perfil, apenas para rotinas internas (auditoria, sementes). */
  raw<K extends CollectionName>(col: K): CollectionMap[K][] {
    return [...this.cache[col].values()];
  }

  async save<K extends CollectionName>(
    col: K,
    input: Partial<CollectionMap[K]> & Record<string, any>,
    opts: { audit?: AuditLog['action']; detail?: string; allowProtected?: boolean; silent?: boolean; system?: boolean } = {},
  ): Promise<CollectionMap[K]> {
    if (!opts.system && !can(this.user?.role, 'write', col)) throw new PermissionError('Seu perfil não tem permissão para esta operação.');
    const existing = input.id ? (this.cache[col].get(input.id) as any) : undefined;
    if (col === 'assessments' && existing && ['concluida', 'retificada'].includes(existing.status) && !opts.allowProtected) {
      throw new ProtectedRecordError('Avaliação concluída protegida contra sobrescrita. Utilize a retificação com justificativa.');
    }
    if (col === 'customProtocols' && existing?.locked && !opts.allowProtected) {
      throw new ProtectedRecordError('Instrumento protegido contra alterações acidentais.');
    }
    const now = nowISO();
    const rec = {
      ...(existing ?? {}),
      ...input,
      id: input.id ?? uid(),
      createdAt: existing?.createdAt ?? now,
      createdBy: existing?.createdBy ?? this.user?.id,
      updatedAt: now,
      updatedBy: this.user?.id,
      version: (existing?.version ?? 0) + 1,
    } as CollectionMap[K];
    this.cache[col].set(rec.id, rec);
    this.snapshots.delete(col);
    this.saveState = { status: 'saving' };
    this.emit();
    try {
      await this.backend.put(col, rec);
      this.saveState = { status: 'saved', at: now };
    } catch (e: any) {
      this.saveState = { status: 'error', error: e?.message ?? String(e) };
      this.emit();
      throw e;
    }
    if (col !== 'auditLogs' && !opts.silent) {
      const key = `${col}:${rec.id}`;
      const last = this.lastAudit.get(key) ?? 0;
      const action = opts.audit ?? (existing ? 'editar' : 'criar');
      if (action !== 'editar' || Date.now() - last > 60_000) {
        this.lastAudit.set(key, Date.now());
        void this.audit(action, col, rec.id, opts.detail);
      }
    }
    this.emit();
    return rec;
  }

  async remove(col: CollectionName, id: string, detail?: string) {
    if (!can(this.user?.role, 'delete', col)) throw new PermissionError('Seu perfil não tem permissão para excluir.');
    const existing: any = this.cache[col].get(id);
    if (col === 'assessments' && existing && ['concluida', 'retificada'].includes(existing.status)) {
      throw new ProtectedRecordError('Avaliações concluídas não podem ser excluídas. Arquive ou retifique.');
    }
    this.cache[col].delete(id);
    this.snapshots.delete(col);
    await this.backend.remove(col, id);
    void this.audit('excluir', col, id, detail);
    this.emit();
  }

  async audit(action: AuditLog['action'], entity: string, entityId?: string, detail?: string) {
    const now = nowISO();
    const rec: AuditLog = {
      id: uid(), createdAt: now, updatedAt: now, version: 1, at: now,
      userId: this.user?.id, userName: this.user?.name, action, entity, entityId, detail,
    };
    this.cache.auditLogs.set(rec.id, rec);
    this.snapshots.delete('auditLogs');
    await this.backend.put('auditLogs', rec);
    this.emit();
  }

  async putBlob(key: string, blob: Blob) {
    await this.backend.putBlob(key, blob);
  }
  getBlob(key: string) {
    return this.backend.getBlob(key);
  }
  removeBlob(key: string) {
    return this.backend.removeBlob(key);
  }

  /** Grava em lote registros de semente (somente modo demonstrativo). */
  async seed(data: Partial<Record<CollectionName, BaseRecord[]>>) {
    for (const [col, recs] of Object.entries(data) as [CollectionName, BaseRecord[]][]) {
      for (const r of recs) {
        this.cache[col].set(r.id, r as any);
        await this.backend.put(col, r);
      }
      this.snapshots.delete(col);
    }
    this.emit();
  }

  async removeDemoData() {
    for (const c of COLLECTIONS) {
      for (const r of [...this.cache[c].values()] as any[]) {
        if (r.demo) {
          this.cache[c].delete(r.id);
          await this.backend.remove(c, r.id);
          if (c === 'recordings' && r.blobKey) await this.backend.removeBlob(r.blobKey);
        }
      }
      this.snapshots.delete(c);
    }
    void this.audit('excluir', 'demo', undefined, 'Remoção dos dados demonstrativos');
    this.emit();
  }

  async clearEverything() {
    await this.backend.clearAll();
    for (const c of COLLECTIONS) this.cache[c].clear();
    this.snapshots.clear();
    this.emit();
  }

  exportAll() {
    return Object.fromEntries(COLLECTIONS.filter((c) => c !== 'auditLogs').map((c) => [c, [...this.cache[c].values()]]));
  }

  professionals(): Professional[] {
    return [...this.cache.professionals.values()];
  }
}

export const store = new Store();
(globalThis as any).__store = store;

let version = 0;
store.subscribe(() => { version++; });

export function useStoreVersion() {
  return useSyncExternalStore(store.subscribe, () => version);
}

export function useCollection<K extends CollectionName>(col: K): CollectionMap[K][] {
  useStoreVersion();
  return store.list(col);
}

export function useRecord<K extends CollectionName>(col: K, id: string | undefined): CollectionMap[K] | undefined {
  useStoreVersion();
  return store.get(col, id);
}

export function useSaveState() {
  useStoreVersion();
  return store.saveState;
}

export function useCurrentUser() {
  useStoreVersion();
  return store.user;
}
