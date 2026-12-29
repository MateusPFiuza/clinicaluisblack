import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import clsx from 'clsx';
import { AlertTriangle, LineChart as LineIcon } from 'lucide-react';
import { useCollection } from '@/data/store';
import { useAssessmentsByPatient, useSettings } from '@/data/hooks';
import { deriveMetrics, vocalRange, type Metric } from '@/domain/derive';
import { directionReading, variation } from '@/domain/scoring';
import { ASSESSMENT_TYPE_LABEL, CLASSIFICATION_LABEL } from '@/domain/labels';
import { rangeSummary } from '@/domain/music';
import { fmtDate, fmtNum } from '@/lib/format';
import { Avatar, Card, CardHeader, ClassificationBadge, Empty, Field, Notice, PageHeader, Select } from '@/components/ui';
import { SimpleLine } from '@/components/charts';
import { Piano } from '@/components/clinical/Piano';
import { AudioPlayer } from '@/components/audio/AudioPlayer';

export default function EvolutionPage() {
  const [params, setParams] = useSearchParams();
  const patients = useCollection('patients').filter((p) => p.status !== 'arquivado').sort((a, b) => a.fullName.localeCompare(b.fullName));
  const pid = params.get('paciente') ?? '';
  const settings = useSettings();
  const all = useAssessmentsByPatient(pid);
  const done = useMemo(() => all.filter((a) => ['concluida', 'retificada'].includes(a.status)).slice().reverse(), [all]);
  const [selected, setSelected] = useState<string[]>([]);
  useEffect(() => { setSelected(done.map((a) => a.id)); }, [pid, done.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const chosen = done.filter((a) => selected.includes(a.id));
  const metrics = useMemo(() => chosen.map((a) => ({ a, m: deriveMetrics(a, settings.a4) })), [chosen, settings.a4]);
  const keys = useMemo(() => {
    const map = new Map<string, Metric & { n: number }>();
    for (const { m } of metrics) for (const x of m) map.set(x.key, { ...x, n: (map.get(x.key)?.n ?? 0) + 1 });
    return [...map.values()];
  }, [metrics]);
  const groups = [...new Set(keys.map((k) => k.group))];
  const [group, setGroup] = useState('');
  const g = group || groups[0] || '';
  const groupKeys = keys.filter((k) => k.group === g);
  const classes = useCollection('classifications').filter((c) => c.patientId === pid).sort((a, b) => a.date.localeCompare(b.date));
  const recordings = useCollection('recordings').filter((r) => r.patientId === pid);
  const [recA, setRecA] = useState('');
  const [recB, setRecB] = useState('');

  const chartData = metrics.map(({ a, m }) => Object.fromEntries([['name', fmtDate(a.date)], ...groupKeys.map((k) => [k.key, m.find((x) => x.key === k.key)?.value ?? null])]));
  const first = metrics[0];
  const last = metrics[metrics.length - 1];
  const rows = keys.map((k) => {
    const i = first?.m.find((x) => x.key === k.key);
    const c = last?.m.find((x) => x.key === k.key);
    const v = variation(i?.value, c?.value);
    const methodDiff = i?.method && c?.method && i.method !== c.method;
    return { k, i, c, v, methodDiff };
  });
  const rangeFirst = first ? vocalRange(first.a) : null;
  const rangeLast = last ? vocalRange(last.a) : null;
  const hasRange = rangeLast && (rangeLast.lowest != null || rangeLast.highest != null);

  return (
    <div className="animate-in">
      <PageHeader title="Evolução longitudinal" subtitle="Comparação entre avaliações concluídas, respeitando a direção de interpretação de cada instrumento." />
      <Card className="mb-5 grid gap-3 p-4 md:grid-cols-[320px_1fr]">
        <Field label="Paciente"><Select value={pid} onChange={(e) => setParams(e.target.value ? { paciente: e.target.value } : {}, { replace: true })} placeholder="Selecione" options={patients.map((p) => ({ value: p.id, label: p.fullName }))} /></Field>
        {pid && (
          <div>
            <div className="label">Avaliações incluídas</div>
            <div className="flex flex-wrap gap-1.5">
              {done.length === 0 && <span className="text-sm text-muted">Nenhuma avaliação concluída.</span>}
              {done.map((a) => (
                <button key={a.id} onClick={() => setSelected((s) => (s.includes(a.id) ? s.filter((x) => x !== a.id) : [...s, a.id]))} className={clsx('chip cursor-pointer transition', selected.includes(a.id) ? 'border-gold bg-gold/10 text-ink' : 'border-line text-muted')}>{fmtDate(a.date)} · {ASSESSMENT_TYPE_LABEL[a.type]}</button>
              ))}
            </div>
          </div>
        )}
      </Card>
      {!pid ? <EvolutionPicker onPick={(id) => setParams({ paciente: id }, { replace: true })} /> : chosen.length < 2 ? <Card><Empty title="Selecione ao menos duas avaliações concluídas" text="A comparação só é feita entre avaliações concluídas ou retificadas." /></Card> : (
        <div className="space-y-5">
          <Card>
            <CardHeader title="Gráfico por grupo" action={<Select value={g} onChange={(e) => setGroup(e.target.value)} options={groups} />} />
            <div className="h-72 p-4">{groupKeys.length ? <SimpleLine data={chartData} lines={groupKeys.slice(0, 8).map((k) => ({ key: k.key, name: k.label }))} /> : <Empty title="Sem dados" />}</div>
          </Card>
          <Card>
            <CardHeader title={`Inicial (${fmtDate(first.a.date)}) x atual (${fmtDate(last.a.date)})`} subtitle="A variação percentual só é calculada quando o valor inicial é diferente de zero." />
            <div className="overflow-x-auto"><table className="w-full text-sm">
              <thead className="bg-surface2 text-left text-xs text-muted"><tr>{['Parâmetro', 'Inicial', 'Atual', 'Diferença', 'Variação %', 'Leitura conforme o instrumento'].map((h) => <th key={h} className="px-4 py-2 font-medium">{h}</th>)}</tr></thead>
              <tbody className="divide-y divide-line">
                {rows.map(({ k, i, c, v, methodDiff }) => (
                  <tr key={k.key}>
                    <td className="px-4 py-2"><div className="font-medium">{k.label}</div><div className="text-[11px] text-muted">{k.group}</div></td>
                    <td className="px-4 py-2 tabular-nums">{i ? `${fmtNum(i.value)}${k.unit ? ` ${k.unit}` : ''}` : '-'}</td>
                    <td className="px-4 py-2 tabular-nums">{c ? `${fmtNum(c.value)}${k.unit ? ` ${k.unit}` : ''}` : '-'}</td>
                    <td className="px-4 py-2 tabular-nums">{v.abs != null ? (v.abs > 0 ? '+' : '') + fmtNum(v.abs) : '-'}</td>
                    <td className="px-4 py-2 tabular-nums">{v.pct != null ? `${v.pct > 0 ? '+' : ''}${fmtNum(v.pct, 1)}%` : '-'}</td>
                    <td className="px-4 py-2 text-xs">{directionReading(k.direction, v.abs)}{methodDiff && <div className="mt-1 flex items-center gap-1 text-pending"><AlertTriangle className="h-3 w-3" />Métodos ou versões diferentes entre as avaliações. Interpretar com cautela.</div>}</td>
                  </tr>
                ))}
              </tbody>
            </table></div>
            <div className="p-4"><Notice tone="info">Diferenças numéricas não indicam, por si só, melhora ou piora clínica. A interpretação cabe ao fonoaudiólogo, considerando condições de gravação, equipamento e método.</Notice></div>
          </Card>
          <div className="grid gap-5 lg:grid-cols-2">
            <Card>
              <CardHeader title="Histórico de classificação" />
              {classes.length === 0 ? <Empty title="Sem registros" /> : (
                <ol className="space-y-3 p-5">
                  {classes.map((c) => <li key={c.id} className="flex items-start gap-3 text-sm"><span className="w-20 shrink-0 tabular-nums text-muted">{fmtDate(c.date)}</span><div><ClassificationBadge value={c.classification} /><div className="mt-1 text-xs text-muted">{c.previous ? `Anterior: ${CLASSIFICATION_LABEL[c.previous]}. ` : ''}{c.justification}</div></div></li>)}
                </ol>
              )}
            </Card>
            <Card>
              <CardHeader title="Comparação de áudios" subtitle="Escute em sequência para comparação perceptiva." />
              <div className="space-y-3 p-5">
                <Select value={recA} onChange={(e) => setRecA(e.target.value)} placeholder="Gravação A" options={recordings.map((r) => ({ value: r.id, label: `${fmtDate(r.createdAt)} · ${r.name}` }))} />
                {recA && <AudioPlayer rec={recordings.find((r) => r.id === recA)!} />}
                <Select value={recB} onChange={(e) => setRecB(e.target.value)} placeholder="Gravação B" options={recordings.map((r) => ({ value: r.id, label: `${fmtDate(r.createdAt)} · ${r.name}` }))} />
                {recB && <AudioPlayer rec={recordings.find((r) => r.id === recB)!} />}
              </div>
            </Card>
          </div>
          {hasRange && (
            <Card>
              <CardHeader title="Extensão vocal: inicial x atual" subtitle={`Atual em destaque; marcações da avaliação inicial em contorno. A4 = ${settings.a4} Hz.`} />
              <div className="p-5">
                <Piano readOnly a4={settings.a4} marks={rangeLast!} compareMarks={rangeFirst ?? undefined} />
                <div className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                  <div>Inicial: {(() => { const r = rangeFirst && rangeSummary(rangeFirst.lowest, rangeFirst.highest, settings.a4); return r ? `${r.semitones} semitons (${fmtNum(r.octaves)} oitavas)` : 'não registrada'; })()}</div>
                  <div>Atual: {(() => { const r = rangeSummary(rangeLast!.lowest, rangeLast!.highest, settings.a4); return r ? `${r.semitones} semitons (${fmtNum(r.octaves)} oitavas)` : 'não registrada'; })()}</div>
                </div>
              </div>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}

/** Atalho: pacientes com duas ou mais avaliações concluídas, prontos para comparação. */
function EvolutionPicker({ onPick }: { onPick: (id: string) => void }) {
  const patients = useCollection('patients');
  const assessments = useCollection('assessments');
  const list = useMemo(() => patients.map((p) => {
    const done = assessments.filter((a) => a.patientId === p.id && ['concluida', 'retificada'].includes(a.status)).sort((x, y) => x.date.localeCompare(y.date));
    return { p, n: done.length, first: done[0]?.date, last: done[done.length - 1]?.date };
  }).filter((x) => x.n >= 2).sort((x, y) => (y.last ?? '').localeCompare(x.last ?? '')), [patients, assessments]);
  if (!list.length) return <Card><Empty icon={<LineIcon className="h-5 w-5" />} title="Nenhum paciente com duas avaliações concluídas" text="A evolução aparece quando o paciente tem ao menos duas avaliações concluídas." /></Card>;
  return (
    <Card>
      <CardHeader title="Pacientes prontos para comparação" subtitle="Com duas ou mais avaliações concluídas. Clique para abrir a evolução." icon={<LineIcon className="h-4 w-4" />} />
      <div className="grid gap-2 p-4 sm:grid-cols-2 xl:grid-cols-3">
        {list.map(({ p, n, first, last }) => (
          <button key={p.id} onClick={() => onPick(p.id)} className="flex min-w-0 items-center gap-3 rounded-xl border border-line bg-surface p-3 text-left transition hover:border-gold/60 hover:shadow-card">
            <Avatar name={p.fullName} photo={p.photo} size={38} />
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-medium">{p.socialName || p.fullName}</div>
              <div className="text-xs text-muted">{n} avaliações · {fmtDate(first)} a {fmtDate(last)}</div>
            </div>
            <ClassificationBadge value={p.classification} />
          </button>
        ))}
      </div>
    </Card>
  );
}
