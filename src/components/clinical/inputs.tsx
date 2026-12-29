import { useEffect, useRef, useState } from 'react';
import clsx from 'clsx';
import { Pause, Play, RotateCcw, Square, Timer } from 'lucide-react';
import { GRBASI_KEYS, GRBASI_LABEL, grbasiString, type GrbasiKey } from '@/domain/scoring';
import { midiToFreq, midiToNote, noteToMidi } from '@/domain/music';
import { Choice, Segmented } from '../ui';

/** "Ausência de alteração" é o valor gravado desde a primeira versão; na tela aparece como SA. */
export const GRADES = ['Ausência de alteração', 'Alteração discreta', 'Alteração moderada', 'Alteração intensa', 'Não avaliado', 'Não se aplica'];

const GRADE_SHORT: Record<string, string> = {
  'Ausência de alteração': 'SA', 'Alteração discreta': 'Discreta', 'Alteração moderada': 'Moderada',
  'Alteração intensa': 'Intensa', 'Não avaliado': 'NAv', 'Não se aplica': 'NSA',
};

export const SIGLAS = 'SA: sem alteração, dentro dos padrões de normalidade · NAv: não avaliado · NSA: não se aplica';

/** Gradação em botões compactos; o valor gravado continua sendo o rótulo completo. */
export function GradeSelect({ value, onChange, disabled }: { value?: string; onChange: (v: string) => void; disabled?: boolean }) {
  return <Choice compact options={GRADES} short={GRADE_SHORT} value={value} onChange={onChange} disabled={disabled} ariaLabel="Achado" titles={{ 'Ausência de alteração': 'Sem alteração, dentro dos padrões de normalidade' }} />;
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
              { value: 3, label: '3', title: 'Intenso' }, { value: 'NA', label: 'NAv', title: 'Não avaliado', tone: 'muted' },
            ]} />
          </fieldset>
        </div>
      ))}
      <div className="mt-3 inline-flex items-center gap-2 rounded-lg bg-brand px-4 py-2 font-mono text-lg tracking-wider text-gold">{grbasiString(values)}</div>
      <div className="text-[11px] text-muted">0 ausente · 1 discreto · 2 moderado · 3 intenso · NAv não avaliado. Não há escore total somado.</div>
    </div>
  );
}

/** Escala visual analógica 0-100: clique ou arraste na linha, setas do teclado ou valor digitado. */
export function VAS({ value, onChange, label, readOnly }: { value?: number | null; onChange: (v: number | null) => void; label: string; readOnly?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const [drag, setDrag] = useState(false);
  const at = (clientX: number) => {
    const r = ref.current!.getBoundingClientRect();
    return Math.round(Math.max(0, Math.min(100, ((clientX - r.left) / r.width) * 100)));
  };
  const has = value != null;
  return (
    <div className="flex items-center gap-3">
      <div ref={ref} role="slider" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={value ?? undefined}
        aria-valuetext={has ? `${value} de 100` : 'sem marcação'} tabIndex={readOnly ? -1 : 0}
        onKeyDown={(e) => {
          if (readOnly) return;
          const step = e.shiftKey ? 10 : 1;
          if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { e.preventDefault(); onChange(Math.min(100, (value ?? 0) + step)); }
          if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { e.preventDefault(); onChange(Math.max(0, (value ?? 0) - step)); }
          if (e.key === 'Delete' || e.key === 'Backspace') onChange(null);
        }}
        onPointerDown={(e) => { if (readOnly) return; e.currentTarget.setPointerCapture(e.pointerId); setDrag(true); onChange(at(e.clientX)); }}
        onPointerMove={(e) => { if (readOnly) return; const x = at(e.clientX); setHover(x); if (e.buttons) onChange(x); }}
        onPointerUp={() => setDrag(false)}
        onPointerLeave={() => setHover(null)}
        className={clsx('group relative h-11 flex-1 touch-none select-none rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-gold/40', !readOnly && 'cursor-pointer')}>
        <div className="absolute inset-x-0 top-[18px] h-2 rounded-full bg-surface2 ring-1 ring-inset ring-line" />
        {has && <div className="absolute left-0 top-[18px] h-2 rounded-full bg-gradient-to-r from-gold/50 to-copper" style={{ width: `${value}%` }} />}
        {[0, 25, 50, 75, 100].map((t) => <div key={t} className="absolute top-[15px] h-3.5 w-px -translate-x-1/2 bg-muted/40" style={{ left: `${t}%` }} />)}
        <div className="pointer-events-none absolute inset-x-0 top-[30px] text-[9px] text-muted">
          <span className="absolute left-0">0</span>
          <span className="absolute left-[25%] -translate-x-1/2">LE</span>
          <span className="absolute left-[50%] -translate-x-1/2">MO</span>
          <span className="absolute left-[85%] -translate-x-1/2">IN</span>
          <span className="absolute right-0">100</span>
        </div>
        {!has && hover != null && !readOnly && (
          <div className="pointer-events-none absolute top-[14px] h-4 w-4 -translate-x-1/2 rounded-full border-2 border-copper/50 bg-surface" style={{ left: `${hover}%` }} />
        )}
        {!has && hover == null && !readOnly && (
          <div className="pointer-events-none absolute inset-x-0 -top-0.5 text-center text-[10px] text-muted opacity-0 transition group-hover:opacity-100 group-focus:opacity-100">Clique na linha para marcar</div>
        )}
        {has && (
          <>
            <div className={clsx('pointer-events-none absolute top-[12px] h-5 w-5 -translate-x-1/2 rounded-full border-2 border-white bg-copper shadow-md transition-transform dark:border-brand', drag && 'scale-110')} style={{ left: `${value}%` }} />
            <div className={clsx('pointer-events-none absolute -top-2 -translate-x-1/2 rounded bg-brand px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-white transition-opacity dark:bg-gold dark:text-brand', drag || hover != null ? 'opacity-100' : 'opacity-0 group-focus:opacity-100')} style={{ left: `${value}%` }}>{value}</div>
          </>
        )}
      </div>
      <input type="number" min={0} max={100} className="input w-16 px-2 text-center tabular-nums" value={value ?? ''} disabled={readOnly} placeholder="-"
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
