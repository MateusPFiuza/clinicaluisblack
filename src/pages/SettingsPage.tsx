import { useState, type ReactNode } from 'react';
import { Download, ImagePlus, Plus, RotateCcw, Save, Trash2, Upload } from 'lucide-react';
import { store, useCollection, useCurrentUser } from '@/data/store';
import { useProfessionals, useSettings } from '@/data/hooks';
import { COLOR_LABEL, DEFAULT_COLORS, SETTINGS_ID } from '@/data/defaults';
import { MODE, markDemoRemoved, unmarkDemoRemoved } from '@/data/session';
import { can, canSee } from '@/domain/permissions';
import type { Professional, Role, Settings } from '@/domain/types';
import { MODULES, REQUIRED_MODULES, ROLE_LABEL } from '@/domain/labels';
import { downloadCSV, downloadJSON, readFileAsDataURL } from '@/lib/export';
import { fmtDateTime } from '@/lib/format';
import { Badge, Card, CardHeader, Empty, Field, Input, Modal, Notice, PageHeader, Select, Tabs, TextArea, useConfirm, useToast } from '@/components/ui';

export default function SettingsPage() {
  const user = useCurrentUser();
  const admin = can(user?.role, 'write', 'settings');
  const [tab, setTab] = useState('instituicao');
  return (
    <div className="animate-in">
      <PageHeader title="Configurações" subtitle={admin ? 'Personalização institucional, equipe, dados e segurança.' : 'Somente o administrador altera as configurações. Você pode consultar os valores atuais.'} />
      <Card className="mb-5 px-3"><Tabs value={tab} onChange={setTab} tabs={[
        { value: 'instituicao', label: 'Instituição' }, { value: 'aparencia', label: 'Aparência' }, { value: 'relatorios', label: 'Relatórios' },
        { value: 'avaliacao', label: 'Avaliação' }, { value: 'equipe', label: 'Equipe', hidden: !admin }, { value: 'dados', label: 'Dados e segurança' },
        { value: 'auditoria', label: 'Auditoria', hidden: !canSee(user?.role, 'audit') },
      ]} /></Card>
      {tab === 'instituicao' && <SettingsForm ro={!admin} render={(s, set) => (
        <div className="grid gap-3 p-5 sm:grid-cols-2">
          <Field label="Nome da instituição"><Input disabled={!admin} value={s.instituteName} onChange={(e) => set({ instituteName: e.target.value })} /></Field>
          <Field label="Nome do sistema"><Input disabled={!admin} value={s.appName} onChange={(e) => set({ appName: e.target.value })} /></Field>
          <Field label="Endereço" className="sm:col-span-2"><Input disabled={!admin} value={s.address ?? ''} onChange={(e) => set({ address: e.target.value })} /></Field>
          <Field label="Telefone"><Input disabled={!admin} value={s.phone ?? ''} onChange={(e) => set({ phone: e.target.value })} /></Field>
          <Field label="E-mail"><Input disabled={!admin} value={s.email ?? ''} onChange={(e) => set({ email: e.target.value })} /></Field>
          <Field label="Site"><Input disabled={!admin} value={s.site ?? ''} onChange={(e) => set({ site: e.target.value })} /></Field>
          <Field label="Redes sociais"><Input disabled={!admin} value={s.social ?? ''} onChange={(e) => set({ social: e.target.value })} /></Field>
          <Field label="Logo" hint="A logo atual tem partes claras e é exibida sobre fundo escuro." className="sm:col-span-2">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-brand px-4 py-3"><img src={s.logo} alt="Logo" className="h-10" /></div>
              {admin && <label className="btn-outline cursor-pointer"><ImagePlus className="h-4 w-4" />Substituir<input type="file" accept="image/png,image/svg+xml,image/jpeg,image/webp" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (f) set({ logo: await readFileAsDataURL(f) }); }} /></label>}
              {admin && <button className="btn-ghost text-xs" onClick={() => set({ logo: '/logo-luis-black.png' })}>Restaurar original</button>}
            </div>
          </Field>
        </div>
      )} />}
      {tab === 'aparencia' && <SettingsForm ro={!admin} render={(s, set) => (
        <div className="p-5">
          <Notice tone="info">Cor principal, dourado e cobre conferidos no site oficial do Instituto. Fundo e cores de classificação seguem o briefing do projeto.</Notice>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {Object.keys(DEFAULT_COLORS).map((k) => (
              <Field key={k} label={COLOR_LABEL[k] ?? k}>
                <div className="flex items-center gap-2">
                  <input type="color" disabled={!admin} value={s.colors[k] ?? DEFAULT_COLORS[k]} onChange={(e) => set({ colors: { ...s.colors, [k]: e.target.value } })} className="h-9 w-12 cursor-pointer rounded border border-line bg-transparent" aria-label={COLOR_LABEL[k]} />
                  <Input disabled={!admin} value={s.colors[k] ?? DEFAULT_COLORS[k]} onChange={(e) => /^#[0-9a-fA-F]{6}$/.test(e.target.value) && set({ colors: { ...s.colors, [k]: e.target.value } })} />
                </div>
              </Field>
            ))}
          </div>
          {admin && <button className="btn-ghost mt-3" onClick={() => set({ colors: { ...DEFAULT_COLORS } })}><RotateCcw className="h-4 w-4" />Restaurar paleta padrão</button>}
        </div>
      )} />}
      {tab === 'relatorios' && <SettingsForm ro={!admin} render={(s, set) => (
        <div className="grid gap-3 p-5">
          <Field label="Cabeçalho"><Input disabled={!admin} value={s.reportHeader ?? ''} onChange={(e) => set({ reportHeader: e.target.value })} /></Field>
          <Field label="Rodapé"><TextArea disabled={!admin} value={s.reportFooter ?? ''} onChange={(e) => set({ reportFooter: e.target.value })} /></Field>
          <Field label="Numeração" hint="O próximo relatório recebe o número seguinte ao contador.">
            <Input type="number" disabled={!admin} value={s.reportCounter} onChange={(e) => set({ reportCounter: Number(e.target.value) || 0 })} />
          </Field>
          <Field label="Imagem de assinatura" hint="Imagem para identificação visual. Não constitui assinatura digital certificada (ICP-Brasil).">
            <div className="flex items-center gap-3">
              {s.signatureImage ? <img src={s.signatureImage} alt="Assinatura" className="h-14 rounded border border-line bg-white p-1" /> : <span className="text-sm text-muted">Nenhuma imagem</span>}
              {admin && <label className="btn-outline cursor-pointer"><Upload className="h-4 w-4" />Enviar<input type="file" accept="image/*" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (f) set({ signatureImage: await readFileAsDataURL(f) }); }} /></label>}
              {admin && s.signatureImage && <button className="btn-ghost text-xs text-patho" onClick={() => set({ signatureImage: undefined })}>Remover</button>}
            </div>
          </Field>
        </div>
      )} />}
      {tab === 'avaliacao' && <SettingsForm ro={!admin} render={(s, set) => (
        <div className="grid gap-4 p-5">
          <Field label="Frequência de referência A4 (Hz)" hint="Notação científica: C4 = dó central. Padrão 440 Hz."><Input type="number" disabled={!admin} className="max-w-40" value={s.a4} onChange={(e) => set({ a4: Number(e.target.value) || 440 })} /></Field>
          <Field label="Módulos padrão em novas avaliações">
            <div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
              {MODULES.map((m) => (
                <label key={m.key} className="flex items-center gap-2 text-sm"><input type="checkbox" disabled={!admin || REQUIRED_MODULES.includes(m.key)} checked={s.defaultModules.includes(m.key) || REQUIRED_MODULES.includes(m.key)} onChange={(e) => set({ defaultModules: e.target.checked ? MODULES.map((x) => x.key).filter((k) => k === m.key || s.defaultModules.includes(k)) : s.defaultModules.filter((k) => k !== m.key) })} />{m.label}</label>
              ))}
            </div>
          </Field>
        </div>
      )} />}
      {tab === 'equipe' && admin && <Team />}
      {tab === 'dados' && <DataTab admin={admin} />}
      {tab === 'auditoria' && <Audit />}
    </div>
  );
}

