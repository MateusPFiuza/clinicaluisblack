import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { FileText, Plus } from 'lucide-react';
import { store, useCollection, useRecord } from '@/data/store';
import { usePatientMap, useSettings } from '@/data/hooks';
import type { ReportTemplate } from '@/domain/types';
import { ASSESSMENT_TYPE_LABEL, REPORT_TEMPLATE_LABEL } from '@/domain/labels';
import { buildReportHtml, reportNumber } from '@/domain/reportBuilder';
import { nextReportCounter } from '@/data/session';
import { fmtDate } from '@/lib/format';
import { Badge, Card, CardHeader, Empty, Field, PageHeader, Segmented, Select, useToast } from '@/components/ui';

export default function ReportsPage() {
  const [params] = useSearchParams();
  const reports = useCollection('reports').slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const patients = useCollection('patients').sort((a, b) => a.fullName.localeCompare(b.fullName));
  const assessments = useCollection('assessments');
  const pm = usePatientMap();
  const settings = useSettings();
  const nav = useNavigate();
  const toast = useToast();
  const pre = useRecord('assessments', params.get('avaliacao') ?? undefined);
  const [pid, setPid] = useState(pre?.patientId ?? params.get('paciente') ?? '');
  const [aid, setAid] = useState(pre?.id ?? '');
  const [cid, setCid] = useState('');
  const [template, setTemplate] = useState<ReportTemplate>('completo');
  const [audience, setAudience] = useState<'tecnica' | 'paciente'>('tecnica');
  const [filter, setFilter] = useState('');
  const pa = useMemo(() => assessments.filter((a) => a.patientId === pid).sort((a, b) => b.date.localeCompare(a.date)), [assessments, pid]);
  const needsCompare = template === 'comparativo' || template === 'evolucao';

  async function create() {
    const patient = pm.get(pid);
    if (!patient) return toast('Selecione o paciente.', 'error');
    const a = pa.find((x) => x.id === aid);
    const c = pa.find((x) => x.id === cid);
    if (needsCompare && (!a || !c)) return toast('Selecione as duas avaliações para comparação.', 'error');
    const counter = await nextReportCounter();
    const number = reportNumber(counter);
    const title = REPORT_TEMPLATE_LABEL[template];
    const html = buildReportHtml({ template, audience, number, title, patient, assessment: a, compare: c, professional: store.user ?? undefined, settings, logoUrl: settings.logo ? new URL(settings.logo, location.origin).href : undefined });
    const r = await store.save('reports', { patientId: patient.id, assessmentId: a?.id, compareAssessmentId: c?.id, template, audience, number, title, html, sections: [], status: 'rascunho' });
    nav(`/relatorios/${r.id}`);
  }

  const list = reports.filter((r) => !filter || r.status === filter);
  return (
    <div className="animate-in">
      <PageHeader title="Relatórios" subtitle="Gere relatórios a partir das avaliações. O texto pode ser revisado antes da emissão." />
      <Card className="mb-5">
        <CardHeader title="Novo relatório" icon={<Plus className="h-4 w-4" />} />
        <div className="grid gap-3 p-5 md:grid-cols-3">
          <Field label="Paciente"><Select value={pid} onChange={(e) => { setPid(e.target.value); setAid(''); setCid(''); }} placeholder="Selecione" options={patients.map((p) => ({ value: p.id, label: p.fullName }))} /></Field>
          <Field label="Modelo"><Select value={template} onChange={(e) => setTemplate(e.target.value as ReportTemplate)} options={Object.entries(REPORT_TEMPLATE_LABEL).map(([value, label]) => ({ value, label }))} /></Field>
          <Field group label="Linguagem"><Segmented value={audience} onChange={setAudience} options={[{ value: 'tecnica', label: 'Técnica' }, { value: 'paciente', label: 'Para o paciente' }]} /></Field>
          <Field label={needsCompare ? 'Avaliação atual' : 'Avaliação de origem'}><Select value={aid} onChange={(e) => setAid(e.target.value)} placeholder={pid ? 'Sem avaliação vinculada' : 'Selecione o paciente'} options={pa.map((a) => ({ value: a.id, label: `${fmtDate(a.date)} · ${ASSESSMENT_TYPE_LABEL[a.type]}` }))} /></Field>
          {needsCompare && <Field label="Avaliação de referência"><Select value={cid} onChange={(e) => setCid(e.target.value)} placeholder="Selecione" options={pa.filter((a) => a.id !== aid).map((a) => ({ value: a.id, label: `${fmtDate(a.date)} · ${ASSESSMENT_TYPE_LABEL[a.type]}` }))} /></Field>}
          <div className="flex items-end"><button className="btn-primary" disabled={!pid} onClick={create}><FileText className="h-4 w-4" />Gerar rascunho</button></div>
        </div>
      </Card>
      <Card>
        <CardHeader title={`Relatórios (${list.length})`} action={<Select value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Todos" options={[{ value: 'rascunho', label: 'Rascunhos' }, { value: 'emitido', label: 'Emitidos' }]} />} />
        {list.length === 0 ? <Empty title="Nenhum relatório" /> : (
          <ul className="divide-y divide-line">
            {list.map((r) => (
              <li key={r.id}><button className="flex w-full flex-wrap items-center gap-3 px-5 py-3 text-left text-sm hover:bg-ink/[0.03]" onClick={() => nav(`/relatorios/${r.id}`)}>
                <span className="w-28 font-mono text-xs">{r.number}</span>
                <span className="min-w-40 flex-1">{pm.get(r.patientId)?.fullName ?? 'Paciente'}</span>
                <span className="text-muted">{REPORT_TEMPLATE_LABEL[r.template]}</span>
                <Badge>{r.audience === 'paciente' ? 'Paciente' : 'Técnico'}</Badge>
                <Badge tone={r.status === 'emitido' ? 'healthy' : 'pending'}>{r.status === 'emitido' ? `Emitido ${fmtDate(r.issuedAt)}` : 'Rascunho'}</Badge>
              </button></li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
