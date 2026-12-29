export type ID = string;

export type Classification = 'saudavel' | 'patologica' | 'nao_classificada';
export type FollowUpStatus =
  | 'ativo' | 'em_avaliacao' | 'em_acompanhamento' | 'em_terapia' | 'aguardando_exames'
  | 'aguardando_retorno' | 'alta' | 'inativo' | 'arquivado';
export type Role = 'admin' | 'fono' | 'fono_admin' | 'secretaria' | 'pesquisador' | 'paciente';

export interface BaseRecord {
  id: ID;
  createdAt: string;
  updatedAt: string;
  createdBy?: ID;
  updatedBy?: ID;
  version: number;
  demo?: boolean;
}

export interface Professional extends BaseRecord {
  name: string;
  role: Role;
  email: string;
  crfa?: string;
  specialties?: string;
  active: boolean;
}

export interface Patient extends BaseRecord {
  fullName: string;
  socialName?: string;
  photo?: string;
  birthDate?: string;
  sex?: string;
  gender?: string;
  pronouns?: string;
  cpf?: string;
  phone?: string;
  whatsapp?: string;
  email?: string;
  city?: string;
  state?: string;
  profession?: string;
  education?: string;
  guardian?: string;
  emergencyContact?: string;
  firstVisit?: string;
  professionalId?: ID;
  referralSource?: string;
  vocalProfiles: string[];
  purposes: string[];
  vocalDemand?: 'baixa' | 'moderada' | 'alta' | 'muito_alta' | '';
  voiceUse?: 'falada' | 'cantada' | 'ambas' | '';
  alterationType?: string;
  classification: Classification;
  classificationDate?: string;
  status: FollowUpStatus;
  nextReturn?: string;
  notes?: string;
}

export interface PatientClassification extends BaseRecord {
  patientId: ID;
  classification: Classification;
  previous?: Classification;
  date: string;
  professionalId?: ID;
  justification: string;
  assessmentId?: ID;
  examsConsidered?: string;
  notes?: string;
}

export type ConsentKind =
  | 'ciencia_dados' | 'gravacao_voz' | 'compartilhamento' | 'pesquisa' | 'imagem' | 'outro';

export interface PatientConsent extends BaseRecord {
  patientId: ID;
  kind: ConsentKind;
  granted: boolean;
  date: string;
  revokedAt?: string;
  description?: string;
  ethicsApproval?: string;
}

export type AssessmentType =
  | 'inicial' | 'reavaliacao' | 'periodica' | 'pre_terapeutica' | 'pos_terapeutica' | 'alta'
  | 'voz_falada' | 'voz_cantada' | 'integrada' | 'pesquisa';

export type AssessmentStatus =
  | 'rascunho' | 'em_andamento' | 'aguardando_informacoes' | 'aguardando_exames'
  | 'concluida' | 'retificada' | 'arquivada';

export type ModuleKey =
  | 'identificacao' | 'anamnese' | 'autoavaliacao' | 'perceptivo' | 'respiratoria'
  | 'musculoesqueletica' | 'voz_falada' | 'voz_cantada' | 'acustica' | 'exames'
  | 'estimulabilidade' | 'sintese' | 'classificacao' | 'conclusao' | 'planejamento';

export type ModuleState = 'nao_iniciado' | 'em_andamento' | 'concluido' | 'nao_aplica' | 'pendente';

export interface Retification {
  date: string;
  by?: ID;
  reason: string;
  snapshot: Record<string, unknown>;
}

export interface Assessment extends BaseRecord {
  patientId: ID;
  type: AssessmentType;
  status: AssessmentStatus;
  date: string;
  professionalId?: ID;
  modules: ModuleKey[];
  moduleState: Partial<Record<ModuleKey, ModuleState>>;
  data: Partial<Record<ModuleKey, any>>;
  currentStep?: ModuleKey;
  completedAt?: string;
  finalClassification?: Classification | 'pendente';
  retifications?: Retification[];
  templateId?: string;
}

export interface AudioRecording extends BaseRecord {
  patientId: ID;
  assessmentId?: ID;
  name: string;
  category: string;
  task?: string;
  mimeType: string;
  size: number;
  durationSec?: number;
  sampleRate?: number;
  channels?: number;
  microphone?: string;
  environment?: string;
  distance?: string;
  conditions?: string;
  notes?: string;
  blobKey: string;
  source: 'gravacao' | 'importacao';
}

export interface FileRef {
  name: string;
  type: string;
  size: number;
  blobKey: string;
}

export interface MedicalExam extends BaseRecord {
  patientId: ID;
  assessmentId?: ID;
  type: string;
  date: string;
  responsible?: string;
  institution?: string;
  report?: string;
  findings?: string;
  medicalDiagnosis?: string;
  recommendations?: string;
  speechNotes?: string;
  files: FileRef[];
}

export interface PatientDocument extends BaseRecord {
  patientId: ID;
  title: string;
  category: string;
  file?: FileRef;
  notes?: string;
}

export type GoalStatus = 'nao_iniciada' | 'em_andamento' | 'parcial' | 'atingida' | 'revisada';
export interface TreatmentGoal {
  id: ID;
  text: string;
  term: 'curto' | 'medio' | 'longo';
  status: GoalStatus;
}

