import { describe, expect, it } from 'vitest';
import { buildLinkForm, ITEM_TEXTS, itemTexts, SCALE_LABELS } from './itemTexts';
import { PROTOCOL_BY_ID } from './protocols';
import { computeInstrument, type InstrumentEntry } from './scoring';
import { mergeAnswers } from '@/data/patientLinks';
import { brToIso, maskDate } from '@/lib/format';

const entry = (id: string, responses: (number | null)[]) => ({ id: 'x', protocolId: id, mode: 'itens', responses } as InstrumentEntry);

describe('enunciados dos questionários', () => {
  it('têm a quantidade de itens do instrumento, sem repetição, com fonte', () => {
    for (const [id, s] of Object.entries(ITEM_TEXTS)) {
      expect(s.items.length, id).toBe(PROTOCOL_BY_ID[id].itemCount);
      expect(new Set(s.items).size, id).toBe(s.items.length);
      expect(s.url, id).toMatch(/^https:/);
    }
  });
  it('têm um rótulo para cada ponto da escala', () => {
    for (const [id, l] of Object.entries(SCALE_LABELS)) {
      const m = PROTOCOL_BY_ID[id];
      expect(l.length, id).toBe(m.itemMax! - m.itemMin! + 1);
    }
  });
  it('a pergunta cadastrada pela clínica prevalece', () => {
    expect(itemTexts('idv', { instrumentItems: { idv: ['a'] } } as never)).toEqual(['a']);
  });
  it('não monta link quando faltam as perguntas', () => {
    expect(buildLinkForm('idv10')).toBeNull();
    expect(buildLinkForm('idv')!.questions).toHaveLength(30);
    expect(buildLinkForm('edtv')!.questions).toHaveLength(16);
  });
  it('domínios da ESV, do IDCM e do IDCC usam cada item uma única vez', () => {
    for (const [id, max] of [['esv', [60, 32, 28]], ['idcm', [40, 40, 40]], ['idcc', [40, 40, 40]]] as const) {
      const m = PROTOCOL_BY_ID[id];
      expect(m.domains!.flatMap((d) => d.items!).sort((a, b) => a - b), id).toEqual(Array.from({ length: 30 }, (_, i) => i + 1));
      const r = computeInstrument(entry(id, Array(30).fill(4)), m);
      expect(r.total).toBe(120);
      expect(m.domains!.map((d) => r.domains[d.key])).toEqual(max);
    }
  });
});

describe('respostas enviadas pelo paciente', () => {
  const form = [buildLinkForm('edtv')!, buildLinkForm('qvv')!];
  const link = { form, submitted_at: '2026-01-10T12:00:00Z', answers: { edtv: Array.from({ length: 16 }, (_, i) => i % 7), qvv: Array(10).fill(1) } } as never;
  it('separam frequência e intensidade e não apagam registro anterior', () => {
    const old = entry('qvv', Array(10).fill(5));
    const out = mergeAnswers([old], link, () => 'v');
    expect(out).toHaveLength(3);
    expect(out[0]).toEqual(old);
    expect(out[1].edtvFreq).toEqual([0, 1, 2, 3, 4, 5, 6, 0]);
    expect(out[1].edtvInt).toEqual([1, 2, 3, 4, 5, 6, 0, 1]);
    expect(computeInstrument(out[2], PROTOCOL_BY_ID.qvv).total).toBe(100);
  });
});

describe('digitação de data', () => {
  it('aplica a máscara e só aceita data completa e existente', () => {
    expect(maskDate('15031990')).toBe('15/03/1990');
    expect(brToIso('15/03/1990')).toBe('1990-03-15');
    expect(brToIso('15/03/19')).toBeNull();
    expect(brToIso('31/02/1990')).toBeNull();
  });
});
