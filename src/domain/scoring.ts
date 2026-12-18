import { PROTOCOL_BY_ID, type ProtocolMeta } from './protocols';

export interface InstrumentEntry {
  id: string;
  protocolId: string;
  mode: 'itens' | 'manual';
  responses?: (number | null)[];
  manualTotal?: number | null;
  manualDomains?: Record<string, number | null>;
  edtvFreq?: (number | null)[];
  edtvInt?: (number | null)[];
  moment?: string;
  date?: string;
  version?: string;
  applicationMode?: 'consulta' | 'link';
  notes?: string;
}

export interface InstrumentResult {
  total: number | null;
  domains: Record<string, number | null>;
  answered: number;
  missing: number;
  complete: boolean;
  errors: string[];
  frequency?: number | null;
  intensity?: number | null;
}

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

function sumIfComplete(values: (number | null | undefined)[], expected: number): number | null {
  if (values.length < expected) return null;
  let s = 0;
  for (let i = 0; i < expected; i++) {
    const v = values[i];
    if (!isNum(v)) return null; // nunca tratar ausência como zero
    s += v;
  }
  return s;
}

/** Fórmula padronizada do V-RQOL / QVV. Retorna null se algum item estiver ausente. */
export function qvvStandardScore(responses: (number | null | undefined)[], items: number[]): number | null {
  const vals = items.map((n) => responses[n - 1]);
  if (vals.some((v) => !isNum(v))) return null;
  const raw = (vals as number[]).reduce((a, b) => a + b, 0);
  const n = items.length;
  const score = 100 - ((raw - n) / (4 * n)) * 100;
  return Math.round(score * 100) / 100;
}

export function computeInstrument(entry: InstrumentEntry, meta: ProtocolMeta | undefined = PROTOCOL_BY_ID[entry.protocolId]): InstrumentResult {
  const errors: string[] = [];
  const res: InstrumentResult = { total: null, domains: {}, answered: 0, missing: 0, complete: false, errors };
  if (!meta) {
    errors.push('Protocolo desconhecido.');
    return res;
  }

  if (meta.scoring === 'edtv') {
    const n = meta.itemCount ?? 8;
    const f = entry.edtvFreq ?? [];
    const i = entry.edtvInt ?? [];
    const answered = [...f.slice(0, n), ...i.slice(0, n)].filter(isNum).length;
    res.answered = answered;
    res.missing = 2 * n - answered;
    const bad = [...f, ...i].filter((v) => isNum(v) && (v < (meta.itemMin ?? 0) || v > (meta.itemMax ?? 6)));
    if (bad.length) errors.push('Há respostas fora do intervalo permitido.');
    res.frequency = bad.length ? null : sumIfComplete(f, n);
    res.intensity = bad.length ? null : sumIfComplete(i, n);
    res.complete = res.missing === 0 && !bad.length;
    res.domains = { frequencia: res.frequency, intensidade: res.intensity };
    return res;
  }

  if (entry.mode === 'manual' || meta.scoring === 'manual' || !meta.itemCount) {
    const t = entry.manualTotal;
    if (isNum(t)) {
      if (meta.range && (t < meta.range[0] || t > meta.range[1])) {
        errors.push(`Escore total fora do intervalo ${meta.range[0]}-${meta.range[1]}.`);
      } else res.total = t;
    }
    for (const d of meta.domains ?? []) {
      const v = entry.manualDomains?.[d.key];
      if (isNum(v)) {
        if (d.range && (v < d.range[0] || v > d.range[1])) errors.push(`${d.label} fora do intervalo ${d.range[0]}-${d.range[1]}.`);
        else res.domains[d.key] = v;
      } else res.domains[d.key] = null;
    }
    res.complete = res.total !== null || Object.values(res.domains).some(isNum);
    return res;
  }

  const n = meta.itemCount;
  const r = entry.responses ?? [];
  const min = meta.itemMin ?? 0;
  const max = meta.itemMax ?? 4;
  let answered = 0;
  for (let k = 0; k < n; k++) {
    const v = r[k];
    if (isNum(v)) {
      answered++;
      if (v < min || v > max || !Number.isInteger(v)) errors.push(`Item ${k + 1}: valor ${v} fora da escala ${min}-${max}.`);
    }
  }
  res.answered = answered;
  res.missing = n - answered;
  res.complete = res.missing === 0 && errors.length === 0;
  if (errors.length) return res;

  if (meta.scoring === 'qvv') {
    const all = Array.from({ length: n }, (_, k) => k + 1);
    res.total = qvvStandardScore(r, all);
    for (const d of meta.domains ?? []) res.domains[d.key] = d.items ? qvvStandardScore(r, d.items) : null;
    return res;
  }

  res.total = sumIfComplete(r, n);
  for (const d of meta.domains ?? []) {
    if (d.items) res.domains[d.key] = sumIfComplete(d.items.map((x) => r[x - 1]), d.items.length);
    else {
      const v = entry.manualDomains?.[d.key];
      res.domains[d.key] = isNum(v) ? v : null;
    }
  }
  return res;
}

