import { useCollection } from '@/data/store';
import { DateInput } from '@/components/DateInput';
import { CAPEV_SENTENCES_BR } from '@/domain/protocols';
import { CAPEV_PARAMS } from '@/domain/derive';
import { GrbasiInput, VAS } from '@/components/clinical/inputs';
import { Field, Input, Segmented, Select, TextArea } from '@/components/ui';
import { binder, Group, RecordButton, type ModProps } from './common';

export function Perceptivo({ a, patient, d, set, ro }: ModProps) {
  const recs = useCollection('recordings').filter((r) => r.patientId === patient.id);
  const g = d.grbasi ?? {};
  const cp = d.capev ?? {};
  const setG = (v: any) => set({ grbasi: { ...g, ...v } });
  const setC = (v: any) => set({ capev: { ...cp, ...v } });
  const rs = d.rasati ?? {};
  const recOpts = recs.map((r) => ({ value: r.id, label: `${r.name} (${r.category})` }));
  return (
    <div className="space-y-4">
      <Group title="Escala GRBASI" subtitle="Hirano (1981); parâmetro I: Dejonckere et al. (1996)">
        <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
          <GrbasiInput values={g.values ?? {}} onChange={(values) => setG({ values })} readOnly={ro} />
          <div className="space-y-3">
            <Field label="Tipo de amostra vocal"><Select disabled={ro} value={g.sample ?? ''} onChange={(e) => setG({ sample: e.target.value })} placeholder="-" options={['Vogal /a/ sustentada', 'Fala encadeada', 'Fala espontânea', 'Vogal /a/ sustentada e fala encadeada', 'Leitura', 'Contagem de números']} /></Field>
            <div className="grid grid-cols-2 gap-2">
              <Field label="Data"><DateInput disabled={ro} value={g.date ?? a.date} onChange={(iso) => setG({ date: iso })} /></Field>
              <Field label="Avaliador"><Input disabled={ro} value={g.rater ?? ''} onChange={(e) => setG({ rater: e.target.value })} /></Field>
            </div>
            <Field label="Gravação associada"><Select disabled={ro} value={g.recordingId ?? ''} onChange={(e) => setG({ recordingId: e.target.value })} placeholder="Nenhuma" options={recOpts} /></Field>
            <div className="flex justify-end"><RecordButton patientId={patient.id} assessmentId={a.id} task="GRBASI" category="GRBASI" disabled={ro} /></div>
            <Field label="Observações"><TextArea disabled={ro} value={g.notes ?? ''} onChange={(e) => setG({ notes: e.target.value })} /></Field>
          </div>
        </div>
      </Group>

      <Group title="CAPE-V" subtitle="Kempster et al. (2009); versão brasileira (Behlau, 2004). Escala visual analógica de 0 a 100.">
        <div className="space-y-4">
          {CAPEV_PARAMS.map((p) => {
            const v = cp.params?.[p.key] ?? {};
            const upd = (x: any) => setC({ params: { ...(cp.params ?? {}), [p.key]: { ...v, ...x } } });
            return (
              <div key={p.key} className="grid items-center gap-2 md:grid-cols-[130px_1fr_auto]">
                <div className="text-sm font-medium">{p.label}</div>
                <div className={v.mode === 'NA' ? 'pointer-events-none opacity-30' : ''}><VAS label={p.label} value={v.value} onChange={(value) => upd({ value })} readOnly={ro} /></div>
                <fieldset disabled={ro}><Segmented size="sm" value={v.mode} onChange={(mode) => upd({ mode })} options={[{ value: 'C', label: 'C', title: 'Consistente' }, { value: 'I', label: 'I', title: 'Intermitente' }, { value: 'NA', label: 'NAv', title: 'Não avaliado', tone: 'muted' }]} /></fieldset>
              </div>
            );
          })}
          <p className="text-[11px] text-muted">LE: levemente desviado · MO: moderadamente desviado · IN: intensamente desviado (marcadores de referência). C: consistente · I: intermitente. A interface digital é um meio de registro e não constitui nova versão validada.</p>
          <div className="grid gap-3 sm:grid-cols-2">
            {binder(cp, setC, ro).select('resonance', 'Ressonância', ['Equilibrada', 'Hipernasal', 'Hiponasal', 'Laringofaríngea', 'Outra'])}
            {binder(cp, setC, ro).text('resonanceOther', 'Ressonância: descrição')}
            {binder(cp, setC, ro).text('pitchNature', 'Natureza da alteração de pitch')}
            {binder(cp, setC, ro).text('loudnessNature', 'Natureza da alteração de loudness')}
            {binder(cp, setC, ro).text('additional', 'Características vocais adicionais', { placeholder: 'Ex.: diplofonia, fry, falsete, astenia, afonia, tremor, quebras' })}
            {binder(cp, setC, ro).text('notes', 'Observações clínicas', { area: true })}
          </div>
          <div className="rounded-xl bg-surface2 p-4">
            <div className="mb-2 text-sm font-medium">Tarefas e gravações</div>
            <ul className="space-y-1 text-sm">
              {['Vogal /a/ sustentada', 'Vogal /i/ sustentada', ...CAPEV_SENTENCES_BR.map((s, i) => `Frase ${i + 1}: ${s}`), 'Fala espontânea'].map((t) => (
                <li key={t} className="flex items-center justify-between gap-2 border-b border-line/50 py-1"><span>{t}</span><RecordButton patientId={patient.id} assessmentId={a.id} task={`CAPE-V: ${t.split(':')[0]}`} category="CAPE-V" disabled={ro} /></li>
              ))}
            </ul>
            <p className="mt-2 text-[11px] text-muted">Frases da versão brasileira: conferir com a ficha oficial antes do uso clínico.</p>
          </div>
        </div>
      </Group>

      <Group title="RASATI (registro opcional)" defaultOpen={false} subtitle="Pinho e Pontes (2002)">
        <div className="space-y-2">
          {[['R', 'Rouquidão'], ['A', 'Aspereza'], ['S', 'Soprosidade'], ['A2', 'Astenia'], ['T', 'Tensão'], ['I', 'Instabilidade']].map(([k, l]) => (
            <div key={k} className="flex items-center gap-3"><span className="w-32 text-sm">{l}</span>
              <fieldset disabled={ro}><Segmented size="sm" value={rs[k]} onChange={(v) => set({ rasati: { ...rs, [k]: v } })} options={[0, 1, 2, 3].map((v) => ({ value: v, label: String(v) })).concat([{ value: 'NA' as any, label: 'NAv' }])} /></fieldset>
            </div>
          ))}
        </div>
      </Group>
      <Group title="Outras escalas perceptivas" defaultOpen={false}>
        <p className="mb-2 text-xs text-muted">Estrutura preparada para VPAS e escalas analógico-visuais adicionais. Registro descritivo.</p>
        {binder(d, set, ro).text('otherScales', 'Registro', { area: true })}
      </Group>
    </div>
  );
}
