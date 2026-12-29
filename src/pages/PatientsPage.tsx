import { useMemo, useState } from 'react';
import { DateInput } from '@/components/DateInput';
import { useNavigate, useSearchParams } from 'react-router-dom';
import clsx from 'clsx';
import { ClipboardPlus, Download, Filter, LayoutGrid, List, Pencil, Search, UserPlus, X } from 'lucide-react';
import { store, useCollection, useCurrentUser } from '@/data/store';
import { useProfessionals } from '@/data/hooks';
import type { Classification, Patient } from '@/domain/types';
import { CLASSIFICATION_LABEL, PURPOSES, STATUS_LABEL, VOCAL_PROFILES } from '@/domain/labels';
import { ageFrom, fmtDate, normalize, todayISO } from '@/lib/format';
import { downloadCSV } from '@/lib/export';
import { Avatar, Card, ClassificationBadge, Empty, Input, PageHeader, Select, StatusBadge, useToast } from '@/components/ui';
import { can, canSee, isClinician } from '@/domain/permissions';

type Tab = 'todos' | Classification;

export default function PatientsPage() {
  const user = useCurrentUser();
  const patients = useCollection('patients');
  const assessments = useCollection('assessments');
  const pros = useProfessionals();
  const nav = useNavigate();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const [view, setView] = useState<'tabela' | 'cards'>(() => (localStorage.getItem('lb-pview') as any) || 'tabela');
  const [showFilters, setShowFilters] = useState(false);
  const tab = (params.get('cls') as Tab) || 'todos';
  const q = params.get('q') ?? '';
  const f = {
    status: params.get('status') ?? '', profile: params.get('perfil') ?? '', purpose: params.get('finalidade') ?? '',
    prof: params.get('prof') ?? '', pro: params.get('profissional') ?? '', ageMin: params.get('idadeMin') ?? '', ageMax: params.get('idadeMax') ?? '',
    from: params.get('de') ?? '', to: params.get('ate') ?? '', retorno: params.get('retorno') ?? '',
  };
  const [sort, setSort] = useState<'nome' | 'ultima' | 'retorno' | 'idade'>('nome');
  const set = (k: string, v: string) => { const p = new URLSearchParams(params); if (v) p.set(k, v); else p.delete(k); setParams(p, { replace: true }); };
  const today = todayISO();
  const clinical = canSee(user?.role, 'clinical');

  const stats = useMemo(() => {
    const m = new Map<string, { n: number; last?: string }>();
    for (const a of assessments) {
      const s = m.get(a.patientId) ?? { n: 0 };
      s.n++;
      if (!s.last || a.date > s.last) s.last = a.date;
      m.set(a.patientId, s);
    }
    return m;
  }, [assessments]);

  const base = useMemo(() => patients.filter((p) => {
    if (q && !normalize(`${p.fullName} ${p.socialName ?? ''} ${p.profession ?? ''} ${p.email ?? ''} ${p.phone ?? ''}`).includes(normalize(q))) return false;
    if (f.status === 'acompanhamento') { if (!['em_acompanhamento', 'em_terapia'].includes(p.status)) return false; }
    else if (f.status && p.status !== f.status) return false;
    if (f.profile && !p.vocalProfiles.includes(f.profile)) return false;
    if (f.purpose && !p.purposes.includes(f.purpose)) return false;
    if (f.prof && (p.profession || 'Não informada') !== f.prof) return false;
    if (f.pro && p.professionalId !== f.pro) return false;
    const age = ageFrom(p.birthDate);
    if (f.ageMin && (age === null || age < Number(f.ageMin))) return false;
    if (f.ageMax && (age === null || age > Number(f.ageMax))) return false;
    if (f.from && (p.firstVisit ?? '') < f.from) return false;
    if (f.to && (p.firstVisit ?? '9999') > f.to) return false;
    if (f.retorno === 'pendente' && !(p.nextReturn && p.nextReturn < today && !['alta', 'arquivado', 'inativo'].includes(p.status))) return false;
    return true;
  }), [patients, q, f.status, f.profile, f.purpose, f.prof, f.pro, f.ageMin, f.ageMax, f.from, f.to, f.retorno, today]);

  const counts = { todos: base.length, saudavel: 0, patologica: 0, nao_classificada: 0 } as Record<Tab, number>;
  base.forEach((p) => counts[p.classification]++);
  const list = useMemo(() => {
    const l = base.filter((p) => tab === 'todos' || p.classification === tab);
    const s = [...l];
    s.sort((a, b) => {
      if (sort === 'ultima') return (stats.get(b.id)?.last ?? '').localeCompare(stats.get(a.id)?.last ?? '');
      if (sort === 'retorno') return (a.nextReturn ?? '9999').localeCompare(b.nextReturn ?? '9999');
      if (sort === 'idade') return (ageFrom(a.birthDate) ?? 999) - (ageFrom(b.birthDate) ?? 999);
      return a.fullName.localeCompare(b.fullName, 'pt-BR');
    });
    return s;
  }, [base, tab, sort, stats]);

  const activeFilters = Object.entries(f).filter(([, v]) => v).length;

  async function exportCsv() {
    if (!can(user?.role, 'export', 'patients')) return toast('Seu perfil não pode exportar pacientes.', 'error');
    downloadCSV(list.map((p) => ({
      Nome: p.fullName, 'Nome social': p.socialName, Idade: ageFrom(p.birthDate), Profissão: p.profession,
      'Perfil vocal': p.vocalProfiles.join(', '), Classificação: CLASSIFICATION_LABEL[p.classification],
      Situação: STATUS_LABEL[p.status], 'Última avaliação': fmtDate(stats.get(p.id)?.last), 'Próximo retorno': fmtDate(p.nextReturn),
      Avaliações: stats.get(p.id)?.n ?? 0,
    })), `pacientes-${today}.csv`);
    await store.audit('exportar', 'patients', undefined, `Exportação CSV de ${list.length} pacientes (sem CPF e contatos)`);
    toast('Exportação registrada no log de auditoria.');
  }

  const tabs: { v: Tab; label: string; dot: string }[] = [
    { v: 'todos', label: 'Todos os pacientes', dot: 'bg-ink/40' },
    { v: 'saudavel', label: 'Voz saudável', dot: 'bg-healthy' },
    { v: 'patologica', label: 'Voz patológica', dot: 'bg-patho' },
    { v: 'nao_classificada', label: 'Não classificados', dot: 'bg-pending' },
  ];

  return (
    <div className="animate-in">
      <PageHeader title="Pacientes" subtitle="Cadastro, classificação vocal e situação do acompanhamento."
        actions={<>
          <button className="btn-outline" onClick={exportCsv}><Download className="h-4 w-4" />Exportar</button>
          {can(user?.role, 'write', 'patients') && <button className="btn-primary" onClick={() => nav('/pacientes/novo')}><UserPlus className="h-4 w-4" />Novo paciente</button>}
        </>} />

      <div className="mb-4 flex flex-wrap gap-2">
        {tabs.map((t) => (
          <button key={t.v} onClick={() => set('cls', t.v === 'todos' ? '' : t.v)}
            className={clsx('flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium transition', tab === t.v ? 'border-brand bg-brand text-white dark:border-gold dark:bg-gold dark:text-brand' : 'border-line bg-surface hover:border-gold/50')}>
            <span className={clsx('h-2 w-2 rounded-full', t.dot)} />{t.label}
            <span className={clsx('rounded-full px-2 text-xs tabular-nums', tab === t.v ? 'bg-white/20' : 'bg-ink/5')}>{counts[t.v]}</span>
          </button>
        ))}
      </div>

      <Card className="mb-4 p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <Input className="pl-9" placeholder="Buscar por nome, profissão, e-mail ou telefone" value={q} onChange={(e) => set('q', e.target.value)} />
          </div>
          <button className={clsx('btn-outline', activeFilters && 'border-gold')} onClick={() => setShowFilters((s) => !s)}><Filter className="h-4 w-4" />Filtros{activeFilters ? ` (${activeFilters})` : ''}</button>
          <Select className="w-auto" value={sort} onChange={(e) => setSort(e.target.value as any)} options={[{ value: 'nome', label: 'Ordenar por nome' }, { value: 'ultima', label: 'Última avaliação' }, { value: 'retorno', label: 'Próximo retorno' }, { value: 'idade', label: 'Idade' }]} />
          <div className="flex rounded-lg border border-line p-0.5">
            <button className={clsx('rounded-md p-1.5', view === 'tabela' && 'bg-ink/10')} onClick={() => { setView('tabela'); localStorage.setItem('lb-pview', 'tabela'); }} aria-label="Tabela"><List className="h-4 w-4" /></button>
            <button className={clsx('rounded-md p-1.5', view === 'cards' && 'bg-ink/10')} onClick={() => { setView('cards'); localStorage.setItem('lb-pview', 'cards'); }} aria-label="Cards"><LayoutGrid className="h-4 w-4" /></button>
          </div>
        </div>
        {showFilters && (
          <div className="mt-3 grid gap-2 border-t border-line pt-3 sm:grid-cols-2 lg:grid-cols-4">
            <Select value={f.status} onChange={(e) => set('status', e.target.value)} placeholder="Situação: todas" options={[{ value: 'acompanhamento', label: 'Acompanhamento ou terapia' }, ...Object.entries(STATUS_LABEL).map(([value, label]) => ({ value, label }))]} />
            <Select value={f.profile} onChange={(e) => set('perfil', e.target.value)} placeholder="Perfil vocal: todos" options={VOCAL_PROFILES} />
            <Select value={f.purpose} onChange={(e) => set('finalidade', e.target.value)} placeholder="Finalidade: todas" options={PURPOSES} />
            <Select value={f.pro} onChange={(e) => set('profissional', e.target.value)} placeholder="Profissional: todos" options={pros.filter((p) => isClinician(p.role)).map((p) => ({ value: p.id, label: p.name }))} />
            <Input placeholder="Profissão" value={f.prof} onChange={(e) => set('prof', e.target.value)} />
            <div className="flex gap-2"><Input type="number" placeholder="Idade mín." value={f.ageMin} onChange={(e) => set('idadeMin', e.target.value)} /><Input type="number" placeholder="Idade máx." value={f.ageMax} onChange={(e) => set('idadeMax', e.target.value)} /></div>
            <div className="flex items-center gap-2"><DateInput value={f.from} onChange={(iso) => set('de', iso)} aria-label="Primeiro atendimento a partir de" /><DateInput value={f.to} onChange={(iso) => set('ate', iso)} aria-label="até" /></div>
            <div className="flex items-center gap-2">
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.retorno === 'pendente'} onChange={(e) => set('retorno', e.target.checked ? 'pendente' : '')} />Retorno pendente</label>
              <button className="btn-ghost ml-auto text-xs" onClick={() => setParams(tab !== 'todos' ? { cls: tab } : {}, { replace: true })}><X className="h-3.5 w-3.5" />Limpar</button>
            </div>
          </div>
        )}
      </Card>

      {list.length === 0 ? <Card><Empty icon={<Search className="h-5 w-5" />} title="Nenhum paciente encontrado" text="Ajuste a busca ou os filtros, ou cadastre um novo paciente." /></Card>
        : view === 'tabela' ? (
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-surface2 text-left text-xs text-muted">
                  <tr>{['Paciente', 'Perfil vocal', 'Classificação', 'Situação', 'Última avaliação', 'Próximo retorno', 'Aval.', ''].map((h) => <th key={h} className="whitespace-nowrap px-4 py-3 font-medium">{h}</th>)}</tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {list.map((p) => <Row key={p.id} p={p} st={stats.get(p.id)} today={today} clinical={clinical} />)}
                </tbody>
              </table>
            </div>
          </Card>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {list.map((p) => (
              <button key={p.id} onClick={() => nav(`/pacientes/${p.id}`)} className="card p-4 text-left transition hover:-translate-y-0.5 hover:border-gold/50">
                <div className="flex items-center gap-3">
                  <Avatar name={p.fullName} photo={p.photo} size={44} />
                  <div className="min-w-0"><div className="truncate font-medium">{p.socialName || p.fullName}</div><div className="text-xs text-muted">{ageFrom(p.birthDate) ?? '-'} anos · {p.profession || '-'}</div></div>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5"><ClassificationBadge value={p.classification} /><StatusBadge value={p.status} /></div>
                <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-muted">
                  <div>Última avaliação<div className="text-ink">{fmtDate(stats.get(p.id)?.last)}</div></div>
                  <div>Próximo retorno<div className={clsx(p.nextReturn && p.nextReturn < today ? 'text-patho' : 'text-ink')}>{fmtDate(p.nextReturn)}</div></div>
                </div>
              </button>
            ))}
          </div>
        )}
      <p className="mt-3 text-xs text-muted">{list.length} paciente(s) exibido(s).</p>
    </div>
  );
}

