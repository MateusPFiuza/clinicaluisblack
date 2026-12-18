import { useMemo, useState } from 'react';
import clsx from 'clsx';
import { ArrowLeftRight, Download, Mic, Pencil, Trash2 } from 'lucide-react';
import { store, useCollection } from '@/data/store';
import { usePatientMap } from '@/data/hooks';
import type { AudioRecording } from '@/domain/types';
import { RECORDING_CATEGORIES } from '@/domain/labels';
import { fmtDate } from '@/lib/format';
import { downloadBlob } from '@/lib/export';
import { Badge, Card, CardHeader, Empty, Field, Input, Modal, Select, TextArea, useConfirm, useToast } from '../ui';
import { AudioRecorder } from './AudioRecorder';
import { AudioPlayer } from './AudioPlayer';

export function RecordingsPanel({ patientId, assessmentId, showPatient }: { patientId?: string; assessmentId?: string; showPatient?: boolean }) {
  const all = useCollection('recordings');
  const pm = usePatientMap();
  const [cat, setCat] = useState('');
  const [sel, setSel] = useState<string[]>([]);
  const [ab, setAb] = useState<'A' | 'B'>('A');
  const [edit, setEdit] = useState<AudioRecording | null>(null);
  const [recFor, setRecFor] = useState(patientId ?? '');
  const confirm = useConfirm();
  const toast = useToast();
  const list = useMemo(() => all.filter((r) => (!patientId || r.patientId === patientId) && (!assessmentId || r.assessmentId === assessmentId) && (!cat || r.category === cat))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt)), [all, patientId, assessmentId, cat]);
  const pick = (id: string) => setSel((s) => s.includes(id) ? s.filter((x) => x !== id) : [...s.slice(-1), id]);
  const A = all.find((r) => r.id === sel[0]);
  const B = all.find((r) => r.id === sel[1]);

  async function remove(r: AudioRecording) {
    const ok = await confirm({ title: 'Excluir gravação', text: `Excluir “${r.name}”? O arquivo será removido definitivamente. Use apenas para gravações não utilizadas clinicamente.`, confirm: 'Excluir', danger: true });
    if (!ok) return;
    await store.remove('recordings', r.id, r.name);
    await store.removeBlob(r.blobKey);
    toast('Gravação excluída.');
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader title="Gravar ou importar" icon={<Mic className="h-4 w-4" />} subtitle="Microfone acessado somente após sua autorização no navegador." />
        <div className="p-5">
          {!patientId && (
            <div className="mb-3 max-w-sm">
              <Field label="Paciente"><Select value={recFor} onChange={(e) => setRecFor(e.target.value)} placeholder="Selecione o paciente" options={[...pm.values()].map((p) => ({ value: p.id, label: p.fullName }))} /></Field>
            </div>
          )}
          {recFor ? <AudioRecorder patientId={recFor} assessmentId={assessmentId} /> : <p className="text-sm text-muted">Selecione um paciente para gravar.</p>}
        </div>
      </Card>

      {A && B && (
        <Card>
          <CardHeader title="Comparação A/B" icon={<ArrowLeftRight className="h-4 w-4" />} action={
            <div className="flex rounded-lg border border-line p-0.5">
              {(['A', 'B'] as const).map((k) => <button key={k} onClick={() => setAb(k)} className={clsx('rounded-md px-3 py-1 text-sm font-semibold', ab === k ? 'bg-brand text-white dark:bg-gold dark:text-brand' : 'text-muted')}>{k}</button>)}
            </div>} />
          <div className="grid gap-4 p-5 md:grid-cols-2">
            {[A, B].map((r, i) => (
              <div key={r.id} className={clsx('rounded-xl border p-3 transition', (i === 0 ? 'A' : 'B') === ab ? 'border-gold' : 'border-line opacity-60')}>
                <div className="mb-2 text-sm font-medium">{i === 0 ? 'A' : 'B'} · {r.name} <span className="text-xs text-muted">({fmtDate(r.createdAt)})</span></div>
                <AudioPlayer rec={r} showAnalysis={false} />
              </div>
            ))}
          </div>
          <p className="px-5 pb-4 text-xs text-muted">Selecione A ou B para destacar a gravação em foco. Gravações com equipamentos ou condições diferentes podem não ser diretamente comparáveis.</p>
        </Card>
      )}

      <Card>
        <CardHeader title={`Gravações (${list.length})`} subtitle="Selecione duas gravações para comparar." action={<Select className="w-48" value={cat} onChange={(e) => setCat(e.target.value)} placeholder="Todas as categorias" options={RECORDING_CATEGORIES} />} />
        {list.length === 0 ? <Empty icon={<Mic className="h-5 w-5" />} title="Nenhuma gravação" text="Grave ou importe um áudio para iniciar a biblioteca vocal." /> : (
          <ul className="divide-y divide-line">
            {list.map((r) => (
              <li key={r.id} className="px-5 py-4">
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <input type="checkbox" checked={sel.includes(r.id)} onChange={() => pick(r.id)} aria-label="Selecionar para comparação" />
                  <span className="font-medium">{r.name}</span>
                  <Badge tone="gold">{r.category}</Badge>
                  {r.task && <Badge>{r.task}</Badge>}
                  {showPatient && <span className="text-xs text-muted">{pm.get(r.patientId)?.fullName}</span>}
                  <div className="ml-auto flex gap-1">
                    <button className="btn-ghost p-1.5" title="Baixar original" onClick={async () => { const b = await store.getBlob(r.blobKey); if (b) { downloadBlob(b, `${r.name}.${(b.type.split('/')[1] || 'bin').split(';')[0]}`); void store.audit('exportar', 'recordings', r.id, 'Download de gravação'); } }}><Download className="h-4 w-4" /></button>
                    <button className="btn-ghost p-1.5" title="Editar dados" onClick={() => setEdit(r)}><Pencil className="h-4 w-4" /></button>
                    <button className="btn-ghost p-1.5 text-patho" title="Excluir" onClick={() => remove(r)}><Trash2 className="h-4 w-4" /></button>
                  </div>
                </div>
                <AudioPlayer rec={r} />
                {(r.microphone || r.environment || r.notes) && <div className="mt-1 text-xs text-muted">{[r.microphone && `Microfone: ${r.microphone}`, r.environment && `Ambiente: ${r.environment}`, r.distance && `Distância: ${r.distance}`, r.notes].filter(Boolean).join(' · ')}</div>}
              </li>
            ))}
          </ul>
        )}
      </Card>
      {edit && <EditRecording rec={edit} onClose={() => setEdit(null)} />}
    </div>
  );
}