// --- GRBASI ------------------------------------------------------------------------------
export const GRBASI_KEYS = ['G', 'R', 'B', 'A', 'S', 'I'] as const;
export type GrbasiKey = (typeof GRBASI_KEYS)[number];
export type GrbasiValue = 0 | 1 | 2 | 3 | 'NA' | null | undefined;
export const GRBASI_LABEL: Record<GrbasiKey, string> = {
  G: 'Grau geral', R: 'Rugosidade', B: 'Soprosidade', A: 'Astenia', S: 'Tensão', I: 'Instabilidade',
};

/** Representação textual, ex.: "G2 R1 B2 A0 S1 I1". Parâmetros não avaliados aparecem como "G–". */
export function grbasiString(v: Partial<Record<GrbasiKey, GrbasiValue>>): string {
  return GRBASI_KEYS.map((k) => {
    const x = v[k];
    return typeof x === 'number' ? `${k}${x}` : `${k}–`;
  }).join(' ');
}

// --- Tempos máximos de fonação ---------------------------------------------------------------
export function attemptsStats(attempts: (number | null | undefined)[]): { mean: number | null; max: number | null; n: number } {
  const v = attempts.filter(isNum).filter((x) => x > 0);
  if (!v.length) return { mean: null, max: null, n: 0 };
  return { mean: round(v.reduce((a, b) => a + b, 0) / v.length, 2), max: Math.max(...v), n: v.length };
}

export function szRatio(s: (number | null | undefined)[], z: (number | null | undefined)[], method: 'maior' | 'media'): number | null {
  const a = attemptsStats(s);
  const b = attemptsStats(z);
  const sv = method === 'maior' ? a.max : a.mean;
  const zv = method === 'maior' ? b.max : b.mean;
  if (!isNum(sv) || !isNum(zv) || zv === 0) return null;
  return round(sv / zv, 2);
}

export function round(v: number, d = 2) {
  const f = 10 ** d;
  return Math.round(v * f) / f;
}

/** Variação entre dois valores. Percentual só quando o valor inicial é diferente de zero. */
export function variation(initial: number | null | undefined, current: number | null | undefined) {
  if (!isNum(initial) || !isNum(current)) return { abs: null, pct: null };
  const abs = round(current - initial, 2);
  const pct = initial !== 0 ? round(((current - initial) / Math.abs(initial)) * 100, 1) : null;
  return { abs, pct };
}

/** Interpretação da direção conforme o instrumento. Nunca presume sem direção conhecida. */
export function directionReading(direction: 'maior_pior' | 'maior_melhor' | 'indefinida', abs: number | null): string {
  if (abs === null) return 'Sem dados suficientes';
  if (abs === 0) return 'Sem variação';
  if (direction === 'indefinida') return 'Direção de interpretação não definida para este parâmetro';
  const up = abs > 0;
  if (direction === 'maior_pior') return up ? 'Aumento (escores maiores indicam maior impacto)' : 'Redução (escores menores indicam menor impacto)';
  return up ? 'Aumento (escores maiores indicam melhor condição)' : 'Redução (escores menores indicam pior condição)';
}
