import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Activity, CalendarClock, FileText, LineChart, UserPlus, Users } from 'lucide-react';
import { useCollection, useCurrentUser } from '@/data/store';
import { DEMAND_LABEL, VOICE_USE_LABEL, ASSESSMENT_TYPE_LABEL, ASSESSMENT_STATUS_LABEL } from '@/domain/labels';
import { AGE_BANDS, ageBand, ageFrom, fmtDate, todayISO } from '@/lib/format';
import { Card, CardHeader, ClassificationBadge, PageHeader, StatCard, Empty, Avatar } from '@/components/ui';
import { ChartBox, Donut, SimpleBar, SimpleLine } from '@/components/charts';
import { can, canSee } from '@/domain/permissions';

const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

export default function DashboardPage() {
  const user = useCurrentUser();
  const patients = useCollection('patients');
  const assessments = useCollection('assessments');
  const appts = useCollection('appointments');
  const nav = useNavigate();
  const today = todayISO();
  const ym = today.slice(0, 7);
  const clinical = canSee(user?.role, 'clinical');

  const k = useMemo(() => {
    const c = (f: (p: (typeof patients)[number]) => boolean) => patients.filter(f).length;
    return {
      total: patients.length,
      healthy: c((p) => p.classification === 'saudavel'),
      patho: c((p) => p.classification === 'patologica'),
      uncls: c((p) => p.classification === 'nao_classificada'),
      follow: c((p) => ['em_acompanhamento', 'em_terapia'].includes(p.status)),
      discharged: c((p) => p.status === 'alta'),
      pendingReturn: c((p) => !!p.nextReturn && p.nextReturn < today && !['alta', 'arquivado', 'inativo'].includes(p.status)),
      aTotal: assessments.length,
      aOpen: assessments.filter((a) => !['concluida', 'retificada', 'arquivada'].includes(a.status)).length,
      aDone: assessments.filter((a) => ['concluida', 'retificada'].includes(a.status)).length,
      aMonth: assessments.filter((a) => a.date.startsWith(ym)).length,
      reassess: appts.filter((a) => a.kind === 'reavaliacao' && a.start.slice(0, 10) >= today && !['cancelado'].includes(a.status)).length,
    };
  }, [patients, assessments, appts, today, ym]);

  const charts = useMemo(() => {
    const months: { name: string; key: string; value: number }[] = [];
    const now = new Date();
    for (let i = 11; i >= 0; i--) {
      const dt = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
      months.push({ key, name: `${MONTHS[dt.getMonth()]}/${String(dt.getFullYear()).slice(2)}`, value: assessments.filter((a) => a.date.startsWith(key)).length });
    }
    const growth = months.map((m) => ({ name: m.name, Pacientes: patients.filter((p) => (p.firstVisit ?? p.createdAt.slice(0, 10)).slice(0, 7) <= m.key).length }));
    const count = (vals: string[]) => {
      const mm = new Map<string, number>();
      vals.forEach((v) => mm.set(v, (mm.get(v) ?? 0) + 1));
      return [...mm.entries()].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
    };
    const ages = AGE_BANDS.map((b) => ({ name: b, value: patients.filter((p) => ageBand(ageFrom(p.birthDate)) === b).length })).filter((x) => x.value || x.name !== 'Sem data');
    return {
      months, growth, ages,
      demand: count(patients.map((p) => DEMAND_LABEL[p.vocalDemand ?? ''] ?? 'Não informada')),
      prof: count(patients.map((p) => p.profession || 'Não informada')).slice(0, 8),
      alteration: count(patients.filter((p) => p.classification === 'patologica').map((p) => p.alterationType || 'Não especificada')).slice(0, 8),
      use: count(patients.map((p) => VOICE_USE_LABEL[p.voiceUse ?? ''] ?? 'Não informado')),
    };
  }, [patients, assessments]);

  const recent = useMemo(() => {
    const pm = new Map(patients.map((p) => [p.id, p]));
    return [...assessments].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 6).map((a) => ({ a, p: pm.get(a.patientId) }));
  }, [assessments, patients]);

  const attention = useMemo(() => patients.filter((p) =>
    (p.nextReturn && p.nextReturn < today && !['alta', 'arquivado', 'inativo'].includes(p.status)) || p.classification === 'nao_classificada' || p.status === 'aguardando_exames',
  ).slice(0, 8), [patients, today]);

  const go = (q: string) => nav(`/pacientes?${q}`);

  return (
    <div className="animate-in">
      <PageHeader eyebrow={`Hoje, ${fmtDate(today)}`} title={`Olá, ${user?.name.split(' ')[0] === 'Dra.' || user?.name.split(' ')[0] === 'Dr.' ? user?.name.split(' ').slice(0, 2).join(' ') : user?.name.split(' ')[0]}`}
        subtitle="Visão consolidada da atividade clínica, calculada a partir dos registros cadastrados."
        actions={clinical ? <>
          <button className="btn-outline" onClick={() => nav('/avaliacoes/nova?tipo=reavaliacao')}><Activity className="h-4 w-4" />Reavaliação</button>
          <button className="btn-outline" onClick={() => nav('/relatorios')}><FileText className="h-4 w-4" />Gerar relatório</button>
        </> : can(user?.role, 'write', 'patients') ? <button className="btn-primary" onClick={() => nav('/pacientes/novo')}><UserPlus className="h-4 w-4" />Cadastrar paciente</button> : null} />

      <SectionLabel>Pacientes</SectionLabel>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <StatCard label="Pacientes cadastrados" value={k.total} onClick={() => go('')} icon={<Users className="h-4 w-4" />} />
        <StatCard label="Voz saudável" value={k.healthy} tone="healthy" onClick={() => go('cls=saudavel')} />
        <StatCard label="Voz patológica" value={k.patho} tone="patho" onClick={() => go('cls=patologica')} />
        <StatCard label="Não classificados" value={k.uncls} tone="pending" onClick={() => go('cls=nao_classificada')} />
        <StatCard label="Em acompanhamento" value={k.follow} onClick={() => go('status=acompanhamento')} hint="Acompanhamento e terapia" />
        <StatCard label="Com alta" value={k.discharged} tone="healthy" onClick={() => go('status=alta')} />
      </div>
      <SectionLabel>{clinical ? 'Avaliações e agenda' : 'Agenda'}</SectionLabel>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {clinical && <>
          <StatCard label="Avaliações realizadas" value={k.aTotal} onClick={() => nav('/avaliacoes')} />
          <StatCard label="Em andamento" value={k.aOpen} tone="pending" onClick={() => nav('/avaliacoes?status=abertas')} />
          <StatCard label="Concluídas" value={k.aDone} tone="healthy" onClick={() => nav('/avaliacoes?status=concluidas')} />
          <StatCard label="Avaliações no mês" value={k.aMonth} onClick={() => nav(`/avaliacoes?mes=${ym}`)} />
        </>}
        <StatCard label="Reavaliações programadas" value={k.reassess} onClick={() => nav('/agenda')} icon={<CalendarClock className="h-4 w-4" />} />
        <StatCard label="Retorno pendente" value={k.pendingReturn} tone="patho" onClick={() => go('retorno=pendente')} />
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <ChartBox title="Classificação vocal atual" empty={!k.total}>
          <Donut data={[{ name: 'Saudável', key: 'saudavel', value: k.healthy }, { name: 'Patológica', key: 'patologica', value: k.patho }, { name: 'Não classificada', key: 'nao_classificada', value: k.uncls }]}
            colors={['rgb(var(--healthy))', 'rgb(var(--patho))', 'rgb(var(--pending))']} onClick={(key) => go(`cls=${key}`)} centerLabel="pacientes" />
        </ChartBox>
        {clinical && <div className="lg:col-span-2"><ChartBox title="Avaliações realizadas por mês" empty={!assessments.length}><SimpleBar data={charts.months} /></ChartBox></div>}
        <ChartBox title="Faixa etária" empty={!k.total}><SimpleBar data={charts.ages} color="rgb(var(--gold))" /></ChartBox>
        <ChartBox title="Demanda vocal" empty={!k.total}><SimpleBar data={charts.demand} color="rgb(var(--copper))" /></ChartBox>
        <ChartBox title="Voz falada e voz cantada" empty={!k.total}><Donut data={charts.use} centerLabel="pacientes" /></ChartBox>
        <ChartBox title="Profissões" empty={!k.total} height={260}><SimpleBar data={charts.prof} horizontal onClick={(n) => go(`prof=${encodeURIComponent(n)}`)} /></ChartBox>
        {clinical && <ChartBox title="Tipo de alteração vocal registrada" empty={!charts.alteration.length} height={260}><SimpleBar data={charts.alteration} horizontal color="rgb(var(--patho))" /></ChartBox>}
        <ChartBox title="Evolução do número de pacientes" empty={!k.total} height={260}><SimpleLine data={charts.growth} lines={[{ key: 'Pacientes', name: 'Pacientes' }]} /></ChartBox>
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        {clinical && (
          <Card>
            <CardHeader title="Atividades recentes" icon={<Activity className="h-4 w-4" />} />
            {recent.length === 0 ? <Empty title="Nenhuma avaliação registrada" /> : (
              <ul className="divide-y divide-line">
                {recent.map(({ a, p }) => (
                  <li key={a.id}>
                    <button className="flex w-full items-center gap-3 px-5 py-3 text-left hover:bg-ink/[0.03]" onClick={() => nav(`/avaliacoes/${a.id}`)}>
                      <Avatar name={p?.fullName ?? '?'} size={32} />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-medium">{p?.socialName || p?.fullName}</div>
                        <div className="text-xs text-muted">{ASSESSMENT_TYPE_LABEL[a.type]} · {fmtDate(a.date)}</div>
                      </div>
                      <span className="text-xs text-muted">{ASSESSMENT_STATUS_LABEL[a.status]}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        )}
        <Card>
          <CardHeader title="Pacientes que necessitam de acompanhamento" subtitle="Retorno vencido, sem classificação ou aguardando exames" icon={<LineChart className="h-4 w-4" />} />
          {attention.length === 0 ? <Empty title="Nenhuma pendência" /> : (
            <ul className="divide-y divide-line">
              {attention.map((p) => (
                <li key={p.id}>
                  <button className="flex w-full items-center gap-3 px-5 py-3 text-left hover:bg-ink/[0.03]" onClick={() => nav(`/pacientes/${p.id}`)}>
                    <Avatar name={p.fullName} size={32} photo={p.photo} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium">{p.socialName || p.fullName}</div>
                      <div className="text-xs text-muted">
                        {p.nextReturn && p.nextReturn < today ? `Retorno vencido em ${fmtDate(p.nextReturn)}` : p.status === 'aguardando_exames' ? 'Aguardando exames' : 'Classificação pendente'}
                      </div>
                    </div>
                    <ClassificationBadge value={p.classification} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}

function SectionLabel({ children }: { children: string }) {
  return <div className="mb-2 mt-5 text-[11px] font-medium uppercase tracking-[0.14em] text-muted first:mt-0">{children}</div>;
}
