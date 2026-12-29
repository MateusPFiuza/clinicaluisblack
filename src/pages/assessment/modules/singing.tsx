import { useMemo } from 'react';
import { useCollection } from '@/data/store';
import { midiToNote, noteToMidi, rangeSummary } from '@/domain/music';
import { vocalRange } from '@/domain/derive';
import { fmtDate, fmtNum } from '@/lib/format';
import { NoteInput } from '@/components/clinical/inputs';
import { Piano, type PianoMode } from '@/components/clinical/Piano';
import { Choice, Field, Input, Select } from '@/components/ui';
import { binder, FillRest, Group, RecordButton, type ModProps } from './common';

const ADEQ = ['Adequado', 'Parcialmente adequado', 'Inadequado', 'Não avaliado', 'Não se aplica'];
const ADEQ_SHORT = { 'Parcialmente adequado': 'Parcial', 'Não avaliado': 'NAv', 'Não se aplica': 'NSA' };
const PARAMS = ['Afinação', 'Precisão melódica', 'Estabilidade tonal', 'Emissão dos graves', 'Emissão dos médios', 'Emissão dos agudos', 'Transições entre registros', 'Projeção vocal', 'Controle de intensidade', 'Coordenação respiratória', 'Sustentação vocal', 'Agilidade vocal', 'Legato', 'Staccato', 'Vibrato', 'Articulação no canto', 'Homogeneidade tímbrica', 'Flexibilidade vocal', 'Resistência vocal', 'Expressividade', 'Adequação estilística', 'Controle dinâmico', 'Precisão rítmica observada', 'Recuperação após uso vocal'];
const EFFORT = ['Ausente', 'Discreto', 'Moderado', 'Intenso', 'Não avaliado'];
const RESOURCES = ['Voz de peito', 'Voz de cabeça', 'Voz mista', 'Falsete', 'Belting', 'Twang', 'Melismas', 'Runs', 'Riffs', 'Drives', 'Distorções vocais', 'Efeitos vocais', 'Pianíssimo', 'Forte', 'Crescendo', 'Decrescendo', 'Messa di voce'];
const TASKS = ['Escalas ascendentes', 'Escalas descendentes', 'Glissandos', 'Arpejos', 'Sustentação de notas', 'Mudanças de intensidade', 'Transição de registros', 'Vocalizes', 'Trechos de repertório', 'Performance musical completa'];

