import { expect, it } from 'vitest';
import { encodeWav, f0Autocorr, parsePraatVoiceReport } from './dsp';

it('estima F0 de senoide sintética', () => {
  const sr = 16000;
  const x = new Float32Array(sr * 0.05).map((_, i) => Math.sin((2 * Math.PI * 220 * i) / sr));
  const f = f0Autocorr(x, sr)!;
  expect(Math.abs(f - 220)).toBeLessThan(2);
});
it('silêncio não é vozeado', () => {
  expect(f0Autocorr(new Float32Array(800), 16000)).toBeNull();
});
it('codifica WAV PCM 16 bits', async () => {
  const b = encodeWav([new Float32Array([0, 0.5, -0.5])], 44100);
  expect(b.size).toBe(44 + 6);
  const v = new DataView(await b.arrayBuffer());
  expect(v.getUint32(24, true)).toBe(44100);
  expect(v.getInt16(46, true)).toBe(Math.floor(0.5 * 0x7fff));
});
it('lê relatório de voz do Praat', () => {
  const t = `Pitch:\n   Median pitch: 210.5 Hz\n   Mean pitch: 212.401 Hz\n   Standard deviation: 3.2 Hz\n   Minimum pitch: 200.1 Hz\n   Maximum pitch: 220.9 Hz\nJitter:\n   Jitter (local): 0.321%\nShimmer:\n   Shimmer (local): 2.105%\nHarmonicity of the voiced parts only:\n   Mean harmonics-to-noise ratio: 22.418 dB`;
  expect(parsePraatVoiceReport(t)).toEqual({ f0mean: 212.401, f0min: 200.1, f0max: 220.9, f0sd: 3.2, jitter: 0.321, shimmer: 2.105, hnr: 22.418 });
});
