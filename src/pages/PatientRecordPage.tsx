import { useMemo, useState, type ReactNode } from 'react';
import { DateInput } from '@/components/DateInput';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import clsx from 'clsx';
import {
  Activity, CalendarClock, ClipboardList, Edit3, FileText, FolderOpen, History, LineChart as LineIcon,
  Mic, Plus, ShieldCheck, Stethoscope, Trash2, Upload,
} from 'lucide-react';
import { store, useCollection, useCurrentUser, useRecord } from '@/data/store';
import { useAssessmentsByPatient, useProfessionalName, useSettings } from '@/data/hooks';
import { can } from '@/domain/permissions';
import type { ClinicalSession, ConsentKind, PatientConsent, TreatmentPlan } from '@/domain/types';
import {
  ASSESSMENT_STATUS_LABEL, ASSESSMENT_TYPE_LABEL, CLASSIFICATION_LABEL, CONSENT_LABEL, DEMAND_LABEL,
  GOAL_STATUS_LABEL, REPORT_TEMPLATE_LABEL, STATUS_LABEL, VOICE_USE_LABEL,
} from '@/domain/labels';
import { PROTOCOL_BY_ID } from '@/domain/protocols';
import { computeInstrument, type InstrumentEntry } from '@/domain/scoring';
import { deriveMetrics } from '@/domain/derive';
import { summarize } from '@/domain/summary';
import { ageFrom, fmtDate, fmtDateTime, fmtNum, todayISO } from '@/lib/format';
import {
  Avatar, Badge, Card, CardHeader, ClassificationBadge, DemoBadge, Empty, Field, Input, Modal, Notice,
  Select, StatusBadge, Tabs, TextArea, useConfirm, useToast,
} from '@/components/ui';
import { ClassificationDialog } from '@/components/ClassificationDialog';
import { ExamsPanel, FileChip, uploadFiles } from '@/components/ExamsPanel';
import { RecordingsPanel } from '@/components/audio/RecordingsPanel';
import { SimpleLine } from '@/components/charts';

const TABS = [
  { value: 'visao', label: 'Visão geral' },
  { value: 'dados', label: 'Dados pessoais' },
  { value: 'anamnese', label: 'Anamnese', clinical: true },
  { value: 'avaliacoes', label: 'Avaliações', clinical: true },
  { value: 'protocolos', label: 'Protocolos aplicados', clinical: true },
  { value: 'gravacoes', label: 'Gravações', clinical: true },
  { value: 'exames', label: 'Exames', clinical: true },
  { value: 'evolucao', label: 'Evolução', clinical: true },
  { value: 'sessoes', label: 'Sessões', clinical: true },
  { value: 'planejamento', label: 'Planejamento', clinical: true },
  { value: 'relatorios', label: 'Relatórios', clinical: true },
  { value: 'documentos', label: 'Documentos', clinical: true },
  { value: 'historico', label: 'Histórico de alterações', clinical: true },
];

export default function PatientRecordPage() {
  const { id } = useParams();
  const patient = useRecord('patients', id);
  const user = useCurrentUser();
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const tab = params.get('aba') ?? 'visao';
  const [classOpen, setClassOpen] = useState(false);
  const clinical = can(user?.role, 'read', 'assessments');
  const writable = can(user?.role, 'write', 'patients');

  if (!patient) return <Empty title="Paciente não encontrado" text="O registro pode ter sido removido ou seu perfil não tem acesso." action={<Link className="btn-outline" to="/pacientes">Voltar</Link>} />;
  const age = ageFrom(patient.birthDate);
  const setTab = (v: string) => { const p = new URLSearchParams(params); p.set('aba', v); setParams(p, { replace: true }); };

  return (
    <div className="animate-in">
      <Card className="mb-5 overflow-hidden">
        <div className="flex flex-wrap items-center gap-4 p-5">
          <Avatar name={patient.fullName} photo={patient.photo} size={64} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-serif text-2xl font-semibold">{patient.socialName || patient.fullName}</h1>
              {patient.demo && <DemoBadge />}
            </div>
            {patient.socialName && <div className="text-xs text-muted">Nome civil: {patient.fullName}</div>}
            <div className="mt-1 text-sm text-muted">{age != null ? `${age} anos` : 'Idade não informada'} · {patient.profession || 'Profissão não informada'} · {patient.vocalProfiles.join(', ') || 'Perfil vocal não informado'}</div>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <ClassificationBadge value={patient.classification} size="lg" />
              <StatusBadge value={patient.status} />
              {patient.nextReturn && <Badge tone={patient.nextReturn < todayISO() ? 'patho' : 'neutral'}><CalendarClock className="h-3 w-3" />Retorno {fmtDate(patient.nextReturn)}</Badge>}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {writable && <button className="btn-outline" onClick={() => nav(`/pacientes/${patient.id}/editar`)}><Edit3 className="h-4 w-4" />Editar</button>}
            {clinical && can(user?.role, 'write', 'classifications') && <button className="btn-outline" onClick={() => setClassOpen(true)}><ShieldCheck className="h-4 w-4" />Classificação</button>}
            {clinical && can(user?.role, 'write', 'assessments') && <button className="btn-primary" onClick={() => nav(`/avaliacoes/nova?paciente=${patient.id}`)}><Plus className="h-4 w-4" />Nova avaliação</button>}
          </div>
        </div>
        <div className="border-t border-line px-3">
          <Tabs value={tab} onChange={setTab} tabs={TABS.map((t) => ({ ...t, hidden: t.clinical && !clinical }))} />
        </div>
      </Card>

      {tab === 'visao' && <Overview patientId={patient.id} clinical={clinical} onClassify={() => setClassOpen(true)} />}
      {tab === 'dados' && <PersonalData patientId={patient.id} />}
      {clinical && tab === 'anamnese' && <AnamnesisTab patientId={patient.id} />}
      {clinical && tab === 'avaliacoes' && <AssessmentsTab patientId={patient.id} />}
      {clinical && tab === 'protocolos' && <ProtocolsTab patientId={patient.id} />}
      {clinical && tab === 'gravacoes' && <RecordingsPanel patientId={patient.id} />}
      {clinical && tab === 'exames' && <ExamsPanel patientId={patient.id} />}
      {clinical && tab === 'evolucao' && <EvolutionTab patientId={patient.id} />}
      {clinical && tab === 'sessoes' && <SessionsTab patientId={patient.id} />}
      {clinical && tab === 'planejamento' && <PlansTab patientId={patient.id} />}
      {clinical && tab === 'relatorios' && <ReportsTab patientId={patient.id} />}
      {clinical && tab === 'documentos' && <DocumentsTab patientId={patient.id} />}
      {clinical && tab === 'historico' && <AuditTab patientId={patient.id} />}
      {classOpen && <ClassificationDialog patient={patient} open={classOpen} onClose={() => setClassOpen(false)} />}
    </div>
  );
}

