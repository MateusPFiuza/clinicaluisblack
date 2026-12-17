import { useEffect, useRef, useState } from 'react';
import { Activity, Gauge, Loader2, Pause, Play, Volume2 } from 'lucide-react';
import type { AudioRecording } from '@/domain/types';
import { store } from '@/data/store';
import { fmtDateTime } from '@/lib/format';
import { f0Track, spectrogram } from '@/lib/dsp';
import { decodeBlob } from './recorderEngine';

const cssRGB = (v: string, a = 1) => `rgb(${getComputedStyle(document.documentElement).getPropertyValue(`--${v}`).trim()} / ${a})`;

export function useAudioBlob(rec?: AudioRecording) {
  const [url, setUrl] = useState<string>();
  const [buffer, setBuffer] = useState<AudioBuffer | null>(null);
  const [error, setError] = useState<string>();
  useEffect(() => {
    let u: string | undefined;
    let alive = true;
    setUrl(undefined); setBuffer(null); setError(undefined);
    if (!rec) return;
    store.getBlob(rec.blobKey).then(async (b) => {
      if (!alive) return;
      if (!b) { setError('Arquivo de áudio não encontrado no armazenamento.'); return; }
      u = URL.createObjectURL(b);
      setUrl(u);
      try { const ab = await decodeBlob(b); if (alive) setBuffer(ab); } catch { if (alive) setError('Não foi possível decodificar o áudio para a forma de onda.'); }
    });
    return () => { alive = false; if (u) URL.revokeObjectURL(u); };
  }, [rec?.blobKey]);
  return { url, buffer, error };
}

function drawWave(c: HTMLCanvasElement, buf: AudioBuffer, progress: number) {
  const g = c.getContext('2d')!;
  const w = c.width, h = c.height;
  const data = buf.getChannelData(0);
  const step = Math.max(1, Math.floor(data.length / w));
  g.clearRect(0, 0, w, h);
  for (let x = 0; x < w; x++) {
    let min = 1, max = -1;
    for (let i = x * step; i < Math.min(data.length, (x + 1) * step); i++) { const v = data[i]; if (v < min) min = v; if (v > max) max = v; }
    g.fillStyle = x / w <= progress ? cssRGB('gold') : cssRGB('muted', 0.45);
    g.fillRect(x, ((1 - max) / 2) * h, 1, Math.max(1, ((max - min) / 2) * h));
  }
}

export function AudioPlayer({ rec, showAnalysis = true, compact }: { rec: AudioRecording; showAnalysis?: boolean; compact?: boolean }) {
  const { url, buffer, error } = useAudioBlob(rec);
  const audio = useRef<HTMLAudioElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [playing, setPlaying] = useState(false);
  const [t, setT] = useState(0);
  const [rate, setRate] = useState(1);
  const [vol, setVol] = useState(1);
  const [analysis, setAnalysis] = useState(false);
  const dur = buffer?.duration ?? rec.durationSec ?? 0;

  useEffect(() => { if (canvas.current && buffer) drawWave(canvas.current, buffer, dur ? t / dur : 0); }, [buffer, t, dur]);
  useEffect(() => { if (audio.current) audio.current.playbackRate = rate; }, [rate]);
  useEffect(() => { if (audio.current) audio.current.volume = vol; }, [vol]);

  const toggle = () => { const a = audio.current; if (!a) return; a.paused ? void a.play() : a.pause(); };

  return (
    <div className="space-y-2">
      {url && <audio ref={audio} src={url} preload="metadata" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)} onTimeUpdate={(e) => setT(e.currentTarget.currentTime)} />}
      <div className="flex items-center gap-3">
        <button className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand text-white disabled:opacity-40 dark:bg-gold dark:text-brand" onClick={toggle} disabled={!url} aria-label={playing ? 'Pausar' : 'Reproduzir'}>
          {!url && !error ? <Loader2 className="h-4 w-4 animate-spin" /> : playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 translate-x-px" />}
        </button>
        <div className="min-w-0 flex-1">
          {error ? <div className="text-xs text-patho">{error}</div> : (
            <canvas ref={canvas} width={900} height={compact ? 40 : 56} className="w-full cursor-pointer rounded" style={{ height: compact ? 40 : 56 }}
              onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); if (audio.current && dur) audio.current.currentTime = ((e.clientX - r.left) / r.width) * dur; }} />
          )}
        </div>
        <div className="w-20 text-right font-mono text-xs tabular-nums text-muted">{t.toFixed(1)} / {dur ? dur.toFixed(1) : '—'} s</div>
      </div>
      {!compact && (
        <div className="flex flex-wrap items-center gap-3 text-xs text-muted">
          <label className="flex items-center gap-1"><Gauge className="h-3.5 w-3.5" />
            <select className="rounded border border-line bg-surface px-1 py-0.5" value={rate} onChange={(e) => setRate(Number(e.target.value))}>
              {[0.5, 0.75, 1, 1.25, 1.5].map((r) => <option key={r} value={r}>{r}x</option>)}
            </select>
          </label>
          <label className="flex items-center gap-1"><Volume2 className="h-3.5 w-3.5" /><input type="range" min={0} max={1} step={0.05} value={vol} onChange={(e) => setVol(Number(e.target.value))} className="w-20 accent-[rgb(var(--gold))]" /></label>
          <span>{fmtDateTime(rec.createdAt)}</span>
          <span>{rec.mimeType}{rec.sampleRate ? ` · ${rec.sampleRate} Hz` : ''}</span>
          {showAnalysis && buffer && <button className="ml-auto flex items-center gap-1 text-gold hover:underline" onClick={() => setAnalysis((a) => !a)}><Activity className="h-3.5 w-3.5" />{analysis ? 'Ocultar' : 'Espectrograma e curvas'}</button>}
        </div>
      )}
      {analysis && buffer && <Analysis buffer={buffer} />}
    </div>
  );
}

