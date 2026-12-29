import type { SupabaseClient } from '@supabase/supabase-js';
import type { CollectionName } from '@/domain/types';
import type { Backend } from './backend';

/**
 * Adaptador Supabase (PostgreSQL + Storage privado).
 * Cada coleção corresponde a uma tabela com colunas relacionais de controle
 * (id, organization_id, patient_id, created_at, updated_at, created_by, updated_by, version)
 * e o conteúdo clínico em `data jsonb`. O acesso é filtrado por Row Level Security.
 * Ver supabase/migrations/0001_init.sql.
 */
export const TABLE: Record<CollectionName, string> = {
  professionals: 'professionals',
  patients: 'patients',
  classifications: 'patient_classifications',
  consents: 'patient_consents',
  assessments: 'assessments',
  recordings: 'audio_recordings',
  exams: 'medical_exams',
  documents: 'attachments',
  plans: 'treatment_plans',
  sessions: 'clinical_sessions',
  appointments: 'appointments',
  reports: 'reports',
  researchGroups: 'research_groups',
  auditLogs: 'audit_logs',
  customProtocols: 'protocols',
  settings: 'settings',
};

const BUCKET = 'clinical-files';

export function createSupabaseBackend(sb: SupabaseClient, organizationId: string): Backend {
  const toRow = (col: CollectionName, rec: any) => ({
    id: rec.id,
    organization_id: organizationId,
    patient_id: rec.patientId ?? null,
    version: rec.version ?? 1,
    created_at: rec.createdAt,
    updated_at: rec.updatedAt,
    created_by: rec.createdBy ?? null,
    updated_by: rec.updatedBy ?? null,
    ...(col === 'assessments' ? { status: rec.status } : {}),
    data: rec,
  });
  return {
    kind: 'supabase',
    async loadAll(cols) {
      const out: Record<string, any[]> = {};
      for (const c of cols) {
        const { data, error } = await sb.from(TABLE[c]).select('data');
        if (error) {
          // tabela sem permissão para o perfil (RLS) retorna vazio; outros erros são propagados
          if (error.code === '42501') { out[c] = []; continue; }
          throw error;
        }
        out[c] = (data ?? []).map((r: any) => r.data);
      }
      return out;
    },
    async put(col, rec) {
      // auditoria é somente inclusão (sem política de atualização no servidor)
      const q = sb.from(TABLE[col]);
      const { error } = col === 'auditLogs' ? await q.insert(toRow(col, rec)) : await q.upsert(toRow(col, rec));
      if (error) throw error;
    },
    async remove(col, id) {
      const { error } = await sb.from(TABLE[col]).delete().eq('id', id);
      if (error) throw error;
    },
    async putBlob(key, blob) {
      const { error } = await sb.storage.from(BUCKET).upload(`${organizationId}/${key}`, blob, { upsert: false, contentType: blob.type });
      if (error) throw error;
    },
    async getBlob(key) {
      // URL assinada de curta duração; arquivos nunca ficam públicos
      const { data, error } = await sb.storage.from(BUCKET).createSignedUrl(`${organizationId}/${key}`, 60);
      if (error || !data) return undefined;
      const r = await fetch(data.signedUrl);
      return r.ok ? await r.blob() : undefined;
    },
    async removeBlob(key) {
      await sb.storage.from(BUCKET).remove([`${organizationId}/${key}`]);
    },
    async clearAll() {
      throw new Error('Limpeza total não é permitida no modo servidor.');
    },
  };
}
