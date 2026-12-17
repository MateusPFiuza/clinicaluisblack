import type {
  Appointment, Assessment, AudioRecording, BaseRecord, ClinicalSession, CollectionName, MedicalExam,
  Patient, PatientClassification, PatientConsent, Professional, TreatmentPlan,
} from '@/domain/types';
import { addDays, todayISO } from '@/lib/format';
import { defaultSettings } from './defaults';

/**
 * DADOS DEMONSTRATIVOS - TODOS FICTÍCIOS.
 * Nomes, contatos e resultados foram criados para demonstração e não correspondem a pessoas reais.
 * Valores acústicos e de protocolos são exemplos inseridos manualmente, não análises reais.
 */
let n = 0;
const id = (p: string) => `demo-${p}-${++n}`;
const base = (p: string, date?: string): BaseRecord => {
  const at = (date ?? todayISO()) + 'T12:00:00.000Z';
  return { id: id(p), createdAt: at, updatedAt: at, version: 1, demo: true, createdBy: 'demo-fono-1' };
};

export const DEMO_USERS: Professional[] = [
  { ...base('x'), id: 'demo-fono-1', name: 'Dra. Helena Duarte (fictícia)', role: 'fono', email: 'fono@demo.local', crfa: 'CRFa 0-00000 (fictício)', specialties: 'Voz clínica e artística', active: true },
  { ...base('x'), id: 'demo-fono-2', name: 'Dr. Caio Brandão (fictício)', role: 'fono', email: 'fono2@demo.local', crfa: 'CRFa 0-00001 (fictício)', specialties: 'Voz profissional', active: true },
  { ...base('x'), id: 'demo-admin-1', name: 'Administração (demonstração)', role: 'admin', email: 'admin@demo.local', active: true },
  { ...base('x'), id: 'demo-sec-1', name: 'Secretaria (demonstração)', role: 'secretaria', email: 'secretaria@demo.local', active: true },
  { ...base('x'), id: 'demo-pesq-1', name: 'Pesquisador(a) (demonstração)', role: 'pesquisador', email: 'pesquisa@demo.local', active: true },
];

type PSeed = Partial<Patient> & { fullName: string; birthDate: string };
const T = todayISO();
const d = (days: number) => addDays(T, days);

function patient(p: PSeed): Patient {
  return {
    ...base('pac', p.firstVisit),
    vocalProfiles: [], purposes: [], classification: 'nao_classificada', status: 'ativo',
    professionalId: 'demo-fono-1', city: 'São Paulo', state: 'SP',
    phone: '(11) 90000-0000', email: 'paciente.ficticio@exemplo.invalid',
    ...p,
  } as Patient;
}

function grbasi(G: number, R: number, B: number, A: number, S: number, I: number) {
  return { values: { G, R, B, A, S, I }, sample: 'Vogal /a/ sustentada e fala encadeada', rater: 'Dra. Helena Duarte (fictícia)' };
}
function capev(grau: number, rug: number, sop: number, ten: number, pitch = 0, loud = 0) {
  const p = (v: number, mode: 'C' | 'I' = 'C') => ({ value: v, mode });
  return { params: { grau: p(grau), rugosidade: p(rug), soprosidade: p(sop, 'I'), tensao: p(ten), pitch: p(pitch), loudness: p(loud) }, resonance: 'Equilibrada' };
}
const items = (n: number, total: number) => {
  // distribui um total entre n itens (0-4) de forma determinística
  const arr = Array(n).fill(0);
  let rest = total;
  for (let i = 0; rest > 0; i = (i + 1) % n) {
    if (arr[i] < 4) { arr[i]++; rest--; }
  }
  return arr;
};
const qvvItems = (vals: number[]) => vals;

interface ASeed {
  patient: Patient;
  date: string;
  type: Assessment['type'];
  status?: Assessment['status'];
  cls?: Assessment['finalClassification'];
  idv?: number; qvv?: number[]; idcm?: number; edtv?: [number[], number[]];
  g?: [number, number, number, number, number, number];
  cape?: [number, number, number, number];
  tmf?: { a: number[]; s: number[]; z: number[] };
  ac?: Record<string, number>;
  range?: Record<string, string>;
  conclusion?: string;
  singer?: boolean;
}

