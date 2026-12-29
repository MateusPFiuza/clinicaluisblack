import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import clsx from 'clsx';
import {
  AlertTriangle, Check, CheckCircle2, ChevronLeft, ChevronRight, Circle, CircleDashed, CloudOff, FileText, History,
  Loader2, Lock, MinusCircle, PenLine, Settings2,
} from 'lucide-react';
import { store, useCollection, useRecord, useSaveState } from '@/data/store';
import { useSettings } from '@/data/hooks';
import type { Assessment, AssessmentStatus, ModuleKey, ModuleState } from '@/domain/types';
import { ASSESSMENT_STATUS_LABEL, ASSESSMENT_TYPE_LABEL, CLASSIFICATION_LABEL, MODULES, MODULE_LABEL, REQUIRED_MODULES } from '@/domain/labels';
import { deriveForStorage } from '@/domain/derive';
import { ageFrom, fmtDate, fmtDateTime, todayISO } from '@/lib/format';
import { Avatar, Badge, ClassificationBadge, Empty, Modal, Notice, Select, useConfirm, useToast } from '@/components/ui';
import type { ModProps } from './modules/common';
import { Identificacao, Anamnese } from './modules/basic';
import { Autoavaliacao } from './modules/selfReport';
import { Perceptivo } from './modules/perceptual';
import { Respiratoria, Musculoesqueletica, VozFalada } from './modules/functional';
import { VozCantada } from './modules/singing';
import { Acustica } from './modules/acoustic';
import { Exames, Estimulabilidade, Sintese, Classificacao, Conclusao, Planejamento } from './modules/closing';

const COMPONENTS: Record<ModuleKey, (p: ModProps) => React.ReactNode> = {
  identificacao: Identificacao, anamnese: Anamnese, autoavaliacao: Autoavaliacao, perceptivo: Perceptivo,
  respiratoria: Respiratoria, musculoesqueletica: Musculoesqueletica, voz_falada: VozFalada, voz_cantada: VozCantada,
  acustica: Acustica, exames: Exames, estimulabilidade: Estimulabilidade, sintese: Sintese, classificacao: Classificacao,
  conclusao: Conclusao, planejamento: Planejamento,
};

const STATE_ICON: Record<ModuleState, { Icon: typeof Circle; cls: string; label: string }> = {
  nao_iniciado: { Icon: Circle, cls: 'text-muted/50', label: 'Não iniciado' },
  em_andamento: { Icon: CircleDashed, cls: 'text-pending', label: 'Em andamento' },
  concluido: { Icon: CheckCircle2, cls: 'text-healthy', label: 'Concluído' },
  nao_aplica: { Icon: MinusCircle, cls: 'text-muted', label: 'Não se aplica' },
  pendente: { Icon: AlertTriangle, cls: 'text-pending', label: 'Avaliação pendente' },
};

export default function AssessmentWizard() {
  const { id } = useParams();
  const stored = useRecord('assessments', id);
  const patient = useRecord('patients', stored?.patientId);
  if (!stored) return <Empty title="Avaliação não encontrada" text="Ela pode ter sido removida ou você não tem acesso." />;
  if (!patient) return <Empty title="Paciente da avaliação não encontrado" />;
  return <Wizard key={stored.id} initial={stored} />;
}

