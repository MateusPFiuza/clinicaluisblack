import { useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ExternalLink, Lock, Plus, Trash2, Unlock } from 'lucide-react';
import { store, useCollection, useCurrentUser, useRecord } from '@/data/store';
import { useSettings } from '@/data/hooks';
import { ITEM_TEXTS, itemTexts } from '@/domain/itemTexts';
import { can, canSee } from '@/domain/permissions';
import type { CustomProtocol, CustomProtocolField } from '@/domain/types';
import { AUTH_LABEL, KIND_LABEL, PROTOCOL_BY_ID, PROTOCOL_CATEGORIES, type ProtocolMeta } from '@/domain/protocols';
import { computeInstrument, type InstrumentEntry } from '@/domain/scoring';
import { fmtDate, fmtNum, nowISO, uid } from '@/lib/format';
import { Badge, Card, CardHeader, Empty, Field, Input, Notice, PageHeader, Select, TextArea, useConfirm, useToast } from '@/components/ui';

export default function ProtocolDetailPage() {
  const { id } = useParams();
  const meta = id ? PROTOCOL_BY_ID[id] : undefined;
  const custom = useRecord('customProtocols', id);
  if (meta) return <BuiltIn p={meta} />;
  if (custom) return <CustomEditor key={custom.id} p={custom} />;
  return <Empty title="Protocolo não encontrado" action={<Link to="/protocolos" className="btn-outline">Voltar</Link>} />;
}

function Row({ label, children }: { label: string; children?: ReactNode }) {
  if (children === undefined || children === null || children === '') return null;
  return <div className="grid gap-1 border-b border-line py-2.5 text-sm last:border-0 sm:grid-cols-[220px_1fr]"><div className="text-muted">{label}</div><div>{children}</div></div>;
}

function BuiltIn({ p }: { p: ProtocolMeta }) {
  const nav = useNavigate();
  const assessments = useCollection('assessments');
  const uses = assessments.flatMap((a) => ((a.data?.autoavaliacao?.entries ?? []) as InstrumentEntry[]).filter((e) => e.protocolId === p.id).map((e) => ({ a, r: computeInstrument(e, p) })));
  return (
    <div className="animate-in mx-auto max-w-4xl">
      <button className="btn-ghost mb-3" onClick={() => nav('/protocolos')}><ArrowLeft className="h-4 w-4" />Protocolos</button>
      <PageHeader eyebrow={p.categories.join(' · ')} title={`${p.acronym} · ${p.name}`} />
      {p.kind === 'pendente_investigacao' && <div className="mb-4"><Notice tone="warn" title="Instrumento pendente de investigação">A existência, autoria, versão e validação deste instrumento não foram confirmadas. Ele não deve ser utilizado clinicamente até a conferência documental.</Notice></div>}
      {p.kind === 'institucional' && <div className="mb-4"><Notice tone="info">Formulário clínico institucional do PIAV-LB. Não é instrumento psicométrico validado.</Notice></div>}
      <Card>
        <CardHeader title="Ficha técnica" action={<div className="flex flex-wrap justify-end gap-1">{p.verification === 'pendente' ? <Badge tone="pending">Referência a conferir</Badge> : <Badge tone="healthy">Conferido</Badge>}<Badge>{KIND_LABEL[p.kind]}</Badge></div>} />
        <div className="px-5 py-2">
          <Row label="Finalidade">{p.purpose}</Row>
          <Row label="População">{p.population}</Row>
          <Row label="Autores">{p.authors}</Row>
          <Row label="Ano">{p.year}</Row>
          <Row label="Referência original">{p.reference}</Row>
          <Row label="Referência da versão brasileira">{p.brReference}</Row>
          <Row label="Link de consulta">{p.link && <a className="inline-flex items-center gap-1 text-gold underline" href={p.link} target="_blank" rel="noreferrer noopener">Abrir fonte <ExternalLink className="h-3 w-3" /></a>}</Row>
          <Row label="Idioma / versão">{[p.language, p.version].filter(Boolean).join(' · ')}</Row>
          <Row label="Número de itens">{p.itemCount}</Row>
          <Row label="Escala de resposta">{p.responseScale}</Row>
          <Row label="Instruções">{p.instructions}</Row>
          <Row label="Forma de cálculo">{p.scoringNote ?? (p.scoring === 'soma' ? 'Soma simples dos itens respondidos (somente com todos os itens).' : p.scoring === 'qvv' ? 'Escore padronizado: 100 - ((bruto - n) / (4n)) x 100, por domínio e total.' : p.scoring === 'manual' ? 'Registro manual do escore conforme a ficha oficial.' : undefined)}</Row>
          <Row label="Amplitude">{p.range ? `${p.range[0]} a ${p.range[1]}` : undefined}</Row>
          <Row label="Domínios">{p.domains?.map((d) => `${d.label}${d.items ? ` (itens ${d.items.join(', ')})` : ''}`).join('; ')}</Row>
          <Row label="Ponto de corte (referência)">{p.cutoff ? `${fmtNum(p.cutoff.value)} · ${p.cutoff.note}` : undefined}</Row>
          <Row label="Direção">{p.direction === 'maior_pior' ? 'Escores maiores indicam maior impacto ou alteração' : p.direction === 'maior_melhor' ? 'Escores maiores indicam melhor condição' : 'Não definida'}</Row>
          <Row label="Interpretação">{p.interpretation}</Row>
          <Row label="Validação">{p.validationNote}</Row>
          <Row label="Reprodução">{AUTH_LABEL[p.authorization]}</Row>
        </div>
      </Card>
      {!!p.itemCount && p.selfReport && p.scoring !== 'edtv' && <ItemsCard key={p.id} p={p} />}
      <Card className="mt-5">
        <CardHeader title="Aplicações registradas" subtitle={`${uses.length} aplicações visíveis ao seu perfil`} />
        {uses.length === 0 ? <Empty title="Nenhuma aplicação" /> : (
          <ul className="divide-y divide-line">{uses.slice(0, 50).map(({ a, r }, i) => <li key={i} className="flex justify-between px-5 py-2 text-sm"><Link to={`/avaliacoes/${a.id}`} className="hover:text-gold">{fmtDate(a.date)}</Link><span className="tabular-nums">{p.scoring === 'edtv' ? `F ${fmtNum(r.frequency)} · I ${fmtNum(r.intensity)}` : fmtNum(r.total)}</span></li>)}</ul>
        )}
      </Card>
    </div>
  );
}

