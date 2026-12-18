import { useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ClipboardList, Plus } from 'lucide-react';
import { useCollection } from '@/data/store';
import { usePatientMap, useProfessionalName } from '@/data/hooks';
import { ASSESSMENT_STATUS_LABEL, ASSESSMENT_TYPE_LABEL } from '@/domain/labels';
import { fmtDate, normalize } from '@/lib/format';
import { Avatar, Badge, Card, ClassificationBadge, Empty, Input, PageHeader, Select } from '@/components/ui';

export default function AssessmentsPage() {
  const all = useCollection('assessments');
  const pm = usePatientMap();
  const proName = useProfessionalName();
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const status = params.get('status') ?? '';
  const mes = params.get('mes') ?? '';
  const tipo = params.get('tipo') ?? '';
  const q = params.get('q') ?? '';
  const set = (k: string, v: string) => { const p = new URLSearchParams(params); v ? p.set(k, v) : p.delete(k); setParams(p, { replace: true }); };
  const list = useMemo(() => all.filter((a) => {
    if (status === 'abertas' && ['concluida', 'retificada', 'arquivada'].includes(a.status)) return false;
    if (status === 'concluidas' && !['concluida', 'retificada'].includes(a.status)) return false;
    if (status && !['abertas', 'concluidas'].includes(status) && a.status !== status) return false;
    if (mes && !a.date.startsWith(mes)) return false;
    if (tipo && a.type !== tipo) return false;
    if (q && !normalize(pm.get(a.patientId)?.fullName ?? '').includes(normalize(q))) return false;
    return true;
  }).sort((a, b) => b.date.localeCompare(a.date)), [all, status, mes, tipo, q, pm]);

  return (
    <div className="animate-in">
      <PageHeader title="Avaliações" subtitle="Todas as avaliações vocais registradas." actions={<button className="btn-primary" onClick={() => nav('/avaliacoes/nova')}><Plus className="h-4 w-4" />Nova avaliação</button>} />
      <Card className="mb-4 grid gap-2 p-3 sm:grid-cols-4">
        <Input placeholder="Buscar por paciente" value={q} onChange={(e) => set('q', e.target.value)} />
        <Select value={status} onChange={(e) => set('status', e.target.value)} placeholder="Todos os estados" options={[{ value: 'abertas', label: 'Não concluídas' }, { value: 'concluidas', label: 'Concluídas e retificadas' }, ...Object.entries(ASSESSMENT_STATUS_LABEL).map(([value, label]) => ({ value, label }))]} />
        <Select value={tipo} onChange={(e) => set('tipo', e.target.value)} placeholder="Todos os tipos" options={Object.entries(ASSESSMENT_TYPE_LABEL).map(([value, label]) => ({ value, label }))} />
        <Input type="month" value={mes} onChange={(e) => set('mes', e.target.value)} aria-label="Mês" />
      </Card>
      <Card className="overflow-hidden">
        {list.length === 0 ? <Empty icon={<ClipboardList className="h-5 w-5" />} title="Nenhuma avaliação encontrada" /> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-surface2 text-left text-xs text-muted"><tr>{['Data', 'Paciente', 'Tipo', 'Estado', 'Classificação final', 'Profissional', 'Módulos'].map((h) => <th key={h} className="px-4 py-3 font-medium">{h}</th>)}</tr></thead>
              <tbody className="divide-y divide-line">
                {list.map((a) => {
                  const p = pm.get(a.patientId);
                  const done = a.modules.filter((m) => ['concluido', 'nao_aplica'].includes(a.moduleState[m] ?? '')).length;
                  return (
                    <tr key={a.id} className="cursor-pointer hover:bg-ink/[0.03]" onClick={() => nav(`/avaliacoes/${a.id}`)}>
                      <td className="whitespace-nowrap px-4 py-3">{fmtDate(a.date)}</td>
                      <td className="px-4 py-3"><div className="flex items-center gap-2"><Avatar name={p?.fullName ?? '?'} size={28} />{p?.fullName}</div></td>
                      <td className="px-4 py-3">{ASSESSMENT_TYPE_LABEL[a.type]}</td>
                      <td className="px-4 py-3"><Badge tone={['concluida', 'retificada'].includes(a.status) ? 'healthy' : 'pending'}>{ASSESSMENT_STATUS_LABEL[a.status]}</Badge></td>
                      <td className="px-4 py-3">{a.finalClassification ? <ClassificationBadge value={a.finalClassification} /> : '—'}</td>
                      <td className="px-4 py-3 text-xs">{proName(a.professionalId)}</td>
                      <td className="px-4 py-3 tabular-nums text-xs">{done}/{a.modules.length}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