function Wizard({ initial }: { initial: Assessment }) {
  const settings = useSettings();
  const nav = useNavigate();
  const toast = useToast();
  const confirm = useConfirm();
  const saveState = useSaveState();
  const patient = useRecord('patients', initial.patientId)!;
  const live = useRecord('assessments', initial.id)!;
  const [a, setA] = useState<Assessment>(initial);
  const [retifying, setRetifying] = useState(false);
  const [showModules, setShowModules] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [lastSaved, setLastSaved] = useState<string | undefined>(initial.updatedAt);
  const timer = useRef<number | undefined>(undefined);
  const dirtyRef = useRef(false);
  const latest = useRef(a);
  latest.current = a;
  const locked = ['concluida', 'retificada', 'arquivada'].includes(live.status) && !retifying;
  const ro = locked;
  const step: ModuleKey = a.currentStep && a.modules.includes(a.currentStep) ? a.currentStep : a.modules[0];
  const idx = a.modules.indexOf(step);
  const previous = useCollection('assessments').filter((x) => x.patientId === patient.id && x.id !== a.id).sort((x, y) => y.date.localeCompare(x.date));

  const persist = useCallback(async () => {
    const cur = latest.current;
    try {
      await store.save('assessments', { ...cur, data: { ...cur.data, _derived: deriveForStorage(cur) } } as any, { allowProtected: retifying });
      setDirty(false);
      dirtyRef.current = false;
      setLastSaved(new Date().toISOString());
    } catch (e: any) { toast(e.message, 'error'); }
  }, [retifying, toast]);

  const schedule = useCallback(() => {
    setDirty(true);
    dirtyRef.current = true;
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(persist, 700);
  }, [persist]);

  useEffect(() => () => { window.clearTimeout(timer.current); }, []);
  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => { if (dirty) { e.preventDefault(); } };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [dirty]);
  // salva pendências ao sair da página
  useEffect(() => () => { if (dirtyRef.current) { window.clearTimeout(timer.current); void persist(); } }, [persist]);

  const update = (mut: (a: Assessment) => Assessment) => {
    if (ro) return;
    setA((cur) => mut(cur));
    schedule();
  };

  const setModuleData = (patch: any) => update((cur) => {
    const ms = cur.moduleState[step];
    const status: AssessmentStatus = cur.status === 'rascunho' ? 'em_andamento' : cur.status;
    return {
      ...cur, status,
      data: { ...cur.data, [step]: { ...(cur.data[step] ?? {}), ...patch } },
      moduleState: { ...cur.moduleState, [step]: !ms || ms === 'nao_iniciado' ? 'em_andamento' : ms },
    };
  });

  const goTo = (k: ModuleKey) => { setA((cur) => ({ ...cur, currentStep: k })); if (!ro) schedule(); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const setState = (s: ModuleState) => update((cur) => ({ ...cur, moduleState: { ...cur.moduleState, [step]: s } }));

  const progress = useMemo(() => {
    const done = a.modules.filter((m) => ['concluido', 'nao_aplica'].includes(a.moduleState[m] ?? '')).length;
    return Math.round((done / a.modules.length) * 100);
  }, [a.modules, a.moduleState]);

  async function finalize() {
    await persist();
    const cls = a.data.classificacao;
    if (!cls?.value || !cls.confirmed) {
      toast('Confirme a classificação vocal antes de concluir.', 'error');
      goTo('classificacao');
      return;
    }
    const incomplete = a.modules.filter((m) => !['concluido', 'nao_aplica'].includes(a.moduleState[m] ?? 'nao_iniciado'));
    const ok = await confirm({
      title: 'Concluir avaliação',
      text: <div className="space-y-2">
        <p>Após concluída, a avaliação fica protegida contra alterações. Correções exigirão retificação com justificativa.</p>
        <p>Classificação final: <b>{cls.value === 'pendente' ? 'Pendente ou inconclusiva' : CLASSIFICATION_LABEL[cls.value as 'saudavel']}</b></p>
        {incomplete.length > 0 && <Notice tone="warn" title="Etapas não marcadas como concluídas">{incomplete.map((m) => MODULE_LABEL[m]).join(', ')}</Notice>}
      </div>,
      confirm: 'Concluir avaliação',
    });
    if (!ok) return;
    const fin: Assessment = { ...latest.current, status: 'concluida', completedAt: new Date().toISOString(), finalClassification: cls.value, moduleState: { ...latest.current.moduleState, classificacao: 'concluido', conclusao: 'concluido' } };
    await store.save('assessments', { ...fin, data: { ...fin.data, _derived: deriveForStorage(fin) } } as any, { audit: 'editar', detail: 'Avaliação concluída', allowProtected: true });
    setA(fin);
    setRetifying(false);
    if (cls.value !== 'pendente' && cls.value !== patient.classification) {
      const up = await confirm({
        title: 'Atualizar classificação do paciente',
        text: <p>A classificação atual do paciente é <b>{CLASSIFICATION_LABEL[patient.classification]}</b>. Deseja atualizá-la para <b>{CLASSIFICATION_LABEL[cls.value as 'saudavel']}</b>? O histórico anterior será preservado.</p>,
        confirm: 'Atualizar classificação',
      });
      if (up) {
        await store.save('classifications', { patientId: patient.id, classification: cls.value, previous: patient.classification, date: todayISO(), professionalId: store.user?.id, justification: cls.justification, assessmentId: a.id, examsConsidered: cls.exams }, { audit: 'classificar' });
        await store.save('patients', { id: patient.id, classification: cls.value, classificationDate: todayISO() }, { audit: 'classificar' });
      }
    }
    toast('Avaliação concluída.');
  }

  async function retify() {
    const reason = await confirm({ title: 'Retificar avaliação concluída', text: 'O conteúdo atual será preservado no histórico de retificações. Informe o motivo da retificação.', confirm: 'Iniciar retificação', requireReason: true });
    if (!reason) return;
    const snap = { data: live.data, status: live.status, finalClassification: live.finalClassification, at: live.updatedAt };
    const next: Assessment = { ...live, status: 'retificada', retifications: [...(live.retifications ?? []), { date: new Date().toISOString(), by: store.user?.id, reason, snapshot: snap }] };
    await store.save('assessments', next, { allowProtected: true, audit: 'retificar', detail: reason });
    setA(next);
    setRetifying(true);
    toast('Modo de retificação ativo. As alterações serão registradas.', 'info');
  }

  const Comp = COMPONENTS[step];
  const props: ModProps = { a, patient, d: a.data[step] ?? {}, set: setModuleData, ro, a4: settings.a4 };

  return (
    <div className="animate-in">
      {/* Identificação do paciente sempre visível */}
      <div className="sticky top-[65px] z-20 -mx-4 -mt-6 mb-6 border-b border-line bg-bg/95 px-4 py-3 backdrop-blur md:-mx-8 md:-mt-8 md:px-8">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <Link to={`/pacientes/${patient.id}`} className="flex items-center gap-3">
            <Avatar name={patient.fullName} photo={patient.photo} size={40} />
            <div>
              <div className="font-semibold leading-tight">{patient.socialName || patient.fullName}</div>
              <div className="text-xs text-muted">{[ageFrom(patient.birthDate) != null && `${ageFrom(patient.birthDate)} anos`, patient.profession].filter(Boolean).join(' · ')}</div>
            </div>
          </Link>
          {patient.classification && patient.classification !== 'nao_classificada' && <ClassificationBadge value={patient.classification} />}
          <div className="text-xs leading-tight">
            <div className="font-medium">{ASSESSMENT_TYPE_LABEL[a.type]}</div>
            <div className="text-muted">{fmtDate(a.date)} · {ASSESSMENT_STATUS_LABEL[live.status]}</div>
          </div>
          <div className="min-w-[140px] flex-1 md:max-w-[220px]">
            <div className="flex justify-between text-[11px] text-muted"><span>Progresso</span><span>{progress}%</span></div>
            <div className="mt-1 flex gap-[3px]" aria-hidden>
              {a.modules.map((m) => {
                const st = a.moduleState[m] ?? 'nao_iniciado';
                return (
                  <button key={m} type="button" tabIndex={-1} title={`${MODULE_LABEL[m]}: ${STATE_ICON[st].label}`} onClick={() => goTo(m)}
                    className={clsx('h-1.5 flex-1 rounded-full transition', st === 'concluido' ? 'bg-healthy' : st === 'nao_aplica' ? 'bg-muted/40' : st === 'em_andamento' || st === 'pendente' ? 'bg-gold' : 'bg-line', m === step && 'ring-2 ring-gold/40 ring-offset-1 ring-offset-bg')} />
                );
              })}
            </div>
          </div>
          <div className="text-[11px] text-muted">
            {ro ? <span className="flex items-center gap-1"><Lock className="h-3.5 w-3.5" />Somente leitura</span>
              : saveState.status === 'error' ? <span className="flex items-center gap-1 text-patho"><CloudOff className="h-3.5 w-3.5" />Erro ao salvar</span>
              : dirty || saveState.status === 'saving' ? <span className="flex items-center gap-1"><Loader2 className="h-3.5 w-3.5 animate-spin" />Salvando…</span>
              : <span className="flex items-center gap-1 text-healthy"><Check className="h-3.5 w-3.5" />Salvo {lastSaved ? fmtDateTime(lastSaved).split(' ')[1] : ''}</span>}
          </div>
          <div className="ml-auto flex flex-wrap gap-2">
            {previous.length > 0 && <Select className="w-44 py-1.5 text-xs" value="" onChange={(e) => e.target.value && window.open(`/avaliacoes/${e.target.value}`, '_blank')} placeholder={`Anteriores (${previous.length})`} options={previous.map((p) => ({ value: p.id, label: `${fmtDate(p.date)} · ${ASSESSMENT_TYPE_LABEL[p.type]}` }))} />}
            {!ro && <button className="btn-outline py-1.5" onClick={() => setShowModules(true)}><Settings2 className="h-4 w-4" />Módulos</button>}
            {locked && live.status !== 'arquivada' && <button className="btn-outline py-1.5" onClick={retify}><PenLine className="h-4 w-4" />Retificar</button>}
            {['concluida', 'retificada'].includes(live.status) && <button className="btn-outline py-1.5" onClick={() => nav(`/relatorios?avaliacao=${a.id}`)}><FileText className="h-4 w-4" />Relatório</button>}
            {!ro && <button className="btn-primary py-1.5" onClick={finalize}><CheckCircle2 className="h-4 w-4" />{retifying ? 'Concluir retificação' : 'Finalizar'}</button>}
          </div>
        </div>
      </div>

      {retifying && <div className="mb-4"><Notice tone="warn" title="Retificação em andamento">A versão anterior foi preservada. Conclua novamente ao terminar as correções.</Notice></div>}
      {(live.retifications?.length ?? 0) > 0 && !retifying && (
        <details className="mb-4 rounded-xl border border-line bg-surface px-4 py-2 text-sm">
          <summary className="flex cursor-pointer items-center gap-2"><History className="h-4 w-4" />Histórico de retificações ({live.retifications!.length})</summary>
          <ul className="mt-2 space-y-1 text-xs">{live.retifications!.map((r, i) => <li key={i}>{fmtDateTime(r.date)}: {r.reason}</li>)}</ul>
        </details>
      )}

      <div className="grid gap-6 lg:grid-cols-[250px_1fr]">
        <nav className="hidden lg:block" aria-label="Etapas da avaliação">
          <div className="sticky top-[150px] space-y-0.5">
            <div className="mb-2 px-3 text-[11px] font-medium uppercase tracking-[0.14em] text-gold">PIAV-LB</div>
            {a.modules.map((m, i) => {
              const st = STATE_ICON[a.moduleState[m] ?? 'nao_iniciado'];
              return (
                <button key={m} onClick={() => goTo(m)} className={clsx('flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm transition', m === step ? 'bg-surface font-medium shadow-card' : 'text-muted hover:bg-surface/60 hover:text-ink')}>
                  <st.Icon className={clsx('h-4 w-4 shrink-0', st.cls)} aria-label={st.label} />
                  <span className="w-5 text-xs tabular-nums text-muted">{i + 1}</span>
                  <span className="truncate">{MODULES.find((x) => x.key === m)!.short}</span>
                </button>
              );
            })}
          </div>
        </nav>
        <div className="min-w-0">
          <div className="mb-4 lg:hidden">
            <Select value={step} onChange={(e) => goTo(e.target.value as ModuleKey)} options={a.modules.map((m, i) => ({ value: m, label: `${i + 1}. ${MODULE_LABEL[m]} (${STATE_ICON[a.moduleState[m] ?? 'nao_iniciado'].label})` }))} />
          </div>
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <div>
              <div className="text-xs text-muted">Etapa {idx + 1} de {a.modules.length}</div>
              <h1 className="font-serif text-2xl font-semibold">{MODULE_LABEL[step]}</h1>
            </div>
            {!ro && (
              <div className="flex flex-wrap gap-1.5">
                {(['nao_aplica', 'pendente', 'concluido'] as ModuleState[]).filter((s) => !(s === 'nao_aplica' && REQUIRED_MODULES.includes(step))).map((s) => (
                  <button key={s} onClick={() => setState(s)} className={clsx('chip', a.moduleState[step] === s ? 'border-brand bg-brand text-white dark:border-gold dark:bg-gold dark:text-brand' : 'border-line bg-surface hover:border-gold/60')}>
                    {s === 'concluido' ? 'Marcar como concluída' : s === 'nao_aplica' ? 'Não se aplica' : 'Avaliação pendente'}
                  </button>
                ))}
              </div>
            )}
          </div>
          {a.moduleState[step] === 'nao_aplica' && <div className="mb-4"><Notice>Etapa marcada como “não se aplica”. Os campos permanecem disponíveis, mas não serão considerados como avaliados.</Notice></div>}
          <Comp {...props} />
          <div className="mt-8 flex items-center justify-between border-t border-line pt-4">
            <button className="btn-outline" disabled={idx <= 0} onClick={() => goTo(a.modules[idx - 1])}><ChevronLeft className="h-4 w-4" />Voltar</button>
            <div className="flex gap-2">
              {!ro && <button className="btn-ghost" onClick={async () => { await persist(); toast('Rascunho salvo. Você pode continuar depois.'); nav(`/pacientes/${patient.id}`); }}>Salvar e sair</button>}
              {idx < a.modules.length - 1
                ? <button className="btn-primary" onClick={() => { if (!ro && (a.moduleState[step] ?? 'nao_iniciado') === 'em_andamento') setState('concluido'); goTo(a.modules[idx + 1]); }}>Avançar<ChevronRight className="h-4 w-4" /></button>
                : !ro && <button className="btn-primary" onClick={finalize}><CheckCircle2 className="h-4 w-4" />Finalizar avaliação</button>}
            </div>
          </div>
        </div>
      </div>

      <Modal open={showModules} onClose={() => setShowModules(false)} title="Módulos desta avaliação" footer={<button className="btn-primary" onClick={() => setShowModules(false)}>Concluir</button>}>
        <p className="mb-3 text-sm text-muted">Selecione os módulos conforme a necessidade clínica. Módulos obrigatórios não podem ser removidos. Dados de módulos removidos são preservados.</p>
        <div className="space-y-1">
          {MODULES.map((m) => (
            <label key={m.key} className="flex items-center gap-3 rounded-lg px-2 py-1.5 hover:bg-ink/5">
              <input type="checkbox" disabled={m.required} checked={a.modules.includes(m.key)} onChange={(e) => update((cur) => ({ ...cur, modules: MODULES.map((x) => x.key).filter((k) => k === m.key ? e.target.checked : cur.modules.includes(k)) }))} />
              <span className="text-sm">{m.label}</span>{m.required && <Badge>Obrigatório</Badge>}
            </label>
          ))}
        </div>
      </Modal>
    </div>
  );
}
