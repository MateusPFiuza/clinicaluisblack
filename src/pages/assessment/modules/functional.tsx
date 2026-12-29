import { attemptsStats, szRatio } from '@/domain/scoring';
import { fmtNum } from '@/lib/format';
import { Stopwatch, GradeSelect, SIGLAS } from '@/components/clinical/inputs';
import { ChipSelect, Choice, Field, Input, NumberInput, Segmented, Select } from '@/components/ui';
import { useState } from 'react';
import { binder, FillRest, Group, RecordButton, type ModProps } from './common';

const TASKS = [['a', 'Vogal /a/'], ['i', 'Vogal /i/'], ['u', 'Vogal /u/'], ['s', 'Fonema /s/'], ['z', 'Fonema /z/']] as const;

export function Respiratoria({ a, patient, d, set, ro }: ModProps) {
  const b = binder(d, set, ro);
  const tmf = d.tmf ?? {};
  const [target, setTarget] = useState<string>('a');
  const [attempts, setAttempts] = useState<number>(Math.max(3, ...TASKS.map(([k]) => (tmf[k] ?? []).length)));
  const setAt = (k: string, i: number, v: number | null) => { const arr = [...(tmf[k] ?? [])]; arr[i] = v; set({ tmf: { ...tmf, [k]: arr } }); };
  const capture = (sec: number) => {
    const arr = [...(tmf[target] ?? [])];
    let i = arr.findIndex((x) => x == null || x === '');
    if (i < 0) i = arr.length;
    if (i >= attempts) setAttempts(i + 1);
    arr[i] = sec;
    set({ tmf: { ...tmf, [target]: arr } });
  };
  const sz = szRatio(tmf.s ?? [], tmf.z ?? [], d.szMethod ?? 'maior');
  const ins = d.instrumental ?? {};
  return (
    <div className="space-y-4">
      <Group title="Padrão respiratório">
        <div className="grid gap-x-6 gap-y-3 md:grid-cols-2">
          {b.select('tipo', 'Tipo respiratório', ['Costodiafragmático', 'Médio/misto', 'Superior/clavicular', 'Inferior/abdominal', 'Não avaliado'])}
          {b.select('modo', 'Modo respiratório', ['Nasal', 'Oral', 'Oronasal', 'Não avaliado'])}
          {b.select('cpfa', 'Coordenação pneumofonoarticulatória', ['Adequada', 'Alterada discretamente', 'Alterada moderadamente', 'Alterada intensamente', 'Não avaliado'])}
          {b.select('padraoFala', 'Padrão durante a fala', ['Adequado', 'Uso de ar de reserva', 'Pausas inadequadas', 'Incoordenado', 'Não avaliado'])}
          {b.chips('padraoCanto', 'Padrão durante o canto (um ou mais)', ['Adequado', 'Inspiração ruidosa', 'Elevação de ombros', 'Uso de ar de reserva', 'Quebra a frase para respirar', 'Prende o ar antes de emitir', 'Solta ar demais no início', 'Incoordenado', 'Não avaliado', 'Não se aplica'])}
          {b.select('acessoria', 'Recrutamento de musculatura acessória', ['Ausente', 'Discreto', 'Moderado', 'Intenso', 'Não avaliado'])}
          {b.select('controleExp', 'Controle expiratório', ['Adequado', 'Reduzido', 'Não avaliado'])}
          {b.select('sustentacao', 'Sustentação fonatória', ['Adequada', 'Reduzida', 'Instável', 'Não avaliado'])}
          {b.text('notes', 'Observações clínicas', { area: true })}
        </div>
      </Group>
      <Group title="Tempo máximo de fonação (s)">
        {!ro && (
          <div className="mb-4 flex flex-wrap items-center gap-3 rounded-xl bg-surface2 p-3">
            <span className="text-sm">Cronômetro para</span>
            <Segmented size="sm" value={target} onChange={setTarget} options={TASKS.map(([k]) => ({ value: k, label: `/${k}/` }))} />
            <Stopwatch onCapture={capture} />
            <span className="text-xs text-muted">Encerrar registra a próxima tentativa vazia.</span>
          </div>
        )}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <thead className="text-xs text-muted"><tr><th className="py-1 text-left">Tarefa</th>{Array.from({ length: attempts }, (_, i) => <th key={i} className="text-left">Tentativa {i + 1}</th>)}<th className="text-left">Média</th><th className="text-left">Maior</th><th /></tr></thead>
            <tbody>
              {TASKS.map(([k, l]) => {
                const st = attemptsStats(tmf[k] ?? []);
                return (
                  <tr key={k} className="border-t border-line/60">
                    <td className="py-1.5 pr-2">{l}</td>
                    {Array.from({ length: attempts }, (_, i) => <td key={i} className="pr-2"><NumberInput value={tmf[k]?.[i]} onChange={(v) => !ro && setAt(k, i, v)} min={0} step={0.1} className="py-1" /></td>)}
                    <td className="font-medium tabular-nums">{fmtNum(st.mean, 1)}</td>
                    <td className="font-medium tabular-nums">{fmtNum(st.max, 1)}</td>
                    <td><RecordButton patientId={patient.id} assessmentId={a.id} task={`TMF ${l}`} category="Vogais sustentadas" disabled={ro} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {!ro && <button className="btn-ghost mt-2 text-xs" onClick={() => setAttempts((n) => n + 1)}>+ Adicionar coluna de tentativa</button>}
        <div className="mt-4 flex flex-wrap items-center gap-4 rounded-xl bg-surface2 p-3">
          <div><div className="text-[11px] text-muted">Relação s/z</div><div className="font-serif text-2xl font-semibold">{fmtNum(sz)}</div></div>
          <Field label="Método"><Select disabled={ro} value={d.szMethod ?? 'maior'} onChange={(e) => set({ szMethod: e.target.value })} options={[{ value: 'maior', label: 'Maior valor de /s/ ÷ maior valor de /z/' }, { value: 'media', label: 'Média de /s/ ÷ média de /z/' }]} /></Field>
          <p className="max-w-md text-[11px] text-muted">Valores em segundos. Não são exibidos valores de referência universais: a interpretação depende da metodologia, da população e das características individuais.</p>
        </div>
      </Group>
      <Group title="Medidas instrumentais complementares" defaultOpen={false}>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {binder(ins, (v) => set({ instrumental: v }), ro).text('fluxo', 'Fluxo aéreo fonatório (mL/s)')}
          {binder(ins, (v) => set({ instrumental: v }), ro).text('pressao', 'Pressão subglótica estimada (cmH₂O)')}
          {binder(ins, (v) => set({ instrumental: v }), ro).text('outras', 'Outras medidas aerodinâmicas')}
          {binder(ins, (v) => set({ instrumental: v }), ro).text('equipamento', 'Equipamento utilizado')}
          {binder(ins, (v) => set({ instrumental: v }), ro).text('condicoes', 'Condições de mensuração', { area: true, className: 'sm:col-span-2' })}
        </div>
      </Group>
    </div>
  );
}

const MSK: [string, boolean][] = [
  ['Postura corporal', false], ['Alinhamento cervical', false], ['Mobilidade cervical', false], ['Mobilidade mandibular', false], ['Abertura oral', false],
  ['Articulação temporomandibular', true], ['Mobilidade de língua', false], ['Mobilidade de lábios', false], ['Musculatura supra-hióidea', true], ['Musculatura infra-hióidea', true],
  ['Esternocleidomastóideo', true], ['Trapézio', true], ['Musculatura mastigatória', true], ['Mobilidade laríngea', false], ['Posição laríngea observada', false],
  ['Sensibilidade à palpação', true], ['Presença de dor', true], ['Tensão muscular', true], ['Mobilidade torácica', false], ['Recrutamento muscular acessório', false],
];

export function Musculoesqueletica({ d, set, ro }: ModProps) {
  const items = d.items ?? {};
  const upd = (k: string, v: any) => set({ items: { ...items, [k]: { ...(items[k] ?? {}), ...v } } });
  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-gold/40 bg-gold/5 px-4 py-2 text-xs">Avaliação clínica complementar institucional do PIAV-LB. Não constitui instrumento psicométrico validado.</div>
      <Group title="Estruturas e funções" subtitle={SIGLAS}>
        <div className="mb-2 flex justify-end">
          <FillRest ro={ro} label="Marcar o restante como SA" keys={MSK.map(([k]) => k)} filled={(k) => !!items[k]?.grade}
            onFill={(ks) => set({ items: { ...items, ...Object.fromEntries(ks.map((k) => [k, { ...(items[k] ?? {}), grade: 'Ausência de alteração' }])) } })} />
        </div>
        <div className="divide-y divide-line/60">
          {MSK.map(([k, lat]) => {
            const it = items[k] ?? {};
            const altered = !!it.grade && !['Ausência de alteração', 'Não avaliado', 'Não se aplica'].includes(it.grade);
            return (
              <div key={k} className="grid gap-2 py-2.5 lg:grid-cols-[150px_minmax(0,1fr)] xl:grid-cols-[150px_minmax(0,1fr)_150px] lg:items-center">
                <div className="text-sm font-medium">{k}</div>
                <div className="space-y-1.5">
                  <GradeSelect value={it.grade} onChange={(v) => upd(k, { grade: v })} disabled={ro} />
                  {lat && altered && (
                    <Choice compact ariaLabel={`Lateralidade: ${k}`} disabled={ro} value={it.side} onChange={(v) => upd(k, { side: v })}
                      options={['Bilateral', 'Direita', 'Esquerda', 'Bilateral, maior à direita', 'Bilateral, maior à esquerda']}
                      short={{ 'Bilateral, maior à direita': 'Bilateral > D', 'Bilateral, maior à esquerda': 'Bilateral > E' }} />
                  )}
                </div>
                <input disabled={ro} className="input py-1.5 text-xs lg:col-start-2 xl:col-start-auto" placeholder="Observação" value={it.notes ?? ''} onChange={(e) => upd(k, { notes: e.target.value })} aria-label={`Observação: ${k}`} />
              </div>
            );
          })}
        </div>
        <p className="mt-2 text-[11px] text-muted">A lateralidade aparece quando o achado indica alteração. Clique de novo numa opção para desmarcar.</p>
      </Group>
      <Group title="Observações detalhadas">
        {binder(d, set, ro).text('notes', 'Observações', { area: true })}
        <p className="mt-2 text-[11px] text-muted">Mapa anatômico interativo: pendente para versão futura. Registre as regiões nas observações.</p>
      </Group>
    </div>
  );
}

const SPOKEN: [string, string[]][] = [
  ['Qualidade vocal', ['Adaptada', 'Rouca', 'Áspera', 'Soprosa', 'Tensa', 'Astênica', 'Instável', 'Crepitante', 'Não avaliado']],
  ['Ataque vocal', ['Suave', 'Brusco', 'Soproso', 'Variável', 'Não avaliado']],
  ['Ressonância', ['Equilibrada', 'Laringofaríngea', 'Hipernasal', 'Hiponasal', 'Oral', 'Não avaliado']],
  ['Pitch', ['Adequado', 'Agravado', 'Agudizado', 'Variável', 'Não avaliado']],
  ['Loudness', ['Adequada', 'Reduzida', 'Aumentada', 'Variável', 'Não avaliado']],
  ['Articulação', ['Precisa', 'Imprecisa', 'Travada', 'Exagerada', 'Não avaliado']],
  ['Velocidade de fala', ['Adequada', 'Acelerada', 'Lentificada', 'Irregular', 'Não avaliada']],
  ['Fluência observada', ['Fluente', 'Com disfluências', 'Não avaliada']],
  ['Modulação vocal', ['Adequada', 'Reduzida (monótona)', 'Excessiva', 'Repetitiva', 'Não avaliado']],
  ['Expressividade', ['Adequada', 'Reduzida', 'Não avaliado']],
  ['Projeção vocal', ['Adequada', 'Reduzida', 'Com esforço', 'Não avaliado']],
  ['Estabilidade', ['Estável', 'Instável', 'Não avaliado']],
  ['Sustentação', ['Adequada', 'Reduzida', 'Não avaliado']],
  ['Esforço fonatório', ['Ausente', 'Discreto', 'Moderado', 'Intenso', 'Não avaliado']],
  ['Resistência vocal', ['Adequada', 'Reduzida', 'Não avaliado']],
  ['Tensão cervical', ['Ausente', 'Discreta', 'Moderada', 'Intensa', 'Não avaliado']],
  ['Inteligibilidade', ['Adequada', 'Reduzida', 'Não avaliado']],
  ['Adequação comunicativa à demanda', ['Adequada', 'Parcialmente adequada', 'Inadequada', 'Não avaliado']],
];
const SAMPLES = ['Fala espontânea', 'Leitura de texto', 'Contagem de números', 'Vogais sustentadas', 'Fala projetada', 'Simulação de demanda profissional'];

export function VozFalada({ a, patient, d, set, ro }: ModProps) {
  const params = d.params ?? {};
  const samples = d.samples ?? {};
  return (
    <div className="space-y-4">
      <Group title="Parâmetros" subtitle="Seleção múltipla quando necessário">
        <div className="grid gap-4 md:grid-cols-2">
          {SPOKEN.map(([k, opts]) => (
            <div key={k}>
              <div className="label">{k}</div>
              <fieldset disabled={ro}><ChipSelect options={opts} value={params[k]} onChange={(v) => set({ params: { ...params, [k]: v } })} /></fieldset>
            </div>
          ))}
        </div>
        <div className="mt-4">{binder(d, set, ro).text('notes', 'Observações clínicas', { area: true })}</div>
      </Group>
      <Group title="Amostras">
        <div className="space-y-2">
          {SAMPLES.map((s) => (
            <div key={s} className="grid items-center gap-2 border-b border-line/60 pb-2 md:grid-cols-[200px_1fr_auto]">
              <span className="text-sm">{s}</span>
              <Input disabled={ro} placeholder="Observações da amostra" value={samples[s]?.notes ?? ''} onChange={(e) => set({ samples: { ...samples, [s]: { ...(samples[s] ?? {}), notes: e.target.value } } })} />
              <RecordButton patientId={patient.id} assessmentId={a.id} task={`Voz falada: ${s}`} category={s === 'Vogais sustentadas' ? 'Vogais sustentadas' : s === 'Leitura de texto' ? 'Leitura' : 'Fala espontânea'} disabled={ro} />
            </div>
          ))}
        </div>
      </Group>
    </div>
  );
}
