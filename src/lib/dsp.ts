/**
 * Processamento de sinal para VISUALIZAÇÃO. As curvas aqui calculadas (espectrograma, F0 por
 * autocorrelação e intensidade relativa em dBFS) são estimativas experimentais e não substituem
 * medidas obtidas com software validado (ex.: Praat). Não utilizar para diagnóstico.
 */

export function fft(re: Float64Array, im: Float64Array) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    const wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const ar = re[i + k], ai = im[i + k];
        const br = re[i + k + len / 2] * cr - im[i + k + len / 2] * ci;
        const bi = re[i + k + len / 2] * ci + im[i + k + len / 2] * cr;
        re[i + k] = ar + br; im[i + k] = ai + bi;
        re[i + k + len / 2] = ar - br; im[i + k + len / 2] = ai - bi;
        const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
      }
    }
  }
}

/** Espectrograma de banda larga/estreita: retorna magnitudes em dB (frames x bins). */
export function spectrogram(x: Float32Array, sr: number, opts: { win?: number; hop?: number; maxHz?: number } = {}) {
  const win = opts.win ?? 1024;
  const hop = opts.hop ?? 256;
  const maxBin = Math.min(win / 2, Math.floor(((opts.maxHz ?? 5000) / sr) * win));
  const hann = new Float64Array(win).map((_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (win - 1)));
  const frames: Float32Array[] = [];
  const re = new Float64Array(win), im = new Float64Array(win);
  for (let s = 0; s + win <= x.length; s += hop) {
    for (let i = 0; i < win; i++) { re[i] = x[s + i] * hann[i]; im[i] = 0; }
    fft(re, im);
    const out = new Float32Array(maxBin);
    for (let b = 0; b < maxBin; b++) out[b] = 10 * Math.log10(re[b] * re[b] + im[b] * im[b] + 1e-12);
    frames.push(out);
  }
  return { frames, binHz: sr / win, hopSec: hop / sr };
}

/** Estimativa de F0 por autocorrelação normalizada em uma janela. Retorna null se não vozeado. */
export function f0Autocorr(frame: Float32Array | Float64Array, sr: number, minHz = 60, maxHz = 1000, threshold = 0.5): number | null {
  const n = frame.length;
  let mean = 0;
  for (let i = 0; i < n; i++) mean += frame[i];
  mean /= n;
  let energy = 0;
  for (let i = 0; i < n; i++) energy += (frame[i] - mean) ** 2;
  if (energy / n < 1e-6) return null;
  const minLag = Math.floor(sr / maxHz), maxLag = Math.min(n - 1, Math.ceil(sr / minHz));
  let best = -1, bestLag = -1;
  const r = new Float64Array(maxLag + 2);
  for (let lag = minLag; lag <= maxLag + 1 && lag < n; lag++) {
    let s = 0, e1 = 0, e2 = 0;
    for (let i = 0; i + lag < n; i++) {
      const a = frame[i] - mean, b = frame[i + lag] - mean;
      s += a * b; e1 += a * a; e2 += b * b;
    }
    r[lag] = s / Math.sqrt(e1 * e2 + 1e-12);
  }
  for (let lag = minLag + 1; lag <= maxLag; lag++) {
    if (r[lag] > threshold && r[lag] >= r[lag - 1] && r[lag] >= r[lag + 1] && r[lag] > best) {
      best = r[lag]; bestLag = lag;
      break; // primeiro pico acima do limiar evita erros de oitava para baixo
    }
  }
  if (bestLag < 0) return null;
  // interpolação parabólica
  const a = r[bestLag - 1], b = r[bestLag], c = r[bestLag + 1];
  const p = (a - c) / (2 * (a - 2 * b + c) || 1);
  return sr / (bestLag + (Number.isFinite(p) ? p : 0));
}

export function f0Track(x: Float32Array, sr: number, hopSec = 0.01, winSec = 0.04) {
  const hop = Math.round(sr * hopSec), win = Math.round(sr * winSec);
  const out: { t: number; f0: number | null; db: number }[] = [];
  for (let s = 0; s + win <= x.length; s += hop) {
    const fr = x.subarray(s, s + win);
    let e = 0;
    for (let i = 0; i < fr.length; i++) e += fr[i] * fr[i];
    const rms = Math.sqrt(e / fr.length);
    const db = 20 * Math.log10(rms + 1e-9);
    out.push({ t: s / sr, f0: db > -50 ? f0Autocorr(fr, sr) : null, db });
  }
  return out;
}

export function encodeWav(chunks: Float32Array[], sampleRate: number): Blob {
  const length = chunks.reduce((a, c) => a + c.length, 0);
  const buf = new ArrayBuffer(44 + length * 2);
  const v = new DataView(buf);
  const w = (o: number, s: string) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  w(0, 'RIFF'); v.setUint32(4, 36 + length * 2, true); w(8, 'WAVE'); w(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, sampleRate, true); v.setUint32(28, sampleRate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  w(36, 'data'); v.setUint32(40, length * 2, true);
  let o = 44;
  for (const c of chunks) for (let i = 0; i < c.length; i++, o += 2) {
    const s = Math.max(-1, Math.min(1, c[i]));
    v.setInt16(o, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return new Blob([buf], { type: 'audio/wav' });
}

/** Lê relatório de voz do Praat ("Voice report") e extrai medidas conhecidas. */
export function parsePraatVoiceReport(text: string): Record<string, number> {
  const out: Record<string, number> = {};
  const grab = (re: RegExp, key: string, scale = 1) => {
    const m = re.exec(text);
    if (m) { const v = Number(m[1].replace(',', '.')); if (Number.isFinite(v)) out[key] = Math.round(v * scale * 1000) / 1000; }
  };
  grab(/Mean pitch:\s*([\d.,]+)\s*Hz/i, 'f0mean');
  grab(/Minimum pitch:\s*([\d.,]+)\s*Hz/i, 'f0min');
  grab(/Maximum pitch:\s*([\d.,]+)\s*Hz/i, 'f0max');
  grab(/Standard deviation:\s*([\d.,]+)\s*Hz/i, 'f0sd');
  grab(/Jitter \(local\):\s*([\d.,]+)\s*%/i, 'jitter');
  grab(/Shimmer \(local\):\s*([\d.,]+)\s*%/i, 'shimmer');
  grab(/Mean harmonics-to-noise ratio:\s*(-?[\d.,]+)\s*dB/i, 'hnr');
  grab(/Duration:\s*[\d.,]+\s*seconds?\s*\(?[^)]*\)?\s*/i, '__');
  delete out.__;
  return out;
}
