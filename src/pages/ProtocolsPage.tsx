import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpen, Lock, Plus, Search } from 'lucide-react';
import { store, useCollection, useCurrentUser } from '@/data/store';
import { canSee } from '@/domain/permissions';
import { AUTH_LABEL, KIND_LABEL, PROTOCOL_CATEGORIES, PROTOCOLS } from '@/domain/protocols';
import { normalize } from '@/lib/format';
import { Badge, Card, Empty, Input, Notice, PageHeader, Select, useToast } from '@/components/ui';

export default function ProtocolsPage() {
  const custom = useCollection('customProtocols');
  const user = useCurrentUser();
  const nav = useNavigate();
  const toast = useToast();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const [kind, setKind] = useState('');
  const admin = canSee(user?.role, 'protocolAdmin');

  const items = useMemo(() => {
    const builtin = PROTOCOLS.map((p) => ({ id: p.id, acronym: p.acronym, name: p.name, categories: p.categories as string[], kind: p.kind as string, auth: AUTH_LABEL[p.authorization], verification: p.verification, custom: false, locked: true, status: 'publicado' }));
    const mine = custom.map((c) => ({ id: c.id, acronym: c.acronym, name: c.name, categories: [c.category], kind: c.kind, auth: c.kind === 'institucional' ? 'Uso institucional' : AUTH_LABEL.verificar, verification: 'pendente' as const, custom: true, locked: c.locked, status: c.status }));
    return [...builtin, ...mine].filter((p) => {
      if (q && !normalize(`${p.acronym} ${p.name}`).includes(normalize(q))) return false;
      if (cat && !p.categories.includes(cat)) return false;
      if (kind && p.kind !== kind) return false;
      return true;
    });
  }, [custom, q, cat, kind]);

  async function create() {
    const c = await store.save('customProtocols', {
      acronym: 'NOVO', name: 'Novo formulário institucional', category: 'Avaliação funcional', kind: 'institucional', locked: false, status: 'rascunho',
      versions: [{ version: '0.1', fields: [] }],
    });
    toast('Formulário criado como rascunho.');
    nav(`/protocolos/${c.id}`);
  }

  return (
    <div className="animate-in">
      <PageHeader title="Biblioteca de protocolos" subtitle="Metadados, referências e situação de verificação de cada instrumento." actions={admin && <button className="btn-primary" onClick={create}><Plus className="h-4 w-4" />Novo formulário</button>} />
      <Notice tone="warn" title="Conferência documental pendente">As referências bibliográficas foram registradas pela equipe de desenvolvimento e precisam ser conferidas na fonte primária. Nenhum enunciado de instrumento protegido é reproduzido: as respostas são registradas por número de item a partir da ficha oficial.</Notice>
      <Card className="my-4 grid gap-2 p-3 sm:grid-cols-3">
        <div className="relative"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" /><Input className="pl-9" placeholder="Buscar por sigla ou nome" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <Select value={cat} onChange={(e) => setCat(e.target.value)} placeholder="Todas as categorias" options={PROTOCOL_CATEGORIES} />
        <Select value={kind} onChange={(e) => setKind(e.target.value)} placeholder="Todos os tipos" options={Object.entries(KIND_LABEL).map(([value, label]) => ({ value, label }))} />
      </Card>
      {items.length === 0 ? <Card><Empty icon={<BookOpen className="h-5 w-5" />} title="Nenhum protocolo encontrado" /></Card> : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {items.map((p) => (
            <button key={p.id} onClick={() => nav(`/protocolos/${p.id}`)} className="card flex flex-col p-4 text-left transition hover:-translate-y-0.5 hover:shadow-lg">
              <div className="flex items-center gap-2">
                <span className="font-serif text-xl font-semibold">{p.acronym}</span>
                {p.custom && p.locked && <Lock className="h-3.5 w-3.5 text-muted" />}
                <span className="ml-auto">{p.kind === 'pendente_investigacao' ? <Badge tone="pending">Investigar</Badge> : p.kind === 'institucional' ? <Badge tone="gold">Institucional</Badge> : <Badge tone="brand">Publicado</Badge>}</span>
              </div>
              <div className="mt-1 line-clamp-2 text-sm">{p.name}</div>
              <div className="mt-auto pt-3 text-[11px] text-muted">{p.categories.join(' · ')}</div>
              <div className="mt-1 flex flex-wrap gap-1">
                {p.verification === 'pendente' && <Badge tone="pending">Referência a conferir</Badge>}
                {p.custom && p.status !== 'publicado' && <Badge>{p.status === 'rascunho' ? 'Rascunho' : 'Arquivado'}</Badge>}
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
