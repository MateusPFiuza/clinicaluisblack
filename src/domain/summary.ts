import type { Assessment } from './types';
import { PROTOCOL_BY_ID } from './protocols';
import { computeInstrument, grbasiString, attemptsStats, szRatio, type InstrumentEntry } from './scoring';
import { CAPEV_PARAMS, ACOUSTIC_FIELDS } from './derive';
import { rangeSummary, midiToNote, noteToMidi } from './music';
import { CLASSIFICATION_LABEL } from './labels';

export interface SummarySection { key: string; title: string; lines: string[]; table?: { head: string[]; rows: (string | number)[][] } }

const n = (v: unknown) => (v === null || v === undefined || v === '' ? null : Number(v));
const fmt = (v: number | null | undefined, d = 2) => (v === null || v === undefined || !Number.isFinite(v) ? '-' : v.toLocaleString('pt-BR', { maximumFractionDigits: d }));

export function instrumentRows(a: Assessment) {
  const rows: (string | number)[][] = [];
  for (const e of (a.data?.autoavaliacao?.entries ?? []) as InstrumentEntry[]) {
    const m = PROTOCOL_BY_ID[e.protocolId];
    if (!m) continue;
    const r = computeInstrument(e, m);
    let result: string;
    if (m.scoring === 'edtv') result = `Frequência ${fmt(r.frequency)} / Intensidade ${fmt(r.intensity)} (0-48 cada)`;
    else result = r.total !== null ? `${fmt(r.total)}${m.range ? ` (${m.range[0]}-${m.range[1]})` : ''}` : r.missing ? `Incompleto (${r.missing} item(ns) sem resposta)` : 'Não calculado';
    const doms = (m.domains ?? []).map((d) => r.domains[d.key] != null ? `${d.label}: ${fmt(r.domains[d.key])}` : null).filter(Boolean).join('; ');
    rows.push([m.acronym + (e.moment ? ` (${e.moment})` : ''), result, doms || '-', e.version || '-']);
  }
  return rows;
}

