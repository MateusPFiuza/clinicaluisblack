import { Plus, Sparkles, Trash2 } from 'lucide-react';
import { store, useCollection } from '@/data/store';
import { summarize } from '@/domain/summary';
import { CLASSIFICATION_LABEL, GOAL_STATUS_LABEL } from '@/domain/labels';
import type { TreatmentGoal } from '@/domain/types';
import { uid, fmtDate } from '@/lib/format';
import { ExamsPanel } from '@/components/ExamsPanel';
import { ClassificationBadge, Field, Input, Notice, Segmented, Select, TextArea, useToast } from '@/components/ui';
import { binder, Group, RecordButton, type ModProps } from './common';

export function Exames({ a, patient, d, set, ro }: ModProps) {
  return (
    <div className="space-y-4">
      <ExamsPanel patientId={patient.id} assessmentId={a.id} ro={ro} />
      <Group title="Exames considerados nesta avaliação">{binder(d, set, ro).text('notes', 'Observações', { area: true })}</Group>
    </div>
  );
}

const TECHNIQUES = ['Exercícios de trato vocal semiocluído', 'Fonação em tubos', 'Vibração de lábios', 'Vibração de língua', 'Exercícios com sons nasais', 'Técnicas de ressonância', 'Ajustes respiratórios', 'Ajustes posturais', 'Técnicas de relaxamento', 'Técnicas manuais', 'Exercícios de projeção', 'Exercícios de coordenação fonatória', 'Outra estratégia'];
const RESPONSES = ['Melhora observada', 'Sem mudança observada', 'Piora observada', 'Resposta inconclusiva', 'Não avaliada'];

export function Estimulabilidade({ a, patient, d, set, ro }: ModProps) {
  const tests: any[] = d.tests ?? [];
  const upd = (i: number, v: any) => set({ tests: tests.map((t, j) => (j === i ? { ...t, ...v } : t)) });
  return (
    <div className="space-y-4">
      {tests.map((t, i) => (
        <Group key={t.id} title={t.technique || 'Técnica'} subtitle={t.response}>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Técnica"><Select disabled={ro} value={t.technique ?? ''} onChange={(e) => upd(i, { technique: e.target.value })} options={TECHNIQUES} /></Field>
            <Field label="Objetivo"><Input disabled={ro} value={t.objective ?? ''} onChange={(e) => upd(i, { objective: e.target.value })} /></Field>
            <Field label="Duração"><Input disabled={ro} value={t.duration ?? ''} onChange={(e) => upd(i, { duration: e.target.value })} placeholder="Ex.: 3 min" /></Field>
            <Field label="Descrição" className="lg:col-span-3"><TextArea disabled={ro} value={t.description ?? ''} onChange={(e) => upd(i, { description: e.target.value })} className="min-h-[50px]" /></Field>
            <Field label="Condição vocal antes"><TextArea disabled={ro} value={t.before ?? ''} onChange={(e) => upd(i, { before: e.target.value })} className="min-h-[50px]" /></Field>
            <Field label="Condição vocal depois"><TextArea disabled={ro} value={t.after ?? ''} onChange={(e) => upd(i, { after: e.target.value })} className="min-h-[50px]" /></Field>
            <Field label="Percepção do paciente"><TextArea disabled={ro} value={t.patientPerception ?? ''} onChange={(e) => upd(i, { patientPerception: e.target.value })} className="min-h-[50px]" /></Field>
            <Field label="Percepção do avaliador"><TextArea disabled={ro} value={t.raterPerception ?? ''} onChange={(e) => upd(i, { raterPerception: e.target.value })} className="min-h-[50px]" /></Field>
            <div className="lg:col-span-2">
              <div className="label">Resposta observada</div>
              <fieldset disabled={ro}><Segmented size="sm" value={t.response} onChange={(v) => upd(i, { response: v })} options={RESPONSES.map((r) => ({ value: r, label: r, tone: r.startsWith('Melhora') ? 'healthy' : r.startsWith('Piora') ? 'patho' : undefined }))} /></fieldset>
            </div>
            <div className="flex items-end gap-2">
              <RecordButton patientId={patient.id} assessmentId={a.id} task={`Estimulabilidade: ${t.technique} (antes)`} category="Estimulabilidade" disabled={ro} />
              <RecordButton patientId={patient.id} assessmentId={a.id} task={`Estimulabilidade: ${t.technique} (depois)`} category="Estimulabilidade" disabled={ro} />
            </div>
            <Field label="Observações" className="lg:col-span-3"><Input disabled={ro} value={t.notes ?? ''} onChange={(e) => upd(i, { notes: e.target.value })} /></Field>
          </div>
          {!ro && <button className="btn-ghost mt-2 text-xs text-patho" onClick={() => set({ tests: tests.filter((_, j) => j !== i) })}><Trash2 className="h-3.5 w-3.5" />Remover técnica</button>}
        </Group>
      ))}
      {!ro && <button className="btn-outline" onClick={() => set({ tests: [...tests, { id: uid(), technique: TECHNIQUES[0] }] })}><Plus className="h-4 w-4" />Adicionar técnica testada</button>}
      {tests.length === 0 && <p className="text-sm text-muted">Nenhuma técnica registrada.</p>}
    </div>
  );
}