export function Analysis({ buffer, maxHz = 5000 }: { buffer: AudioBuffer; maxHz?: number }) {
  const spec = useRef<HTMLCanvasElement>(null);
  const curves = useRef<HTMLCanvasElement>(null);
  const [summary, setSummary] = useState<{ voiced: number; mean: number | null; min: number | null; max: number | null }>();
  useEffect(() => {
    const x = buffer.getChannelData(0);
    const sr = buffer.sampleRate;
    const maxLen = Math.min(x.length, sr * 30); // limita a 30 s para desempenho
    const seg = x.subarray(0, maxLen);
    const s = spectrogram(seg, sr, { win: 1024, hop: Math.max(128, Math.floor(maxLen / 900)), maxHz });
    const c = spec.current!;
    const g = c.getContext('2d')!;
    const W = c.width = Math.max(1, s.frames.length), H = c.height = s.frames[0]?.length ?? 1;
    const img = g.createImageData(W, H);
    let mx = -Infinity;
    for (const f of s.frames) for (const v of f) if (v > mx) mx = v;
    for (let xi = 0; xi < W; xi++) for (let yi = 0; yi < H; yi++) {
      const v = Math.max(0, Math.min(1, (s.frames[xi][yi] - (mx - 70)) / 70));
      const o = ((H - 1 - yi) * W + xi) * 4;
      img.data[o] = 20 + 210 * v; img.data[o + 1] = 22 + 170 * v ** 1.4; img.data[o + 2] = 24 + 90 * v ** 3; img.data[o + 3] = 255;
    }
    g.putImageData(img, 0, 0);

    const tr = f0Track(seg, sr);
    const cv = curves.current!;
    const gg = cv.getContext('2d')!;
    const w = cv.width, h = cv.height;
    gg.clearRect(0, 0, w, h);
    const f0s = tr.map((p) => p.f0).filter((v): v is number => v !== null);
    const lo = f0s.length ? Math.max(50, Math.min(...f0s) * 0.8) : 50, hi = f0s.length ? Math.max(...f0s) * 1.2 : 500;
    gg.fillStyle = cssRGB('copper');
    tr.forEach((p, i) => { if (p.f0) gg.fillRect((i / tr.length) * w, h - ((p.f0 - lo) / (hi - lo)) * h, 2.5, 2.5); });
    gg.strokeStyle = cssRGB('muted', 0.8); gg.lineWidth = 1; gg.beginPath();
    tr.forEach((p, i) => { const y = h - ((Math.max(-60, p.db) + 60) / 60) * h; i ? gg.lineTo((i / tr.length) * w, y) : gg.moveTo(0, y); });
    gg.stroke();
    setSummary({ voiced: f0s.length / (tr.length || 1), mean: f0s.length ? f0s.reduce((a, b) => a + b, 0) / f0s.length : null, min: f0s.length ? Math.min(...f0s) : null, max: f0s.length ? Math.max(...f0s) : null });
  }, [buffer, maxHz]);
  return (
    <div className="space-y-2 rounded-xl border border-line bg-surface2 p-3">
      <div className="text-xs font-medium">Espectrograma (0 a {maxHz / 1000} kHz)</div>
      <canvas ref={spec} className="h-40 w-full rounded [image-rendering:auto]" />
      <div className="text-xs font-medium">Curva de F0 estimada (pontos cobre) e intensidade relativa em dBFS (linha cinza)</div>
      <canvas ref={curves} width={900} height={110} className="h-[110px] w-full rounded bg-surface" />
      {summary && <div className="text-xs text-muted">Estimativa: F0 média {summary.mean?.toFixed(1) ?? '—'} Hz (mín. {summary.min?.toFixed(0) ?? '—'}, máx. {summary.max?.toFixed(0) ?? '—'}) · {(summary.voiced * 100).toFixed(0)}% de quadros vozeados.</div>}
      <p className="text-[11px] leading-snug text-pending">Visualização experimental por autocorrelação, sem validação clínica. Não utilizar como medida diagnóstica. Intensidade relativa à escala digital (dBFS), não calibrada em dB SPL. Para jitter, shimmer, HNR, CPP e CPPS, utilize software validado (ex.: Praat) e registre os valores no módulo acústico.</p>
    </div>
  );
}
