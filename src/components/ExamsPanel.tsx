import { useState } from 'react';
import { DateInput } from '@/components/DateInput';
import { FileText, Paperclip, Plus, Trash2 } from 'lucide-react';
import { store, useCollection } from '@/data/store';
import type { FileRef, MedicalExam } from '@/domain/types';
import { EXAM_TYPES } from '@/domain/labels';
import { fmtDate, todayISO, uid } from '@/lib/format';
import { downloadBlob } from '@/lib/export';
import { Badge, Card, CardHeader, Empty, Field, Input, Modal, Notice, Select, TextArea, useConfirm, useToast } from './ui';

export async function uploadFiles(patientId: string, files: FileList | File[]): Promise<FileRef[]> {
  const out: FileRef[] = [];
  for (const f of Array.from(files)) {
    if (f.size > 100e6) throw new Error(`${f.name}: arquivo acima de 100 MB.`);
    const key = `files/${patientId}/${uid()}`;
    await store.putBlob(key, f);
    out.push({ name: f.name, type: f.type || 'application/octet-stream', size: f.size, blobKey: key });
  }
  return out;
}

export function FileChip({ f }: { f: FileRef }) {
  return (
    <button className="chip border-line bg-surface2 hover:border-gold" onClick={async () => { const b = await store.getBlob(f.blobKey); if (b) { const url = URL.createObjectURL(b); window.open(url, '_blank', 'noopener'); setTimeout(() => URL.revokeObjectURL(url), 60_000); } }}
      onAuxClick={async () => { const b = await store.getBlob(f.blobKey); if (b) downloadBlob(b, f.name); }} title="Abrir (clique do meio: baixar)">
      <Paperclip className="h-3 w-3" />{f.name} <span className="text-muted">({(f.size / 1024).toFixed(0)} KB)</span>
    </button>
  );
}

export function ExamsPanel({ patientId, assessmentId, ro }: { patientId: string; assessmentId?: string; ro?: boolean }) {
  const exams = useCollection('exams').filter((e) => e.patientId === patientId).sort((a, b) => b.date.localeCompare(a.date));
  const [edit, setEdit] = useState<Partial<MedicalExam> | null>(null);
  const confirm = useConfirm();
  const toast = useToast();
  return (
    <Card>
      <CardHeader title="Exames complementares" icon={<FileText className="h-4 w-4" />} action={!ro && <button className="btn-primary" onClick={() => setEdit({ patientId, assessmentId, date: todayISO(), files: [], type: EXAM_TYPES[0] })}><Plus className="h-4 w-4" />Registrar exame</button>} />
      {exams.length === 0 ? <Empty title="Nenhum exame registrado" text="Registre laudos, imagens, vídeos e relatórios médicos." /> : (
        <ul className="divide-y divide-line">
          {exams.map((e) => (
            <li key={e.id} className="px-5 py-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium">{e.type}</span><span className="text-sm text-muted">{fmtDate(e.date)}</span>
                {e.assessmentId === assessmentId && assessmentId && <Badge tone="gold">Vinculado a esta avaliação</Badge>}
                <div className="ml-auto flex gap-1">
                  {!ro && <button className="btn-ghost px-2 py-1 text-xs" onClick={() => setEdit(e)}>Editar</button>}
                  {!ro && <button className="btn-ghost p-1.5 text-patho" onClick={async () => { if (await confirm({ title: 'Excluir exame', text: 'Excluir o registro e os arquivos anexados?', danger: true, confirm: 'Excluir' })) { for (const f of e.files) await store.removeBlob(f.blobKey); await store.remove('exams', e.id); toast('Exame excluído.'); } }}><Trash2 className="h-4 w-4" /></button>}
                </div>
              </div>
              <div className="mt-1 grid gap-1 text-sm md:grid-cols-2">
                {e.responsible && <div><span className="text-muted">Responsável: </span>{e.responsible}{e.institution ? ` · ${e.institution}` : ''}</div>}
                {e.medicalDiagnosis && <div><span className="text-muted">Diagnóstico médico documentado: </span>{e.medicalDiagnosis}</div>}
                {e.findings && <div><span className="text-muted">Achados: </span>{e.findings}</div>}
                {e.speechNotes && <div><span className="text-muted">Observações do fonoaudiólogo: </span>{e.speechNotes}</div>}
              </div>
              {e.files.length > 0 && <div className="mt-2 flex flex-wrap gap-1.5">{e.files.map((f) => <FileChip key={f.blobKey} f={f} />)}</div>}
            </li>
          ))}
        </ul>
      )}
      {edit && <ExamForm exam={edit} onClose={() => setEdit(null)} />}
    </Card>
  );
}

