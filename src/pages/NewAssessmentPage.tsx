import { useMemo, useState } from 'react';
import { DateInput } from '@/components/DateInput';
import { useNavigate, useSearchParams } from 'react-router-dom';
import clsx from 'clsx';
import { ArrowRight, Search, UserPlus } from 'lucide-react';
import { store, useCollection } from '@/data/store';
import { useSettings } from '@/data/hooks';
import type { AssessmentType, ModuleKey } from '@/domain/types';
import { ASSESSMENT_TEMPLATES, ASSESSMENT_TYPE_LABEL, MODULES, REQUIRED_MODULES, SINGER_PROFILES } from '@/domain/labels';
import { ageFrom, fmtDate, normalize, todayISO } from '@/lib/format';
import { Avatar, Card, CardHeader, ClassificationBadge, Field, Input, Notice, PageHeader, Select, useToast } from '@/components/ui';

export default function NewAssessmentPage() {
  const [params] = useSearchParams();
  const patients = useCollection('patients').filter((p) => p.status !== 'arquivado');
  const assessments = useCollection('assessments');
  const settings = useSettings();
  const nav = useNavigate();
  const toast = useToast();
  const [pid, setPid] = useState(params.get('paciente') ?? '');
  const [q, setQ] = useState('');
  const [type, setType] = useState<AssessmentType>((params.get('tipo') as AssessmentType) || 'inicial');
  const [template, setTemplate] = useState('');
  const [modules, setModules] = useState<ModuleKey[]>(settings.defaultModules?.length ? settings.defaultModules : MODULES.map((m) => m.key));
  const [date, setDate] = useState(todayISO());
  const patient = patients.find((p) => p.id === pid);
  const open = assessments.filter((a) => a.patientId === pid && !['concluida', 'retificada', 'arquivada'].includes(a.status));
  const list = useMemo(() => patients.filter((p) => !q || normalize(p.fullName + ' ' + (p.socialName ?? '')).includes(normalize(q))).slice(0, 8), [patients, q]);

  const applyTemplate = (id: string) => {
    setTemplate(id);
    const t = ASSESSMENT_TEMPLATES.find((x) => x.id === id);
    if (t) { setModules(t.modules); setType(t.type); }
  };
  const toggle = (k: ModuleKey) => setModules((m) => (m.includes(k) ? m.filter((x) => x !== k) : MODULES.map((x) => x.key).filter((x) => x === k || m.includes(x))));

  async function start() {
    if (!patient) return toast('Selecione o paciente.', 'error');
    if (!date) return toast('Informe a data da avaliação.', 'error');
    const mods = MODULES.map((m) => m.key).filter((k) => modules.includes(k) || REQUIRED_MODULES.includes(k));
    const isSinger = patient.vocalProfiles.some((p) => SINGER_PROFILES.includes(p));
    const a = await store.save('assessments', {
      patientId: patient.id, type, status: 'rascunho', date, professionalId: store.user?.id, modules: mods,
      moduleState: {}, currentStep: mods[0], templateId: template || undefined,
      data: { identificacao: { demand: patient.vocalDemand, voiceUse: patient.voiceUse }, anamnese: isSinger ? { showSinging: true } : {} },
    });
    if (patient.status === 'ativo') await store.save('patients', { id: patient.id, status: 'em_avaliacao' }, { silent: true });
    nav(`/avaliacoes/${a.id}`);
  }

  return (
    <div className="animate-in mx-auto max-w-5xl">
      <PageHeader eyebrow="PIAV-LB" title="Nova avaliação" subtitle="Selecione o paciente, o tipo de avaliação e os módulos que serão aplicados." />
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader title="1. Paciente" action={<button className="btn-ghost text-xs" onClick={() => nav('/pacientes/novo?next=avaliacao')}><UserPlus className="h-4 w-4" />Cadastrar novo</button>} />
          <div className="p-5">
            {patient ? (
              <div className="flex items-center gap-3 rounded-xl border border-gold/50 bg-gold/5 p-3">
                <Avatar name={patient.fullName} photo={patient.photo} />
                <div className="flex-1"><div className="font-medium">{patient.fullName}</div><div className="text-xs text-muted">{ageFrom(patient.birthDate) ?? '-'} anos · {patient.profession}</div></div>
                <ClassificationBadge value={patient.classification} />
                <button className="btn-ghost text-xs" onClick={() => setPid('')}>Trocar</button>
              </div>
            ) : (<>
              <div className="relative"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" /><Input autoFocus className="pl-9" placeholder="Buscar paciente" value={q} onChange={(e) => setQ(e.target.value)} /></div>
              <ul className="mt-2 divide-y divide-line">
                {list.map((p) => (
                  <li key={p.id}><button className="flex w-full items-center gap-3 py-2 text-left hover:bg-ink/[0.03]" onClick={() => setPid(p.id)}><Avatar name={p.fullName} size={30} /><span className="flex-1 text-sm">{p.fullName}</span><ClassificationBadge value={p.classification} /></button></li>
                ))}
              </ul>
            </>)}
            {open.length > 0 && (
              <div className="mt-4"><Notice tone="warn" title="Avaliação em andamento">
                Este paciente possui {open.length} avaliação(ões) não concluída(s).{' '}
                {open.map((a) => <button key={a.id} className="mr-2 text-gold underline" onClick={() => nav(`/avaliacoes/${a.id}`)}>Retomar {fmtDate(a.date)}</button>)}
              </Notice></div>
            )}
          </div>
        </Card>
        <Card>
          <CardHeader title="2. Tipo e modelo" />
          <div className="grid gap-3 p-5 sm:grid-cols-2">
            <Field label="Tipo de avaliação"><Select value={type} onChange={(e) => setType(e.target.value as AssessmentType)} options={Object.entries(ASSESSMENT_TYPE_LABEL).map(([value, label]) => ({ value, label }))} /></Field>
            <Field label="Data"><DateInput value={date} onChange={(iso) => setDate(iso)} /></Field>
            <Field label="Modelo de avaliação rápida" className="sm:col-span-2"><Select value={template} onChange={(e) => applyTemplate(e.target.value)} placeholder="Personalizado" options={ASSESSMENT_TEMPLATES.map((t) => ({ value: t.id, label: t.label }))} /></Field>
          </div>
        </Card>
      </div>
      <Card className="mt-5">
        <CardHeader title="3. Módulos do PIAV-LB" subtitle={`${modules.length} de ${MODULES.length} selecionados. Nenhum parâmetro é preenchido automaticamente.`} />
        <div className="grid gap-2 p-5 sm:grid-cols-2 lg:grid-cols-3">
          {MODULES.map((m, i) => {
            const on = modules.includes(m.key) || !!m.required;
            return (
              <button key={m.key} disabled={m.required} onClick={() => toggle(m.key)} className={clsx('flex items-center gap-3 rounded-xl border px-3 py-2.5 text-left text-sm transition', on ? 'border-gold bg-gold/5' : 'border-line opacity-70 hover:opacity-100')}>
                <span className={clsx('grid h-6 w-6 place-items-center rounded-full text-xs font-semibold', on ? 'bg-brand text-gold' : 'bg-line text-muted')}>{i + 1}</span>
                <span className="flex-1">{m.label}</span>
                {m.required && <span className="text-[10px] uppercase text-muted">obrigatório</span>}
              </button>
            );
          })}
        </div>
      </Card>
      <div className="mt-5 flex justify-end"><button className="btn-primary px-5 py-2.5" disabled={!patient} onClick={start}>Iniciar avaliação<ArrowRight className="h-4 w-4" /></button></div>
    </div>
  );
}
