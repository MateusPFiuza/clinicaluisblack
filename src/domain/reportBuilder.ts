import type { Assessment, Patient, Professional, ReportTemplate, Settings } from './types';
import { summarize, type SummarySection } from './summary';
import { deriveMetrics } from './derive';
import { directionReading, variation } from './scoring';
import { ASSESSMENT_TYPE_LABEL, CLASSIFICATION_LABEL } from './labels';

export const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const date = (iso?: string) => (iso ? iso.slice(0, 10).split('-').reverse().join('/') : '');
const num = (v: number | null | undefined, d = 2) => (v == null ? '-' : v.toLocaleString('pt-BR', { maximumFractionDigits: d }));

/** Seções incluídas por modelo. */
export const TEMPLATE_SECTIONS: Record<ReportTemplate, string[] | 'all'> = {
  completo: 'all',
  resumido: ['queixa', 'perceptivo', 'potencialidades', 'limitacoes', 'conclusao'],
  voz_falada: ['queixa', 'historico', 'sintomas', 'autoavaliacao', 'perceptivo', 'respiratoria', 'musculo', 'falada', 'acustica', 'estimulabilidade', 'conclusao'],
  voz_cantada: ['queixa', 'historico', 'sintomas', 'perfil_canto', 'autoavaliacao', 'perceptivo', 'respiratoria', 'cantada', 'acustica', 'estimulabilidade', 'conclusao'],
  evolucao: ['conclusao'],
  comparativo: [],
  alta: ['potencialidades', 'conclusao'],
  acompanhamento: ['queixa', 'conclusao'],
  encaminhamento: ['queixa', 'perceptivo', 'conclusao'],
  protocolos: ['autoavaliacao', 'perceptivo', 'respiratoria', 'acustica'],
};

const PATIENT_SECTIONS = ['queixa', 'potencialidades', 'limitacoes', 'conclusao'];

