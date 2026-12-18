import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Copy, FileDown, Printer, RefreshCw, Send } from 'lucide-react';
import { store, useRecord } from '@/data/store';
import { useProfessionals, useSettings } from '@/data/hooks';
import { buildReportHtml } from '@/domain/reportBuilder';
import { REPORT_TEMPLATE_LABEL } from '@/domain/labels';
import { downloadBlob } from '@/lib/export';
import { fmtDateTime } from '@/lib/format';
import { Badge, Empty, Notice, useConfirm, useToast } from '@/components/ui';

export default function ReportEditorPage() {
  const { id } = useParams();
  const r = useRecord('reports', id);
  const patient = useRecord('patients', r?.patientId);
  const a = useRecord('assessments', r?.assessmentId);
  const c = useRecord('assessments', r?.compareAssessmentId);
  const settings = useSettings();
  const pros = useProfessionals();
  const nav = useNavigate();
  const toast = useToast();
  const confirm = useConfirm();
  const ref = useRef<HTMLDivElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const [saved, setSaved] = useState(true);
  const issued = r?.status === 'emitido';

  useEffect(() => { if (ref.current && r && ref.current.innerHTML !== r.html && saved) ref.current.innerHTML = r.html; }, [r?.id, r?.html]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => window.clearTimeout(timer.current), []);
  if (!r || !patient) return <Empty title="Relatório não encontrado" action={<Link to="/relatorios" className="btn-outline">Voltar</Link>} />;

  const onInput = () => {
    setSaved(false);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(async () => { await store.save('reports', { id: r.id, html: ref.current!.innerHTML }); setSaved(true); }, 800);
  };
  const regenerate = async () => {
    if (!(await confirm({ title: 'Regenerar conteúdo', text: 'O texto atual será substituído pelo conteúdo gerado a partir da avaliação. Edições manuais serão perdidas.', danger: true, confirm: 'Regenerar' }))) return;
    const pro = pros.find((p) => p.id === (a?.professionalId ?? r.createdBy)) ?? store.user ?? undefined;
    const html = buildReportHtml({ template: r.template, audience: r.audience, number: r.number, title: r.title, patient, assessment: a, compare: c, professional: pro, settings, logoUrl: settings.logo ? new URL(settings.logo, location.origin).href : undefined });
    await store.save('reports', { id: r.id, html });
    if (ref.current) ref.current.innerHTML = html;
    toast('Conteúdo regenerado.');
  };
  const issue = async () => {
    if (!(await confirm({ title: 'Emitir relatório', text: 'Após a emissão o documento fica bloqueado para edição e a emissão é registrada no histórico. Confirma a revisão do conteúdo?', confirm: 'Emitir' }))) return;
    await store.save('reports', { id: r.id, html: ref.current!.innerHTML, status: 'emitido', issuedAt: new Date().toISOString(), issuedBy: store.user?.id, issueVersion: (r.issueVersion ?? 0) + 1 }, { audit: 'emitir', detail: r.number });
    toast('Relatório emitido.');
  };
  const duplicate = async () => {
    const reason = await confirm({ title: 'Nova versão', text: 'Uma nova versão em rascunho será criada a partir deste relatório emitido, que permanece preservado.', requireReason: true });
    if (!reason) return;
    const n = await store.save('reports', { ...r, id: undefined, status: 'rascunho', issuedAt: undefined, issuedBy: undefined, number: `${r.number.split('-v')[0]}-v${(r.issueVersion ?? 1) + 1}`, issueVersion: r.issueVersion } as any, { detail: `Nova versão: ${reason}` });
    nav(`/relatorios/${n.id}`);
  };
  const printIt = () => { void store.audit('exportar', 'reports', r.id, 'Impressão/PDF'); window.print(); };
  const exportDoc = () => {
    const css = '.muted{color:#6b706c;font-size:9.5pt}table{border-collapse:collapse;width:100%}th,td{border:1px solid #ccc;padding:4px 6px;text-align:left}h2{border-bottom:1px solid #ddd}';
    const doc = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><title>${r.number}</title><style>body{font-family:Georgia,serif;font-size:11pt}${css}</style></head><body>${ref.current?.innerHTML ?? r.html}</body></html>`;
    downloadBlob(new Blob(['\ufeff', doc], { type: 'application/msword' }), `${r.number}.doc`);
    void store.audit('exportar', 'reports', r.id, 'Exportação .doc');
  };

  return (
    <div className="animate-in">
      <div className="no-print mb-4 flex flex-wrap items-center gap-2">
        <button className="btn-ghost" onClick={() => nav('/relatorios')}><ArrowLeft className="h-4 w-4" />Relatórios</button>
        <div className="mr-auto">
          <div className="font-medium">{REPORT_TEMPLATE_LABEL[r.template]} · <span className="font-mono text-sm">{r.number}</span></div>
          <div className="text-xs text-muted">{patient.fullName} · {r.audience === 'paciente' ? 'linguagem para o paciente' : 'linguagem técnica'} · {issued ? `emitido em ${fmtDateTime(r.issuedAt)}` : saved ? 'salvo' : 'salvando...'}</div>
        </div>
        {issued ? <Badge tone="healthy">Emitido</Badge> : <Badge tone="pending">Rascunho</Badge>}
        {!issued && <button className="btn-outline" onClick={regenerate}><RefreshCw className="h-4 w-4" />Regenerar</button>}
        <button className="btn-outline" onClick={printIt}><Printer className="h-4 w-4" />Imprimir / PDF</button>
        <button className="btn-outline" onClick={exportDoc}><FileDown className="h-4 w-4" />Word (.doc)</button>
        {issued ? <button className="btn-outline" onClick={duplicate}><Copy className="h-4 w-4" />Nova versão</button> : <button className="btn-primary" onClick={issue}><Send className="h-4 w-4" />Emitir</button>}
      </div>
      {!issued && <div className="no-print mb-4"><Notice tone="info">Clique no documento para editar o texto. Para PDF, use Imprimir e escolha "Salvar como PDF". O arquivo Word é gerado em formato .doc compatível (HTML).</Notice></div>}
      <div className="print-area mx-auto max-w-[210mm] rounded-lg bg-white p-[18mm] shadow-sm ring-1 ring-line">
        <div ref={ref} className="report-doc outline-none" contentEditable={!issued} suppressContentEditableWarning onInput={onInput} />
      </div>
    </div>
  );
}
