import { useEffect, useRef, useState } from 'react';
import clsx from 'clsx';
import { Pause, Play, RotateCcw, Square, Timer } from 'lucide-react';
import { GRBASI_KEYS, GRBASI_LABEL, grbasiString, type GrbasiKey } from '@/domain/scoring';
import { midiToFreq, midiToNote, noteToMidi } from '@/domain/music';
import { Segmented } from '../ui';

export const GRADES = ['Ausência de alteração', 'Alteração discreta', 'Alteração moderada', 'Alteração intensa', 'Não avaliado', 'Não se aplica'];

export function GradeSelect({ value, onChange }: { value?: string; onChange: (v: string) => void }) {
  return (
    <select className={clsx('input py-1.5 text-xs', !value && 'text-muted', value?.startsWith('Não') && 'italic text-muted')} value={value ?? ''} onChange={(e) => onChange(e.target.value)}>
      <option value="">— sem registro —</option>
      {GRADES.map((g) => <option key={g}>{g}</option>)}
    </select>
  );
}

export function GrbasiInput({ values, onChange, readOnly }: { values: Partial<Record<GrbasiKey, any>>; onChange: (v: Partial<Record<GrbasiKey, any>>) => void; readOnly?: boolean }) {
  return (
    <div className="space-y-2">
      {GRBASI_KEYS.map((k) => (
        <div key={k} className="flex flex-wrap items-center gap-3">
          <div className="w-40 text-sm"><b className="font-serif text-lg text-gold">{k}</b> <span className="text-muted">{GRBASI_LABEL[k]}</span></div>
          <fieldset disabled={readOnly}>
            <Segmented ariaLabel={GRBASI_LABEL[k]} value={values[k]} onChange={(v) => onChange({ ...values, [k]: v })} options={[
              { value: 0, label: '0', title: 'Ausente' }, { value: 1, label: '1', title: 'Discreto' }, { value: 2, label: '2', title: 'Moderado' },
              { value: 3, label: '3', title: 'Intenso' }, { value: 'NA', label: 'N/A', title: 'Não avaliado', tone: 'muted' },
            ]} />
          </fieldset>
        </div>
      ))}
      <div className="mt-3 inline-flex items-center gap-2 rounded-lg bg-brand px-4 py-2 font-mono text-lg tracking-wider text-gold">{grbasiString(values)}</div>
      <div className="text-[11px] text-muted">0 ausente · 1 discreto · 2 moderado · 3 intenso · N/A não avaliado. Não há escore total somado.</div>
    </div>
  );
}