export function Sintese({ a, d, set, ro, a4 }: ModProps) {
  const sec = summarize(a, a4).filter((s) => !['potencialidades', 'limitacoes', 'impacto', 'conclusao'].includes(s.key));
  return (
    <div className="space-y-4">
      <div className="card p-5">
        <div className="mb-3 text-sm font-semibold">Resumo dos módulos preenchidos</div>
        {sec.length === 0 ? <p className="text-sm text-muted">Nenhum resultado registrado ainda.</p> : (
          <div className="grid gap-4 md:grid-cols-2">
            {sec.map((s) => (
              <div key={s.key} className="rounded-xl border border-line p-3">
                <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-gold">{s.title}</div>
                {s.lines.map((l, i) => <p key={i} className="text-sm">{l}</p>)}
                {s.table && (
                  <table className="mt-1 w-full text-xs"><thead><tr>{s.table.head.map((h) => <th key={h} className="text-left text-muted">{h}</th>)}</tr></thead>
                    <tbody>{s.table.rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} className="pr-2">{c}</td>)}</tr>)}</tbody></table>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
      <Group title="Interpretação integrada">
        <div className="grid gap-3 sm:grid-cols-2">
          {binder(d, set, ro).text('potencialidades', 'Potencialidades vocais', { area: true })}
          {binder(d, set, ro).text('limitacoes', 'Limitações identificadas', { area: true })}
          {binder(d, set, ro).text('impacto', 'Impacto funcional', { area: true })}
          {binder(d, set, ro).text('notes', 'Observações da síntese', { area: true })}
        </div>
      </Group>
    </div>
  );
}

export function Classificacao({ patient, d, set, ro }: ModProps) {
  const ready = d.value && (d.justification ?? '').trim().length >= 5;
  return (
    <div className="space-y-4">
      <Notice>A classificação é determinada manualmente pelo fonoaudiólogo responsável. Escores, pontos de corte ou recursos automáticos não classificam o paciente.</Notice>
      <div className="card space-y-4 p-5">
        <div className="flex flex-wrap items-center gap-2 text-sm">Classificação atual do paciente: <ClassificationBadge value={patient.classification} /></div>
        <div>
          <div className="label">Classificação final desta avaliação</div>
          <fieldset disabled={ro}>
            <Segmented value={d.value} onChange={(v) => set({ value: v, confirmed: false })} options={[
              { value: 'saudavel', label: '✓ Voz saudável', tone: 'healthy' },
              { value: 'patologica', label: '! Voz patológica', tone: 'patho' },
              { value: 'pendente', label: '○ Pendente ou inconclusiva', tone: 'pending' },
            ]} />
          </fieldset>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {binder(d, set, ro).text('justification', 'Justificativa clínica (obrigatória)', { area: true })}
          {binder(d, set, ro).text('exams', 'Exames considerados', { area: true })}
          {binder(d, set, ro).text('notes', 'Observações', { area: true, className: 'sm:col-span-2' })}
        </div>
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" className="mt-1" disabled={ro || !ready} checked={!!d.confirmed} onChange={(e) => set({ confirmed: e.target.checked, confirmedBy: store.user?.id, confirmedAt: new Date().toISOString() })} />
          <span>Confirmo a classificação {d.value ? `“${d.value === 'pendente' ? 'pendente ou inconclusiva' : CLASSIFICATION_LABEL[d.value as 'saudavel']}”` : ''} como resultado do meu julgamento clínico. {!ready && <span className="text-pending">(selecione a classificação e escreva a justificativa)</span>}</span>
        </label>
        {d.confirmed && d.confirmedAt && <p className="text-xs text-muted">Confirmada em {fmtDate(d.confirmedAt)}. A atualização do perfil do paciente é oferecida ao concluir a avaliação.</p>}
      </div>
    </div>
  );
}

export function Conclusao({ d, set, ro }: ModProps) {
  const b = binder(d, set, ro);
  return (
    <div className="space-y-4">
      <Group title="Conclusão fonoaudiológica">
        <div className="grid gap-3 sm:grid-cols-2">
          {b.text('hipotese', 'Hipótese ou conclusão fonoaudiológica', { area: true })}
          {b.text('diagnosticoMedico', 'Diagnóstico médico (quando disponível, conforme documento)', { area: true })}
          {b.select('grau', 'Grau de alteração observado', ['Ausente', 'Discreto', 'Moderado', 'Intenso', 'Não se aplica'])}
          {b.select('prognostico', 'Prognóstico', ['Favorável', 'Reservado', 'Desfavorável', 'Indeterminado'])}
          {b.text('encaminhamento', 'Necessidade de encaminhamento')}
          {b.text('examesNecessarios', 'Necessidade de exames complementares')}
          {b.text('indicacao', 'Indicação terapêutica')}
          {b.select('acompanhamento', 'Necessidade de acompanhamento', ['Sim', 'Não', 'A definir'])}
          {b.text('objetivos', 'Objetivos', { area: true })}
          {b.text('conduta', 'Conduta', { area: true })}
        </div>
      </Group>
      <div className="flex items-start gap-2 rounded-xl border border-dashed border-line px-4 py-3 text-xs text-muted">
        <Sparkles className="mt-0.5 h-4 w-4 shrink-0" />
        Assistência de redação por inteligência artificial não está habilitada. Dados clínicos não são enviados a serviços externos sem avaliação de privacidade e autorização institucional.
      </div>
    </div>
  );
}

export function Planejamento({ a, patient, d, set, ro }: ModProps) {
  const toast = useToast();
  const plans = useCollection('plans').filter((p) => p.patientId === patient.id);
  const linked = plans.find((p) => p.assessmentId === a.id);
  const b = binder(d, set, ro);
  const goals: TreatmentGoal[] = d.goals ?? [];
  const setGoals = (g: TreatmentGoal[]) => set({ goals: g });
  async function activate() {
    for (const p of plans.filter((x) => x.active && x.id !== linked?.id)) await store.save('plans', { id: p.id, active: false });
    await store.save('plans', {
      id: linked?.id, patientId: patient.id, assessmentId: a.id, active: true, goals,
      generalGoal: d.generalGoal, specificGoals: d.specificGoals, strategies: d.strategies, techniques: d.techniques, sessionFrequency: d.sessionFrequency,
      reassessmentDate: d.reassessmentDate, guidance: d.guidance, homeExercises: d.homeExercises, followUpCriteria: d.followUpCriteria,
      dischargeCriteria: d.dischargeCriteria, prognosis: d.prognosis, notes: d.notes,
    });
    toast(linked ? 'Plano terapêutico atualizado.' : 'Plano terapêutico ativado no prontuário.');
  }
  return (
    <div className="space-y-4">
      <Group title="Plano terapêutico">
        <div className="grid gap-3 sm:grid-cols-2">
          {b.text('generalGoal', 'Objetivo geral', { area: true, className: 'sm:col-span-2' })}
          {b.text('specificGoals', 'Objetivos específicos', { area: true })}
          {b.text('strategies', 'Estratégias', { area: true })}
          {b.text('techniques', 'Técnicas propostas', { area: true })}
          {b.text('homeExercises', 'Exercícios domiciliares', { area: true })}
          {b.text('sessionFrequency', 'Frequência de sessões')}
          {b.text('reassessmentDate', 'Previsão de reavaliação', { type: 'date' })}
          {b.text('guidance', 'Orientações', { area: true })}
          {b.text('followUpCriteria', 'Critérios de acompanhamento', { area: true })}
          {b.text('dischargeCriteria', 'Critérios de alta', { area: true })}
          {b.text('prognosis', 'Prognóstico')}
          {b.text('notes', 'Observações', { area: true, className: 'sm:col-span-2' })}
        </div>
      </Group>
      <Group title={`Metas (${goals.length})`}>
        <div className="space-y-2">
          {goals.map((g, i) => (
            <div key={g.id} className="grid items-center gap-2 md:grid-cols-[1fr_140px_190px_auto]">
              <Input disabled={ro} value={g.text} onChange={(e) => setGoals(goals.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)))} placeholder="Descrição da meta" />
              <Select disabled={ro} value={g.term} onChange={(e) => setGoals(goals.map((x, j) => (j === i ? { ...x, term: e.target.value as any } : x)))} options={[{ value: 'curto', label: 'Curto prazo' }, { value: 'medio', label: 'Médio prazo' }, { value: 'longo', label: 'Longo prazo' }]} />
              <Select disabled={ro} value={g.status} onChange={(e) => setGoals(goals.map((x, j) => (j === i ? { ...x, status: e.target.value as any } : x)))} options={Object.entries(GOAL_STATUS_LABEL).map(([value, label]) => ({ value, label }))} />
              {!ro && <button className="btn-ghost p-1.5 text-patho" onClick={() => setGoals(goals.filter((_, j) => j !== i))} aria-label="Remover meta"><Trash2 className="h-4 w-4" /></button>}
            </div>
          ))}
          {!ro && <button className="btn-outline" onClick={() => setGoals([...goals, { id: uid(), text: '', term: 'curto', status: 'nao_iniciada' }])}><Plus className="h-4 w-4" />Adicionar meta</button>}
        </div>
      </Group>
      <div className="flex items-center justify-between rounded-xl bg-surface2 px-4 py-3 text-sm">
        <span>{linked ? `Plano vinculado e ${linked.active ? 'ativo' : 'inativo'} no prontuário.` : 'Este planejamento ainda não foi ativado no prontuário.'}</span>
        <button className="btn-primary" onClick={activate}>{linked ? 'Atualizar plano no prontuário' : 'Ativar como plano do paciente'}</button>
      </div>
    </div>
  );
}