function SettingsForm({ ro, render }: { ro: boolean; render: (s: Settings, set: (p: Partial<Settings>) => void) => ReactNode }) {
  const settings = useSettings();
  const toast = useToast();
  const [draft, setDraft] = useState<Settings>(settings);
  const dirty = JSON.stringify(draft) !== JSON.stringify(settings);
  return (
    <Card>
      {render(draft, (p) => setDraft({ ...draft, ...p }))}
      {!ro && <div className="flex justify-end gap-2 border-t border-line px-5 py-3">
        <button className="btn-outline" disabled={!dirty} onClick={() => setDraft(settings)}>Descartar</button>
        <button className="btn-primary" disabled={!dirty} onClick={async () => { await store.save('settings', { ...draft, id: SETTINGS_ID }); toast('Configurações salvas.'); }}><Save className="h-4 w-4" />Salvar</button>
      </div>}
    </Card>
  );
}

function Team() {
  const pros = useProfessionals();
  const toast = useToast();
  const [edit, setEdit] = useState<Partial<Professional> | null>(null);
  return (
    <Card>
      <CardHeader title="Equipe" subtitle={MODE === 'supabase' ? 'Contas de acesso são criadas pelo administrador no painel do Supabase (sem cadastro público). Aqui você vincula o perfil.' : 'Modo demonstrativo: perfis fictícios.'} action={<button className="btn-primary" onClick={() => setEdit({ role: 'fono', active: true, name: '', email: '' })}><Plus className="h-4 w-4" />Adicionar</button>} />
      <ul className="divide-y divide-line">
        {pros.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center gap-3 px-5 py-3 text-sm">
            <span className="flex-1 font-medium">{p.name}</span><span className="text-muted">{p.email}</span>
            <Badge>{ROLE_LABEL[p.role]}</Badge>{p.crfa && <span className="text-xs text-muted">CRFa {p.crfa}</span>}
            {!p.active && <Badge tone="patho">Inativo</Badge>}
            <button className="btn-ghost px-2 py-1 text-xs" onClick={() => setEdit(p)}>Editar</button>
          </li>
        ))}
      </ul>
      <Modal open={!!edit} onClose={() => setEdit(null)} title="Profissional" footer={<>
        <button className="btn-outline" onClick={() => setEdit(null)}>Cancelar</button>
        <button className="btn-primary" disabled={!edit?.name?.trim() || !edit?.email?.includes('@')} onClick={async () => { await store.save('professionals', edit!); toast('Profissional salvo.'); setEdit(null); }}>Salvar</button>
      </>}>
        {edit && <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Nome" className="sm:col-span-2"><Input value={edit.name ?? ''} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
          <Field label="E-mail"><Input type="email" value={edit.email ?? ''} onChange={(e) => setEdit({ ...edit, email: e.target.value })} /></Field>
          <Field label="Perfil"><Select value={edit.role} onChange={(e) => setEdit({ ...edit, role: e.target.value as Role })} options={(['fono_admin', 'fono', 'admin', 'secretaria', 'pesquisador'] as Role[]).map((r) => ({ value: r, label: ROLE_LABEL[r] }))} /></Field>
          <Field label="CRFa"><Input value={edit.crfa ?? ''} onChange={(e) => setEdit({ ...edit, crfa: e.target.value })} /></Field>
          <Field label="Especialidades"><Input value={edit.specialties ?? ''} onChange={(e) => setEdit({ ...edit, specialties: e.target.value })} /></Field>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!edit.active} onChange={(e) => setEdit({ ...edit, active: e.target.checked })} />Ativo</label>
        </div>}
      </Modal>
    </Card>
  );
}

