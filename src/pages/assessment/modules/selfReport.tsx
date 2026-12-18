import { useState } from 'react';
import { Link } from 'react-router-dom';
import clsx from 'clsx';
import { ChevronLeft, ChevronRight, ExternalLink, Plus, Send, Trash2 } from 'lucide-react';
import { PROTOCOL_BY_ID, SELF_REPORT_PROTOCOLS, EDTV_ITEMS, KIND_LABEL } from '@/domain/protocols';
import { computeInstrument, type InstrumentEntry } from '@/domain/scoring';
import { uid, todayISO, fmtNum } from '@/lib/format';
import { Badge, Field, Input, Notice, NumberInput, Segmented, Select, TextArea, useConfirm } from '@/components/ui';
import type { ModProps } from './common';

const MOMENTS = ['Antes do ensaio', 'Depois do ensaio', 'Antes da apresentação', 'Depois da apresentação', 'Antes do aquecimento vocal', 'Depois do aquecimento vocal', 'Antes da intervenção terapêutica', 'Depois da intervenção terapêutica'];

export function Autoavaliacao({ d, set, ro }: ModProps) {
  const entries: InstrumentEntry[] = d.entries ?? [];
  const [pick, setPick] = useState('');
  const confirm = useConfirm();
  const upd = (e: InstrumentEntry) => set({ entries: entries.map((x) => (x.id === e.id ? e : x)) });

  function add() {
    const m = PROTOCOL_BY_ID[pick];
    if (!m) return;
    const mode = m.scoring === 'manual' || !m.itemCount ? 'manual' : 'itens';
    set({ entries: [...entries, { id: uid(), protocolId: m.id, mode, date: todayISO(), version: m.language, responses: [], manualDomains: {}, applicationMode: 'consulta' }] });
    setPick('');
  }

  return (
    <div className="space-y-4">
      <Notice>
        O texto das questões não é reproduzido pela aplicação. Aplique a ficha oficial do instrumento e registre a resposta de cada item pelo número, ou registre apenas os escores finais. Itens sem resposta nunca são contados como zero.
      </Notice>
      {!ro && (
        <div className="card flex flex-wrap items-end gap-2 p-4">
          <Field label="Adicionar instrumento" className="min-w-[260px] flex-1">
            <Select value={pick} onChange={(e) => setPick(e.target.value)} placeholder="Selecione o instrumento" options={SELF_REPORT_PROTOCOLS.map((p) => ({ value: p.id, label: `${p.acronym} · ${p.name}${p.kind === 'pendente_investigacao' ? ' (pendente)' : ''}` }))} />
          </Field>
          <button className="btn-primary" disabled={!pick} onClick={add}><Plus className="h-4 w-4" />Adicionar</button>
          <button className="btn-outline" disabled title="Portal do paciente pendente: requer servidor configurado"><Send className="h-4 w-4" />Enviar link ao paciente</button>
        </div>
      )}
      {entries.length === 0 && <p className="text-sm text-muted">Nenhum instrumento aplicado nesta avaliação.</p>}
      {entries.map((e) => <EntryCard key={e.id} e={e} ro={ro} onChange={upd} onRemove={async () => { if (await confirm({ title: 'Remover instrumento', text: 'Remover este instrumento e suas respostas desta avaliação?', danger: true, confirm: 'Remover' })) set({ entries: entries.filter((x) => x.id !== e.id) }); }} />)}
    </div>
  );
}

