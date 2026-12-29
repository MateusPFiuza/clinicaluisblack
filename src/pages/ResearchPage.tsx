import { useMemo, useState } from 'react';
import { DateInput } from '@/components/DateInput';
import { Download, FlaskConical, Plus, Trash2 } from 'lucide-react';
import { store, useCollection, useCurrentUser, useStoreVersion } from '@/data/store';
import { useSettings } from '@/data/hooks';
import { can } from '@/domain/permissions';
import type { ResearchGroup } from '@/domain/types';
import { CLASSIFICATION_LABEL, DEMAND_LABEL, VOCAL_PROFILES } from '@/domain/labels';
import { PROTOCOLS } from '@/domain/protocols';
import { buildDataset } from '@/domain/research';
import { describe, frequencies } from '@/domain/stats';
import { downloadCSV, downloadJSON, downloadXLSX } from '@/lib/export';
import { fmtNum } from '@/lib/format';
import { Card, CardHeader, Empty, Field, Input, Modal, Notice, PageHeader, Select, TextArea, useConfirm, useToast } from '@/components/ui';
import { ChartBox, Donut, SimpleBar } from '@/components/charts';

export default function ResearchPage() {
  useStoreVersion();
  const groups = useCollection('researchGroups');
  const user = useCurrentUser();
  const settings = useSettings();
  const toast = useToast();
  const confirm = useConfirm();
  const [gid, setGid] = useState('');
  const [edit, setEdit] = useState<Partial<ResearchGroup> | null>(null);
  const g = groups.find((x) => x.id === gid) ?? groups[0];
  const writable = can(user?.role, 'write', 'researchGroups');

  // Os dados são lidos de forma interna e só saem pseudonimizados. No servidor isso
  // corresponde a uma função SQL restrita ao perfil de pesquisa (ver supabase/migrations).
  const data = useMemo(() => g ? buildDataset({
    patients: store.raw('patients'), assessments: store.raw('assessments'), consents: store.raw('consents'),
    filters: g.filters, requireConsent: g.requireConsent, salt: g.id, a4: settings.a4,
  }) : null, [g, settings.a4, store.raw('patients'), store.raw('assessments'), store.raw('consents')]); // eslint-disable-line react-hooks/exhaustive-deps

  const metricNames = useMemo(() => [...new Set((data?.rows ?? []).flatMap((r) => Object.keys(r.metrics)))].sort(), [data]);
  const flat = (data?.rows ?? []).map((r) => ({ id: r.id, faixa_etaria: r.faixaEtaria, idade: r.idade, sexo: r.sexo, perfil_vocal: r.perfilVocal, demanda: r.demanda, classificacao: r.classificacao, data_avaliacao: r.dataAvaliacao, ...Object.fromEntries(metricNames.map((m) => [m, r.metrics[m] ?? null])) }));
  const exp = async (kind: 'csv' | 'xlsx' | 'json') => {
    if (!g) return;
    const name = `pesquisa-${g.name.replace(/\W+/g, '-').toLowerCase()}`;
    if (kind === 'csv') downloadCSV(flat, `${name}.csv`);
    if (kind === 'json') downloadJSON({ grupo: g.name, gerado_em: new Date().toISOString(), pseudonimizado: true, linhas: flat }, `${name}.json`);
    if (kind === 'xlsx') await downloadXLSX(flat, `${name}.xlsx`);
    void store.audit('exportar', 'researchGroups', g.id, `Exportação ${kind.toUpperCase()} pseudonimizada (${flat.length} linhas)`);
    toast('Exportação concluída e registrada.');
  };

  return (
    <div className="animate-in">
      <PageHeader title="Pesquisa científica" subtitle="Conjuntos de dados pseudonimizados para análise descritiva." actions={writable && <button className="btn-primary" onClick={() => setEdit({ name: '', filters: {}, requireConsent: true })}><Plus className="h-4 w-4" />Novo grupo</button>} />
      <div className="mb-4"><Notice tone="info" title="Proteção de dados">Exportações não incluem nome, CPF, telefone, e-mail ou endereço. Por padrão só entram pacientes com consentimento específico para pesquisa. O uso em estudos exige aprovação ética própria. Os cálculos são descritivos e não substituem análise estatística formal.</Notice></div>
      {groups.length === 0 ? <Card><Empty icon={<FlaskConical className="h-5 w-5" />} title="Nenhum grupo de pesquisa" text="Crie um grupo definindo os critérios de inclusão." /></Card> : (
        <>
          <Card className="mb-4 flex flex-wrap items-center gap-2 p-3">
            <Select value={g?.id} onChange={(e) => setGid(e.target.value)} options={groups.map((x) => ({ value: x.id, label: x.name }))} />
            {writable && g && <><button className="btn-ghost text-xs" onClick={() => setEdit(g)}>Editar critérios</button><button className="btn-ghost p-1.5 text-patho" aria-label="Excluir grupo" onClick={async () => { if (await confirm({ title: 'Excluir grupo', text: 'Excluir este grupo de pesquisa? Os dados clínicos não são afetados.', danger: true, confirm: 'Excluir' })) { await store.remove('researchGroups', g.id); setGid(''); } }}><Trash2 className="h-4 w-4" /></button></>}
            <div className="ml-auto flex gap-2">
              <button className="btn-outline" onClick={() => exp('csv')}><Download className="h-4 w-4" />CSV</button>
              <button className="btn-outline" onClick={() => exp('xlsx')}><Download className="h-4 w-4" />XLSX</button>
              <button className="btn-outline" onClick={() => exp('json')}><Download className="h-4 w-4" />JSON</button>
            </div>
          </Card>
          {g && data && (
            <div className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-3">
                <Card className="p-4"><div className="text-xs text-muted">Participantes incluídos</div><div className="font-serif text-3xl font-semibold">{data.rows.length}</div></Card>
                <Card className="p-4"><div className="text-xs text-muted">Excluídos sem consentimento</div><div className="font-serif text-3xl font-semibold">{data.excludedNoConsent}</div></Card>
                <Card className="p-4"><div className="text-xs text-muted">Aprovação ética</div><div className="mt-2 text-sm">{g.ethicsApproval || 'Não informada'}</div></Card>
              </div>
              <div className="grid gap-4 lg:grid-cols-2">
                <ChartBox title="Classificação vocal" empty={!data.rows.length}><Donut data={frequencies(data.rows.map((r) => r.classificacao)).map((f) => ({ name: CLASSIFICATION_LABEL[f.value as keyof typeof CLASSIFICATION_LABEL] ?? f.value, value: f.count, key: f.value }))} colors={data.rows.length ? frequencies(data.rows.map((r) => r.classificacao)).map((f) => f.value === 'saudavel' ? 'rgb(var(--healthy))' : f.value === 'patologica' ? 'rgb(var(--patho))' : 'rgb(var(--pending))') : undefined} /></ChartBox>
                <ChartBox title="Faixa etária" empty={!data.rows.length}><SimpleBar data={frequencies(data.rows.map((r) => r.faixaEtaria)).map((f) => ({ name: f.value, value: f.count }))} /></ChartBox>
              </div>
              <Card>
                <CardHeader title="Estatística descritiva" subtitle="Última avaliação concluída de cada participante no período. Desvio-padrão amostral; quartis por interpolação linear." />
                {metricNames.length === 0 ? <Empty title="Sem métricas no período" /> : (
                  <div className="overflow-x-auto"><table className="w-full text-sm">
                    <thead className="bg-surface2 text-left text-xs text-muted"><tr>{['Variável', 'n', 'Ausentes', 'Média', 'DP', 'Mediana', 'Q1', 'Q3', 'Mín', 'Máx'].map((h) => <th key={h} className="px-3 py-2 font-medium">{h}</th>)}</tr></thead>
                    <tbody className="divide-y divide-line">
                      {metricNames.map((m) => { const s = describe(data.rows.map((r) => r.metrics[m])); return (
                        <tr key={m}><td className="px-3 py-2">{m}</td>{[s.n, s.missing].map((v, i) => <td key={i} className="px-3 py-2 tabular-nums">{v}</td>)}{[s.mean, s.sd, s.median, s.q1, s.q3, s.min, s.max].map((v, i) => <td key={i} className="px-3 py-2 tabular-nums">{fmtNum(v)}</td>)}</tr>
                      ); })}
                    </tbody>
                  </table></div>
                )}
              </Card>
            </div>
          )}
        </>
      )}
      <Modal wide open={!!edit} onClose={() => setEdit(null)} title="Grupo de pesquisa" footer={<>
        <button className="btn-outline" onClick={() => setEdit(null)}>Cancelar</button>
        <button className="btn-primary" disabled={!edit?.name?.trim()} onClick={async () => { const r = await store.save('researchGroups', edit!); setGid(r.id); setEdit(null); toast('Grupo salvo.'); }}>Salvar</button>
      </>}>
        {edit && (() => { const f = edit.filters ?? {}; const setF = (p: object) => setEdit({ ...edit, filters: { ...f, ...p } }); return (
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Nome do grupo" className="sm:col-span-2"><Input value={edit.name ?? ''} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
            <Field label="Descrição" className="sm:col-span-2"><TextArea value={edit.description ?? ''} onChange={(e) => setEdit({ ...edit, description: e.target.value })} /></Field>
            <Field label="Classificação vocal"><Select value={f.classification ?? ''} onChange={(e) => setF({ classification: e.target.value })} placeholder="Todas" options={Object.entries(CLASSIFICATION_LABEL).map(([value, label]) => ({ value, label }))} /></Field>
            <Field label="Perfil vocal"><Select value={f.vocalProfile ?? ''} onChange={(e) => setF({ vocalProfile: e.target.value })} placeholder="Todos" options={VOCAL_PROFILES} /></Field>
            <Field label="Idade mínima"><Input type="number" value={f.ageMin ?? ''} onChange={(e) => setF({ ageMin: e.target.value === '' ? undefined : Number(e.target.value) })} /></Field>
            <Field label="Idade máxima"><Input type="number" value={f.ageMax ?? ''} onChange={(e) => setF({ ageMax: e.target.value === '' ? undefined : Number(e.target.value) })} /></Field>
            <Field label="Profissão contém"><Input value={f.profession ?? ''} onChange={(e) => setF({ profession: e.target.value })} /></Field>
            <Field label="Demanda vocal"><Select value={f.demand ?? ''} onChange={(e) => setF({ demand: e.target.value })} placeholder="Todas" options={Object.entries(DEMAND_LABEL).map(([value, label]) => ({ value, label }))} /></Field>
            <Field label="Avaliações a partir de"><DateInput value={f.from ?? ''} onChange={(iso) => setF({ from: iso })} /></Field>
            <Field label="Até"><DateInput value={f.to ?? ''} onChange={(iso) => setF({ to: iso })} /></Field>
            <Field label="Instrumento (opcional)"><Select value={f.instrument ?? ''} onChange={(e) => setF({ instrument: e.target.value })} placeholder="Todas as métricas" options={PROTOCOLS.filter((p) => p.selfReport).map((p) => ({ value: p.id, label: p.acronym }))} /></Field>
            <Field label="Aprovação ética (CEP/CAAE)"><Input value={edit.ethicsApproval ?? ''} onChange={(e) => setEdit({ ...edit, ethicsApproval: e.target.value })} /></Field>
            <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" checked={!!edit.requireConsent} onChange={(e) => setEdit({ ...edit, requireConsent: e.target.checked })} />Incluir somente pacientes com consentimento ativo para pesquisa (recomendado)</label>
          </div>
        ); })()}
      </Modal>
    </div>
  );
}
