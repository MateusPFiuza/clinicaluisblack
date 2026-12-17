import { encodeWav } from '@/lib/dsp';

export type RecFormat = 'wav' | 'compressed';

const WORKLET = `class Cap extends AudioWorkletProcessor{process(i){const c=i[0]&&i[0][0];if(c)this.port.postMessage(c.slice(0));return true}}registerProcessor('lb-cap',Cap)`;

/**
 * Gravação sem filtros de processamento (eco, ruído e ganho automático desativados quando
 * o navegador permite). WAV: PCM 16 bits mono na taxa nativa do dispositivo. Comprimido:
 * formato oferecido pelo MediaRecorder do navegador (WebM/Opus, Ogg ou MP4/AAC).
 */
export class RecorderEngine {
  stream?: MediaStream;
  ctx?: AudioContext;
  analyser?: AnalyserNode;
  private node?: AudioWorkletNode;
  private chunks: Float32Array[] = [];
  private mr?: MediaRecorder;
  private parts: Blob[] = [];
  paused = false;
  format: RecFormat;
  sampleRate = 0;
  settings?: MediaTrackSettings;
  deviceLabel = '';

  constructor(format: RecFormat) { this.format = format; }

  static async devices() {
    const d = await navigator.mediaDevices.enumerateDevices();
    return d.filter((x) => x.kind === 'audioinput');
  }

  async start(deviceId?: string) {
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: { deviceId: deviceId ? { exact: deviceId } : undefined, echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 },
    });
    const track = this.stream.getAudioTracks()[0];
    this.settings = track.getSettings();
    this.deviceLabel = track.label;
    this.ctx = new AudioContext();
    this.sampleRate = this.ctx.sampleRate;
    const src = this.ctx.createMediaStreamSource(this.stream);
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 2048;
    src.connect(this.analyser);
    if (this.format === 'wav') {
      const url = URL.createObjectURL(new Blob([WORKLET], { type: 'application/javascript' }));
      await this.ctx.audioWorklet.addModule(url);
      URL.revokeObjectURL(url);
      this.node = new AudioWorkletNode(this.ctx, 'lb-cap');
      this.node.port.onmessage = (e) => { if (!this.paused) this.chunks.push(e.data as Float32Array); };
      src.connect(this.node);
      // nó silencioso para manter o processamento ativo
      const g = this.ctx.createGain(); g.gain.value = 0;
      this.node.connect(g).connect(this.ctx.destination);
    } else {
      const mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4'].find((m) => MediaRecorder.isTypeSupported(m));
      this.mr = new MediaRecorder(this.stream, mime ? { mimeType: mime } : undefined);
      this.mr.ondataavailable = (e) => e.data.size && this.parts.push(e.data);
      this.mr.start(250);
    }
  }

  pause() { this.paused = true; this.mr?.pause(); }
  resume() { this.paused = false; this.mr?.resume(); }

  async stop(): Promise<Blob> {
    let blob: Blob;
    if (this.format === 'wav') {
      blob = encodeWav(this.chunks, this.sampleRate);
    } else {
      blob = await new Promise<Blob>((res) => {
        this.mr!.onstop = () => res(new Blob(this.parts, { type: this.mr!.mimeType || 'audio/webm' }));
        this.mr!.stop();
      });
    }
    this.cleanup();
    return blob;
  }

  cleanup() {
    this.stream?.getTracks().forEach((t) => t.stop());
    this.node?.disconnect();
    void this.ctx?.close();
  }
}

export async function decodeBlob(blob: Blob): Promise<AudioBuffer> {
  const ctx = new (window.OfflineAudioContext || (window as any).webkitOfflineAudioContext)(1, 1, 44100);
  return await ctx.decodeAudioData(await blob.arrayBuffer());
}