/** Escala visual analógica 0-100 com posicionamento preciso e entrada numérica. */
export function VAS({ value, onChange, label, readOnly }: { value?: number | null; onChange: (v: number | null) => void; label: string; readOnly?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const set = (clientX: number) => {
    const r = ref.current!.getBoundingClientRect();
    onChange(Math.round(Math.max(0, Math.min(100, ((clientX - r.left) / r.width) * 100))));
  };
  return (
    <div className="flex items-center gap-3">
      <div ref={ref} role="slider" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={value ?? undefined} tabIndex={readOnly ? -1 : 0}
        onKeyDown={(e) => { if (readOnly) return; if (e.key === 'ArrowRight') onChange(Math.min(100, (value ?? 0) + 1)); if (e.key === 'ArrowLeft') onChange(Math.max(0, (value ?? 0) - 1)); }}
        onPointerDown={(e) => { if (readOnly) return; e.currentTarget.setPointerCapture(e.pointerId); set(e.clientX); }}
        onPointerMove={(e) => { if (!readOnly && e.buttons) set(e.clientX); }}
        className={clsx('relative h-9 flex-1 touch-none select-none', !readOnly && 'cursor-pointer')}>
        <div className="absolute inset-x-0 top-1/2 h-[3px] -translate-y-1/2 rounded bg-line" />
        {[0, 25, 50, 75, 100].map((t) => <div key={t} className="absolute top-1/2 h-3 w-px -translate-y-1/2 bg-muted/50" style={{ left: `${t}%` }} />)}
        <div className="absolute -bottom-1 left-0 text-[9px] text-muted">0</div>
        <div className="absolute -bottom-1 right-0 text-[9px] text-muted">100</div>
        <div className="absolute -bottom-1 left-[25%] -translate-x-1/2 text-[9px] text-muted">LE</div>
        <div className="absolute -bottom-1 left-[50%] -translate-x-1/2 text-[9px] text-muted">MO</div>
        <div className="absolute -bottom-1 left-[85%] -translate-x-1/2 text-[9px] text-muted">IN</div>
        {value != null && <div className="absolute top-1/2 h-5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded bg-copper" style={{ left: `${value}%` }} />}
      </div>
      <input type="number" min={0} max={100} className="input w-20 text-center tabular-nums" value={value ?? ''} disabled={readOnly}
        onChange={(e) => onChange(e.target.value === '' ? null : Math.max(0, Math.min(100, Number(e.target.value))))} aria-label={`${label} (valor)`} />
    </div>
  );
}

export function Stopwatch({ onCapture }: { onCapture: (sec: number) => void }) {
  const [running, setRunning] = useState(false);
  const [ms, setMs] = useState(0);
  const start = useRef(0);
  const acc = useRef(0);
  const raf = useRef(0);
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  const tick = () => { setMs(acc.current + performance.now() - start.current); raf.current = requestAnimationFrame(tick); };
  const go = () => { start.current = performance.now(); setRunning(true); raf.current = requestAnimationFrame(tick); };
  const pause = () => { cancelAnimationFrame(raf.current); acc.current += performance.now() - start.current; setRunning(false); setMs(acc.current); };
  const reset = () => { cancelAnimationFrame(raf.current); acc.current = 0; setMs(0); setRunning(false); };
  const end = () => { if (running) pause(); const s = Math.round(acc.current / 100) / 10; if (s > 0) onCapture(s); reset(); };
  return (
    <div className="inline-flex items-center gap-1 rounded-xl border border-line bg-surface2 p-1">
      <Timer className="ml-1.5 h-4 w-4 text-gold" />
      <span className="w-16 text-center font-mono text-lg tabular-nums">{(ms / 1000).toFixed(1)}s</span>
      {!running ? <button className="btn-ghost p-1.5" onClick={go} aria-label="Iniciar"><Play className="h-4 w-4" /></button> : <button className="btn-ghost p-1.5" onClick={pause} aria-label="Pausar"><Pause className="h-4 w-4" /></button>}
      <button className="btn-ghost p-1.5" onClick={end} aria-label="Encerrar e registrar" title="Encerrar e registrar tentativa"><Square className="h-4 w-4" /></button>
      <button className="btn-ghost p-1.5" onClick={reset} aria-label="Reiniciar"><RotateCcw className="h-4 w-4" /></button>
    </div>
  );
}

export function NoteInput({ value, onChange, a4 = 440, placeholder, readOnly }: { value?: string; onChange: (v: string) => void; a4?: number; placeholder?: string; readOnly?: boolean }) {
  const midi = noteToMidi(value);
  const invalid = !!value && midi === null;
  return (
    <div>
      <input className={clsx('input font-mono', invalid && 'border-patho')} value={value ?? ''} placeholder={placeholder ?? 'Ex.: C4, F#3, Bb2, Dó4'} disabled={readOnly}
        onChange={(e) => onChange(e.target.value)} onBlur={() => { if (midi !== null) onChange(midiToNote(midi)); }} />
      <div className={clsx('mt-0.5 text-[11px]', invalid ? 'text-patho' : 'text-muted')}>
        {invalid ? 'Nota não reconhecida' : midi !== null ? `${midiToFreq(midi, a4).toFixed(2)} Hz · MIDI ${midi}` : ' '}
      </div>
    </div>
  );
}
