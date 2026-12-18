import { useEffect, useMemo, useRef, useState } from 'react';
import clsx from 'clsx';
import { ChevronLeft, ChevronRight, Volume2 } from 'lucide-react';
import { isBlack, midiToFreq, midiToNote } from '@/domain/music';

export type PianoMode = 'tocar' | 'lowest' | 'highest' | 'comfLow' | 'comfHigh' | 'passage1' | 'passage2';
export interface PianoMarks { lowest?: number | null; highest?: number | null; comfLow?: number | null; comfHigh?: number | null; p1?: number | null; p2?: number | null }

let ctx: AudioContext | null = null;
function playTone(midi: number, a4: number, volume: number) {
  ctx ??= new AudioContext();
  const f = midiToFreq(midi, a4);
  const t = ctx.currentTime;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.35 * volume, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0008, t + 1.6);
  g.connect(ctx.destination);
  [1, 2, 3].forEach((h, i) => {
    const o = ctx!.createOscillator();
    o.type = i === 0 ? 'triangle' : 'sine';
    o.frequency.value = f * h;
    const hg = ctx!.createGain(); hg.gain.value = [1, 0.3, 0.12][i];
    o.connect(hg).connect(g);
    o.start(t); o.stop(t + 1.7);
  });
}

/** Teclado de piano virtual. Notação científica: C4 = dó central. */
export function Piano({ marks, onMark, a4 = 440, compareMarks, readOnly }: { marks: PianoMarks; onMark?: (mode: PianoMode, midi: number) => void; a4?: number; compareMarks?: PianoMarks; readOnly?: boolean }) {
  const [start, setStart] = useState(36); // C2
  const [octaves, setOctaves] = useState(3);
  const [mode, setMode] = useState<PianoMode>('tocar');
  const [vol, setVol] = useState(0.7);
  const [last, setLast] = useState<number | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const r = () => setOctaves(window.innerWidth < 640 ? 2 : window.innerWidth < 1100 ? 3 : 4);
    r(); window.addEventListener('resize', r); return () => window.removeEventListener('resize', r);
  }, []);
  const keys = useMemo(() => Array.from({ length: octaves * 12 + 1 }, (_, i) => start + i), [start, octaves]);
  const whites = keys.filter((k) => !isBlack(k));
  const inRange = (m: number, lo?: number | null, hi?: number | null) => lo != null && hi != null && m >= lo && m <= hi;

  const press = (m: number) => {
    playTone(m, a4, vol);
    setLast(m);
    if (mode !== 'tocar' && onMark && !readOnly) onMark(mode, m);
  };

  const modes: { v: PianoMode; l: string }[] = [
    { v: 'tocar', l: 'Tocar' }, { v: 'lowest', l: 'Nota mais grave' }, { v: 'highest', l: 'Nota mais aguda' },
    { v: 'comfLow', l: 'Limite grave confortável' }, { v: 'comfHigh', l: 'Limite agudo confortável' }, { v: 'passage1', l: '1ª passagem' }, { v: 'passage2', l: '2ª passagem' },
  ];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap gap-1">
          {modes.filter((x) => !readOnly || x.v === 'tocar').map((x) => (
            <button key={x.v} onClick={() => setMode(x.v)} className={clsx('rounded-full border px-2.5 py-1 text-xs', mode === x.v ? 'border-brand bg-brand text-white dark:border-gold dark:bg-gold dark:text-brand' : 'border-line hover:border-gold/60')}>{x.l}</button>
          ))}
        </div>
        <div className="ml-auto flex items-center gap-2">
          <Volume2 className="h-4 w-4 text-muted" /><input type="range" min={0} max={1} step={0.05} value={vol} onChange={(e) => setVol(Number(e.target.value))} className="w-20 accent-[rgb(var(--gold))]" aria-label="Volume" />
          <button className="btn-outline p-1.5" onClick={() => setStart((s) => Math.max(12, s - 12))} aria-label="Oitava abaixo"><ChevronLeft className="h-4 w-4" /></button>
          <span className="w-20 text-center text-xs text-muted">{midiToNote(start)} a {midiToNote(start + octaves * 12)}</span>
          <button className="btn-outline p-1.5" onClick={() => setStart((s) => Math.min(96 - octaves * 12, s + 12))} aria-label="Oitava acima"><ChevronRight className="h-4 w-4" /></button>
        </div>
      </div>
      <div ref={ref} className="relative h-40 select-none overflow-hidden rounded-xl border border-line bg-brand p-1">
        <div className="relative flex h-full">
          {whites.map((m) => {
            const total = inRange(m, marks.lowest, marks.highest);
            const comf = inRange(m, marks.comfLow, marks.comfHigh);
            const cmp = compareMarks && inRange(m, compareMarks.lowest, compareMarks.highest);
            const pass = m === marks.p1 || m === marks.p2;
            return (
              <button key={m} onPointerDown={() => press(m)} aria-label={midiToNote(m)}
                className={clsx('relative mx-px flex flex-1 flex-col justify-end rounded-b-md border border-black/10 pb-1 text-[9px] transition active:translate-y-px',
                  comf ? 'bg-healthy/60' : total ? 'bg-gold/50' : 'bg-white', last === m && 'ring-2 ring-copper ring-inset')}>
                {cmp && <span className="absolute inset-x-1 top-1 h-1 rounded bg-copper" title="Extensão da avaliação comparada" />}
                {pass && <span className="absolute inset-x-0 top-6 mx-auto h-2.5 w-2.5 rounded-full bg-patho" title="Passagem" />}
                <span className={clsx('text-center', m % 12 === 0 ? 'font-semibold text-brand' : 'text-black/30')}>{m % 12 === 0 ? midiToNote(m) : ''}</span>
              </button>
            );
          })}
          {keys.filter(isBlack).map((m) => {
            const wi = whites.filter((w) => w < m).length;
            const total = inRange(m, marks.lowest, marks.highest);
            const comf = inRange(m, marks.comfLow, marks.comfHigh);
            const pass = m === marks.p1 || m === marks.p2;
            return (
              <button key={m} onPointerDown={() => press(m)} aria-label={midiToNote(m)}
                className={clsx('absolute top-0 z-10 h-[60%] rounded-b-md border border-black/40 transition active:translate-y-px', comf ? 'bg-healthy' : total ? 'bg-gold' : 'bg-neutral-900', last === m && 'ring-2 ring-copper')}
                style={{ left: `calc(${(wi / whites.length) * 100}% - ${(0.32 / whites.length) * 100}%)`, width: `${(0.64 / whites.length) * 100}%` }}>
                {pass && <span className="absolute inset-x-0 bottom-2 mx-auto block h-2 w-2 rounded-full bg-patho" />}
              </button>
            );
          })}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-4 text-[11px] text-muted">
        <span className="flex items-center gap-1"><span className="h-3 w-3 rounded bg-gold/60" />Extensão vocal total</span>
        <span className="flex items-center gap-1"><span className="h-3 w-3 rounded bg-healthy/70" />Tessitura confortável</span>
        <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-patho" />Regiões de passagem</span>
        <span className="flex items-center gap-1"><span className="h-3 w-3 rounded ring-2 ring-copper" />Nota selecionada</span>
        {compareMarks && <span className="flex items-center gap-1"><span className="h-1 w-4 rounded bg-copper" />Extensão comparada</span>}
        {last !== null && <span className="ml-auto font-mono text-ink">{midiToNote(last)} · {midiToFreq(last, a4).toFixed(2)} Hz</span>}
      </div>
      <p className="text-[11px] text-muted">Convenção: notação científica (C4 = dó central), A4 = {a4} Hz. Som sintetizado para referência auditiva.</p>
    </div>
  );
}