function Row({ p, st, today, clinical }: { p: Patient; st?: { n: number; last?: string }; today: string; clinical: boolean }) {
  const nav = useNavigate();
  return (
    <tr className="cursor-pointer hover:bg-ink/[0.03]" onClick={() => nav(`/pacientes/${p.id}`)}>
      <td className="min-w-[240px] px-4 py-3">
        <div className="flex items-center gap-3"><Avatar name={p.fullName} photo={p.photo} size={34} />
          <div className="min-w-0">
            <div className="whitespace-nowrap font-medium">{p.socialName || p.fullName}</div>
            <div className="whitespace-nowrap text-xs text-muted">{[ageFrom(p.birthDate) != null ? `${ageFrom(p.birthDate)} anos` : null, p.profession, p.socialName ? `registro: ${p.fullName}` : null].filter(Boolean).join(' · ') || '-'}</div>
          </div></div>
      </td>
      <td className="max-w-[180px] truncate px-4 py-3 text-xs text-muted" title={p.vocalProfiles.join(', ')}>{p.vocalProfiles.join(', ') || '-'}</td>
      <td className="px-4 py-3"><ClassificationBadge value={p.classification} /></td>
      <td className="px-4 py-3"><StatusBadge value={p.status} /></td>
      <td className="whitespace-nowrap px-4 py-3">{fmtDate(st?.last)}</td>
      <td className={clsx('whitespace-nowrap px-4 py-3', p.nextReturn && p.nextReturn < today && 'font-medium text-patho')}>{fmtDate(p.nextReturn)}</td>
      <td className="px-4 py-3 tabular-nums">{st?.n ?? 0}</td>
      <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
        <div className="flex gap-1">
          {clinical && <button className="btn-ghost p-1.5" title="Nova avaliação" onClick={() => nav(`/avaliacoes/nova?paciente=${p.id}`)}><ClipboardPlus className="h-4 w-4" /></button>}
          <button className="btn-ghost p-1.5" title="Editar" onClick={() => nav(`/pacientes/${p.id}/editar`)}><Pencil className="h-4 w-4" /></button>
        </div>
      </td>
    </tr>
  );
}