function assessment(s: ASeed): Assessment {
  const modules: Assessment['modules'] = ['identificacao', 'anamnese', 'autoavaliacao', 'perceptivo', 'respiratoria', 'voz_falada', ...(s.singer ? (['voz_cantada'] as const) : []), 'acustica', 'sintese', 'classificacao', 'conclusao', 'planejamento'];
  const entries: any[] = [];
  if (s.idv != null) entries.push({ id: id('e'), protocolId: 'idv', mode: 'itens', responses: items(30, s.idv), date: s.date, version: 'Versão brasileira', manualDomains: {} });
  if (s.qvv) entries.push({ id: id('e'), protocolId: 'qvv', mode: 'itens', responses: qvvItems(s.qvv), date: s.date, version: 'Versão brasileira' });
  if (s.idcm != null) entries.push({ id: id('e'), protocolId: 'idcm', mode: 'itens', responses: items(30, s.idcm), date: s.date, version: 'Versão brasileira' });
  if (s.edtv) entries.push({ id: id('e'), protocolId: 'edtv', mode: 'itens', edtvFreq: s.edtv[0], edtvInt: s.edtv[1], date: s.date, version: 'Versão brasileira' });
  const done = (s.status ?? 'concluida') === 'concluida';
  const moduleState: any = {};
  for (const m of modules) moduleState[m] = done ? 'concluido' : 'nao_iniciado';
  const data: any = {
    identificacao: { context: 'Atendimento presencial', demand: s.patient.vocalDemand, voiceUse: s.patient.voiceUse, notes: 'Registro demonstrativo.' },
    anamnese: { queixa: { motivo: s.patient.notes ?? 'Avaliação vocal', principal: s.patient.alterationType ?? 'Sem queixa vocal; busca aprimoramento' } },
    autoavaliacao: { entries },
  };
  if (s.g) data.perceptivo = { grbasi: grbasi(...s.g), capev: s.cape ? capev(...s.cape) : undefined };
  if (s.tmf) data.respiratoria = { tipo: 'Costodiafragmático', modo: 'Nasal', tmf: { a: s.tmf.a, i: [], u: [], s: s.tmf.s, z: s.tmf.z }, szMethod: 'maior' };
  if (s.ac) data.acustica = { measures: s.ac, software: 'Valores fictícios para demonstração', sample: 'Vogal /a/ sustentada', extractionCriteria: 'Exemplo demonstrativo', intensityCalibrated: false };
  if (s.range) data.voz_cantada = { range: s.range, style: 'Popular' };
  if (done) {
    data.classificacao = { value: s.cls ?? 'pendente', confirmed: true, justification: 'Classificação demonstrativa definida manualmente.' };
    data.conclusao = { hipotese: s.conclusion ?? '', acompanhamento: 'Sim' };
  }
  if (!done) {
    for (const m of ['identificacao', 'anamnese', 'autoavaliacao']) moduleState[m] = 'concluido';
    moduleState.perceptivo = 'em_andamento';
  }
  return {
    ...base('av', s.date), patientId: s.patient.id, type: s.type, status: s.status ?? 'concluida', date: s.date,
    professionalId: s.patient.professionalId, modules, moduleState, data,
    completedAt: done ? s.date + 'T18:00:00.000Z' : undefined, finalClassification: done ? s.cls : undefined,
    currentStep: done ? 'conclusao' : 'perceptivo',
  };
}

