import { useEffect, useMemo, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import clsx from 'clsx';
import {
  BarChart3, Bell, BookOpen, CalendarDays, ChevronsLeft, ChevronsRight, ClipboardList, FileText, FlaskConical,
  LayoutDashboard, LineChart, LogOut, Menu, Mic, Moon, Plus, Search, Settings as SettingsIcon, Sun, User, UserPlus, Users, X,
} from 'lucide-react';
import { useCollection, useCurrentUser } from '@/data/store';
import { useSettings } from '@/data/hooks';
import { logout, MODE, touchSession, sessionExpired } from '@/data/session';
import { can, canSee, type Area } from '@/domain/permissions';
import { ROLE_LABEL } from '@/domain/labels';
import { addDays, fmtDate, normalize, todayISO } from '@/lib/format';
import { applyColors, getTheme, setTheme } from '@/lib/theme';
import { Avatar, Badge } from './ui';

const NAV: { to: string; label: string; icon: typeof LayoutDashboard; area: Area }[] = [
  { to: '/', label: 'Visão geral', icon: LayoutDashboard, area: 'dashboard' },
  { to: '/pacientes', label: 'Pacientes', icon: Users, area: 'patients' },
  { to: '/avaliacoes/nova', label: 'Nova avaliação', icon: Plus, area: 'assessments' },
  { to: '/avaliacoes', label: 'Avaliações', icon: ClipboardList, area: 'assessments' },
  { to: '/protocolos', label: 'Protocolos', icon: BookOpen, area: 'protocols' },
  { to: '/biblioteca', label: 'Biblioteca vocal', icon: Mic, area: 'library' },
  { to: '/evolucao', label: 'Evolução clínica', icon: LineChart, area: 'evolution' },
  { to: '/relatorios', label: 'Relatórios', icon: FileText, area: 'reports' },
  { to: '/agenda', label: 'Agenda', icon: CalendarDays, area: 'agenda' },
  { to: '/pesquisa', label: 'Pesquisas e estatísticas', icon: BarChart3, area: 'research' },
  { to: '/configuracoes', label: 'Configurações', icon: SettingsIcon, area: 'settings' },
];

export function Layout() {
  const user = useCurrentUser();
  const settings = useSettings();
  const nav = useNavigate();
  const loc = useLocation();
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('lb-collapsed') === '1');
  const [mobile, setMobile] = useState(false);
  const [theme, setT] = useState(getTheme());

  useEffect(() => { setTheme(theme); applyColors(settings.colors, theme === 'dark'); }, [theme, settings.colors]);
  useEffect(() => { localStorage.setItem('lb-collapsed', collapsed ? '1' : '0'); }, [collapsed]);
  useEffect(() => { setMobile(false); }, [loc.pathname]);

  // expiração de sessão por inatividade
  useEffect(() => {
    const act = () => touchSession();
    const evs = ['click', 'keydown', 'pointermove'];
    evs.forEach((e) => window.addEventListener(e, act, { passive: true }));
    const t = setInterval(async () => {
      if (MODE === 'demo' && sessionExpired()) { await logout(); nav('/login?expirada=1'); }
    }, 30_000);
    return () => { evs.forEach((e) => window.removeEventListener(e, act)); clearInterval(t); };
  }, [nav]);

  // atalhos de teclado
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tag)) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); document.getElementById('global-search')?.focus(); }
      if (e.altKey && e.key.toLowerCase() === 'n' && canSee(user?.role, 'assessments')) { e.preventDefault(); nav('/avaliacoes/nova'); }
      if (e.altKey && e.key.toLowerCase() === 'p' && canSee(user?.role, 'patients')) { e.preventDefault(); nav('/pacientes/novo'); }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [nav, user?.role]);

  if (!user) return null;
  const items = NAV.filter((n) => canSee(user.role, n.area));

  const sidebar = (
    <aside className={clsx('flex h-full flex-col bg-brand text-white/80', collapsed ? 'w-[72px]' : 'w-64')}>
      <div className={clsx('flex items-center gap-2 px-4 pb-4 pt-5', collapsed && 'justify-center px-2')}>
        <img src={settings.logo || '/logo-luis-black.png'} alt={settings.instituteName} className={clsx('object-contain', collapsed ? 'h-8 w-12 object-left' : 'h-11 max-w-[140px]')} />
        {!collapsed && <div className="leading-tight"><div className="font-serif text-[15px] text-white">Gestão Vocal</div><div className="text-[10px] uppercase tracking-[0.18em] text-gold">PIAV-LB</div></div>}
      </div>
      <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 py-2" aria-label="Menu principal">
        {items.map((n) => (
          <NavLink key={n.to} to={n.to} end={n.to === '/' || n.to === '/avaliacoes'} title={collapsed ? n.label : undefined}
            className={({ isActive }) => clsx('group flex items-center gap-3 rounded-lg px-3 py-2 text-[13.5px] transition', collapsed && 'justify-center px-2',
              isActive ? 'bg-white/10 text-white' : 'hover:bg-white/5 hover:text-white')}>
            {({ isActive }) => (<>
              <n.icon className={clsx('h-[18px] w-[18px] shrink-0', isActive ? 'text-gold' : 'text-white/60 group-hover:text-white')} />
              {!collapsed && <span>{n.label}</span>}
            </>)}
          </NavLink>
        ))}
      </nav>
      <div className="space-y-0.5 border-t border-white/10 px-3 py-3">
        <NavLink to="/perfil" className={({ isActive }) => clsx('flex items-center gap-3 rounded-lg px-3 py-2 text-[13.5px] hover:bg-white/5', collapsed && 'justify-center px-2', isActive && 'bg-white/10 text-white')}>
          <User className="h-[18px] w-[18px] text-white/60" />{!collapsed && 'Meu perfil'}
        </NavLink>
        <button onClick={async () => { await logout(); nav('/login'); }} className={clsx('flex w-full items-center gap-3 rounded-lg px-3 py-2 text-[13.5px] hover:bg-white/5', collapsed && 'justify-center px-2')}>
          <LogOut className="h-[18px] w-[18px] text-white/60" />{!collapsed && 'Sair'}
        </button>
        <button onClick={() => setCollapsed((c) => !c)} className="hidden w-full items-center justify-center rounded-lg py-1.5 text-white/40 hover:bg-white/5 hover:text-white lg:flex" aria-label={collapsed ? 'Expandir menu' : 'Recolher menu'}>
          {collapsed ? <ChevronsRight className="h-4 w-4" /> : <ChevronsLeft className="h-4 w-4" />}
        </button>
      </div>
    </aside>
  );

  return (
    <div className="flex min-h-screen">
      <div className="no-print sticky top-0 hidden h-screen shrink-0 lg:block">{sidebar}</div>
      {mobile && (
        <div className="no-print fixed inset-0 z-40 flex lg:hidden">
          <div className="h-full">{sidebar}</div>
          <button className="flex-1 bg-black/40" onClick={() => setMobile(false)} aria-label="Fechar menu" />
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print sticky top-0 z-30 flex items-center gap-2 border-b border-line bg-bg/85 px-4 py-3 backdrop-blur md:px-6">
          <button className="btn-ghost p-2 lg:hidden" onClick={() => setMobile(true)} aria-label="Abrir menu"><Menu className="h-5 w-5" /></button>
          <GlobalSearch />
          <div className="ml-auto flex items-center gap-1.5">
            {MODE === 'demo' && <Badge tone="pending" className="hidden md:inline-flex">Modo demonstrativo</Badge>}
            {can(user.role, 'write', 'patients') && <button className="btn-outline hidden md:inline-flex" onClick={() => nav('/pacientes/novo')}><UserPlus className="h-4 w-4" />Novo paciente</button>}
            {canSee(user.role, 'assessments') && <button className="btn-primary hidden sm:inline-flex" onClick={() => nav('/avaliacoes/nova')}><Plus className="h-4 w-4" />Nova avaliação</button>}
            <Notifications />
            <button className="btn-ghost p-2" onClick={() => setT(theme === 'dark' ? 'light' : 'dark')} aria-label="Alternar modo claro ou escuro">
              {theme === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
            </button>
            <button onClick={() => nav('/perfil')} className="flex items-center gap-2 rounded-lg px-1.5 py-1 hover:bg-ink/5">
              <Avatar name={user.name} size={32} />
              <div className="hidden max-w-[170px] text-left leading-tight xl:block">
                <div className="truncate text-[13px] font-medium" title={user.name}>{user.name}</div>
                <div className="text-[11px] text-muted">{ROLE_LABEL[user.role]}</div>
              </div>
            </button>
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 md:px-8 md:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

function GlobalSearch() {
  const patients = useCollection('patients');
  const assessments = useCollection('assessments');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const nav = useNavigate();
  const ref = useRef<HTMLDivElement>(null);
  const results = useMemo(() => {
    const t = normalize(q.trim());
    if (t.length < 2) return [];
    const ps = patients.filter((p) => normalize(`${p.fullName} ${p.socialName ?? ''} ${p.profession ?? ''} ${p.email ?? ''}`).includes(t)).slice(0, 7)
      .map((p) => ({ key: p.id, label: p.socialName || p.fullName, sub: `Paciente · ${p.profession ?? ''}`, to: `/pacientes/${p.id}` }));
    const pm = new Map(patients.map((p) => [p.id, p]));
    const as = assessments.filter((a) => normalize(pm.get(a.patientId)?.fullName ?? '').includes(t)).slice(0, 4)
      .map((a) => ({ key: a.id, label: `Avaliação de ${fmtDate(a.date)}`, sub: pm.get(a.patientId)?.fullName ?? '', to: `/avaliacoes/${a.id}` }));
    return [...ps, ...as];
  }, [q, patients, assessments]);
  useEffect(() => {
    const h = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);
  return (
    <div ref={ref} className="relative w-full max-w-md">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
      <input id="global-search" value={q} onChange={(e) => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)}
        onKeyDown={(e) => { if (e.key === 'Enter' && results[0]) { nav(results[0].to); setOpen(false); setQ(''); } if (e.key === 'Escape') setOpen(false); }}
        placeholder="Pesquisar pacientes e avaliações (Ctrl+K)" className="input h-10 pl-9" aria-label="Pesquisa global" />
      {open && q.trim().length >= 2 && (
        <div className="animate-in card absolute left-0 right-0 top-12 z-40 max-h-96 overflow-y-auto p-1">
          {results.length === 0 && <div className="px-3 py-4 text-sm text-muted">Nenhum resultado para “{q}”.</div>}
          {results.map((r) => (
            <button key={r.key} onClick={() => { nav(r.to); setOpen(false); setQ(''); }} className="flex w-full flex-col rounded-lg px-3 py-2 text-left hover:bg-ink/5">
              <span className="text-sm font-medium">{r.label}</span><span className="text-xs text-muted">{r.sub}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Notifications() {
  const patients = useCollection('patients');
  const assessments = useCollection('assessments');
  const appts = useCollection('appointments');
  const [open, setOpen] = useState(false);
  const nav = useNavigate();
  const today = todayISO();
  const items = useMemo(() => {
    const out: { key: string; text: string; to: string }[] = [];
    for (const p of patients) {
      if (p.nextReturn && p.nextReturn < today && !['alta', 'arquivado', 'inativo'].includes(p.status))
        out.push({ key: 'r' + p.id, text: `Retorno pendente desde ${fmtDate(p.nextReturn)}`, to: `/pacientes/${p.id}` });
    }
    for (const a of assessments) {
      if (['rascunho', 'em_andamento'].includes(a.status) && a.date <= addDays(today, -3))
        out.push({ key: 'a' + a.id, text: `Avaliação em andamento desde ${fmtDate(a.date)}`, to: `/avaliacoes/${a.id}` });
    }
    const todays = appts.filter((x) => x.start.startsWith(today) && !['cancelado'].includes(x.status));
    if (todays.length) out.unshift({ key: 'hoje', text: `${todays.length} compromisso(s) na agenda de hoje`, to: '/agenda' });
    return out;
  }, [patients, assessments, appts, today]);
  return (
    <div className="relative">
      <button className="btn-ghost relative p-2" onClick={() => setOpen((o) => !o)} aria-label={`Notificações (${items.length})`}>
        <Bell className="h-5 w-5" />
        {items.length > 0 && <span className="absolute right-1 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-patho px-1 text-[10px] font-semibold text-white">{items.length}</span>}
      </button>
      {open && (
        <div className="animate-in card absolute right-0 top-12 z-40 w-80 p-1">
          <div className="flex items-center justify-between px-3 py-2"><span className="text-sm font-semibold">Notificações</span><button onClick={() => setOpen(false)} className="btn-ghost p-1"><X className="h-4 w-4" /></button></div>
          {items.length === 0 && <div className="px-3 pb-4 text-sm text-muted">Nada pendente.</div>}
          <div className="max-h-80 overflow-y-auto">
            {items.map((i) => {
              const pid = i.to.split('/')[2];
              const pname = patients.find((p) => p.id === pid)?.fullName;
              return (
                <button key={i.key} onClick={() => { nav(i.to); setOpen(false); }} className="block w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-ink/5">
                  {pname && <div className="font-medium">{pname}</div>}
                  <div className="text-xs text-muted">{i.text}</div>
                </button>
              );
            })}
          </div>
          <p className="px-3 pb-2 pt-1 text-[10px] text-muted">Notificações não exibem informações clínicas.</p>
        </div>
      )}
    </div>
  );
}