function ExamForm({ exam, onClose }: { exam: Partial<MedicalExam>; onClose: () => void }) {
  const [e, setE] = useState(exam);
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const u = (k: keyof MedicalExam, v: any) => setE((s) => ({ ...s, [k]: v }));
  return (
    <Modal open onClose={onClose} wide title={exam.id ? 'Editar exame' : 'Registrar exame'} footer={<>
      <button className="btn-outline" onClick={onClose}>Cancelar</button>
      <button className="btn-primary" disabled={busy} onClick={async () => { await store.save('exams', e as MedicalExam); toast('Exame salvo.'); onClose(); }}>Salvar</button>
    </>}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Tipo de exame"><Select value={e.type ?? ''} onChange={(x) => u('type', x.target.value)} options={EXAM_TYPES} /></Field>
        <Field label="Data"><DateInput value={e.date ?? ''} onChange={(iso) => u('date', iso)} /></Field>
        <Field label="Médico ou profissional responsável"><Input value={e.responsible ?? ''} onChange={(x) => u('responsible', x.target.value)} /></Field>
        <Field label="Instituição"><Input value={e.institution ?? ''} onChange={(x) => u('institution', x.target.value)} /></Field>
        <Field label="Laudo" className="sm:col-span-2"><TextArea value={e.report ?? ''} onChange={(x) => u('report', x.target.value)} /></Field>
        <Field label="Achados"><TextArea value={e.findings ?? ''} onChange={(x) => u('findings', x.target.value)} /></Field>
        <Field label="Diagnóstico médico informado" hint="Transcrição do documento médico. Diferente da conclusão fonoaudiológica."><TextArea value={e.medicalDiagnosis ?? ''} onChange={(x) => u('medicalDiagnosis', x.target.value)} /></Field>
        <Field label="Recomendações"><TextArea value={e.recommendations ?? ''} onChange={(x) => u('recommendations', x.target.value)} /></Field>
        <Field label="Observações do fonoaudiólogo"><TextArea value={e.speechNotes ?? ''} onChange={(x) => u('speechNotes', x.target.value)} /></Field>
        <div className="sm:col-span-2">
          <div className="label">Arquivos (PDF, imagens, vídeos, áudio)</div>
          <div className="flex flex-wrap gap-1.5">{(e.files ?? []).map((f) => <span key={f.blobKey} className="flex items-center gap-1"><FileChip f={f} /><button className="text-patho" onClick={() => u('files', e.files!.filter((x) => x.blobKey !== f.blobKey))} aria-label="Remover anexo">×</button></span>)}</div>
          <label className="btn-outline mt-2 cursor-pointer"><Paperclip className="h-4 w-4" />Anexar arquivos
            <input type="file" multiple accept="application/pdf,image/*,video/*,audio/*" className="hidden" onChange={async (x) => {
              if (!x.target.files) return;
              setBusy(true);
              try { const refs = await uploadFiles(e.patientId!, x.target.files); u('files', [...(e.files ?? []), ...refs]); } catch (err: any) { toast(err.message, 'error'); } finally { setBusy(false); }
            }} />
          </label>
        </div>
        <div className="sm:col-span-2"><Notice>Esta aplicação não gera diagnósticos de lesões laríngeas a partir de áudio, questionários ou imagens.</Notice></div>
      </div>
    </Modal>
  );
}