function DataTab({ admin }: { admin: boolean }) {
  const toast = useToast();
  const confirm = useConfirm();
  const settings = useSettings();
  const patients = useCollection('patients');
  const demoCount = store.raw('patients').filter((p) => p.demo).length;
  return (
    <div className="space-y-5">
      <Card>
        <CardHeader title="Armazenamento" />
        <div className="space-y-3 p-5 text-sm">
          <div>Modo atual: <strong>{MODE === 'supabase' ? 'Servidor Supabase (PostgreSQL com RLS e Storage privado)' : 'Demonstrativo local (IndexedDB deste navegador)'}</strong></div>
          {MODE === 'demo' && <Notice tone="warn">No modo demonstrativo os dados ficam apenas neste navegador, sem criptografia no servidor e sem backup. Não utilize com dados reais de pacientes.</Notice>}
          <div>Pacientes visíveis ao seu perfil: {patients.length}. Registros demonstrativos: {demoCount}.</div>
        </div>
      </Card>
      {admin && (
        <Card>
          <CardHeader title="Dados demonstrativos" subtitle="Todos os registros fictícios são marcados e podem ser removidos." />
          <div className="flex flex-wrap gap-2 p-5">
            <button className="btn-danger" disabled={!demoCount} onClick={async () => { if (await confirm({ title: 'Remover dados demonstrativos', text: `Excluir ${demoCount} pacientes fictícios e todos os registros vinculados? Dados reais não são afetados.`, danger: true, confirm: 'Remover' })) { await store.removeDemoData(); markDemoRemoved(); toast('Dados demonstrativos removidos.'); } }}><Trash2 className="h-4 w-4" />Remover dados demonstrativos</button>
            {MODE === 'demo' && <button className="btn-outline" onClick={async () => { if (await confirm({ title: 'Restaurar demonstração', text: 'Apagar todos os dados deste navegador e recarregar a demonstração fictícia?', danger: true, confirm: 'Restaurar' })) { await store.clearEverything(); unmarkDemoRemoved(); sessionStorage.clear(); location.href = '/'; } }}><RotateCcw className="h-4 w-4" />Restaurar demonstração</button>}
          </div>
        </Card>
      )}
      {admin && (
        <Card>
          <CardHeader title="Backup" subtitle="Cópia em JSON dos registros (sem arquivos de áudio). Contém dados pessoais sensíveis: guarde em local seguro." />
          <div className="flex flex-wrap gap-2 p-5">
            <button className="btn-outline" onClick={() => { downloadJSON({ exportedAt: new Date().toISOString(), data: store.exportAll() }, `backup-gestao-vocal-${new Date().toISOString().slice(0, 10)}.json`); void store.audit('exportar', 'backup', undefined, 'Backup JSON'); }}><Download className="h-4 w-4" />Exportar backup</button>
          </div>
        </Card>
      )}
      <Card>
        <CardHeader title="Sessão" />
        <div className="p-5"><SettingsForm ro={!admin} render={(s, set) => (
          <div className="p-5"><Field label="Encerrar sessão após inatividade (minutos)"><Input type="number" min={5} max={240} disabled={!admin} className="max-w-40" value={s.sessionTimeoutMin} onChange={(e) => set({ sessionTimeoutMin: Math.max(5, Number(e.target.value) || 30) })} /></Field></div>
        )} /></div>
        <div className="px-5 pb-4 text-xs text-muted">Atual: {settings.sessionTimeoutMin} minutos.</div>
      </Card>
    </div>
  );
}

