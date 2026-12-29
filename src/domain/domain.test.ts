import { describe as d, expect, it } from 'vitest';
import { computeInstrument, qvvStandardScore, grbasiString, attemptsStats, szRatio, variation, directionReading } from './scoring';
import { noteToMidi, midiToFreq, rangeSummary, midiToNote } from './music';
import { describe, quantile } from './stats';
import { ageFrom, fmtDate, cpfValid } from '../lib/format';

d('IDV (soma de itens)', () => {
  it('calcula 0-120 com todos os itens', () => {
    const r = computeInstrument({ id: '1', protocolId: 'idv', mode: 'itens', responses: Array(30).fill(2) });
    expect(r.total).toBe(60);
    expect(r.complete).toBe(true);
  });
  it('não trata itens em branco como zero', () => {
    const resp = Array(30).fill(1);
    resp[4] = null;
    const r = computeInstrument({ id: '1', protocolId: 'idv', mode: 'itens', responses: resp });
    expect(r.total).toBeNull();
    expect(r.missing).toBe(1);
    expect(r.complete).toBe(false);
  });
  it('rejeita valores fora da escala', () => {
    const resp = Array(30).fill(1);
    resp[0] = 5;
    const r = computeInstrument({ id: '1', protocolId: 'idv', mode: 'itens', responses: resp });
    expect(r.total).toBeNull();
    expect(r.errors.length).toBeGreaterThan(0);
  });
  it('máximo é 120', () => {
    expect(computeInstrument({ id: '1', protocolId: 'idv', mode: 'itens', responses: Array(30).fill(4) }).total).toBe(120);
  });
  it('IDV-10 vai de 0 a 40', () => {
    expect(computeInstrument({ id: '1', protocolId: 'idv10', mode: 'itens', responses: Array(10).fill(4) }).total).toBe(40);
  });
  it('registro manual valida intervalo', () => {
    const r = computeInstrument({ id: '1', protocolId: 'idv', mode: 'manual', manualTotal: 130 });
    expect(r.total).toBeNull();
    expect(r.errors[0]).toMatch(/fora do intervalo/);
  });
});

d('QVV (fórmula V-RQOL)', () => {
  it('todos 1 -> 100', () => {
    const r = computeInstrument({ id: '1', protocolId: 'qvv', mode: 'itens', responses: Array(10).fill(1) });
    expect(r.total).toBe(100);
    expect(r.domains.fisico).toBe(100);
    expect(r.domains.socioemocional).toBe(100);
  });
  it('todos 5 -> 0', () => {
    expect(computeInstrument({ id: '1', protocolId: 'qvv', mode: 'itens', responses: Array(10).fill(5) }).total).toBe(0);
  });
  it('caso misto', () => {
    // bruto = 20, n = 10 -> 100 - (10/40)*100 = 75
    const resp = [2, 2, 2, 2, 2, 2, 2, 2, 2, 2];
    expect(qvvStandardScore(resp, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10])).toBe(75);
    // físico: itens 1,2,3,6,7,9 = 3,1,1,1,1,1 -> bruto 8, n 6 -> 100 - (2/24)*100 = 91.67
    const r2 = [3, 1, 1, 5, 5, 1, 1, 5, 1, 5];
    expect(qvvStandardScore(r2, [1, 2, 3, 6, 7, 9])).toBeCloseTo(91.67, 2);
    expect(qvvStandardScore(r2, [4, 5, 8, 10])).toBe(0);
  });
  it('item em branco -> sem escore', () => {
    const resp: (number | null)[] = Array(10).fill(1);
    resp[9] = null;
    const r = computeInstrument({ id: '1', protocolId: 'qvv', mode: 'itens', responses: resp });
    expect(r.total).toBeNull();
    expect(r.domains.fisico).toBe(100);
    expect(r.domains.socioemocional).toBeNull();
  });
});

d('EDTV', () => {
  it('frequência e intensidade separadas', () => {
    const r = computeInstrument({ id: '1', protocolId: 'edtv', mode: 'itens', edtvFreq: Array(8).fill(3), edtvInt: Array(8).fill(6) });
    expect(r.frequency).toBe(24);
    expect(r.intensity).toBe(48);
  });
});

d('GRBASI e aerodinâmica', () => {
  it('string', () => {
    expect(grbasiString({ G: 2, R: 1, B: 2, A: 0, S: 1, I: 1 })).toBe('G2 R1 B2 A0 S1 I1');
    expect(grbasiString({ G: 1 })).toBe('G1 R– B– A– S– I–');
  });
  it('tentativas', () => {
    expect(attemptsStats([10, 12, null, 0])).toEqual({ mean: 11, max: 12, n: 2 });
  });
  it('relação s/z', () => {
    expect(szRatio([15, 18], [12, 16], 'maior')).toBe(1.13);
    expect(szRatio([15, 18], [12, 16], 'media')).toBe(1.18);
    expect(szRatio([15], [], 'maior')).toBeNull();
  });
  it('variação e direção', () => {
    expect(variation(40, 20)).toEqual({ abs: -20, pct: -50 });
    expect(variation(0, 5)).toEqual({ abs: 5, pct: null });
    expect(directionReading('maior_pior', -20)).toMatch(/Redução/);
    expect(directionReading('indefinida', 3)).toMatch(/não definida/);
  });
});