function sectionHtml(s: SummarySection, audience: 'tecnica' | 'paciente') {
  let h = `<h2>${esc(s.title)}</h2>`;
  if (s.lines.length) h += s.lines.length === 1 ? `<p>${esc(s.lines[0])}</p>` : `<ul>${s.lines.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>`;
  if (s.table && audience === 'tecnica') {
    h += `<table><thead><tr>${s.table.head.map((x) => `<th>${esc(x)}</th>`).join('')}</tr></thead><tbody>${s.table.rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  }
  return h;
}

export function comparisonHtml(first: Assessment, last: Assessment, a4 = 440) {
  const m1 = deriveMetrics(first, a4);
  const m2 = deriveMetrics(last, a4);
  const keys = [...new Set([...m1, ...m2].map((m) => m.key))];
  const rows = keys.map((k) => {
    const a = m1.find((x) => x.key === k);
    const b = m2.find((x) => x.key === k);
    const meta = a ?? b!;
    const v = variation(a?.value, b?.value);
    return `<tr><td>${esc(meta.label)}</td><td>${num(a?.value)}</td><td>${num(b?.value)}</td><td>${v.abs != null ? (v.abs > 0 ? '+' : '') + num(v.abs) : '-'}</td><td>${v.pct != null ? num(v.pct, 1) + '%' : '-'}</td><td>${esc(directionReading(meta.direction, v.abs))}${a?.method && b?.method && a.method !== b.method ? ' (métodos diferentes)' : ''}</td></tr>`;
  });
  return `<h2>Comparação entre avaliações</h2><p class="muted">Avaliação de referência em ${date(first.date)} e avaliação atual em ${date(last.date)}. Diferenças numéricas não indicam, por si só, melhora ou piora clínica.</p>
<table><thead><tr><th>Parâmetro</th><th>${date(first.date)}</th><th>${date(last.date)}</th><th>Diferença</th><th>Variação</th><th>Leitura</th></tr></thead><tbody>${rows.join('') || '<tr><td colspan="6">Sem parâmetros comparáveis.</td></tr>'}</tbody></table>`;
}

export interface BuildInput {
  template: ReportTemplate;
  audience: 'tecnica' | 'paciente';
  number: string;
  title: string;
  patient: Patient;
  assessment?: Assessment;
  compare?: Assessment;
  professional?: Pick<Professional, 'name' | 'crfa'>;
  settings: Settings;
  logoUrl?: string;
  sections?: string[];
}

export function availableSections(a: Assessment | undefined, a4 = 440) {
  return a ? summarize(a, a4).map((s) => ({ key: s.key, title: s.title })) : [];
}

export function buildReportHtml(i: BuildInput): string {
  const { patient: p, assessment: a, settings: st } = i;
  const age = p.birthDate ? Math.floor((Date.now() - new Date(p.birthDate).getTime()) / (365.25 * 864e5)) : null;
  const all = a ? summarize(a, st.a4) : [];
  const tpl = TEMPLATE_SECTIONS[i.template];
  let secs = tpl === 'all' ? all : all.filter((s) => tpl.includes(s.key));
  if (i.sections) secs = all.filter((s) => i.sections!.includes(s.key));
  if (i.audience === 'paciente') secs = secs.filter((s) => PATIENT_SECTIONS.includes(s.key));

  let body = '';
  body += `<header style="display:flex;align-items:center;gap:16px;border-bottom:2px solid ${esc(st.colors.gold ?? '#B47D2A')};padding-bottom:10px;margin-bottom:14px">`;
  if (i.logoUrl) body += `<div style="background:${esc(st.colors.brand ?? '#181818')};padding:8px 12px;border-radius:6px"><img src="${esc(i.logoUrl)}" alt="Logo" style="height:34px"/></div>`;
  body += `<div><div style="font-weight:bold">${esc(st.reportHeader || st.instituteName)}</div><div class="muted">${esc([st.address, st.phone, st.email, st.site].filter(Boolean).join(' · '))}</div></div>`;
  body += `<div style="margin-left:auto;text-align:right" class="muted">Nº ${esc(i.number)}</div></header>`;
  body += `<h1>${esc(i.title)}</h1>`;
  body += `<p class="muted">Protocolo Integrado de Avaliação Vocal Luís Black (PIAV-LB). Metodologia clínica institucional, não constitui instrumento psicométrico validado de forma independente.</p>`;
  body += `<h2>Identificação</h2><table><tbody>
<tr><th>Paciente</th><td>${esc(p.socialName || p.fullName)}</td><th>Data de nascimento</th><td>${date(p.birthDate)}${age != null ? ` (${age} anos)` : ''}</td></tr>
<tr><th>Profissão</th><td>${esc(p.profession ?? '')}</td><th>Perfil vocal</th><td>${esc(p.vocalProfiles.join(', '))}</td></tr>
${a ? `<tr><th>Avaliação</th><td>${esc(ASSESSMENT_TYPE_LABEL[a.type])}</td><th>Data</th><td>${date(a.date)}</td></tr>` : ''}
</tbody></table>`;

  if (i.audience === 'paciente') {
    body += `<p>Este documento resume, em linguagem acessível, os principais pontos da sua avaliação vocal. Em caso de dúvida, converse com o fonoaudiólogo responsável.</p>`;
  }
  if ((i.template === 'comparativo' || i.template === 'evolucao') && a && i.compare) {
    const [f, l] = i.compare.date <= a.date ? [i.compare, a] : [a, i.compare];
    body += comparisonHtml(f, l, st.a4);
  }
  for (const s of secs) body += sectionHtml(s, i.audience);
  if (!secs.length && !i.compare) body += `<h2>Conteúdo</h2><p>[Escreva aqui o conteúdo do relatório.]</p>`;
  if (a?.finalClassification && !secs.some((s) => s.key === 'conclusao')) {
    body += `<p><strong>Classificação vocal:</strong> ${esc(a.finalClassification === 'pendente' ? 'Pendente ou inconclusiva' : CLASSIFICATION_LABEL[a.finalClassification])}</p>`;
  }

  body += `<div style="margin-top:40px">`;
  if (st.signatureImage) body += `<img src="${esc(st.signatureImage)}" alt="Imagem de assinatura" style="height:56px"/><br/>`;
  body += `<div style="border-top:1px solid #444;display:inline-block;min-width:260px;padding-top:4px">${esc(i.professional?.name ?? '')}<br/><span class="muted">Fonoaudiólogo(a)${i.professional?.crfa ? ` · CRFa ${esc(i.professional.crfa)}` : ''}</span></div>`;
  if (st.signatureImage) body += `<p class="muted">Imagem de assinatura inserida para identificação visual. Não constitui assinatura digital certificada.</p>`;
  body += `</div>`;
  body += `<footer class="muted" style="margin-top:28px;border-top:1px solid #ddd;padding-top:6px">${esc(st.reportFooter ?? '')}</footer>`;
  return body;
}

export function reportNumber(counter: number, d = new Date()) {
  return `LB-${d.getFullYear()}-${String(counter).padStart(4, '0')}`;
}