/** Perguntas exibidas na avaliação e no link do paciente. */
function ItemsCard({ p }: { p: ProtocolMeta }) {
  const settings = useSettings();
  const user = useCurrentUser();
  const toast = useToast();
  const items = itemTexts(p.id, settings);
  const src = settings.instrumentItems?.[p.id]?.length ? undefined : ITEM_TEXTS[p.id];
  const [text, setText] = useState<string | null>(null);
  const lines = (text ?? '').split('\n').map((l) => l.replace(/^\s*\d{1,2}\s*[.)-]\s*/, '').trim()).filter(Boolean);
  const right = lines.length === p.itemCount;
  async function save(v?: string[]) {
    const all = { ...(settings.instrumentItems ?? {}) };
    if (v) all[p.id] = v; else delete all[p.id];
    try { await store.save('settings', { ...settings, instrumentItems: all }, { detail: `Perguntas do ${p.acronym}` }); setText(null); toast('Perguntas atualizadas.'); } catch (e: any) { toast(e.message, 'error'); }
  }
  return (
    <Card className="mt-5">
      <CardHeader title="Perguntas" subtitle={items ? 'Aparecem na avaliação e no link enviado ao paciente.' : 'Ainda não cadastradas: a avaliação mostra só o número do item.'}
        action={can(user?.role, 'write', 'settings') && text === null && <button className="btn-outline" onClick={() => setText((items ?? []).join('\n'))}>{items ? 'Editar' : 'Incluir perguntas'}</button>} />
      <div className="space-y-3 px-5 py-4">
        {text !== null ? (<>
          <p className="text-sm text-muted">Cole as {p.itemCount} perguntas da ficha oficial, uma por linha e na ordem original. Copie sem adaptar: mudar o texto invalida a pontuação. Confirme se a clínica pode reproduzir o instrumento.</p>
          <TextArea className="min-h-[260px]" value={text} onChange={(e) => setText(e.target.value)} aria-label="Perguntas, uma por linha" />
          <div className="flex flex-wrap items-center gap-2">
            <span className={right ? 'text-xs text-healthy' : 'text-xs text-pending'}>{lines.length} de {p.itemCount} perguntas</span>
            <span className="flex-1" />
            {settings.instrumentItems?.[p.id] && <button className="btn-ghost text-patho" onClick={() => save()}>Remover cadastro</button>}
            <button className="btn-outline" onClick={() => setText(null)}>Cancelar</button>
            <button className="btn-primary" disabled={!right} onClick={() => save(lines)}>Salvar</button>
          </div>
        </>) : items ? <ol className="list-decimal space-y-1 pl-6 text-sm">{items.map((t, i) => <li key={i}>{t}</li>)}</ol> : <p className="text-sm text-muted">{can(user?.role, 'write', 'settings') ? 'Use Incluir perguntas para colar o texto da ficha oficial.' : 'Peça ao administrador para incluir.'}</p>}
        {text === null && src && <p className="text-xs text-muted">Fonte: <a className="text-gold underline" href={src.url} target="_blank" rel="noreferrer noopener">{src.source}</a></p>}
      </div>
    </Card>
  );
}