function Info({ label, children }: { label: string; children: ReactNode }) {
  return <div><div className="text-[11px] uppercase tracking-wide text-muted">{label}</div><div className="text-sm">{children || <span className="text-muted">Não informado</span>}</div></div>;
}

// --- Visão geral ---------------------------------------------------------------------------
function Overview({ patientId, clinical, onClassify }: { patientId: string; clinical: boolean; onClassify: () => void }) {
  const patient = useRecord('patients', patientId)!;
  const assessments = useAssessmentsByPatient(patientId);
  const classes = useCollection('classifications').filter((c) => c.patientId === patientId).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  const sessions = useCollection('sessions').filter((s) => s.patientId === patientId);
  const exams = useCollection('exams').filter((e) => e.patientId === patientId);
  const reports = useCollection('reports').filter((r) => r.patientId === patientId);
  const recordings = useCollection('recordings').filter((r) => r.patientId === patientId);
  const appts = useCollection('appointments').filter((a) => a.patientId === patientId);
  const plan = useCollection('plans').find((p) => p.patientId === patientId && p.active);
  const proName = useProfessionalName();
  const nav = useNavigate();

  const timeline = useMemo(() => {
    const ev: { date: string; icon: ReactNode; title: string; text?: string; to?: string; tone?: string }[] = [];
    if (patient.firstVisit) ev.push({ date: patient.firstVisit, icon: <Plus className="h-3.5 w-3.5" />, title: 'Primeiro atendimento' });
    for (const a of assessments) ev.push({ date: a.date, icon: <ClipboardList className="h-3.5 w-3.5" />, title: ASSESSMENT_TYPE_LABEL[a.type], text: ASSESSMENT_STATUS_LABEL[a.status], to: `/avaliacoes/${a.id}` });
    for (const c of classes) ev.push({ date: c.date, icon: <ShieldCheck className="h-3.5 w-3.5" />, title: `Classificação: ${CLASSIFICATION_LABEL[c.classification]}`, text: c.justification, tone: c.classification });
    for (const s of sessions) ev.push({ date: s.date, icon: <Activity className="h-3.5 w-3.5" />, title: 'Sessão fonoaudiológica', text: s.evolution });
    for (const e of exams) ev.push({ date: e.date, icon: <Stethoscope className="h-3.5 w-3.5" />, title: `Exame: ${e.type}` });
    for (const r of reports) ev.push({ date: (r.issuedAt ?? r.createdAt).slice(0, 10), icon: <FileText className="h-3.5 w-3.5" />, title: `${r.status === 'emitido' ? 'Relatório emitido' : 'Rascunho de relatório'} ${r.number}`, to: `/relatorios/${r.id}` });
    for (const r of recordings) ev.push({ date: r.createdAt.slice(0, 10), icon: <Mic className="h-3.5 w-3.5" />, title: `Gravação: ${r.name}` });
    if (plan) ev.push({ date: plan.createdAt.slice(0, 10), icon: <LineIcon className="h-3.5 w-3.5" />, title: 'Plano terapêutico ativado' });
    for (const a of appts.filter((x) => x.status === 'concluido')) ev.push({ date: a.start.slice(0, 10), icon: <CalendarClock className="h-3.5 w-3.5" />, title: 'Atendimento agendado concluído' });
    return ev.sort((a, b) => b.date.localeCompare(a.date));
  }, [patient, assessments, classes, sessions, exams, reports, recordings, plan, appts]);

  const last = assessments.find((a) => ['concluida', 'retificada'].includes(a.status));
  const next = appts.filter((a) => a.start >= todayISO() && ['agendado', 'confirmado'].includes(a.status)).sort((a, b) => a.start.localeCompare(b.start))[0];

  return (
    <div className="grid gap-5 lg:grid-cols-3">
      <div className="space-y-5 lg:col-span-2">
        <Card>
          <CardHeader title="Resumo" />
          <div className="grid gap-4 p-5 sm:grid-cols-3">
            <Info label="Profissional responsável">{proName(patient.professionalId)}</Info>
            <Info label="Primeiro atendimento">{fmtDate(patient.firstVisit)}</Info>
            <Info label="Demanda vocal">{DEMAND_LABEL[patient.vocalDemand ?? '']}</Info>
            <Info label="Uso da voz">{VOICE_USE_LABEL[patient.voiceUse ?? '']}</Info>
            <Info label="Finalidades">{patient.purposes.join(', ')}</Info>
            <Info label="Tipo de alteração vocal">{patient.alterationType}</Info>
            {clinical && <Info label="Última avaliação concluída">{last ? <Link className="text-gold underline" to={`/avaliacoes/${last.id}`}>{fmtDate(last.date)} · {ASSESSMENT_TYPE_LABEL[last.type]}</Link> : null}</Info>}
            <Info label="Próximo atendimento">{next ? fmtDateTime(next.start) : null}</Info>
            {clinical && <Info label="Plano terapêutico">{plan ? `${plan.goals.filter((g) => g.status === 'atingida').length} de ${plan.goals.length} metas atingidas` : null}</Info>}
          </div>
          {patient.notes && <div className="border-t border-line px-5 py-3 text-sm"><span className="text-muted">Observações: </span>{patient.notes}</div>}
        </Card>
        {clinical && (
          <Card>
            <CardHeader title="Linha do tempo" subtitle={`${timeline.length} eventos`} />
            {timeline.length === 0 ? <Empty title="Sem eventos registrados" /> : (
              <ol className="relative space-y-0 px-5 py-4">
                {timeline.slice(0, 40).map((e, i) => (
                  <li key={i} className="relative flex gap-3 pb-4 last:pb-0">
                    <span className={clsx('z-10 mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full border', e.tone === 'saudavel' ? 'border-healthy bg-healthy/10 text-healthy' : e.tone === 'patologica' ? 'border-patho bg-patho/10 text-patho' : e.tone === 'nao_classificada' ? 'border-pending bg-pending/10 text-pending' : 'border-line bg-surface2 text-muted')}>{e.icon}</span>
                    {i < Math.min(timeline.length, 40) - 1 && <span className="absolute left-3.5 top-7 h-full w-px bg-line" />}
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline gap-2"><span className="text-xs tabular-nums text-muted">{fmtDate(e.date)}</span>{e.to ? <button className="text-left text-sm font-medium hover:text-gold" onClick={() => nav(e.to!)}>{e.title}</button> : <span className="text-sm font-medium">{e.title}</span>}</div>
                      {e.text && <div className="line-clamp-2 text-xs text-muted">{e.text}</div>}
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </Card>
        )}
      </div>
      <div className="space-y-5">
        <Card>
          <CardHeader title="Classificação vocal" action={clinical && can(store.user?.role, 'write', 'classifications') && <button className="btn-ghost text-xs" onClick={onClassify}>Alterar</button>} />
          <div className="p-5">
            <ClassificationBadge value={patient.classification} size="lg" />
            <div className="mt-2 text-xs text-muted">Desde {fmtDate(patient.classificationDate)}. Definida manualmente pelo profissional.</div>
            {clinical && (
              <ul className="mt-4 space-y-3 border-t border-line pt-3">
                {classes.length === 0 && <li className="text-xs text-muted">Sem histórico registrado.</li>}
                {classes.map((c) => (
                  <li key={c.id} className="text-xs">
                    <div className="flex items-center gap-2"><span className="tabular-nums text-muted">{fmtDate(c.date)}</span><ClassificationBadge value={c.classification} /></div>
                    <div className="mt-1 text-ink/80">{c.justification}</div>
                    <div className="mt-0.5 text-muted">{proName(c.professionalId)}{c.previous ? ` · anterior: ${CLASSIFICATION_LABEL[c.previous]}` : ''}{c.assessmentId ? ' · vinculada a avaliação' : ''}{c.examsConsidered ? ` · exames: ${c.examsConsidered}` : ''}</div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Card>
        <ConsentsCard patientId={patientId} compact />
      </div>
    </div>
  );
}

// --- Dados pessoais e consentimentos -------------------------------------------------------
function PersonalData({ patientId }: { patientId: string }) {
  const p = useRecord('patients', patientId)!;
  const proName = useProfessionalName();
  return (
    <div className="grid gap-5 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <CardHeader title="Dados pessoais" />
        <div className="grid gap-4 p-5 sm:grid-cols-3">
          <Info label="Nome completo">{p.fullName}</Info>
          <Info label="Nome social">{p.socialName}</Info>
          <Info label="Data de nascimento">{p.birthDate ? `${fmtDate(p.birthDate)} (${ageFrom(p.birthDate)} anos)` : null}</Info>
          <Info label="Sexo">{p.sex}</Info>
          <Info label="Identidade de gênero">{p.gender}</Info>
          <Info label="Pronomes">{p.pronouns}</Info>
          <Info label="CPF">{p.cpf}</Info>
          <Info label="Telefone">{p.phone}</Info>
          <Info label="WhatsApp">{p.whatsapp}</Info>
          <Info label="E-mail">{p.email}</Info>
          <Info label="Cidade/UF">{[p.city, p.state].filter(Boolean).join('/')}</Info>
          <Info label="Profissão">{p.profession}</Info>
          <Info label="Escolaridade">{p.education}</Info>
          <Info label="Responsável legal">{p.guardian}</Info>
          <Info label="Contato de emergência">{p.emergencyContact}</Info>
          <Info label="Origem do encaminhamento">{p.referralSource}</Info>
          <Info label="Profissional responsável">{proName(p.professionalId)}</Info>
          <Info label="Situação">{STATUS_LABEL[p.status]}</Info>
        </div>
      </Card>
      <ConsentsCard patientId={patientId} />
    </div>
  );
}

function ConsentsCard({ patientId, compact }: { patientId: string; compact?: boolean }) {
  const consents = useCollection('consents').filter((c) => c.patientId === patientId).sort((a, b) => b.date.localeCompare(a.date));
  const user = useCurrentUser();
  const confirm = useConfirm();
  const toast = useToast();
  const [edit, setEdit] = useState<Partial<PatientConsent> | null>(null);
  const writable = can(user?.role, 'write', 'consents');
  const current = (k: ConsentKind) => consents.find((c) => c.kind === k);
  return (
    <Card>
      <CardHeader title="Consentimentos" subtitle="Cada finalidade é registrada separadamente." action={writable && !compact && <button className="btn-ghost text-xs" onClick={() => setEdit({ patientId, kind: 'gravacao_voz', granted: true, date: todayISO() })}><Plus className="h-4 w-4" />Registrar</button>} />
      <ul className="divide-y divide-line">
        {(Object.keys(CONSENT_LABEL) as ConsentKind[]).filter((k) => !compact || current(k)).map((k) => {
          const c = current(k);
          const ok = c && c.granted && !c.revokedAt;
          return (
            <li key={k} className="flex items-center gap-2 px-5 py-2.5 text-sm">
              <span className={clsx('h-2 w-2 shrink-0 rounded-full', ok ? 'bg-healthy' : c ? 'bg-patho' : 'bg-line')} />
              <span className="flex-1">{CONSENT_LABEL[k]}</span>
              <span className="text-xs text-muted">{c ? (c.revokedAt ? `Revogado ${fmtDate(c.revokedAt)}` : c.granted ? `Concedido ${fmtDate(c.date)}` : `Recusado ${fmtDate(c.date)}`) : 'Não registrado'}</span>
              {writable && !compact && c && ok && (
                <button className="btn-ghost px-2 py-1 text-xs" onClick={async () => { if (await confirm({ title: 'Revogar consentimento', text: `Registrar a revogação de "${CONSENT_LABEL[k]}"? O registro original é mantido.`, danger: true, confirm: 'Revogar' })) { await store.save('consents', { id: c.id, revokedAt: todayISO() }, { detail: 'Revogação de consentimento' }); toast('Revogação registrada.'); } }}>Revogar</button>
              )}
            </li>
          );
        })}
        {compact && consents.length === 0 && <li className="px-5 py-3 text-xs text-muted">Nenhum consentimento registrado.</li>}
      </ul>
      {!compact && <div className="px-5 pb-4 text-[11px] text-muted">O sistema registra a ciência e os consentimentos informados. A adequação jurídica dos termos deve ser validada pela instituição.</div>}
      <Modal open={!!edit} onClose={() => setEdit(null)} title="Registrar consentimento" footer={<>
        <button className="btn-outline" onClick={() => setEdit(null)}>Cancelar</button>
        <button className="btn-primary" onClick={async () => { await store.save('consents', edit!); toast('Consentimento registrado.'); setEdit(null); }}>Salvar</button>
      </>}>
        {edit && <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Finalidade" className="sm:col-span-2"><Select value={edit.kind} onChange={(e) => setEdit({ ...edit, kind: e.target.value as ConsentKind })} options={Object.entries(CONSENT_LABEL).map(([value, label]) => ({ value, label }))} /></Field>
          <Field label="Decisão"><Select value={edit.granted ? 'sim' : 'nao'} onChange={(e) => setEdit({ ...edit, granted: e.target.value === 'sim' })} options={[{ value: 'sim', label: 'Concedido' }, { value: 'nao', label: 'Recusado' }]} /></Field>
          <Field label="Data"><DateInput value={edit.date} onChange={(iso) => setEdit({ ...edit, date: iso })} /></Field>
          {edit.kind === 'pesquisa' && <Field label="Aprovação ética (CEP/CAAE)" className="sm:col-span-2"><Input value={edit.ethicsApproval ?? ''} onChange={(e) => setEdit({ ...edit, ethicsApproval: e.target.value })} /></Field>}
          <Field label="Descrição / termo utilizado" className="sm:col-span-2"><TextArea value={edit.description ?? ''} onChange={(e) => setEdit({ ...edit, description: e.target.value })} /></Field>
        </div>}
      </Modal>
    </Card>
  );
}

// --- Anamnese ------------------------------------------------------------------------------
function AnamnesisTab({ patientId }: { patientId: string }) {
  const assessments = useAssessmentsByPatient(patientId).filter((a) => a.data?.anamnese && Object.keys(a.data.anamnese).length > 0);
  const settings = useSettings();
  const [sel, setSel] = useState(assessments[0]?.id ?? '');
  const a = assessments.find((x) => x.id === sel);
  if (!assessments.length) return <Card><Empty title="Nenhuma anamnese registrada" text="A anamnese é preenchida dentro de uma avaliação." /></Card>;
  const secs = a ? summarize(a, settings.a4).filter((s) => ['queixa', 'historico', 'sintomas', 'perfil_canto'].includes(s.key)) : [];
  return (
    <Card>
      <CardHeader title="Anamnese" subtitle="Registros por avaliação" action={<Select value={sel} onChange={(e) => setSel(e.target.value)} options={assessments.map((x) => ({ value: x.id, label: `${fmtDate(x.date)} · ${ASSESSMENT_TYPE_LABEL[x.type]}` }))} />} />
      <div className="space-y-4 p-5">
        {secs.length === 0 && <div className="text-sm text-muted">Sem conteúdo resumível.</div>}
        {secs.map((s) => (
          <div key={s.key}><h3 className="mb-1 text-sm font-semibold">{s.title}</h3><ul className="list-disc space-y-0.5 pl-5 text-sm">{s.lines.map((l, i) => <li key={i}>{l}</li>)}</ul></div>
        ))}
        {a && <Link className="btn-outline" to={`/avaliacoes/${a.id}`}>Abrir avaliação</Link>}
      </div>
    </Card>
  );
}

// --- Avaliações ----------------------------------------------------------------------------
function AssessmentsTab({ patientId }: { patientId: string }) {
  const list = useAssessmentsByPatient(patientId);
  const proName = useProfessionalName();
  const nav = useNavigate();
  return (
    <Card>
      <CardHeader title="Avaliações" subtitle={`${list.length} registradas`} action={<button className="btn-primary" onClick={() => nav(`/avaliacoes/nova?paciente=${patientId}`)}><Plus className="h-4 w-4" />Nova</button>} />
      {list.length === 0 ? <Empty title="Nenhuma avaliação" /> : (
        <ul className="divide-y divide-line">
          {list.map((a) => (
            <li key={a.id}><button className="flex w-full flex-wrap items-center gap-3 px-5 py-3 text-left hover:bg-ink/[0.03]" onClick={() => nav(`/avaliacoes/${a.id}`)}>
              <span className="w-24 tabular-nums text-sm">{fmtDate(a.date)}</span>
              <span className="flex-1 text-sm font-medium">{ASSESSMENT_TYPE_LABEL[a.type]}</span>
              <Badge tone={['concluida', 'retificada'].includes(a.status) ? 'healthy' : 'pending'}>{ASSESSMENT_STATUS_LABEL[a.status]}</Badge>
              {a.finalClassification && <ClassificationBadge value={a.finalClassification} />}
              <span className="text-xs text-muted">{proName(a.professionalId)}</span>
            </button></li>
          ))}
        </ul>
      )}
    </Card>
  );
}

// --- Protocolos aplicados ------------------------------------------------------------------
function ProtocolsTab({ patientId }: { patientId: string }) {
  const list = useAssessmentsByPatient(patientId);
  const rows = list.flatMap((a) => ((a.data?.autoavaliacao?.entries ?? []) as InstrumentEntry[]).map((e) => {
    const meta = PROTOCOL_BY_ID[e.protocolId];
    const r = computeInstrument(e, meta);
    return { a, e, meta, r };
  }));
  const perceptual = list.filter((a) => a.data?.perceptivo?.grbasi || a.data?.perceptivo?.capev);
  return (
    <div className="space-y-5">
      <Card>
        <CardHeader title="Instrumentos de autoavaliação" subtitle="Escores calculados por número de item. Pontos de corte são apenas referência textual." />
        {rows.length === 0 ? <Empty title="Nenhum instrumento aplicado" /> : (
          <div className="overflow-x-auto"><table className="w-full text-sm">
            <thead className="bg-surface2 text-left text-xs text-muted"><tr>{['Data', 'Instrumento', 'Momento', 'Escore', 'Domínios', 'Itens respondidos'].map((h) => <th key={h} className="px-4 py-2 font-medium">{h}</th>)}</tr></thead>
            <tbody className="divide-y divide-line">
              {rows.map(({ a, e, meta, r }, i) => (
                <tr key={i}>
                  <td className="px-4 py-2 tabular-nums">{fmtDate(a.date)}</td>
                  <td className="px-4 py-2 font-medium">{meta?.acronym ?? e.protocolId}</td>
                  <td className="px-4 py-2 text-xs">{e.moment ?? '-'}</td>
                  <td className="px-4 py-2 tabular-nums">{meta?.scoring === 'edtv' ? `Freq. ${fmtNum(r.frequency)} · Int. ${fmtNum(r.intensity)}` : fmtNum(r.total)}</td>
                  <td className="px-4 py-2 text-xs">{Object.entries(r.domains).filter(([, v]) => v != null).map(([k, v]) => `${meta?.domains?.find((d) => d.key === k)?.label ?? k}: ${fmtNum(v)}`).join(' · ') || '-'}</td>
                  <td className="px-4 py-2 text-xs">{e.mode === "manual" ? "Escore manual" : `${r.answered}/${meta?.itemCount ?? "?"}`}{!r.complete && e.mode !== "manual" && <div className="text-pending">Incompleto: escore não calculado</div>}</td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
      </Card>
      <Card>
        <CardHeader title="Escalas perceptivo-auditivas" />
        {perceptual.length === 0 ? <Empty title="Nenhum registro" /> : (
          <ul className="divide-y divide-line">
            {perceptual.map((a) => {
              const m = deriveMetrics(a).filter((x) => x.group === 'CAPE-V');
              const g = summarize(a).find((s) => s.key === 'perceptivo');
              return <li key={a.id} className="px-5 py-3 text-sm"><div className="text-xs text-muted">{fmtDate(a.date)}</div>{g?.lines.slice(0, 2).map((l, i) => <div key={i}>{l}</div>)}{m.length > 0 && <div className="text-xs text-muted">{m.map((x) => `${x.label.replace('CAPE-V ', '')}: ${x.value}`).join(' · ')}</div>}</li>;
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}

// --- Evolução resumida ---------------------------------------------------------------------
function EvolutionTab({ patientId }: { patientId: string }) {
  const settings = useSettings();
  const list = useAssessmentsByPatient(patientId).filter((a) => ['concluida', 'retificada'].includes(a.status)).slice().reverse();
  const nav = useNavigate();
  const metrics = useMemo(() => list.map((a) => ({ a, m: deriveMetrics(a, settings.a4) })), [list, settings.a4]);
  const keys = useMemo(() => {
    const count = new Map<string, { label: string; n: number }>();
    for (const { m } of metrics) for (const x of m) count.set(x.key, { label: x.label, n: (count.get(x.key)?.n ?? 0) + 1 });
    return [...count.entries()].filter(([, v]) => v.n >= 2).map(([k, v]) => ({ key: k, label: v.label }));
  }, [metrics]);
  const [sel, setSel] = useState<string>('');
  const key = sel || keys[0]?.key;
  const data = metrics.map(({ a, m }) => ({ name: fmtDate(a.date), v: m.find((x) => x.key === key)?.value ?? null }));
  return (
    <Card>
      <CardHeader title="Evolução" subtitle={`${list.length} avaliações concluídas`} action={<button className="btn-outline" onClick={() => nav(`/evolucao?paciente=${patientId}`)}><LineIcon className="h-4 w-4" />Análise completa</button>} />
      {keys.length === 0 ? <Empty title="Dados insuficientes" text="São necessárias ao menos duas avaliações concluídas com o mesmo parâmetro." /> : (
        <div className="p-5">
          <Select value={key} onChange={(e) => setSel(e.target.value)} options={keys.map((k) => ({ value: k.key, label: k.label }))} />
          <div className="mt-4 h-64"><SimpleLine data={data} lines={[{ key: 'v', name: keys.find((k) => k.key === key)?.label ?? '' }]} /></div>
        </div>
      )}
    </Card>
  );
}

// --- Sessões --------------------------------------------------------------------------------
function SessionsTab({ patientId }: { patientId: string }) {
  const list = useCollection('sessions').filter((s) => s.patientId === patientId).sort((a, b) => b.date.localeCompare(a.date));
  const [edit, setEdit] = useState<Partial<ClinicalSession> | null>(null);
  const confirm = useConfirm();
  const toast = useToast();
  const F = (k: keyof ClinicalSession, label: string, area = true) => (
    <Field label={label} className={area ? 'sm:col-span-2' : ''}>{area ? <TextArea value={(edit?.[k] as string) ?? ''} onChange={(e) => setEdit({ ...edit!, [k]: e.target.value })} /> : <Input value={(edit?.[k] as string) ?? ''} onChange={(e) => setEdit({ ...edit!, [k]: e.target.value })} />}</Field>
  );
  return (
    <Card>
      <CardHeader title="Sessões fonoaudiológicas" subtitle={`${list.length} registradas`} action={<button className="btn-primary" onClick={() => setEdit({ patientId, date: todayISO(), durationMin: 45 })}><Plus className="h-4 w-4" />Registrar sessão</button>} />
      {list.length === 0 ? <Empty title="Nenhuma sessão registrada" /> : (
        <ul className="divide-y divide-line">
          {list.map((s) => (
            <li key={s.id} className="px-5 py-3 text-sm">
              <div className="flex items-center gap-2"><span className="font-medium tabular-nums">{fmtDate(s.date)}</span>{s.durationMin && <span className="text-xs text-muted">{s.durationMin} min</span>}
                <div className="ml-auto flex gap-1"><button className="btn-ghost px-2 py-1 text-xs" onClick={() => setEdit(s)}>Editar</button><button className="btn-ghost p-1.5 text-patho" aria-label="Excluir" onClick={async () => { if (await confirm({ title: 'Excluir sessão', text: 'Excluir este registro de sessão?', danger: true, confirm: 'Excluir' })) { await store.remove('sessions', s.id); toast('Sessão excluída.'); } }}><Trash2 className="h-4 w-4" /></button></div>
              </div>
              <div className="mt-1 grid gap-1 md:grid-cols-2">
                {s.exercises && <div><span className="text-muted">Exercícios: </span>{s.exercises}</div>}
                {s.response && <div><span className="text-muted">Resposta: </span>{s.response}</div>}
                {s.evolution && <div><span className="text-muted">Evolução: </span>{s.evolution}</div>}
                {s.guidance && <div><span className="text-muted">Orientações: </span>{s.guidance}</div>}
                {s.adherence && <div><span className="text-muted">Adesão: </span>{s.adherence}</div>}
                {s.nextGoals && <div><span className="text-muted">Próximos objetivos: </span>{s.nextGoals}</div>}
              </div>
            </li>
          ))}
        </ul>
      )}
      <Modal wide open={!!edit} onClose={() => setEdit(null)} title="Sessão fonoaudiológica" footer={<>
        <button className="btn-outline" onClick={() => setEdit(null)}>Cancelar</button>
        <button className="btn-primary" onClick={async () => { await store.save('sessions', edit!); toast('Sessão salva.'); setEdit(null); }}>Salvar</button>
      </>}>
        {edit && <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Data"><DateInput value={edit.date} onChange={(iso) => setEdit({ ...edit, date: iso })} /></Field>
          <Field label="Duração (min)"><Input type="number" value={edit.durationMin ?? ''} onChange={(e) => setEdit({ ...edit, durationMin: Number(e.target.value) || undefined })} /></Field>
          {F('complaint', 'Queixa do dia')}{F('vocalCondition', 'Condição vocal observada')}{F('exercises', 'Exercícios realizados')}{F('response', 'Resposta do paciente')}
          {F('evolution', 'Evolução')}{F('guidance', 'Orientações')}{F('adherence', 'Adesão ao treino domiciliar', false)}{F('nextGoals', 'Próximos objetivos')}
        </div>}
      </Modal>
    </Card>
  );
}

// --- Planejamento ---------------------------------------------------------------------------
function PlansTab({ patientId }: { patientId: string }) {
  const plans = useCollection('plans').filter((p) => p.patientId === patientId).sort((a, b) => Number(b.active) - Number(a.active) || b.createdAt.localeCompare(a.createdAt));
  const toast = useToast();
  const [edit, setEdit] = useState<Partial<TreatmentPlan> | null>(null);
  const F = (k: keyof TreatmentPlan, label: string) => <Field label={label} className="sm:col-span-2"><TextArea value={(edit?.[k] as string) ?? ''} onChange={(e) => setEdit({ ...edit!, [k]: e.target.value })} /></Field>;
  return (
    <div className="space-y-5">
      <div className="flex justify-end"><button className="btn-primary" onClick={() => setEdit({ patientId, goals: [], active: true })}><Plus className="h-4 w-4" />Novo plano</button></div>
      {plans.length === 0 && <Card><Empty title="Nenhum plano terapêutico" text="Crie aqui ou ative a partir do módulo Planejamento de uma avaliação." /></Card>}
      {plans.map((p) => (
        <Card key={p.id}>
          <CardHeader title={<span className="flex items-center gap-2">Plano terapêutico {p.active ? <Badge tone="healthy">Ativo</Badge> : <Badge>Inativo</Badge>}</span>} subtitle={`Criado em ${fmtDate(p.createdAt)}${p.reassessmentDate ? ` · reavaliação prevista ${fmtDate(p.reassessmentDate)}` : ''}`}
            action={<div className="flex gap-1"><button className="btn-ghost text-xs" onClick={() => setEdit(p)}>Editar</button><button className="btn-ghost text-xs" onClick={async () => { await store.save('plans', { id: p.id, active: !p.active }); toast(p.active ? 'Plano desativado.' : 'Plano ativado.'); }}>{p.active ? 'Desativar' : 'Ativar'}</button></div>} />
          <div className="grid gap-3 p-5 text-sm md:grid-cols-2">
            {p.generalGoal && <div><span className="text-muted">Objetivo geral: </span>{p.generalGoal}</div>}
            {p.strategies && <div><span className="text-muted">Estratégias: </span>{p.strategies}</div>}
            {p.sessionFrequency && <div><span className="text-muted">Frequência: </span>{p.sessionFrequency}</div>}
            {p.homeExercises && <div><span className="text-muted">Exercícios domiciliares: </span>{p.homeExercises}</div>}
            {p.dischargeCriteria && <div><span className="text-muted">Critérios de alta: </span>{p.dischargeCriteria}</div>}
          </div>
          {p.goals.length > 0 && (
            <ul className="divide-y divide-line border-t border-line">
              {p.goals.map((g) => (
                <li key={g.id} className="flex flex-wrap items-center gap-3 px-5 py-2 text-sm">
                  <span className="flex-1">{g.text || 'Meta sem descrição'}</span>
                  <Badge>{g.term === 'curto' ? 'Curto prazo' : g.term === 'medio' ? 'Médio prazo' : 'Longo prazo'}</Badge>
                  <Select className="w-48" value={g.status} onChange={async (e) => { await store.save('plans', { id: p.id, goals: p.goals.map((x) => (x.id === g.id ? { ...x, status: e.target.value as any } : x)) }); }} options={Object.entries(GOAL_STATUS_LABEL).map(([value, label]) => ({ value, label }))} />
                </li>
              ))}
            </ul>
          )}
        </Card>
      ))}
      <Modal wide open={!!edit} onClose={() => setEdit(null)} title="Plano terapêutico" footer={<>
        <button className="btn-outline" onClick={() => setEdit(null)}>Cancelar</button>
        <button className="btn-primary" onClick={async () => { await store.save('plans', edit!); toast('Plano salvo.'); setEdit(null); }}>Salvar</button>
      </>}>
        {edit && <div className="grid gap-3 sm:grid-cols-2">
          {F('generalGoal', 'Objetivo geral')}{F('specificGoals', 'Objetivos específicos')}{F('strategies', 'Estratégias terapêuticas')}{F('techniques', 'Técnicas e exercícios')}
          <Field label="Frequência das sessões"><Input value={edit.sessionFrequency ?? ''} onChange={(e) => setEdit({ ...edit, sessionFrequency: e.target.value })} /></Field>
          <Field label="Data prevista de reavaliação"><DateInput value={edit.reassessmentDate ?? ''} onChange={(iso) => setEdit({ ...edit, reassessmentDate: iso })} /></Field>
          {F('guidance', 'Orientações')}{F('homeExercises', 'Exercícios domiciliares')}{F('dischargeCriteria', 'Critérios de alta')}{F('prognosis', 'Prognóstico')}
          <Field label={`Metas (${edit.goals?.length ?? 0})`} className="sm:col-span-2">
            <div className="space-y-2">
              {(edit.goals ?? []).map((g, i) => (
                <div key={g.id} className="flex gap-2"><Input value={g.text} onChange={(e) => setEdit({ ...edit, goals: edit.goals!.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)) })} />
                  <Select className="w-36" value={g.term} onChange={(e) => setEdit({ ...edit, goals: edit.goals!.map((x, j) => (j === i ? { ...x, term: e.target.value as any } : x)) })} options={[{ value: 'curto', label: 'Curto' }, { value: 'medio', label: 'Médio' }, { value: 'longo', label: 'Longo' }]} />
                  <button className="btn-ghost p-1.5 text-patho" aria-label="Remover" onClick={() => setEdit({ ...edit, goals: edit.goals!.filter((_, j) => j !== i) })}><Trash2 className="h-4 w-4" /></button></div>
              ))}
              <button className="btn-outline" onClick={() => setEdit({ ...edit, goals: [...(edit.goals ?? []), { id: crypto.randomUUID(), text: '', term: 'curto', status: 'nao_iniciada' }] })}><Plus className="h-4 w-4" />Adicionar meta</button>
            </div>
          </Field>
        </div>}
      </Modal>
    </div>
  );
}

// --- Relatórios -----------------------------------------------------------------------------
function ReportsTab({ patientId }: { patientId: string }) {
  const list = useCollection('reports').filter((r) => r.patientId === patientId).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const nav = useNavigate();
  return (
    <Card>
      <CardHeader title="Relatórios" action={<button className="btn-primary" onClick={() => nav(`/relatorios?paciente=${patientId}`)}><Plus className="h-4 w-4" />Novo relatório</button>} />
      {list.length === 0 ? <Empty title="Nenhum relatório" /> : (
        <ul className="divide-y divide-line">
          {list.map((r) => (
            <li key={r.id}><button className="flex w-full items-center gap-3 px-5 py-3 text-left text-sm hover:bg-ink/[0.03]" onClick={() => nav(`/relatorios/${r.id}`)}>
              <span className="w-28 font-mono text-xs">{r.number}</span><span className="flex-1">{REPORT_TEMPLATE_LABEL[r.template]}</span>
              <Badge tone={r.status === 'emitido' ? 'healthy' : 'pending'}>{r.status === 'emitido' ? `Emitido ${fmtDate(r.issuedAt)}` : 'Rascunho'}</Badge>
            </button></li>
          ))}
        </ul>
      )}
    </Card>
  );
}

// --- Documentos -----------------------------------------------------------------------------
function DocumentsTab({ patientId }: { patientId: string }) {
  const list = useCollection('documents').filter((d) => d.patientId === patientId).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const toast = useToast();
  const confirm = useConfirm();
  const [category, setCategory] = useState('Termo assinado');
  async function onFiles(files: FileList | null) {
    if (!files?.length) return;
    const refs = await uploadFiles(patientId, files);
    for (const f of refs) await store.save('documents', { patientId, title: f.name, category, file: f });
    toast(`${refs.length} documento(s) anexado(s).`);
  }
  return (
    <Card>
      <CardHeader title="Documentos" subtitle="Armazenamento privado. Arquivos não ficam públicos." action={
        <div className="flex items-center gap-2">
          <Select value={category} onChange={(e) => setCategory(e.target.value)} options={['Termo assinado', 'Encaminhamento', 'Relatório externo', 'Partitura', 'Imagem', 'Outro']} />
          <label className="btn-primary cursor-pointer"><Upload className="h-4 w-4" />Anexar<input type="file" multiple className="hidden" onChange={(e) => { void onFiles(e.target.files); e.target.value = ''; }} /></label>
        </div>} />
      {list.length === 0 ? <Empty icon={<FolderOpen className="h-5 w-5" />} title="Nenhum documento" /> : (
        <ul className="divide-y divide-line">
          {list.map((d) => (
            <li key={d.id} className="flex flex-wrap items-center gap-3 px-5 py-3 text-sm">
              <Badge>{d.category}</Badge><span className="flex-1">{d.title}</span><span className="text-xs text-muted">{fmtDate(d.createdAt)}</span>
              {d.file && <FileChip f={d.file} />}
              <button className="btn-ghost p-1.5 text-patho" aria-label="Excluir" onClick={async () => { if (await confirm({ title: 'Excluir documento', text: 'Excluir este documento e o arquivo armazenado?', danger: true, confirm: 'Excluir' })) { if (d.file) await store.removeBlob(d.file.blobKey); await store.remove('documents', d.id); toast('Documento excluído.'); } }}><Trash2 className="h-4 w-4" /></button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

// --- Histórico de alterações ---------------------------------------------------------------
function AuditTab({ patientId }: { patientId: string }) {
  const user = useCurrentUser();
  const logs = useCollection('auditLogs');
  const ids = new Set<string>([patientId]);
  for (const c of ['assessments', 'classifications', 'consents', 'recordings', 'exams', 'documents', 'plans', 'sessions', 'reports'] as const) {
    for (const r of store.raw(c) as any[]) if (r.patientId === patientId) ids.add(r.id);
  }
  const rows = logs.filter((l) => l.entityId && ids.has(l.entityId)).sort((a, b) => b.at.localeCompare(a.at));
  if (!can(user?.role, 'read', 'auditLogs')) return <Notice tone="info">Seu perfil não tem acesso ao histórico de auditoria.</Notice>;
  return (
    <Card>
      <CardHeader title="Histórico de alterações" icon={<History className="h-4 w-4" />} subtitle="Registro de criação, edição, exclusão, exportação, classificação e emissão." />
      {rows.length === 0 ? <Empty title="Sem registros" /> : (
        <div className="overflow-x-auto"><table className="w-full text-sm">
          <thead className="bg-surface2 text-left text-xs text-muted"><tr>{['Data e hora', 'Usuário', 'Ação', 'Entidade', 'Detalhe'].map((h) => <th key={h} className="px-4 py-2 font-medium">{h}</th>)}</tr></thead>
          <tbody className="divide-y divide-line">
            {rows.slice(0, 300).map((l) => (
              <tr key={l.id}><td className="whitespace-nowrap px-4 py-2 tabular-nums">{fmtDateTime(l.at)}</td><td className="px-4 py-2">{l.userName ?? '-'}</td><td className="px-4 py-2"><Badge>{l.action}</Badge></td><td className="px-4 py-2 text-xs">{l.entity}</td><td className="px-4 py-2 text-xs text-muted">{l.detail ?? ''}</td></tr>
            ))}
          </tbody>
        </table></div>
      )}
    </Card>
  );
}
