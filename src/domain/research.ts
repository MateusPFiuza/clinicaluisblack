import type { Assessment, Patient, PatientConsent, ResearchFilters } from './types';
import { deriveMetrics } from './derive';

/** Identificador pseudonimizado estável por grupo (FNV-1a). Não é reversível pela aplicação. */
export function pseudonym(patientId: string, salt: string) {
  let h = 0x811c9dc5;
  for (const ch of `${salt}:${patientId}`) { h ^= ch.charCodeAt(0); h = Math.imul(h, 0x01000193) >>> 0; }
  return `P-${h.toString(36).toUpperCase().padStart(7, '0')}`;
}

export function hasResearchConsent(patientId: string, consents: PatientConsent[]) {
  const c = consents.filter((x) => x.patientId === patientId && x.kind === 'pesquisa').sort((a, b) => b.date.localeCompare(a.date))[0];
  return !!c && c.granted && !c.revokedAt;
}

const ageAt = (birth?: string) => (birth ? Math.floor((Date.now() - new Date(birth).getTime()) / (365.25 * 864e5)) : null);

export interface ResearchRow {
  id: string;
  faixaEtaria: string;
  idade: number | null;
  sexo: string;
  perfilVocal: string;
  demanda: string;
  classificacao: string;
  dataAvaliacao: string;
  metrics: Record<string, number>;
}

export function buildDataset(opts: {
  patients: Patient[]; assessments: Assessment[]; consents: PatientConsent[]; filters: ResearchFilters;
  requireConsent: boolean; salt: string; a4?: number;
}): { rows: ResearchRow[]; excludedNoConsent: number } {
  const f = opts.filters;
  let excluded = 0;
  const rows: ResearchRow[] = [];
  for (const p of opts.patients) {
    const age = ageAt(p.birthDate);
    if (f.classification && p.classification !== f.classification) continue;
    if (f.vocalProfile && !p.vocalProfiles.includes(f.vocalProfile)) continue;
    if (f.demand && p.vocalDemand !== f.demand) continue;
    if (f.profession && !(p.profession ?? '').toLowerCase().includes(f.profession.toLowerCase())) continue;
    if (f.ageMin != null && (age == null || age < f.ageMin)) continue;
    if (f.ageMax != null && (age == null || age > f.ageMax)) continue;
    if (opts.requireConsent && !hasResearchConsent(p.id, opts.consents)) { excluded++; continue; }
    const done = opts.assessments
      .filter((a) => a.patientId === p.id && ['concluida', 'retificada'].includes(a.status))
      .filter((a) => (!f.from || a.date >= f.from) && (!f.to || a.date <= f.to))
      .sort((a, b) => b.date.localeCompare(a.date));
    const last = done[0];
    const metrics: Record<string, number> = {};
    if (last) for (const m of deriveMetrics(last, opts.a4)) if (!f.instrument || m.key.startsWith(f.instrument)) metrics[m.label] = m.value;
    rows.push({
      id: pseudonym(p.id, opts.salt), idade: age,
      faixaEtaria: age == null ? 'Sem data' : age < 18 ? '<18' : age < 30 ? '18-29' : age < 45 ? '30-44' : age < 60 ? '45-59' : '60+',
      sexo: p.sex || 'Não informado', perfilVocal: p.vocalProfiles.join('/') || 'Não informado', demanda: p.vocalDemand || 'Não informada',
      classificacao: p.classification, dataAvaliacao: last?.date ?? '', metrics,
    });
  }
  return { rows, excludedNoConsent: excluded };
}