const FIELD_TYPES: { value: CustomProtocolField['type']; label: string }[] = [
  { value: 'texto_curto', label: 'Texto curto' }, { value: 'texto_longo', label: 'Texto longo' }, { value: 'numero', label: 'Número' },
  { value: 'data', label: 'Data' }, { value: 'selecao_unica', label: 'Seleção única' }, { value: 'selecao_multipla', label: 'Seleção múltipla' },
  { value: 'likert', label: 'Escala Likert' }, { value: 'eav', label: 'Escala visual analógica' }, { value: 'nota_musical', label: 'Nota musical' },
  { value: 'frequencia', label: 'Frequência (Hz)' }, { value: 'cronometro', label: 'Cronômetro' }, { value: 'audio', label: 'Áudio' },
  { value: 'arquivo', label: 'Arquivo' }, { value: 'tabela', label: 'Tabela' }, { value: 'calculado', label: 'Campo calculado' },
];

function CustomEditor({ p }: { p: CustomProtocol }) {
  const user = useCurrentUser();
  const admin = canSee(user?.role, 'protocolAdmin');
  const nav = useNavigate();
  const toast = useToast();
  const confirm = useConfirm();
  const [draft, setDraft] = useState<CustomProtocol>(p);
  const cur = draft.versions[draft.versions.length - 1];
  const ro = !admin || draft.locked;
  const setCur = (patch: Partial<typeof cur>) => setDraft({ ...draft, versions: [...draft.versions.slice(0, -1), { ...cur, ...patch }] });
  const setField = (i: number, patch: Partial<CustomProtocolField>) => setCur({ fields: cur.fields.map((f, j) => (j === i ? { ...f, ...patch } : f)) });

  async function save(extra: Partial<CustomProtocol> = {}, allowProtected = false) {
    try {
      const rec = await store.save('customProtocols', { ...draft, ...extra }, { allowProtected });
      setDraft(rec);
      toast('Formulário salvo.');
    } catch (e: any) { toast(e.message, 'error'); }
  }
  async function publish() {
    if (!cur.fields.length) return toast('Adicione ao menos um campo.', 'error');
    const versions = [...draft.versions.slice(0, -1), { ...cur, publishedAt: nowISO() }];
    await save({ versions, status: 'publicado', locked: true });
  }
  async function newVersion() {
    const [maj, min] = cur.version.split('.').map(Number);
    const reason = await confirm({ title: 'Criar nova versão', text: 'A versão publicada permanece preservada. Uma nova versão em rascunho será criada a partir dela.', requireReason: true });
    if (!reason) return;
    const versions = [...draft.versions, { ...cur, version: `${maj}.${(min || 0) + 1}`, publishedAt: undefined, fields: cur.fields.map((f) => ({ ...f })) }];
    await save({ versions, locked: false, status: 'rascunho' }, true);
    void store.audit('editar', 'customProtocols', p.id, `Nova versão: ${reason}`);
  }

  return (
    <div className="animate-in mx-auto max-w-4xl">
      <button className="btn-ghost mb-3" onClick={() => nav('/protocolos')}><ArrowLeft className="h-4 w-4" />Protocolos</button>
      <PageHeader eyebrow="Formulário personalizado" title={`${draft.acronym} · ${draft.name}`} subtitle={`Versão ${cur.version} · ${draft.status === 'publicado' ? 'publicada' : draft.status}`}
        actions={admin && <div className="flex gap-2">
          {draft.locked ? <button className="btn-outline" onClick={newVersion}><Unlock className="h-4 w-4" />Nova versão</button> : <>
            <button className="btn-outline" onClick={() => save()}>Salvar rascunho</button>
            <button className="btn-primary" onClick={publish}><Lock className="h-4 w-4" />Publicar e bloquear</button>
          </>}
        </div>} />
      {draft.kind === 'validado' && <div className="mb-4"><Notice tone="warn">Cadastre instrumentos validados somente com autorização documentada e conferência das fontes. Não reproduza enunciados protegidos sem autorização.</Notice></div>}
      {draft.locked && <div className="mb-4"><Notice tone="info">Versão publicada e bloqueada contra alterações acidentais. Para modificar, crie uma nova versão.</Notice></div>}
      <Card>
        <CardHeader title="Metadados" />
        <div className="grid gap-3 p-5 sm:grid-cols-2">
          <Field label="Sigla"><Input disabled={ro} value={draft.acronym} onChange={(e) => setDraft({ ...draft, acronym: e.target.value })} /></Field>
          <Field label="Nome"><Input disabled={ro} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} /></Field>
          <Field label="Categoria"><Select disabled={ro} value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value })} options={PROTOCOL_CATEGORIES} /></Field>
          <Field label="Tipo"><Select disabled={ro} value={draft.kind} onChange={(e) => setDraft({ ...draft, kind: e.target.value as any })} options={[{ value: 'institucional', label: 'Formulário institucional' }, { value: 'validado', label: 'Instrumento validado (autorizado)' }]} /></Field>
          <Field label="Referências" className="sm:col-span-2"><TextArea disabled={ro} value={draft.references ?? ''} onChange={(e) => setDraft({ ...draft, references: e.target.value })} /></Field>
          <Field label="Condições de uso / autorização" className="sm:col-span-2"><TextArea disabled={ro} value={draft.usageConditions ?? ''} onChange={(e) => setDraft({ ...draft, usageConditions: e.target.value })} /></Field>
          <Field label="Instruções" className="sm:col-span-2"><TextArea disabled={ro} value={cur.instructions ?? ''} onChange={(e) => setCur({ instructions: e.target.value })} /></Field>
          <Field label="Regra de pontuação (descrição)" className="sm:col-span-2"><TextArea disabled={ro} value={cur.scoring ?? ''} onChange={(e) => setCur({ scoring: e.target.value })} /></Field>
        </div>
      </Card>
      <Card className="mt-5">
        <CardHeader title={`Campos (${cur.fields.length})`} action={!ro && <button className="btn-outline" onClick={() => setCur({ fields: [...cur.fields, { id: uid(), label: '', type: 'texto_curto' }] })}><Plus className="h-4 w-4" />Adicionar campo</button>} />
        {cur.fields.length === 0 ? <Empty title="Nenhum campo" /> : (
          <ul className="divide-y divide-line">
            {cur.fields.map((f, i) => (
              <li key={f.id} className="grid gap-2 px-5 py-3 sm:grid-cols-[1fr_200px_auto]">
                <Input disabled={ro} placeholder="Rótulo do campo" value={f.label} onChange={(e) => setField(i, { label: e.target.value })} />
                <Select disabled={ro} value={f.type} onChange={(e) => setField(i, { type: e.target.value as any })} options={FIELD_TYPES} />
                <div className="flex items-center gap-2">
                  <label className="flex items-center gap-1 text-xs"><input type="checkbox" disabled={ro} checked={!!f.required} onChange={(e) => setField(i, { required: e.target.checked })} />Obrigatório</label>
                  {!ro && <button className="btn-ghost p-1.5 text-patho" aria-label="Remover" onClick={() => setCur({ fields: cur.fields.filter((_, j) => j !== i) })}><Trash2 className="h-4 w-4" /></button>}
                </div>
                {['selecao_unica', 'selecao_multipla', 'likert'].includes(f.type) && <Input disabled={ro} className="sm:col-span-3" placeholder="Opções separadas por ponto e vírgula" value={(f.options ?? []).join('; ')} onChange={(e) => setField(i, { options: e.target.value.split(';').map((s) => s.trim()).filter(Boolean) })} />}
                {f.type === 'calculado' && <Input disabled={ro} className="sm:col-span-3" placeholder="Descrição da fórmula" value={f.formula ?? ''} onChange={(e) => setField(i, { formula: e.target.value })} />}
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Card className="mt-5">
        <CardHeader title="Histórico de versões" />
        <ul className="divide-y divide-line">{draft.versions.map((v) => <li key={v.version} className="flex justify-between px-5 py-2 text-sm"><span>Versão {v.version}</span><span className="text-muted">{v.publishedAt ? `Publicada em ${fmtDate(v.publishedAt)}` : 'Rascunho'} · {v.fields.length} campos</span></li>)}</ul>
      </Card>
    </div>
  );
}