function Audit() {
  const logs = useCollection('auditLogs').slice().sort((a, b) => b.at.localeCompare(a.at));
  const [action, setAction] = useState('');
  const [q, setQ] = useState('');
  const list = logs.filter((l) => (!action || l.action === action) && (!q || `${l.userName} ${l.entity} ${l.detail}`.toLowerCase().includes(q.toLowerCase())));
  return (
    <Card>
      <CardHeader title={`Auditoria (${list.length})`} subtitle="Registro somente de inclusão. Não armazena conteúdo clínico." action={<div className="flex gap-2"><Input placeholder="Filtrar" value={q} onChange={(e) => setQ(e.target.value)} /><Select value={action} onChange={(e) => setAction(e.target.value)} placeholder="Todas as ações" options={['criar', 'editar', 'excluir', 'exportar', 'acessar', 'login', 'logout', 'retificar', 'emitir', 'classificar']} /><button className="btn-outline" onClick={() => downloadCSV(list.map((l) => ({ data: l.at, usuario: l.userName ?? '', acao: l.action, entidade: l.entity, id: l.entityId ?? '', detalhe: l.detail ?? '' })), 'auditoria.csv')}><Download className="h-4 w-4" />CSV</button></div>} />
      {list.length === 0 ? <Empty title="Sem registros" /> : (
        <div className="max-h-[70vh] overflow-auto"><table className="w-full text-sm">
          <thead className="sticky top-0 bg-surface2 text-left text-xs text-muted"><tr>{['Data e hora', 'Usuário', 'Ação', 'Entidade', 'Detalhe'].map((h) => <th key={h} className="px-4 py-2 font-medium">{h}</th>)}</tr></thead>
          <tbody className="divide-y divide-line">{list.slice(0, 500).map((l) => <tr key={l.id}><td className="whitespace-nowrap px-4 py-2 tabular-nums">{fmtDateTime(l.at)}</td><td className="px-4 py-2">{l.userName ?? '—'}</td><td className="px-4 py-2"><Badge>{l.action}</Badge></td><td className="px-4 py-2 text-xs">{l.entity}</td><td className="px-4 py-2 text-xs text-muted">{l.detail}</td></tr>)}</tbody>
        </table></div>
      )}
    </Card>
  );
}
