import { useEffect, useRef, useState } from 'react';
import { Circle, Mic, Pause, Play, RotateCcw, Save, Square, Upload } from 'lucide-react';
import { store, useCollection } from '@/data/store';
import { RECORDING_CATEGORIES } from '@/domain/labels';
import { uid } from '@/lib/format';
import type { AudioRecording } from '@/domain/types';
import { Field, Input, Notice, Segmented, Select, TextArea, useToast } from '../ui';
import { decodeBlob, RecorderEngine, type RecFormat } from './recorderEngine';

export function AudioRecorder({ patientId, assessmentId, category, task, onSaved, compact }: {
  patientId: string; assessmentId?: string; category?: string; task?: string; onSaved?: (r: AudioRecording) => void; compact?: boolean;
}) {
  const toast = useToast();
  const consents = useCollection('consents').filter((c) => c.patientId === patientId && c.kind === 'gravacao_voz' && c.granted && !c.revokedAt);
  const [format, setFormat] = useState<RecFormat>('wav');
  const [state, setState] = useState<'idle' | 'rec' | 'paused' | 'done'>('idle');
  const [elapsed, setElapsed] = useState(0);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [url, setUrl] = useState<string>();
  const [meta, setMeta] = useState({ name: task ?? '', category: category ?? RECORDING_CATEGORIES[0], microphone: '', environment: '', distance: '', conditions: '', notes: '' });
  const [tech, setTech] = useState<{ sampleRate?: number; device?: string; duration?: number; source: 'gravacao' | 'importacao' }>({ source: 'gravacao' });
  const eng = useRef<RecorderEngine | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const raf = useRef<number>(0);
  const t0 = useRef(0);
  const acc = useRef(0);
  const pausedRef = useRef(false);

  useEffect(() => () => { cancelAnimationFrame(raf.current); eng.current?.cleanup(); if (url) URL.revokeObjectURL(url); }, [url]);

  function draw() {
    const a = eng.current?.analyser, c = canvas.current;
    if (!a || !c) return;
    const g = c.getContext('2d')!;
    const data = new Float32Array(a.fftSize);
    a.getFloatTimeDomainData(data);
    g.clearRect(0, 0, c.width, c.height);
    g.strokeStyle = `rgb(${getComputedStyle(document.documentElement).getPropertyValue('--gold').trim() || '185 160 108'})`;
    g.lineWidth = 2;
    g.beginPath();
    for (let i = 0; i < data.length; i++) {
      const x = (i / data.length) * c.width, y = (0.5 - data[i] / 2) * c.height;
      i ? g.lineTo(x, y) : g.moveTo(x, y);
    }
    g.stroke();
    let peak = 0;
    for (const v of data) peak = Math.max(peak, Math.abs(v));
    if (peak > 0.98) { g.fillStyle = 'rgba(164,75,69,.9)'; g.fillRect(c.width - 70, 4, 66, 16); g.fillStyle = '#fff'; g.font = '11px sans-serif'; g.fillText('Saturação', c.width - 64, 16); }
    setElapsed(acc.current + (pausedRef.current ? 0 : (performance.now() - t0.current) / 1000));
    raf.current = requestAnimationFrame(draw);
  }

  async function start() {
    try {
      eng.current = new RecorderEngine(format);
      await eng.current.start();
      t0.current = performance.now(); acc.current = 0; pausedRef.current = false;
      setState('rec');
      raf.current = requestAnimationFrame(draw);
    } catch (e: any) {
      toast(e?.name === 'NotAllowedError' ? 'Permissão de microfone negada.' : `Não foi possível iniciar a gravação: ${e?.message ?? e}`, 'error');
    }
  }
  function pause() { pausedRef.current = true; eng.current?.pause(); acc.current += (performance.now() - t0.current) / 1000; setState('paused'); }
  function resume() { pausedRef.current = false; eng.current?.resume(); t0.current = performance.now(); setState('rec'); }
  async function stop() {
    cancelAnimationFrame(raf.current);
    const e = eng.current!;
    const b = await e.stop();
    setBlob(b); setUrl(URL.createObjectURL(b));
    let duration: number | undefined;
    try { duration = (await decodeBlob(b)).duration; } catch { /* formato sem decodificação */ }
    setTech({ sampleRate: e.sampleRate, device: e.deviceLabel, duration, source: 'gravacao' });
    setMeta((m) => ({ ...m, microphone: m.microphone || e.deviceLabel }));
    setState('done');
  }
  function reset() { setBlob(null); if (url) URL.revokeObjectURL(url); setUrl(undefined); setState('idle'); setElapsed(0); }

  async function importFile(f: File) {
    if (!f.type.startsWith('audio/') && !/\.(wav|mp3|webm|ogg|m4a|flac)$/i.test(f.name)) return toast('Arquivo não é de áudio.', 'error');
    if (f.size > 60e6) return toast('Arquivo acima de 60 MB.', 'error');
    setBlob(f); setUrl(URL.createObjectURL(f));
    let duration: number | undefined, sampleRate: number | undefined;
    try { const ab = await decodeBlob(f); duration = ab.duration; sampleRate = ab.sampleRate; } catch { /* sem decodificação */ }
    setTech({ duration, sampleRate, source: 'importacao' });
    setMeta((m) => ({ ...m, name: m.name || f.name.replace(/\.[^.]+$/, '') }));
    setState('done');
  }

  async function save() {
    if (!blob) return;
    const key = `audio/${patientId}/${uid()}`;
    try {
      await store.putBlob(key, blob);
      const rec = await store.save('recordings', {
        patientId, assessmentId, name: meta.name || `Gravação ${new Date().toLocaleString('pt-BR')}`, category: meta.category, task,
        mimeType: blob.type || 'application/octet-stream', size: blob.size, durationSec: tech.duration, sampleRate: tech.sampleRate, channels: 1,
        microphone: meta.microphone, environment: meta.environment, distance: meta.distance, conditions: meta.conditions, notes: meta.notes,
        blobKey: key, source: tech.source,
      } as Partial<AudioRecording>);
      toast('Gravação salva e vinculada ao prontuário.');
      onSaved?.(rec);
      reset();
      setMeta((m) => ({ ...m, name: task ?? '', notes: '' }));
    } catch (e: any) { toast(e.message, 'error'); }
  }

  const mm = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${(s % 60).toFixed(1).padStart(4, '0')}`;

  return (
    <div className="space-y-3">
      {!consents.length && <Notice tone="warn">Não há registro de autorização para gravação de voz deste paciente. Registre o consentimento na aba Dados pessoais antes de gravar.</Notice>}
      <div className="flex flex-wrap items-center gap-2">
        {state === 'idle' && <>
          <Segmented size="sm" value={format} onChange={setFormat} options={[{ value: 'wav', label: 'WAV (PCM)', title: 'Sem compressão, indicado para análise acústica' }, { value: 'compressed', label: 'Comprimido', title: 'WebM/Opus ou equivalente do navegador' }]} />
          <button className="btn-primary" onClick={start}><Mic className="h-4 w-4" />Iniciar gravação</button>
          <label className="btn-outline cursor-pointer"><Upload className="h-4 w-4" />Importar áudio<input type="file" accept="audio/*,.wav,.mp3,.webm,.ogg,.m4a,.flac" className="hidden" onChange={(e) => e.target.files?.[0] && importFile(e.target.files[0])} /></label>
        </>}
        {(state === 'rec' || state === 'paused') && <>
          <span className="flex items-center gap-2 font-mono text-sm tabular-nums"><Circle className={state === 'rec' ? 'h-3 w-3 animate-pulse fill-patho text-patho' : 'h-3 w-3 text-muted'} />{mm(elapsed)}</span>
          {state === 'rec' ? <button className="btn-outline" onClick={pause}><Pause className="h-4 w-4" />Pausar</button> : <button className="btn-outline" onClick={resume}><Play className="h-4 w-4" />Retomar</button>}
          <button className="btn-danger" onClick={stop}><Square className="h-4 w-4" />Encerrar</button>
        </>}
        {state === 'done' && <>
          <audio src={url} controls className="h-9 max-w-full" />
          <button className="btn-outline" onClick={reset}><RotateCcw className="h-4 w-4" />Regravar / descartar</button>
          <button className="btn-primary" onClick={save}><Save className="h-4 w-4" />Salvar gravação</button>
        </>}
      </div>
      {(state === 'rec' || state === 'paused') && <canvas ref={canvas} width={800} height={90} className="h-[90px] w-full rounded-lg bg-brand" />}
      {state === 'done' && (
        <div className="rounded-xl border border-line bg-surface2 p-3">
          <div className="mb-2 text-xs text-muted">
            Formato efetivo: <b className="text-ink">{blob?.type || 'desconhecido'}</b>{tech.sampleRate ? ` · ${tech.sampleRate} Hz` : ''}{tech.duration ? ` · ${tech.duration.toFixed(1)} s` : ''} · {(blob!.size / 1024).toFixed(0)} KB. Arquivo original preservado, sem filtros aplicados.
          </div>
          <div className={compact ? 'grid gap-2 sm:grid-cols-2' : 'grid gap-2 sm:grid-cols-3'}>
            <Field label="Nome do arquivo"><Input value={meta.name} onChange={(e) => setMeta({ ...meta, name: e.target.value })} /></Field>
            <Field label="Categoria"><Select value={meta.category} onChange={(e) => setMeta({ ...meta, category: e.target.value })} options={RECORDING_CATEGORIES} /></Field>
            <Field label="Microfone"><Input value={meta.microphone} onChange={(e) => setMeta({ ...meta, microphone: e.target.value })} /></Field>
            <Field label="Ambiente"><Input value={meta.environment} onChange={(e) => setMeta({ ...meta, environment: e.target.value })} placeholder="Ex.: cabine tratada" /></Field>
            <Field label="Distância do microfone"><Input value={meta.distance} onChange={(e) => setMeta({ ...meta, distance: e.target.value })} placeholder="Ex.: 10 cm" /></Field>
            <Field label="Condições de captação"><Input value={meta.conditions} onChange={(e) => setMeta({ ...meta, conditions: e.target.value })} /></Field>
            <Field label="Observações" className="sm:col-span-full"><TextArea value={meta.notes} onChange={(e) => setMeta({ ...meta, notes: e.target.value })} className="min-h-[50px]" /></Field>
          </div>
        </div>
      )}
    </div>
  );
}