export function summarize(a: Assessment, a4 = 440): SummarySection[] {
  const d = a.data ?? {};
  const out: SummarySection[] = [];
  const q = d.anamnese?.queixa ?? {};
  if (q.principal || q.motivo) out.push({ key: 'queixa', title: 'Queixa principal', lines: [q.principal, q.motivo && q.motivo !== q.principal ? `Motivo da consulta: ${q.motivo}` : '', q.objetivos ? `Objetivos: ${q.objetivos}` : ''].filter(Boolean) });
  const h = d.anamnese?.saude ?? {};
  const hist = Object.entries(h).filter(([k, v]) => v && !k.endsWith('(detalhe)') && !['Não', 'Não sabe', 'Não avaliado'].includes(String(v))).map(([k, v]) => `${k}: ${v}${h[k + ' (detalhe)'] ? ` (${h[k + ' (detalhe)']})` : ''}`);
  if (hist.length) out.push({ key: 'historico', title: 'Histórico relevante', lines: hist });
  const sy = Object.entries(d.anamnese?.sintomas ?? {}).filter(([, v]: any) => v?.freq && !['Nunca', 'Não avaliado'].includes(v.freq))
    .map(([k, v]: any) => `${k} (${[v.freq, v.int !== 'Não avaliado' && v.int, v.dur, v.ctx].filter(Boolean).join(', ').toLowerCase()})`);
  if (sy.length) out.push({ key: 'sintomas', title: 'Sintomas vocais relatados', lines: [sy.join('; ')] });
  const ct = d.anamnese?.canto ?? {};
  const singer = ([['estilos', 'Estilos'], ['funcao', 'Função'], ['tempo', 'Tempo de canto'], ['formacaoTecnica', 'Aula de canto'], ['ensaios', 'Ensaios por semana'], ['apresentacoes', 'Apresentações por semana'], ['duracaoApres', 'Duração da apresentação'], ['retorno', 'Retorno'], ['ouveBem', 'Consegue se ouvir bem'], ['auditivo', 'Queixa auditiva após uso'], ['aqueceTempo', 'Aquecimento'], ['recuperacao', 'Recuperação da voz após cantar']] as const)
    .filter(([k]) => (Array.isArray(ct[k]) ? ct[k].length : ct[k])).map(([k, l]) => `${l}: ${Array.isArray(ct[k]) ? ct[k].join(', ') : ct[k]}`);
  if (singer.length) out.push({ key: 'perfil_canto', title: 'Perfil de canto', lines: singer });

  const rows = instrumentRows(a);
  if (rows.length) out.push({ key: 'autoavaliacao', title: 'Autoavaliação', lines: [], table: { head: ['Instrumento', 'Resultado', 'Domínios', 'Versão'], rows } });

  const per: string[] = [];
  const g = d.perceptivo?.grbasi;
  if (g?.values && Object.keys(g.values).length) per.push(`GRBASI: ${grbasiString(g.values)}${g.sample ? ` (amostra: ${g.sample})` : ''}`);
  const cp = d.perceptivo?.capev?.params;
  if (cp) {
    const parts = CAPEV_PARAMS.filter((p) => cp[p.key]?.value != null && cp[p.key]?.mode !== 'NA').map((p) => `${p.label} ${cp[p.key].value}/100 ${cp[p.key].mode === 'I' ? '(I)' : '(C)'}`);
    if (parts.length) per.push(`CAPE-V: ${parts.join('; ')}`);
    if (d.perceptivo.capev.resonance) per.push(`Ressonância: ${d.perceptivo.capev.resonance}`);
  }
  if (d.perceptivo?.notes) per.push(d.perceptivo.notes);
  if (per.length) out.push({ key: 'perceptivo', title: 'Avaliação perceptivo-auditiva', lines: per });

  const r = d.respiratoria;
  if (r) {
    const lines: string[] = [];
    ['tipo', 'modo', 'cpfa'].forEach((k) => r[k] && lines.push(`${k === 'cpfa' ? 'Coordenação pneumofonoarticulatória' : k === 'tipo' ? 'Tipo respiratório' : 'Modo respiratório'}: ${r[k]}`));
    const tr: (string | number)[][] = [];
    for (const t of ['a', 'i', 'u', 's', 'z']) {
      const st = attemptsStats((r.tmf?.[t] ?? []).map(n));
      if (st.n) tr.push([`/${t}/`, (r.tmf[t] as any[]).filter((x) => x != null && x !== '').map((x) => fmt(n(x), 1)).join(' · '), fmt(st.mean, 1), fmt(st.max, 1)]);
    }
    const sz = szRatio((r.tmf?.s ?? []).map(n), (r.tmf?.z ?? []).map(n), r.szMethod ?? 'maior');
    if (sz != null) lines.push(`Relação s/z: ${fmt(sz)} (método: ${r.szMethod === 'media' ? 'médias' : 'maiores valores'})`);
    if (r.notes) lines.push(r.notes);
    if (lines.length || tr.length) out.push({ key: 'respiratoria', title: 'Avaliação respiratória e aerodinâmica', lines, table: tr.length ? { head: ['Tarefa', 'Tentativas (s)', 'Média (s)', 'Maior (s)'], rows: tr } : undefined });
  }

  const me = d.musculoesqueletica?.items ?? {};
  const meLines = Object.entries(me).filter(([, v]: any) => v?.grade && !v.grade.startsWith('Não') && v.grade !== 'Ausência de alteração').map(([k, v]: any) => `${k}: ${v.grade}${v.side ? ` (${v.side})` : ''}`);
  const meOk = Object.entries(me).filter(([, v]: any) => v?.grade === 'Ausência de alteração').map(([k]) => k);
  if (meOk.length) meLines.push(`Sem alteração: ${meOk.join(', ')}`);
  if (meLines.length || d.musculoesqueletica?.notes) out.push({ key: 'musculo', title: 'Avaliação musculoesquelética', lines: [...meLines, d.musculoesqueletica?.notes].filter(Boolean) as string[] });

  const vf = d.voz_falada?.params ?? {};
  const vfl = Object.entries(vf).map(([k, v]: any) => [k, (Array.isArray(v) ? v : [v]).filter((x: any) => x && !String(x).startsWith('Não avaliad'))] as const).filter(([, v]) => v.length).map(([k, v]) => `${k}: ${v.join(', ')}`);
  if (vfl.length || d.voz_falada?.notes) out.push({ key: 'falada', title: 'Avaliação funcional da voz falada', lines: [...vfl, d.voz_falada?.notes].filter(Boolean) as string[] });

  const vc = d.voz_cantada;
  if (vc) {
    const lines: string[] = [];
    if (vc.style) lines.push(`Estilo: ${vc.style}`);
    const rg = vc.range ?? {};
    const tot = rangeSummary(rg.lowest, rg.highest, a4);
    const cmf = rangeSummary(rg.comfLow, rg.comfHigh, a4);
    const nn = (x?: string) => { const m = noteToMidi(x); return m === null ? '-' : midiToNote(m); };
    if (tot) lines.push(`Extensão vocal: ${nn(rg.lowest)} a ${nn(rg.highest)} (${tot.semitones} semitons, ${fmt(tot.octaves)} oitavas; ${fmt(tot.lowHz)} a ${fmt(tot.highHz)} Hz)`);
    if (cmf) lines.push(`Tessitura confortável: ${nn(rg.comfLow)} a ${nn(rg.comfHigh)} (${cmf.semitones} semitons)`);
    if (rg.passage1 || rg.passage2) lines.push(`Passagens: ${[rg.passage1, rg.passage2].filter(Boolean).join(' e ')}${rg.passageHow?.length ? ` (${[].concat(rg.passageHow).join(', ').toLowerCase()})` : ''}`);
    const pl = Object.entries(vc.params ?? {}).filter(([, v]: any) => v && !String(v).startsWith('Não')).map(([k, v]) => `${k}: ${v}`);
    lines.push(...pl.slice(0, 30));
    if (vc.notes) lines.push(vc.notes);
    if (lines.length) out.push({ key: 'cantada', title: 'Avaliação da voz cantada', lines });
  }

  const ac = d.acustica;
  if (ac?.measures) {
    const rows = ACOUSTIC_FIELDS.filter((f) => n(ac.measures[f.key]) != null && (f.key !== 'intensity' || ac.intensityCalibrated)).map((f) => [f.label, `${fmt(n(ac.measures[f.key]))} ${f.unit}`]);
    if (ac.measures.formants) rows.push(['Formantes', ac.measures.formants]);
    if (rows.length) out.push({ key: 'acustica', title: 'Avaliação acústica', lines: [ac.software ? `Software/método: ${ac.software}` : '', ac.sample ? `Amostra: ${ac.sample}` : '', ac.extractionCriteria ? `Critérios de extração: ${ac.extractionCriteria}` : '', ac.spectroNotes ?? ''].filter(Boolean), table: { head: ['Parâmetro', 'Valor'], rows } });
  }

  const est = (d.estimulabilidade?.tests ?? []) as any[];
  if (est.length) out.push({ key: 'estimulabilidade', title: 'Estimulabilidade', lines: est.map((t) => `${t.technique}: ${t.response ?? 'não registrada'}${t.raterPerception ? ` (${t.raterPerception})` : ''}`) });

  const s = d.sintese ?? {};
  if (s.potencialidades) out.push({ key: 'potencialidades', title: 'Potencialidades vocais', lines: [s.potencialidades] });
  if (s.limitacoes) out.push({ key: 'limitacoes', title: 'Limitações identificadas', lines: [s.limitacoes] });
  if (s.impacto) out.push({ key: 'impacto', title: 'Impacto funcional', lines: [s.impacto] });

  const c = d.conclusao ?? {};
  const cl = d.classificacao?.value;
  const concl: string[] = [];
  if (cl) concl.push(`Classificação vocal: ${cl === 'pendente' ? 'Classificação pendente ou inconclusiva' : CLASSIFICATION_LABEL[cl as keyof typeof CLASSIFICATION_LABEL]}`);
  if (c.hipotese) concl.push(`Conclusão fonoaudiológica: ${c.hipotese}`);
  if (c.diagnosticoMedico) concl.push(`Diagnóstico médico informado: ${c.diagnosticoMedico}`);
  if (c.grau) concl.push(`Grau de alteração observado: ${c.grau}`);
  if (c.prognostico) concl.push(`Prognóstico: ${c.prognostico}`);
  if (c.encaminhamento) concl.push(`Encaminhamento: ${c.encaminhamento}`);
  if (c.examesNecessarios) concl.push(`Exames complementares necessários: ${c.examesNecessarios}`);
  if (c.indicacao) concl.push(`Indicação terapêutica: ${c.indicacao}`);
  if (c.objetivos) concl.push(`Objetivos: ${c.objetivos}`);
  if (c.conduta) concl.push(`Conduta: ${c.conduta}`);
  if (concl.length) out.push({ key: 'conclusao', title: 'Conclusão', lines: concl });
  return out;
}