export function VozCantada({ a, patient, d, set, ro, a4 }: ModProps) {
  const params = d.params ?? {};
  const rg = d.range ?? {};
  const res = d.resources ?? {};
  const tasks = d.tasks ?? {};
  const setR = (k: string, v: string) => set({ range: { ...rg, [k]: v } });
  const total = rangeSummary(rg.lowest, rg.highest, a4);
  const comf = rangeSummary(rg.comfLow, rg.comfHigh, a4);
  const prevAll = useCollection('assessments');
  const prev = useMemo(() => prevAll.filter((x) => x.patientId === patient.id && x.id !== a.id && x.date <= a.date && x.data?.voz_cantada?.range?.lowest).sort((x, y) => y.date.localeCompare(x.date))[0], [prevAll, patient.id, a.id, a.date]);
  const pr = prev ? vocalRange(prev) : undefined;
  const marks = { lowest: noteToMidi(rg.lowest), highest: noteToMidi(rg.highest), comfLow: noteToMidi(rg.comfLow), comfHigh: noteToMidi(rg.comfHigh), p1: noteToMidi(rg.passage1), p2: noteToMidi(rg.passage2) };
  const onMark = (mode: PianoMode, m: number) => {
    const key = mode === 'passage1' ? 'passage1' : mode === 'passage2' ? 'passage2' : mode;
    setR(key, midiToNote(m));
  };

  return (
    <div className="space-y-4">
      <Group title="Contexto artístico">
        <div className="grid gap-3 sm:grid-cols-3">
          {binder(d, set, ro).text('style', 'Estilo musical avaliado')}
          {binder(d, set, ro).text('method', 'Metodologia / nomenclatura de referência do avaliador', { placeholder: 'Ex.: abordagem utilizada para nomear registros e ajustes' })}
          {binder(d, set, ro).text('goals', 'Objetivos do cantor')}
        </div>
        <p className="mt-2 text-[11px] text-muted">Recursos estilísticos não são classificados automaticamente como alteração. A terminologia segue a metodologia adotada pelo avaliador, sem equivalências fisiológicas universais.</p>
      </Group>

      <Group title="Extensão vocal e tessitura" subtitle="Notação científica (C4 = dó central)">
        <p className="mb-3 text-xs text-muted"><b>Extensão:</b> da nota mais grave à mais aguda que a pessoa consegue emitir, mesmo sem qualidade musical. <b>Tessitura confortável:</b> a faixa em que canta com conforto, boa qualidade e sem esforço.</p>
        <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <Field label="Nota mais grave"><NoteInput value={rg.lowest} onChange={(v) => setR('lowest', v)} a4={a4} readOnly={ro} /></Field>
          <Field label="Nota mais aguda"><NoteInput value={rg.highest} onChange={(v) => setR('highest', v)} a4={a4} readOnly={ro} /></Field>
          <Field label="Limite grave confortável"><NoteInput value={rg.comfLow} onChange={(v) => setR('comfLow', v)} a4={a4} readOnly={ro} /></Field>
          <Field label="Limite agudo confortável"><NoteInput value={rg.comfHigh} onChange={(v) => setR('comfHigh', v)} a4={a4} readOnly={ro} /></Field>
          <Field label="Primeira passagem"><NoteInput value={rg.passage1} onChange={(v) => setR('passage1', v)} a4={a4} readOnly={ro} /></Field>
          <Field label="Segunda passagem"><NoteInput value={rg.passage2} onChange={(v) => setR('passage2', v)} a4={a4} readOnly={ro} /></Field>
        </div>
        <div className="my-4 grid gap-3 rounded-xl bg-surface2 p-4 sm:grid-cols-4">
          <Stat label="Extensão total" v={total ? `${total.semitones} st` : '-'} sub={total ? `${fmtNum(total.octaves)} oitavas` : ''} />
          <Stat label="Frequências" v={total ? `${fmtNum(total.lowHz, 1)} a ${fmtNum(total.highHz, 1)} Hz` : '-'} />
          <Stat label="Tessitura confortável" v={comf ? `${comf.semitones} st` : '-'} sub={comf ? `${fmtNum(comf.lowHz, 1)} a ${fmtNum(comf.highHz, 1)} Hz` : ''} />
          <Stat label="Referência" v={`A4 = ${a4} Hz`} sub="Configurável" />
        </div>
        {(rg.highest && rg.lowest && !total) && <p className="mb-2 text-xs text-patho">A nota mais aguda deve ser superior à mais grave.</p>}
        <Piano marks={marks} onMark={onMark} a4={a4} readOnly={ro} compareMarks={pr ? { lowest: pr.lowest, highest: pr.highest } : undefined} />
        {prev && <p className="mt-1 text-[11px] text-muted">Linha cobre: extensão registrada em {fmtDate(prev.date)}.</p>}
        {(rg.passage1 || rg.passage2) && (
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {binder(rg, (v) => set({ range: v }), ro).chips('passageHow', 'Como passa pela região', ['Suave', 'Quebra audível', 'Mudança brusca de timbre', 'Aumento de esforço', 'Perda de intensidade', 'Evita a região'])}
            {binder(rg, (v) => set({ range: v }), ro).select('passageDir', 'Quando aparece', ['Subindo', 'Descendo', 'Ambas'])}
          </div>
        )}
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {binder(rg, (v) => set({ range: v }), ro).text('otherTransitions', 'Outras notas de quebra ou transição')}
          {binder(rg, (v) => set({ range: v }), ro).text('registers', 'Registros utilizados')}
          {binder(rg, (v) => set({ range: v }), ro).text('classification', 'Classificação vocal (quando pertinente)')}
          {binder(rg, (v) => set({ range: v }), ro).text('key', 'Tonalidade habitual')}
          {binder(rg, (v) => set({ range: v }), ro).text('repertoire', 'Repertório utilizado', { className: 'sm:col-span-2' })}
        </div>
      </Group>

      <Group title="Parâmetros gerais" defaultOpen={false}>
        <div className="mb-3 grid gap-3 md:grid-cols-2">
          <Field group label="Esforço percebido pelo avaliador durante o canto"><Choice ariaLabel="Esforço durante o canto" disabled={ro} value={params['Esforço durante o canto']} onChange={(v) => set({ params: { ...params, 'Esforço durante o canto': v } })} options={EFFORT} /></Field>
        </div>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] text-muted">NAv: não avaliado · NSA: não se aplica</span>
          <FillRest ro={ro} keys={PARAMS} filled={(k) => !!params[k]} label="Marcar o restante como Adequado" onFill={(ks) => set({ params: { ...params, ...Object.fromEntries(ks.map((k) => [k, 'Adequado'])) } })} />
        </div>
        <div className="grid gap-x-6 gap-y-2 md:grid-cols-2">
          {PARAMS.map((p) => (
            <div key={p} className="flex flex-wrap items-center justify-between gap-2 border-b border-line/60 pb-1.5">
              <span className="text-sm">{p}</span>
              <Choice compact ariaLabel={p} disabled={ro} value={params[p]} onChange={(v) => set({ params: { ...params, [p]: v } })} options={ADEQ} short={ADEQ_SHORT} />
            </div>
          ))}
        </div>
        <div className="mt-3">{binder(d, set, ro).text('notes', 'Observações', { area: true })}</div>
      </Group>

      <Group title="Recursos técnicos e estilísticos" defaultOpen={false}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="text-xs text-muted"><tr><th className="py-1 text-left">Recurso</th><th className="text-left">Presença</th><th className="text-left">Finalidade</th><th className="text-left">Qualidade funcional</th></tr></thead>
            <tbody>
              {[...RESOURCES, ...(res.__outro ? [res.__outro] : [])].map((r) => {
                const v = res[r] ?? {};
                const u = (x: any) => set({ resources: { ...res, [r]: { ...v, ...x } } });
                return (
                  <tr key={r} className="border-t border-line/60">
                    <td className="py-1.5 pr-2">{r}</td>
                    <td className="w-48 pr-2"><Choice compact ariaLabel={`Presença: ${r}`} disabled={ro} value={v.present} onChange={(x) => u({ present: x })} options={['Presente', 'Ausente', 'Não avaliado']} short={{ 'Não avaliado': 'NAv' }} /></td>
                    <td className="pr-2"><input disabled={ro || v.present !== 'Presente'} className="input py-1 text-xs" value={v.purpose ?? ''} onChange={(e) => u({ purpose: e.target.value })} /></td>
                    <td className="w-64">{v.present === 'Presente' ? <Choice compact ariaLabel={`Qualidade: ${r}`} disabled={ro} value={v.quality} onChange={(x) => u({ quality: x })} options={['Eficiente', 'Parcialmente eficiente', 'Com esforço', 'Não avaliado']} short={{ 'Parcialmente eficiente': 'Parcial', 'Não avaliado': 'NAv' }} /> : <span className="text-xs text-muted">-</span>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="mt-2 max-w-xs"><Input disabled={ro} placeholder="Outro recurso (nome)" value={res.__outro ?? ''} onChange={(e) => set({ resources: { ...res, __outro: e.target.value } })} /></div>
      </Group>

      <Group title="Tarefas práticas" defaultOpen={false}>
        <div className="space-y-2">
          {TASKS.map((t) => {
            const v = tasks[t] ?? {};
            const u = (x: any) => set({ tasks: { ...tasks, [t]: { ...v, ...x } } });
            return (
              <div key={t} className="grid items-center gap-2 border-b border-line/60 pb-2 md:grid-cols-[180px_110px_170px_1fr_auto]">
                <span className="text-sm">{t}</span>
                <Input disabled={ro} placeholder="Tonalidade" value={v.key ?? ''} onChange={(e) => u({ key: e.target.value })} />
                <Select disabled={ro} value={v.result ?? ''} onChange={(e) => u({ result: e.target.value })} placeholder="Resultado" options={ADEQ} />
                <Input disabled={ro} placeholder="Observações clínicas" value={v.notes ?? ''} onChange={(e) => u({ notes: e.target.value })} />
                <RecordButton patientId={patient.id} assessmentId={a.id} task={`Canto: ${t}`} category={t.includes('repertório') || t.includes('Performance') ? 'Repertório' : 'Vocalizes'} disabled={ro} />
              </div>
            );
          })}
        </div>
      </Group>
    </div>
  );
}

function Stat({ label, v, sub }: { label: string; v: string; sub?: string }) {
  return <div><div className="text-[11px] text-muted">{label}</div><div className="font-serif text-xl font-semibold">{v}</div>{sub && <div className="text-[11px] text-muted">{sub}</div>}</div>;
}