d('Música', () => {
  it('notas', () => {
    expect(noteToMidi('C4')).toBe(60);
    expect(noteToMidi('A4')).toBe(69);
    expect(noteToMidi('Db4')).toBe(61);
    expect(noteToMidi('C#4')).toBe(61);
    expect(noteToMidi('Dó#4')).toBe(61);
    expect(noteToMidi('sib2')).toBe(46);
    expect(noteToMidi('Sol3')).toBe(55);
    expect(noteToMidi('H4')).toBeNull();
    expect(midiToNote(61)).toBe('C#4');
  });
  it('frequências', () => {
    expect(midiToFreq(69)).toBe(440);
    expect(midiToFreq(60)).toBeCloseTo(261.63, 2);
    expect(midiToFreq(69, 442)).toBe(442);
  });
  it('extensão', () => {
    expect(rangeSummary('C3', 'C5')).toMatchObject({ semitones: 24, octaves: 2 });
    expect(rangeSummary('C5', 'C3')).toBeNull();
  });
});

d('Estatística', () => {
  it('descritiva', () => {
    const r = describe([1, 2, 3, 4, null]);
    expect(r).toMatchObject({ n: 4, missing: 1, mean: 2.5, median: 2.5, min: 1, max: 4, q1: 1.75, q3: 3.25 });
    expect(r.sd).toBeCloseTo(1.29, 2);
  });
  it('quantil', () => {
    expect(quantile([1, 2, 3, 4, 5], 0.5)).toBe(3);
  });
});

d('Formatação', () => {
  it('data', () => {
    expect(fmtDate('2026-03-05')).toBe('05/03/2026');
  });
  it('idade', () => {
    expect(ageFrom('2000-12-18', new Date(2026, 11, 17))).toBe(25);
    expect(ageFrom('2000-12-17', new Date(2026, 11, 17))).toBe(26);
  });
  it('cpf', () => {
    expect(cpfValid('529.982.247-25')).toBe(true);
    expect(cpfValid('111.111.111-11')).toBe(false);
  });
});

import { buildReportHtml, esc, reportNumber } from './reportBuilder';
import { defaultSettings } from '@/data/defaults';
d('relatórios', () => {
  it('escapa HTML e numera', () => {
    expect(esc('<b>"x"</b>')).toBe('&lt;b&gt;&quot;x&quot;&lt;/b&gt;');
    expect(reportNumber(7, new Date(2026, 0, 1))).toBe('LB-2026-0007');
  });
  it('não inclui tabelas técnicas na versão para o paciente', () => {
    const patient: any = { fullName: '<script>', vocalProfiles: [], purposes: [] };
    const a: any = { type: 'inicial', date: '2026-01-01', data: { autoavaliacao: { entries: [{ id: '1', protocolId: 'idv10', mode: 'manual', manualTotal: 12 }] }, conclusao: { hipotese: 'teste' } } };
    const tec = buildReportHtml({ template: 'completo', audience: 'tecnica', number: 'X', title: 'T', patient, assessment: a, settings: defaultSettings() });
    const pac = buildReportHtml({ template: 'completo', audience: 'paciente', number: 'X', title: 'T', patient, assessment: a, settings: defaultSettings() });
    expect(tec).toContain('<table><thead>');
    expect(tec).not.toContain('<script>');
    expect(pac).not.toContain('Autoavaliação</h2>');
    expect(pac).toContain('teste');
  });
});

import { buildDataset, pseudonym } from './research';
d('pesquisa', () => {
  it('pseudonimiza de forma estável e sem identificadores diretos', () => {
    expect(pseudonym('abc', 'g1')).toBe(pseudonym('abc', 'g1'));
    expect(pseudonym('abc', 'g1')).not.toBe(pseudonym('abc', 'g2'));
    const p: any = { id: 'p1', fullName: 'Fulano', cpf: '123', vocalProfiles: [], purposes: [], classification: 'saudavel', status: 'ativo' };
    const r = buildDataset({ patients: [p], assessments: [], consents: [], filters: {}, requireConsent: true, salt: 's' });
    expect(r.rows.length).toBe(0);
    expect(r.excludedNoConsent).toBe(1);
    const c: any = { patientId: 'p1', kind: 'pesquisa', granted: true, date: '2026-01-01' };
    const r2 = buildDataset({ patients: [p], assessments: [], consents: [c], filters: {}, requireConsent: true, salt: 's' });
    expect(JSON.stringify(r2.rows)).not.toContain('Fulano');
    expect(JSON.stringify(r2.rows)).not.toContain('123');
  });
});