export function buildDemoData(): Partial<Record<CollectionName, BaseRecord[]>> {
  n = 0;
  const P = {
    marina: patient({ fullName: 'Marina Alves Teixeira', birthDate: '1997-04-12', sex: 'Feminino', profession: 'Cantora', vocalProfiles: ['Cantor profissional'], purposes: ['Aprimoramento vocal', 'Performance vocal'], classification: 'saudavel', classificationDate: d(-60), status: 'em_acompanhamento', firstVisit: d(-60), nextReturn: d(9), vocalDemand: 'muito_alta', voiceUse: 'ambas', referralSource: 'Indicação de professor de canto', notes: 'Aprimoramento para turnê' }),
    rafael: patient({ fullName: 'Rafael Couto Lima', birthDate: '1992-08-03', sex: 'Masculino', profession: 'Cantor', vocalProfiles: ['Cantor profissional'], purposes: ['Reabilitação vocal'], classification: 'patologica', classificationDate: d(-45), status: 'em_terapia', firstVisit: d(-45), nextReturn: d(2), vocalDemand: 'muito_alta', voiceUse: 'ambas', alterationType: 'Lesão de massa (diagnóstico médico informado)', notes: 'Rouquidão após turnê' }),
    claudia: patient({ fullName: 'Cláudia Ferraz Moura', birthDate: '1980-02-20', sex: 'Feminino', profession: 'Professora', vocalProfiles: ['Professor'], purposes: ['Reabilitação vocal', 'Prevenção de alterações vocais'], classification: 'patologica', classificationDate: d(-120), status: 'em_terapia', firstVisit: d(-120), nextReturn: d(-3), vocalDemand: 'alta', voiceUse: 'falada', alterationType: 'Fadiga vocal', notes: 'Cansaço vocal ao fim do dia' }),
    antonio: patient({ fullName: 'Antônio Bezerra Nunes', birthDate: '1954-11-30', sex: 'Masculino', profession: 'Aposentado', vocalProfiles: ['Usuário não profissional da voz'], purposes: ['Avaliação de alteração vocal'], classification: 'nao_classificada', status: 'em_avaliacao', firstVisit: d(-5), nextReturn: d(5), vocalDemand: 'baixa', voiceUse: 'falada', notes: 'Voz mais fraca nos últimos meses' }),
    juliana: patient({ fullName: 'Juliana Prado Rocha', birthDate: '1988-06-15', sex: 'Feminino', profession: 'Locutora', vocalProfiles: ['Locutor'], purposes: ['Reabilitação vocal'], classification: 'saudavel', classificationDate: d(-10), status: 'alta', firstVisit: d(-240), vocalDemand: 'alta', voiceUse: 'falada', alterationType: 'Disfonia comportamental (histórico)', notes: 'Rouquidão recorrente' }),
    lucas: patient({ fullName: 'Lucas Menezes Farias', birthDate: '2004-01-09', sex: 'Masculino', profession: 'Estudante de música', vocalProfiles: ['Cantor amador'], purposes: ['Desenvolvimento artístico', 'Aprimoramento vocal'], classification: 'saudavel', classificationDate: d(-30), status: 'em_acompanhamento', firstVisit: d(-30), nextReturn: d(14), vocalDemand: 'moderada', voiceUse: 'cantada', notes: 'Ampliar extensão' }),
    beatriz: patient({ fullName: 'Beatriz Santana Lopes', birthDate: '1975-09-02', sex: 'Feminino', profession: 'Advogada', vocalProfiles: ['Advogado'], purposes: ['Avaliação de alteração vocal'], classification: 'patologica', classificationDate: d(-15), status: 'aguardando_exames', firstVisit: d(-15), nextReturn: d(20), vocalDemand: 'alta', voiceUse: 'falada', alterationType: 'Alteração vocal a esclarecer com exame', notes: 'Rouquidão persistente', professionalId: 'demo-fono-2' }),
    pedro: patient({ fullName: 'Pedro Henrique Siqueira', birthDate: '1999-03-25', sex: 'Masculino', profession: 'Ator', vocalProfiles: ['Ator'], purposes: ['Performance vocal'], classification: 'nao_classificada', status: 'em_avaliacao', firstVisit: d(-2), nextReturn: d(1), vocalDemand: 'muito_alta', voiceUse: 'ambas', notes: 'Preparação para temporada teatral' }),
    teresa: patient({ fullName: 'Teresa Campos Viana', birthDate: '1961-12-05', sex: 'Feminino', profession: 'Ministra religiosa', vocalProfiles: ['Líder religioso'], purposes: ['Reabilitação vocal'], classification: 'patologica', classificationDate: d(-80), status: 'em_acompanhamento', firstVisit: d(-80), nextReturn: d(-10), vocalDemand: 'alta', voiceUse: 'ambas', alterationType: 'Alteração vocal relacionada ao envelhecimento (hipótese fonoaudiológica)', notes: 'Voz trêmula e cansaço' }),
    gabriel: patient({ fullName: 'Gabriel Ortiz Ramos', birthDate: '1995-07-18', sex: 'Masculino', profession: 'Operador de teleatendimento', vocalProfiles: ['Profissional de teleatendimento'], purposes: ['Reabilitação vocal'], classification: 'patologica', classificationDate: d(-25), status: 'em_terapia', firstVisit: d(-25), nextReturn: d(4), vocalDemand: 'alta', voiceUse: 'falada', alterationType: 'Disfonia comportamental', notes: 'Rouquidão no fim do turno', professionalId: 'demo-fono-2' }),
    sofia: patient({ fullName: 'Sofia Martins Queiroz', birthDate: '2010-05-22', sex: 'Feminino', profession: 'Estudante', vocalProfiles: ['Cantor amador'], purposes: ['Desenvolvimento artístico'], classification: 'saudavel', classificationDate: d(-50), status: 'em_acompanhamento', firstVisit: d(-50), nextReturn: d(30), guardian: 'Responsável legal (fictício)', vocalDemand: 'moderada', voiceUse: 'cantada', notes: 'Coral juvenil' }),
    eduardo: patient({ fullName: 'Eduardo Vieira Pacheco', birthDate: '1982-10-11', sex: 'Masculino', profession: 'Professor de canto', vocalProfiles: ['Professor de canto', 'Cantor profissional'], purposes: ['Condicionamento vocal', 'Prevenção de alterações vocais'], classification: 'saudavel', classificationDate: d(-90), status: 'ativo', firstVisit: d(-90), nextReturn: d(60), vocalDemand: 'muito_alta', voiceUse: 'ambas', notes: 'Acompanhamento preventivo' }),
  };
  const patients = Object.values(P);

  const A = [
    assessment({ patient: P.marina, date: d(-60), type: 'inicial', cls: 'saudavel', singer: true, idv: 6, qvv: [1, 1, 2, 1, 1, 1, 1, 1, 1, 1], idcm: 12, edtv: [[1, 0, 2, 0, 0, 1, 0, 0], [1, 0, 2, 0, 0, 1, 0, 0]], g: [0, 0, 0, 0, 0, 0], cape: [6, 4, 5, 6], tmf: { a: [18.2, 19.5, 20.1], s: [21, 22.4], z: [20.5, 21.8] }, ac: { f0mean: 212.4, jitter: 0.32, shimmer: 2.1, hnr: 22.4, cpps: 14.8 }, range: { lowest: 'F3', highest: 'E6', comfLow: 'A3', comfHigh: 'C6', passage1: 'E4', passage2: 'C5' }, conclusion: 'Voz adaptada, sem alteração perceptivo-auditiva. Foco em performance.' }),
    assessment({ patient: P.rafael, date: d(-45), type: 'inicial', cls: 'patologica', singer: true, idv: 48, qvv: [3, 3, 4, 3, 2, 3, 3, 2, 3, 3], idcm: 54, edtv: [[4, 3, 4, 2, 2, 3, 3, 2], [4, 3, 3, 2, 2, 3, 3, 2]], g: [2, 2, 1, 0, 2, 1], cape: [48, 45, 30, 42], tmf: { a: [10.2, 11.4, 11.0], s: [16.0, 17.2], z: [11.1, 12.0] }, ac: { f0mean: 128.6, jitter: 1.21, shimmer: 5.6, hnr: 13.2, cpps: 8.9 }, range: { lowest: 'C3', highest: 'A4', comfLow: 'E3', comfHigh: 'E4', passage1: 'D4' }, conclusion: 'Disfonia com rugosidade e tensão. Diagnóstico médico informado em laudo anexado.' }),
    assessment({ patient: P.claudia, date: d(-120), type: 'inicial', cls: 'patologica', idv: 52, qvv: [3, 4, 3, 3, 3, 4, 3, 2, 4, 3], edtv: [[4, 4, 5, 2, 3, 4, 4, 3], [4, 4, 4, 2, 3, 3, 4, 3]], g: [2, 1, 2, 1, 1, 0], cape: [42, 30, 45, 35], tmf: { a: [8.5, 9.1, 9.8], s: [14.2, 15.0], z: [9.3, 10.2] }, ac: { f0mean: 186.3, jitter: 0.98, shimmer: 4.8, hnr: 15.1, cpps: 9.6 }, conclusion: 'Fadiga vocal com impacto ocupacional.' }),
    assessment({ patient: P.claudia, date: d(-40), type: 'reavaliacao', cls: 'patologica', idv: 31, qvv: [2, 3, 2, 2, 2, 3, 2, 2, 3, 2], edtv: [[3, 2, 3, 1, 2, 2, 2, 1], [3, 2, 3, 1, 2, 2, 2, 1]], g: [1, 1, 1, 0, 1, 0], cape: [28, 22, 26, 25], tmf: { a: [11.2, 12.0, 12.4], s: [15.8, 16.1], z: [12.9, 13.6] }, ac: { f0mean: 190.1, jitter: 0.71, shimmer: 3.9, hnr: 17.4, cpps: 11.2 }, conclusion: 'Melhora parcial após terapia.' }),
    assessment({ patient: P.antonio, date: d(-5), type: 'inicial', status: 'em_andamento', idv: 22 }),
    assessment({ patient: P.juliana, date: d(-240), type: 'inicial', cls: 'patologica', idv: 44, qvv: [3, 3, 3, 3, 2, 3, 3, 2, 3, 3], g: [2, 2, 1, 0, 1, 1], cape: [45, 40, 28, 33], tmf: { a: [12, 13.1, 12.8], s: [18, 18.6], z: [13.2, 14.0] }, ac: { f0mean: 201.5, jitter: 1.05, shimmer: 5.1, hnr: 14.0, cpps: 9.1 }, conclusion: 'Disfonia comportamental.' }),
    assessment({ patient: P.juliana, date: d(-120), type: 'reavaliacao', cls: 'patologica', idv: 24, qvv: [2, 2, 2, 1, 1, 2, 2, 1, 2, 1], g: [1, 1, 0, 0, 1, 0], cape: [25, 20, 12, 18], tmf: { a: [15, 15.8, 16.2], s: [18.1, 18.9], z: [16.0, 16.8] }, ac: { f0mean: 205.0, jitter: 0.62, shimmer: 3.3, hnr: 18.6, cpps: 12.4 }, conclusion: 'Evolução favorável.' }),
    assessment({ patient: P.juliana, date: d(-10), type: 'alta', cls: 'saudavel', idv: 8, qvv: [1, 1, 2, 1, 1, 1, 1, 1, 1, 1], g: [0, 0, 0, 0, 0, 0], cape: [8, 5, 4, 7], tmf: { a: [18.0, 18.9, 19.4], s: [19.2, 19.8], z: [18.7, 19.5] }, ac: { f0mean: 207.2, jitter: 0.34, shimmer: 2.4, hnr: 21.8, cpps: 14.1 }, conclusion: 'Critérios de alta atingidos.' }),
    assessment({ patient: P.lucas, date: d(-30), type: 'voz_cantada', cls: 'saudavel', singer: true, idcm: 10, g: [0, 0, 0, 0, 0, 0], cape: [5, 3, 6, 4], tmf: { a: [20.1, 21.4, 22.0], s: [22.5, 23.0], z: [21.9, 22.6] }, range: { lowest: 'D2', highest: 'A4', comfLow: 'G2', comfHigh: 'F4', passage1: 'D4', passage2: 'G4' }, conclusion: 'Voz saudável, potencial para ampliação de extensão.' }),
    assessment({ patient: P.lucas, date: d(-2), type: 'periodica', cls: 'saudavel', singer: true, idcm: 7, g: [0, 0, 0, 0, 0, 0], cape: [4, 3, 4, 3], tmf: { a: [21.0, 22.3, 23.1], s: [23.0, 23.6], z: [22.4, 23.0] }, range: { lowest: 'C2', highest: 'B4', comfLow: 'F2', comfHigh: 'G4', passage1: 'D#4', passage2: 'G#4' }, conclusion: 'Ampliação de extensão e tessitura.' }),
    assessment({ patient: P.beatriz, date: d(-15), type: 'inicial', status: 'aguardando_exames', idv: 38 }),
    assessment({ patient: P.teresa, date: d(-80), type: 'inicial', cls: 'patologica', idv: 36, qvv: [3, 2, 3, 2, 2, 3, 3, 2, 3, 2], g: [2, 1, 2, 2, 0, 2], cape: [40, 25, 40, 15], tmf: { a: [7.8, 8.4, 8.2], s: [12.0, 12.6], z: [8.0, 8.8] }, ac: { f0mean: 176.0, jitter: 1.4, shimmer: 6.2, hnr: 11.9, cpps: 8.1 }, conclusion: 'Soprosidade, astenia e instabilidade.' }),
    assessment({ patient: P.gabriel, date: d(-25), type: 'inicial', cls: 'patologica', idv: 40, qvv: [3, 3, 3, 2, 2, 3, 3, 2, 3, 2], g: [2, 2, 1, 0, 1, 0], cape: [38, 35, 22, 30], tmf: { a: [11.0, 11.6, 12.1], s: [15.0, 15.4], z: [12.0, 12.4] }, ac: { f0mean: 121.3, jitter: 0.95, shimmer: 4.6, hnr: 15.8, cpps: 10.1 }, conclusion: 'Disfonia comportamental com impacto ocupacional.' }),
    assessment({ patient: P.sofia, date: d(-50), type: 'inicial', cls: 'saudavel', singer: true, g: [0, 0, 0, 0, 0, 0], cape: [4, 2, 5, 3], range: { lowest: 'A3', highest: 'G5', comfLow: 'C4', comfHigh: 'E5' }, conclusion: 'Voz saudável compatível com idade.' }),
    assessment({ patient: P.eduardo, date: d(-90), type: 'inicial', cls: 'saudavel', singer: true, idv: 5, idcm: 9, g: [0, 0, 0, 0, 0, 0], cape: [5, 4, 3, 6], tmf: { a: [22.0, 23.4, 24.0], s: [24.1, 24.8], z: [23.5, 24.2] }, range: { lowest: 'E2', highest: 'C5', comfLow: 'A2', comfHigh: 'A4', passage1: 'D4', passage2: 'G4' }, conclusion: 'Voz saudável, demanda muito alta.' }),
  ];
  const [aMarina, aRafael, aClaudia1, aClaudia2, , aJu1, aJu2, aJu3, aLucas1, aLucas2, , aTeresa, aGabriel, aSofia, aEduardo] = A;

  const cls = (p: Patient, a: Assessment, c: PatientClassification['classification'], prev: PatientClassification['classification'] | undefined, just: string): PatientClassification => ({
    ...base('cls', a.date), patientId: p.id, classification: c, previous: prev, date: a.date, professionalId: p.professionalId, justification: just, assessmentId: a.id,
  });
  const classifications = [
    cls(P.marina, aMarina, 'saudavel', 'nao_classificada', 'Avaliação perceptivo-auditiva e funcional sem alterações.'),
    cls(P.rafael, aRafael, 'patologica', 'nao_classificada', 'Achados perceptivo-auditivos e laudo médico informado.'),
    cls(P.claudia, aClaudia1, 'patologica', 'nao_classificada', 'Fadiga vocal com impacto funcional.'),
    cls(P.juliana, aJu1, 'patologica', 'nao_classificada', 'Disfonia comportamental.'),
    cls(P.juliana, aJu3, 'saudavel', 'patologica', 'Reavaliação de alta sem alterações perceptivo-auditivas; autoavaliação compatível.'),
    cls(P.lucas, aLucas1, 'saudavel', 'nao_classificada', 'Sem alterações.'),
    cls(P.teresa, aTeresa, 'patologica', 'nao_classificada', 'Achados perceptivo-auditivos.'),
    cls(P.gabriel, aGabriel, 'patologica', 'nao_classificada', 'Achados perceptivo-auditivos e impacto ocupacional.'),
    cls(P.sofia, aSofia, 'saudavel', 'nao_classificada', 'Sem alterações.'),
    cls(P.eduardo, aEduardo, 'saudavel', 'nao_classificada', 'Sem alterações.'),
    { ...base('cls', d(-15)), patientId: P.beatriz.id, classification: 'patologica', previous: 'nao_classificada', date: d(-15), professionalId: 'demo-fono-2', justification: 'Achados perceptivo-auditivos; aguardando exame para complementação.' } as PatientClassification,
  ];
  void aClaudia2; void aJu2; void aLucas2;

  const consents: PatientConsent[] = patients.flatMap((p, i) => [
    { ...base('cons', p.firstVisit), patientId: p.id, kind: 'ciencia_dados', granted: true, date: p.firstVisit ?? T },
    { ...base('cons', p.firstVisit), patientId: p.id, kind: 'gravacao_voz', granted: true, date: p.firstVisit ?? T },
    ...(i % 3 !== 2 ? [{ ...base('cons', p.firstVisit), patientId: p.id, kind: 'pesquisa' as const, granted: true, date: p.firstVisit ?? T, ethicsApproval: 'Exemplo demonstrativo' }] : []),
  ]);

  const plans: TreatmentPlan[] = [
    { ...base('plan', d(-45)), patientId: P.rafael.id, assessmentId: aRafael.id, generalGoal: 'Reduzir esforço fonatório e recuperar resistência vocal para apresentações.', sessionFrequency: '1 vez por semana', reassessmentDate: d(15), techniques: 'Trato vocal semiocluído; ajustes de ressonância', homeExercises: 'Fonação em tubo, 3 séries diárias', active: true, goals: [
      { id: id('g'), text: 'Reduzir tensão cervical durante o canto', term: 'curto', status: 'em_andamento' },
      { id: id('g'), text: 'Recuperar resistência para 90 minutos de show', term: 'medio', status: 'nao_iniciada' },
    ] },
    { ...base('plan', d(-120)), patientId: P.claudia.id, assessmentId: aClaudia1.id, generalGoal: 'Reduzir fadiga vocal no ambiente escolar.', sessionFrequency: '1 vez por semana', reassessmentDate: d(-3), active: true, goals: [
      { id: id('g'), text: 'Uso de amplificação em sala de aula', term: 'curto', status: 'atingida' },
      { id: id('g'), text: 'Reduzir sintomas de desconforto do trato vocal', term: 'medio', status: 'parcial' },
      { id: id('g'), text: 'Manter resistência ao longo da jornada', term: 'longo', status: 'em_andamento' },
    ] },
  ];

  const sessions: ClinicalSession[] = [
    { ...base('ses', d(-38)), patientId: P.rafael.id, date: d(-38), durationMin: 45, complaint: 'Rouquidão matinal', exercises: 'Fonação em tubo; vibração de lábios', response: 'Melhora da coaptação percebida', adherence: 'Boa' },
    { ...base('ses', d(-31)), patientId: P.rafael.id, date: d(-31), durationMin: 45, exercises: 'Ressonância; escalas em semiocluído', response: 'Menor esforço em agudos', adherence: 'Boa' },
    { ...base('ses', d(-24)), patientId: P.claudia.id, date: d(-24), durationMin: 45, exercises: 'Projeção com ressonância', response: 'Melhora parcial', adherence: 'Regular' },
  ];

  const at = (days: number, hh: string) => `${d(days)}T${hh}`;
  const appointments: Appointment[] = [
    { ...base('ag'), patientId: P.pedro.id, kind: 'avaliacao', start: at(1, '09:00'), durationMin: 60, status: 'confirmado', professionalId: 'demo-fono-1' },
    { ...base('ag'), patientId: P.rafael.id, kind: 'sessao', start: at(2, '14:00'), durationMin: 45, status: 'agendado', professionalId: 'demo-fono-1' },
    { ...base('ag'), patientId: P.gabriel.id, kind: 'sessao', start: at(4, '10:30'), durationMin: 45, status: 'agendado', professionalId: 'demo-fono-2' },
    { ...base('ag'), patientId: P.antonio.id, kind: 'avaliacao', start: at(5, '16:00'), durationMin: 60, status: 'agendado', professionalId: 'demo-fono-1' },
    { ...base('ag'), patientId: P.marina.id, kind: 'retorno', start: at(9, '11:00'), durationMin: 45, status: 'agendado', professionalId: 'demo-fono-1' },
    { ...base('ag'), patientId: P.claudia.id, kind: 'reavaliacao', start: at(0, '15:00'), durationMin: 60, status: 'confirmado', professionalId: 'demo-fono-1' },
    { ...base('ag'), patientId: P.lucas.id, kind: 'sessao', start: at(-2, '17:00'), durationMin: 45, status: 'concluido', professionalId: 'demo-fono-1' },
    { ...base('ag'), patientId: P.teresa.id, kind: 'retorno', start: at(-10, '10:00'), durationMin: 45, status: 'falta', professionalId: 'demo-fono-1' },
  ];

  const exams: MedicalExam[] = [
    { ...base('ex', d(-50)), patientId: P.rafael.id, type: 'Videolaringoestroboscopia', date: d(-50), responsible: 'Médico otorrinolaringologista (fictício)', institution: 'Clínica fictícia', findings: 'Texto demonstrativo de achados.', medicalDiagnosis: 'Diagnóstico médico informado em laudo (exemplo demonstrativo).', files: [] },
  ];

  const recordings: AudioRecording[] = [];

  const professionals = DEMO_USERS;
  const settings = [{ ...defaultSettings(), demo: false }];
  return { professionals, patients, assessments: A, classifications, consents, plans, sessions, appointments, exams, recordings, settings } as any;
}
