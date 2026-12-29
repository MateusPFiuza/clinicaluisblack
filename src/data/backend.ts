import type { CollectionName } from '@/domain/types';

export interface Backend {
  kind: 'demo' | 'supabase';
  loadAll(cols: CollectionName[]): Promise<Partial<Record<CollectionName, any[]>>>;
  put(col: CollectionName, rec: any): Promise<void>;
  remove(col: CollectionName, id: string): Promise<void>;
  putBlob(key: string, blob: Blob, meta?: { patientId?: string }): Promise<void>;
  getBlob(key: string): Promise<Blob | undefined>;
  removeBlob(key: string): Promise<void>;
  clearAll(): Promise<void>;
}

export const COLLECTIONS: CollectionName[] = [
  'professionals', 'patients', 'classifications', 'consents', 'assessments', 'recordings', 'exams',
  'documents', 'plans', 'sessions', 'appointments', 'reports', 'researchGroups', 'auditLogs',
  'customProtocols', 'settings',
];