function EditRecording({ rec, onClose }: { rec: AudioRecording; onClose: () => void }) {
  const [r, setR] = useState(rec);
  const toast = useToast();
  return (
    <Modal open onClose={onClose} title="Dados da gravação" footer={<><button className="btn-outline" onClick={onClose}>Cancelar</button><button className="btn-primary" onClick={async () => { await store.save('recordings', r); toast('Gravação atualizada.'); onClose(); }}>Salvar</button></>}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Nome" className="sm:col-span-2"><Input value={r.name} onChange={(e) => setR({ ...r, name: e.target.value })} /></Field>
        <Field label="Categoria"><Select value={r.category} onChange={(e) => setR({ ...r, category: e.target.value })} options={RECORDING_CATEGORIES} /></Field>
        <Field label="Tarefa"><Input value={r.task ?? ''} onChange={(e) => setR({ ...r, task: e.target.value })} /></Field>
        <Field label="Microfone"><Input value={r.microphone ?? ''} onChange={(e) => setR({ ...r, microphone: e.target.value })} /></Field>
        <Field label="Ambiente"><Input value={r.environment ?? ''} onChange={(e) => setR({ ...r, environment: e.target.value })} /></Field>
        <Field label="Distância"><Input value={r.distance ?? ''} onChange={(e) => setR({ ...r, distance: e.target.value })} /></Field>
        <Field label="Condições"><Input value={r.conditions ?? ''} onChange={(e) => setR({ ...r, conditions: e.target.value })} /></Field>
        <Field label="Observações" className="sm:col-span-2"><TextArea value={r.notes ?? ''} onChange={(e) => setR({ ...r, notes: e.target.value })} /></Field>
      </div>
    </Modal>
  );
}
