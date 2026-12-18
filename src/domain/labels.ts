import type {
  AppointmentKind, AppointmentStatus, AssessmentStatus, AssessmentType, Classification,
  ConsentKind, FollowUpStatus, GoalStatus, ModuleKey, ReportTemplate, Role,
} from './types';

export const CLASSIFICATION_LABEL: Record<Classification, string> = {
  saudavel: 'Voz saudável',
  patologica: 'Voz patológica',
  nao_classificada: 'Ainda não classificada',
};

export const STATUS_LABEL: Record<FollowUpStatus, string> = {
  ativo: 'Ativo',
  em_avaliacao: 'Em avaliação',
  em_acompanhamento: 'Em acompanhamento',
  em_terapia: 'Em terapia',
  aguardando_exames: 'Aguardando exames',
  aguardando_retorno: 'Aguardando retorno',
  alta: 'Alta terapêutica',
  inativo: 'Inativo',
  arquivado: 'Arquivado',
};

export const ROLE_LABEL: Record<Role, string> = {
  admin: 'Administrador',
  fono: 'Fonoaudiólogo(a)',
  fono_admin: 'Fonoaudiólogo(a) responsável',
  secretaria: 'Secretaria',
  pesquisador: 'Pesquisador(a)',
  paciente: 'Paciente',
};

export const VOCAL_PROFILES = [
  'Cantor profissional', 'Cantor amador', 'Professor de canto', 'Professor', 'Ator', 'Locutor',
  'Apresentador', 'Jornalista', 'Palestrante', 'Líder religioso', 'Advogado',
  'Profissional de teleatendimento', 'Outro profissional da voz', 'Usuário não profissional da voz',
];
export const SINGER_PROFILES = ['Cantor profissional', 'Cantor amador', 'Professor de canto'];

export const PURPOSES = [
  'Reabilitação vocal', 'Avaliação de alteração vocal', 'Prevenção de alterações vocais',
  'Aprimoramento vocal', 'Desenvolvimento artístico', 'Performance vocal', 'Condicionamento vocal',
  'Acompanhamento profissional', 'Avaliação pré-operatória', 'Avaliação pós-operatória',
  'Pesquisa científica', 'Outro',
];

export const DEMAND_LABEL: Record<string, string> = {
  baixa: 'Baixa', moderada: 'Moderada', alta: 'Alta', muito_alta: 'Muito alta',
};
export const VOICE_USE_LABEL: Record<string, string> = {
  falada: 'Voz falada', cantada: 'Voz cantada', ambas: 'Falada e cantada',
};

export const ASSESSMENT_TYPE_LABEL: Record<AssessmentType, string> = {
  inicial: 'Avaliação inicial',
  reavaliacao: 'Reavaliação',
  periodica: 'Avaliação periódica',
  pre_terapeutica: 'Avaliação pré-terapêutica',
  pos_terapeutica: 'Avaliação pós-terapêutica',
  alta: 'Avaliação de alta',
  voz_falada: 'Avaliação de voz falada',
  voz_cantada: 'Avaliação de voz cantada',
  integrada: 'Avaliação integrada',
  pesquisa: 'Avaliação para pesquisa',
};

export const ASSESSMENT_STATUS_LABEL: Record<AssessmentStatus, string> = {
  rascunho: 'Rascunho',
  em_andamento: 'Em andamento',
  aguardando_informacoes: 'Aguardando informações',
  aguardando_exames: 'Aguardando exames',
  concluida: 'Concluída',
  retificada: 'Retificada',
  arquivada: 'Arquivada',
};

export const MODULES: { key: ModuleKey; label: string; short: string; required?: boolean }[] = [
  { key: 'identificacao', label: 'Identificação e contexto', short: 'Identificação', required: true },
  { key: 'anamnese', label: 'Anamnese', short: 'Anamnese' },
  { key: 'autoavaliacao', label: 'Autoavaliação vocal', short: 'Autoavaliação' },
  { key: 'perceptivo', label: 'Avaliação perceptivo-auditiva', short: 'Perceptivo-auditiva' },
  { key: 'respiratoria', label: 'Avaliação respiratória e aerodinâmica', short: 'Respiratória' },
  { key: 'musculoesqueletica', label: 'Avaliação musculoesquelética e funcional', short: 'Musculoesquelética' },
  { key: 'voz_falada', label: 'Avaliação da voz falada', short: 'Voz falada' },
  { key: 'voz_cantada', label: 'Avaliação da voz cantada', short: 'Voz cantada' },
  { key: 'acustica', label: 'Avaliação acústica', short: 'Acústica' },
  { key: 'exames', label: 'Exames complementares', short: 'Exames' },
  { key: 'estimulabilidade', label: 'Testes de estimulabilidade vocal', short: 'Estimulabilidade' },
  { key: 'sintese', label: 'Síntese dos achados', short: 'Síntese', required: true },
  { key: 'classificacao', label: 'Classificação vocal', short: 'Classificação', required: true },
  { key: 'conclusao', label: 'Conclusão fonoaudiológica', short: 'Conclusão', required: true },
  { key: 'planejamento', label: 'Planejamento terapêutico', short: 'Planejamento' },
];
export const MODULE_LABEL = Object.fromEntries(MODULES.map((m) => [m.key, m.label])) as Record<ModuleKey, string>;
export const ALL_MODULES = MODULES.map((m) => m.key);
export const REQUIRED_MODULES = MODULES.filter((m) => m.required).map((m) => m.key);