function EntryCard({ e, ro, onChange, onRemove }: { e: InstrumentEntry; ro: boolean; onChange: (e: InstrumentEntry) => void; onRemove: () => void }) {
  const m = PROTOCOL_BY_ID[e.protocolId];
  const r = computeInstrument(e, m);
  const [oneByOne, setOneByOne] = useState(false);
  const [idx, setIdx] = useState(0);
  if (!m) return null;
  const n = m.itemCount ?? 0;
  const values = Array.from({ length: (m.itemMax ?? 4) - (m.itemMin ?? 0) + 1 }, (_, i) => (m.itemMin ?? 0) + i);
  const resp = e.responses ?? [];
  const setItem = (i: number, v: number | null) => { const arr = [...resp]; while (arr.length < n) arr.push(null as any); arr[i] = v as any; onChange({ ...e, responses: arr }); };
  const progress = m.scoring === 'edtv' ? r.answered / 16 : n ? r.answered / n : 0;

  return (
    <section className="card overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4">
        <div>
          <div className="flex flex-wrap items-center gap-2"><span className="font-serif text-xl font-semibold">{m.acronym}</span><span className="text-sm text-muted">{m.name}</span></div>
          <div className="mt-1 flex flex-wrap gap-1.5">
            <Badge tone={m.kind === 'validado' ? 'healthy' : 'pending'}>{KIND_LABEL[m.kind]}</Badge>
            <Badge>{m.direction === 'maior_pior' ? 'Maior escore = maior impacto' : m.direction === 'maior_melhor' ? 'Maior escore = melhor condição' : 'Direção: ver manual'}</Badge>
            <Link to={`/protocolos/${m.id}`} target="_blank" className="chip border-line text-muted hover:text-ink"><ExternalLink className="h-3 w-3" />Ficha técnica</Link>
          </div>
        </div>
        {!ro && <button className="btn-ghost p-1.5 text-patho" onClick={onRemove} aria-label="Remover"><Trash2 className="h-4 w-4" /></button>}
      </div>
      <div className="space-y-4 px-5 py-4">
        <div className="grid gap-3 sm:grid-cols-4">
          <Field label="Data"><Input type="date" disabled={ro} value={e.date ?? ''} onChange={(x) => onChange({ ...e, date: x.target.value })} /></Field>
          <Field label="Versão utilizada"><Input disabled={ro} value={e.version ?? ''} onChange={(x) => onChange({ ...e, version: x.target.value })} /></Field>
          <Field label="Momento (opcional)"><Select disabled={ro} value={e.moment ?? ''} onChange={(x) => onChange({ ...e, moment: x.target.value })} placeholder="—" options={MOMENTS} /></Field>
          <Field label="Aplicação"><Select disabled={ro} value={e.applicationMode ?? 'consulta'} onChange={(x) => onChange({ ...e, applicationMode: x.target.value as any })} options={[{ value: 'consulta', label: 'Durante a consulta' }, { value: 'link', label: 'Preenchido pelo paciente' }]} /></Field>
        </div>
        {m.scoring !== 'manual' && m.itemCount && m.scoring !== 'edtv' && (
          <Segmented size="sm" value={e.mode} onChange={(v) => !ro && onChange({ ...e, mode: v })} options={[{ value: 'itens', label: 'Respostas por item' }, { value: 'manual', label: 'Somente escores finais' }]} />
        )}

        {m.scoring === 'edtv' ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="text-xs text-muted"><tr><th className="py-1 text-left">Sensação</th><th className="text-left">Frequência (0-6)</th><th className="text-left">Intensidade (0-6)</th></tr></thead>
              <tbody>
                {EDTV_ITEMS.map((label, i) => (
                  <tr key={label} className="border-t border-line/60">
                    <td className="py-1.5 pr-3">{i + 1}. {label}</td>
                    {(['edtvFreq', 'edtvInt'] as const).map((k) => (
                      <td key={k} className="pr-3">
                        <fieldset disabled={ro}><Segmented size="sm" value={(e[k] ?? [])[i]} onChange={(v) => { const arr = [...(e[k] ?? Array(8).fill(null))]; arr[i] = v; onChange({ ...e, [k]: arr }); }} options={[0, 1, 2, 3, 4, 5, 6].map((v) => ({ value: v, label: String(v) }))} /></fieldset>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-1 text-[11px] text-muted">Rótulos das sensações conforme briefing; conferir a terminologia da versão oficial.</p>
          </div>
        ) : e.mode === 'itens' && n ? (
          <div>
            <div className="mb-2 flex items-center justify-between text-xs text-muted">
              <span>{m.responseScale}</span>
              <button className="text-gold hover:underline" onClick={() => setOneByOne((o) => !o)}>{oneByOne ? 'Ver todos os itens' : 'Uma questão por vez'}</button>
            </div>
            {oneByOne ? (
              <div className="flex flex-col items-center gap-4 rounded-xl bg-surface2 py-6">
                <div className="text-sm text-muted">Item {idx + 1} de {n}</div>
                <fieldset disabled={ro} className="flex gap-2">
                  {values.map((v) => (
                    <button key={v} onClick={() => { setItem(idx, v); if (idx < n - 1) setIdx(idx + 1); }}
                      className={clsx('h-14 w-14 rounded-xl border text-lg font-semibold', resp[idx] === v ? 'border-brand bg-brand text-white dark:bg-gold dark:text-brand' : 'border-line bg-surface hover:border-gold')}>{v}</button>
                  ))}
                </fieldset>
                <div className="flex gap-2"><button className="btn-outline" disabled={idx === 0} onClick={() => setIdx(idx - 1)}><ChevronLeft className="h-4 w-4" /></button><button className="btn-outline" disabled={idx >= n - 1} onClick={() => setIdx(idx + 1)}><ChevronRight className="h-4 w-4" /></button></div>
              </div>
            ) : (
              <div className="grid gap-x-6 gap-y-1.5 sm:grid-cols-2 xl:grid-cols-3">
                {Array.from({ length: n }, (_, i) => (
                  <div key={i} className={clsx('flex items-center justify-between gap-2 rounded-lg px-2 py-1', resp[i] == null && r.answered > 0 && 'bg-pending/10')}>
                    <span className="w-14 text-xs text-muted">Item {i + 1}</span>
                    <fieldset disabled={ro}><Segmented size="sm" value={resp[i]} onChange={(v) => setItem(i, resp[i] === v ? null : v)} options={values.map((v) => ({ value: v, label: String(v) }))} /></fieldset>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-4">
            <Field label={`Escore total${m.range ? ` (${m.range[0]}-${m.range[1]})` : ''}`}><NumberInput value={e.manualTotal} onChange={(v) => !ro && onChange({ ...e, manualTotal: v })} /></Field>
            {(m.domains ?? []).map((dm) => (
              <Field key={dm.key} label={`${dm.label}${dm.range ? ` (${dm.range[0]}-${dm.range[1]})` : ''}`}><NumberInput value={e.manualDomains?.[dm.key]} onChange={(v) => !ro && onChange({ ...e, manualDomains: { ...(e.manualDomains ?? {}), [dm.key]: v } })} /></Field>
            ))}
          </div>
        )}
        {e.mode === 'itens' && m.domains?.some((dm) => !dm.items) && m.scoring !== 'edtv' && (
          <div className="grid gap-3 sm:grid-cols-4">
            {m.domains.filter((dm) => !dm.items).map((dm) => (
              <Field key={dm.key} label={`${dm.label} (conforme ficha oficial)`}><NumberInput value={e.manualDomains?.[dm.key]} onChange={(v) => !ro && onChange({ ...e, manualDomains: { ...(e.manualDomains ?? {}), [dm.key]: v } })} /></Field>
            ))}
          </div>
        )}

        <div className="rounded-xl bg-surface2 p-4">
          <div className="mb-2 h-1.5 overflow-hidden rounded bg-line"><div className="h-full bg-gold transition-all" style={{ width: `${Math.round(progress * 100)}%` }} /></div>
          <div className="flex flex-wrap items-end gap-6">
            {m.scoring === 'edtv' ? (<>
              <Score label="Frequência" v={r.frequency} />
              <Score label="Intensidade" v={r.intensity} />
            </>) : (<>
              <Score label="Escore total" v={r.total} />
              {(m.domains ?? []).map((dm) => <Score key={dm.key} label={dm.label} v={r.domains[dm.key]} small />)}
            </>)}
            {r.missing > 0 && e.mode === 'itens' && <span className="text-xs font-medium text-pending">{r.missing} item(ns) sem resposta: escore não calculado</span>}
          </div>
          {r.errors.map((er) => <div key={er} className="mt-1 text-xs text-patho">{er}</div>)}
          {m.scoringNote && <p className="mt-2 text-[11px] text-muted">{m.scoringNote}</p>}
          {m.cutoff && <p className="mt-1 text-[11px] text-muted">Referência: {m.cutoff.value} pontos. {m.cutoff.note} O ponto de corte não classifica o paciente.</p>}
        </div>
        <Field label="Observações"><TextArea disabled={ro} value={e.notes ?? ''} onChange={(x) => onChange({ ...e, notes: x.target.value })} className="min-h-[50px]" /></Field>
      </div>
    </section>
  );
}

function Score({ label, v, small }: { label: string; v: number | null | undefined; small?: boolean }) {
  return <div><div className="text-[11px] text-muted">{label}</div><div className={clsx('font-serif font-semibold tabular-nums', small ? 'text-lg' : 'text-3xl')}>{fmtNum(v ?? null)}</div></div>;
}
