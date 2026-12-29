import type { CollectionName, Role } from './types';

export type Action = 'read' | 'write' | 'delete' | 'export';

/**
 * Matriz de permissões por perfil. É aplicada na interface e na camada de dados local.
 * Em produção, a mesma regra é imposta no banco por Row Level Security (ver supabase/migrations).
 */
const CLINICAL: CollectionName[] = [
  'classifications', 'assessments', 'recordings', 'exams', 'documents', 'plans', 'sessions', 'reports',
];

/** Perfis que atendem pacientes (podem ser profissional responsável e acessar dados clínicos). */
export function isClinician(role: Role | undefined): boolean {
  return role === 'fono' || role === 'fono_admin';
}

export function can(role: Role | undefined, action: Action, col: CollectionName): boolean {
  if (!role) return false;
  switch (role) {
    case 'fono_admin':
      // fonoaudiólogo responsável: soma o acesso clínico com a gestão do sistema
      return can('fono', action, col) || can('admin', action, col);
    case 'fono':
      if (col === 'professionals' || col === 'settings') return action === 'read';
      if (col === 'auditLogs') return action === 'write' || action === 'read'; // registra e consulta o histórico
      if (col === 'customProtocols') return action === 'read';
      return true;
    case 'admin':
      // gestão institucional; acesso clínico somente quando autorizado (não concedido por padrão)
      if (CLINICAL.includes(col)) return false;
      // cadastro administrativo do paciente (como a secretaria); dados clínicos continuam bloqueados
      if (col === 'patients' || col === 'consents') return action === 'read' || action === 'write';
      return true;
    case 'secretaria':
      if (col === 'appointments') return true;
      if (col === 'patients') return action === 'read' || action === 'write';
      if (col === 'consents') return action === 'read' || action === 'write';
      if (col === 'professionals' || col === 'settings') return action === 'read';
      if (col === 'auditLogs') return action === 'write';
      return false;
    case 'pesquisador':
      if (col === 'researchGroups') return true;
      if (col === 'auditLogs') return action === 'write';
      if (col === 'settings' || col === 'professionals') return action === 'read';
      return false; // dados clínicos apenas via conjunto pseudonimizado
    case 'paciente':
      return false;
  }
}

export type Area =
  | 'dashboard' | 'patients' | 'clinical' | 'assessments' | 'protocols' | 'library' | 'evolution'
  | 'reports' | 'agenda' | 'research' | 'settings' | 'protocolAdmin' | 'audit';

export function canSee(role: Role | undefined, area: Area): boolean {
  if (!role) return false;
  const m: Record<Role, Area[]> = {
    fono: ['dashboard', 'patients', 'clinical', 'assessments', 'protocols', 'library', 'evolution', 'reports', 'agenda', 'research', 'settings'],
    admin: ['dashboard', 'patients', 'protocols', 'agenda', 'settings', 'protocolAdmin', 'audit', 'research'],
    fono_admin: ['dashboard', 'patients', 'clinical', 'assessments', 'protocols', 'library', 'evolution', 'reports', 'agenda', 'research', 'settings', 'protocolAdmin', 'audit'],
    secretaria: ['dashboard', 'patients', 'agenda'],
    pesquisador: ['research', 'protocols'],
    paciente: [],
  };
  return m[role].includes(area);
}
