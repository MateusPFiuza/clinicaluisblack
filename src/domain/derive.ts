import type { Assessment } from './types';
import { computeInstrument, attemptsStats, szRatio, GRBASI_KEYS, GRBASI_LABEL, type InstrumentEntry } from './scoring';
import { PROTOCOL_BY_ID, type Direction } from './protocols';
import { noteToMidi, rangeSummary } from './music';

export interface Metric {
  key: string;
  label: string;
  group: string;
  value: number;
  unit?: string;
  direction: Direction;
  method?: string;
}

const num = (v: unknown): number | null => {
  if (v === '' || v === null || v === undefined) return null;
  const n = typeof v === 'number' ? v : Number(String(v).replace(',', '.'));
  return Number.isFinite(n) ? n : null;
};

export const CAPEV_PARAMS = [
  { key: 'grau', label: 'Grau geral' },
  { key: 'rugosidade', label: 'Rugosidade' },
  { key: 'soprosidade', label: 'Soprosidade' },
  { key: 'tensao', label: 'Tensão' },
  { key: 'pitch', label: 'Pitch' },
  { key: 'loudness', label: 'Loudness' },
];

export const ACOUSTIC_FIELDS: { key: string; label: string; unit: string; direction: Direction }[] = [
  { key: 'f0mean', label: 'F0 média', unit: 'Hz', direction: 'indefinida' },
  { key: 'f0min', label: 'F0 mínima', unit: 'Hz', direction: 'indefinida' },
  { key: 'f0max', label: 'F0 máxima', unit: 'Hz', direction: 'indefinida' },
  { key: 'f0sd', label: 'Desvio-padrão da F0', unit: 'Hz', direction: 'indefinida' },
  { key: 'jitter', label: 'Jitter', unit: '%', direction: 'indefinida' },
  { key: 'shimmer', label: 'Shimmer', unit: '%', direction: 'indefinida' },
  { key: 'hnr', label: 'HNR', unit: 'dB', direction: 'indefinida' },
  { key: 'cpp', label: 'CPP', unit: 'dB', direction: 'indefinida' },
  { key: 'cpps', label: 'CPPS', unit: 'dB', direction: 'indefinida' },
  { key: 'intensity', label: 'Intensidade', unit: 'dB SPL', direction: 'indefinida' },
  { key: 'duration', label: 'Tempo de emissão', unit: 's', direction: 'indefinida' },
];

/**
 * Extrai métricas numéricas comparáveis de uma avaliação. A direção de interpretação vem do
 * instrumento; parâmetros sem direção oficial ficam como "indefinida".
 */
export function deriveMetrics(a: Assessment, a4 = 440): Metric[] {
  const out: Metric[] = [];
  const d = a.data ?? {};

  for (const e of (d.autoavaliacao?.entries ?? []) as InstrumentEntry[]) {
    const meta = PROTOCOL_BY_ID[e.protocolId];
    if (!meta) continue;
    const r = computeInstrument(e, meta);
    const tag = e.moment ? ` (${e.moment})` : '';
    if (meta.scoring === 'edtv') {
      if (r.frequency != null) out.push({ key: `${meta.id}:freq${tag}`, label: `${meta.acronym} frequência${tag}`, group: 'Autoavaliação', value: r.frequency, direction: meta.direction, method: e.version });
      if (r.intensity != null) out.push({ key: `${meta.id}:int${tag}`, label: `${meta.acronym} intensidade${tag}`, group: 'Autoavaliação', value: r.intensity, direction: meta.direction, method: e.version });
      continue;
    }
    if (r.total != null) out.push({ key: `${meta.id}:total${tag}`, label: `${meta.acronym} total${tag}`, group: 'Autoavaliação', value: r.total, direction: meta.direction, method: e.version });
    for (const dm of meta.domains ?? []) {
      const v = r.domains[dm.key];
      if (v != null) out.push({ key: `${meta.id}:${dm.key}${tag}`, label: `${meta.acronym} ${dm.label}${tag}`, group: 'Autoavaliação', value: v, direction: meta.id === 'ifv' ? 'indefinida' : meta.direction, method: e.version });
    }
  }

  const g = d.perceptivo?.grbasi?.values ?? {};
  for (const k of GRBASI_KEYS) {
    if (typeof g[k] === 'number') out.push({ key: `grbasi:${k}`, label: `GRBASI ${k} - ${GRBASI_LABEL[k]}`, group: 'GRBASI', value: g[k], direction: 'maior_pior' });
  }
  const cp = d.perceptivo?.capev?.params ?? {};
  for (const p of CAPEV_PARAMS) {
    const v = num(cp[p.key]?.value);
    if (v != null && cp[p.key]?.mode !== 'NA') out.push({ key: `capev:${p.key}`, label: `CAPE-V ${p.label}`, group: 'CAPE-V', value: v, unit: '/100', direction: 'maior_pior' });
  }

  const tmf = d.respiratoria?.tmf ?? {};
  for (const t of ['a', 'i', 'u', 's', 'z']) {
    const st = attemptsStats((tmf[t] ?? []).map(num));
    if (st.max != null) out.push({ key: `tmf:${t}`, label: `TMF /${t}/ (maior valor)`, group: 'Aerodinâmica', value: st.max, unit: 's', direction: 'indefinida' });
  }
  const sz = szRatio((tmf.s ?? []).map(num), (tmf.z ?? []).map(num), d.respiratoria?.szMethod ?? 'maior');
  if (sz != null) out.push({ key: 'tmf:sz', label: 'Relação s/z', group: 'Aerodinâmica', value: sz, direction: 'indefinida', method: d.respiratoria?.szMethod ?? 'maior' });

  const ac = d.acustica?.measures ?? {};
  for (const f of ACOUSTIC_FIELDS) {
    if (f.key === 'intensity' && !d.acustica?.intensityCalibrated) continue;
    const v = num(ac[f.key]);
    if (v != null) out.push({ key: `ac:${f.key}`, label: f.label, group: 'Acústica', value: v, unit: f.unit, direction: f.direction, method: d.acustica?.software });
  }

  const rg = d.voz_cantada?.range ?? {};
  const total = rangeSummary(rg.lowest, rg.highest, a4);
  if (total) out.push({ key: 'range:total', label: 'Extensão vocal', group: 'Voz cantada', value: total.semitones, unit: 'semitons', direction: 'indefinida' });
  const comf = rangeSummary(rg.comfLow, rg.comfHigh, a4);
  if (comf) out.push({ key: 'range:comf', label: 'Tessitura confortável', group: 'Voz cantada', value: comf.semitones, unit: 'semitons', direction: 'indefinida' });
  return out;
}

export function vocalRange(a: Assessment) {
  const rg = a.data?.voz_cantada?.range ?? {};
  return {
    lowest: noteToMidi(rg.lowest), highest: noteToMidi(rg.highest),
    comfLow: noteToMidi(rg.comfLow), comfHigh: noteToMidi(rg.comfHigh),
    p1: noteToMidi(rg.passage1), p2: noteToMidi(rg.passage2),
  };
}

/** Estrutura derivada gravada junto à avaliação (sincronizada em tabelas relacionais no servidor). */
export function deriveForStorage(a: Assessment) {
  const metrics = deriveMetrics(a);
  return {
    scores: metrics.filter((m) => m.group === 'Autoavaliação' || m.group === 'GRBASI' || m.group === 'CAPE-V'),
    acoustic: metrics.filter((m) => m.group === 'Acústica'),
    aerodynamic: metrics.filter((m) => m.group === 'Aerodinâmica'),
    range: vocalRange(a),
  };
}
