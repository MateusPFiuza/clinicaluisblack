/**
 * Notação musical científica (Scientific Pitch Notation): C4 = dó central = MIDI 60.
 * Frequência de referência configurável (padrão A4 = 440 Hz).
 */
const LETTERS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const SOLFEGE: Record<string, string> = { DO: 'C', RE: 'D', MI: 'E', FA: 'F', SOL: 'G', LA: 'A', SI: 'B' };
export const NOTE_NAMES_SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
export const NOTE_NAMES_PT = ['Dó', 'Dó#', 'Ré', 'Ré#', 'Mi', 'Fá', 'Fá#', 'Sol', 'Sol#', 'Lá', 'Lá#', 'Si'];

function stripAccents(s: string) {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

/** Converte "C#4", "Db4", "Dó#3", "sib2", "A4" em número MIDI. Retorna null se inválido. */
export function noteToMidi(input: string | null | undefined): number | null {
  if (!input) return null;
  let s = stripAccents(String(input).trim()).replace(/♯/g, '#').replace(/♭/g, 'b');
  const m = /^([A-Za-z]+?)([#b]{0,2})(-?\d)$/.exec(s);
  if (!m) return null;
  let [, name, acc, oct] = m;
  const up = name.toUpperCase();
  let letter: string | undefined;
  if (up.length === 1 && LETTERS[up] !== undefined) letter = up;
  else if (SOLFEGE[up]) letter = SOLFEGE[up];
  if (!letter) return null;
  let pc = LETTERS[letter];
  for (const a of acc) pc += a === '#' ? 1 : -1;
  const midi = (Number(oct) + 1) * 12 + pc;
  if (midi < 0 || midi > 127) return null;
  return midi;
}

export function midiToNote(midi: number, pt = false): string {
  const names = pt ? NOTE_NAMES_PT : NOTE_NAMES_SHARP;
  return `${names[((midi % 12) + 12) % 12]}${Math.floor(midi / 12) - 1}`;
}

export function midiToFreq(midi: number, a4 = 440): number {
  return a4 * 2 ** ((midi - 69) / 12);
}

export function freqToMidi(freq: number, a4 = 440): number {
  return 69 + 12 * Math.log2(freq / a4);
}

export function isBlack(midi: number) {
  return [1, 3, 6, 8, 10].includes(((midi % 12) + 12) % 12);
}

export interface RangeSummary {
  semitones: number;
  octaves: number;
  lowHz: number;
  highHz: number;
}

export function rangeSummary(low: string | number | null | undefined, high: string | number | null | undefined, a4 = 440): RangeSummary | null {
  const lo = typeof low === 'number' ? low : noteToMidi(low);
  const hi = typeof high === 'number' ? high : noteToMidi(high);
  if (lo === null || hi === null || hi < lo) return null;
  const st = hi - lo;
  return {
    semitones: st,
    octaves: Math.round((st / 12) * 100) / 100,
    lowHz: Math.round(midiToFreq(lo, a4) * 100) / 100,
    highHz: Math.round(midiToFreq(hi, a4) * 100) / 100,
  };
}