export const ASSESSMENT_TEMPLATES: { id: string; label: string; modules: ModuleKey[]; type: AssessmentType }[] = [
  { id: 'completa', label: 'Avaliação clínica completa', type: 'integrada', modules: ALL_MODULES },
  { id: 'cantor', label: 'Avaliação de cantor', type: 'voz_cantada',
    modules: ['identificacao', 'anamnese', 'autoavaliacao', 'perceptivo', 'respiratoria', 'musculoesqueletica', 'voz_cantada', 'acustica', 'estimulabilidade', 'sintese', 'classificacao', 'conclusao', 'planejamento'] },
  { id: 'falada', label: 'Avaliação de voz falada', type: 'voz_falada',
    modules: ['identificacao', 'anamnese', 'autoavaliacao', 'perceptivo', 'respiratoria', 'voz_falada', 'acustica', 'sintese', 'classificacao', 'conclusao', 'planejamento'] },
  { id: 'profissional', label: 'Avaliação de voz profissional', type: 'integrada',
    modules: ['identificacao', 'anamnese', 'autoavaliacao', 'perceptivo', 'respiratoria', 'musculoesqueletica', 'voz_falada', 'acustica', 'estimulabilidade', 'sintese', 'classificacao', 'conclusao', 'planejamento'] },
  { id: 'saudavel', label: 'Avaliação de voz saudável (aprimoramento)', type: 'integrada',
    modules: ['identificacao', 'anamnese', 'autoavaliacao', 'perceptivo', 'respiratoria', 'voz_falada', 'voz_cantada', 'sintese', 'classificacao', 'conclusao', 'planejamento'] },
  { id: 'idoso', label: 'Avaliação de idoso', type: 'inicial',
    modules: ['identificacao', 'anamnese', 'autoavaliacao', 'perceptivo', 'respiratoria', 'musculoesqueletica', 'voz_falada', 'acustica', 'exames', 'sintese', 'classificacao', 'conclusao', 'planejamento'] },
  { id: 'reavaliacao', label: 'Reavaliação', type: 'reavaliacao',
    modules: ['identificacao', 'autoavaliacao', 'perceptivo', 'respiratoria', 'voz_falada', 'acustica', 'sintese', 'classificacao', 'conclusao'] },
  { id: 'alta', label: 'Avaliação de alta', type: 'alta',
    modules: ['identificacao', 'autoavaliacao', 'perceptivo', 'respiratoria', 'voz_falada', 'voz_cantada', 'acustica', 'sintese', 'classificacao', 'conclusao'] },
];

export const CONSENT_LABEL: Record<ConsentKind, string> = {
  ciencia_dados: 'Ciência do tratamento de dados',
  gravacao_voz: 'Gravação de voz',
  compartilhamento: 'Compartilhamento de informações',
  pesquisa: 'Utilização em pesquisa científica',
  imagem: 'Utilização de imagem',
  outro: 'Outra finalidade específica',
};

export const APPT_KIND_LABEL: Record<AppointmentKind, string> = {
  avaliacao: 'Avaliação', reavaliacao: 'Reavaliação', sessao: 'Sessão', retorno: 'Retorno', outro: 'Outro',
};
export const APPT_STATUS_LABEL: Record<AppointmentStatus, string> = {
  agendado: 'Agendado', confirmado: 'Confirmado', concluido: 'Concluído', cancelado: 'Cancelado', falta: 'Falta',
};

export const GOAL_STATUS_LABEL: Record<GoalStatus, string> = {
  nao_iniciada: 'Não iniciada', em_andamento: 'Em andamento', parcial: 'Parcialmente atingida',
  atingida: 'Atingida', revisada: 'Revisada',
};

export const REPORT_TEMPLATE_LABEL: Record<ReportTemplate, string> = {
  completo: 'Relatório completo de avaliação vocal',
  resumido: 'Relatório resumido',
  voz_falada: 'Relatório de voz falada',
  voz_cantada: 'Relatório de voz cantada',
  evolucao: 'Relatório de evolução',
  comparativo: 'Relatório comparativo',
  alta: 'Relatório de alta',
  acompanhamento: 'Relatório de acompanhamento',
  encaminhamento: 'Relatório de encaminhamento',
  protocolos: 'Relatório de resultados de protocolos',
};

export const RECORDING_CATEGORIES = [
  'Vogais sustentadas', 'Fala espontânea', 'Leitura', 'CAPE-V', 'GRBASI', 'Extensão vocal',
  'Vocalizes', 'Voz cantada', 'Repertório', 'Pré-terapia', 'Pós-terapia', 'Pré-apresentação',
  'Pós-apresentação', 'Estimulabilidade', 'Outra',
];

export const EXAM_TYPES = [
  'Videolaringoscopia', 'Videolaringoestroboscopia', 'Nasofibrolaringoscopia', 'Eletroglotografia',
  'Exame auditivo', 'Exame respiratório', 'Relatório médico', 'Outro',
];

/** Valores de "não preenchido" que devem ser diferenciados de "ausência de alteração". */
export const NA_OPTIONS = ['Não avaliado', 'Não se aplica', 'Avaliação pendente'];