export interface TreatmentPlan extends BaseRecord {
  patientId: ID;
  assessmentId?: ID;
  generalGoal?: string;
  specificGoals?: string;
  strategies?: string;
  techniques?: string;
  sessionFrequency?: string;
  reassessmentDate?: string;
  guidance?: string;
  homeExercises?: string;
  followUpCriteria?: string;
  dischargeCriteria?: string;
  prognosis?: string;
  notes?: string;
  goals: TreatmentGoal[];
  active: boolean;
}

export interface ClinicalSession extends BaseRecord {
  patientId: ID;
  date: string;
  durationMin?: number;
  complaint?: string;
  vocalCondition?: string;
  exercises?: string;
  response?: string;
  evolution?: string;
  guidance?: string;
  adherence?: string;
  nextGoals?: string;
  recordingIds?: ID[];
}

export type AppointmentKind = 'avaliacao' | 'reavaliacao' | 'sessao' | 'retorno' | 'outro';
export type AppointmentStatus = 'agendado' | 'confirmado' | 'concluido' | 'cancelado' | 'falta';
export interface Appointment extends BaseRecord {
  patientId?: ID;
  professionalId?: ID;
  kind: AppointmentKind;
  start: string; // ISO local datetime yyyy-mm-ddTHH:MM
  durationMin: number;
  status: AppointmentStatus;
  notes?: string;
  reminderMin?: number;
}

export type ReportTemplate =
  | 'completo' | 'resumido' | 'voz_falada' | 'voz_cantada' | 'evolucao' | 'comparativo'
  | 'alta' | 'acompanhamento' | 'encaminhamento' | 'protocolos';

export interface Report extends BaseRecord {
  patientId: ID;
  assessmentId?: ID;
  compareAssessmentId?: ID;
  template: ReportTemplate;
  audience: 'tecnica' | 'paciente';
  number: string;
  title: string;
  html: string;
  sections: string[];
  status: 'rascunho' | 'emitido';
  issuedAt?: string;
  issuedBy?: ID;
  issueVersion?: number;
}

export interface ResearchGroup extends BaseRecord {
  name: string;
  description?: string;
  filters: ResearchFilters;
  ethicsApproval?: string;
  requireConsent: boolean;
}

export interface ResearchFilters {
  classification?: Classification | '';
  vocalProfile?: string;
  ageMin?: number;
  ageMax?: number;
  profession?: string;
  demand?: string;
  from?: string;
  to?: string;
  instrument?: string;
}

export interface AuditLog extends BaseRecord {
  at: string;
  userId?: ID;
  userName?: string;
  action: 'criar' | 'editar' | 'excluir' | 'exportar' | 'acessar' | 'login' | 'logout' | 'retificar' | 'emitir' | 'classificar';
  entity: string;
  entityId?: ID;
  detail?: string;
}

export interface CustomProtocolField {
  id: string;
  label: string;
  type:
    | 'texto_curto' | 'texto_longo' | 'numero' | 'data' | 'selecao_unica' | 'selecao_multipla'
    | 'likert' | 'eav' | 'nota_musical' | 'frequencia' | 'cronometro' | 'audio' | 'arquivo'
    | 'tabela' | 'calculado';
  required?: boolean;
  options?: string[];
  min?: number;
  max?: number;
  formula?: string;
  domain?: string;
}

export interface CustomProtocolVersion {
  version: string;
  publishedAt?: string;
  fields: CustomProtocolField[];
  instructions?: string;
  scoring?: string;
}

export interface CustomProtocol extends BaseRecord {
  acronym: string;
  name: string;
  category: string;
  references?: string;
  kind: 'institucional' | 'validado';
  locked: boolean;
  status: 'rascunho' | 'publicado' | 'arquivado';
  usageConditions?: string;
  versions: CustomProtocolVersion[];
}

export interface Settings extends BaseRecord {
  instituteName: string;
  appName: string;
  logo?: string;
  colors: Record<string, string>;
  address?: string;
  phone?: string;
  email?: string;
  site?: string;
  social?: string;
  reportHeader?: string;
  reportFooter?: string;
  signatureImage?: string;
  a4: number;
  noteConvention: 'cientifica';
  defaultModules: ModuleKey[];
  sessionTimeoutMin: number;
  reportCounter: number;
  /** Enunciados cadastrados pela clínica a partir da ficha oficial, por instrumento. */
  instrumentItems?: Record<string, string[]>;
}

export type CollectionName =
  | 'professionals' | 'patients' | 'classifications' | 'consents' | 'assessments' | 'recordings'
  | 'exams' | 'documents' | 'plans' | 'sessions' | 'appointments' | 'reports' | 'researchGroups'
  | 'auditLogs' | 'customProtocols' | 'settings';

export interface CollectionMap {
  professionals: Professional;
  patients: Patient;
  classifications: PatientClassification;
  consents: PatientConsent;
  assessments: Assessment;
  recordings: AudioRecording;
  exams: MedicalExam;
  documents: PatientDocument;
  plans: TreatmentPlan;
  sessions: ClinicalSession;
  appointments: Appointment;
  reports: Report;
  researchGroups: ResearchGroup;
  auditLogs: AuditLog;
  customProtocols: CustomProtocol;
  settings: Settings;
}
