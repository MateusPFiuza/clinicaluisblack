import { useState } from 'react';
import { DateInput } from '@/components/DateInput';
import type { Classification, Patient } from '@/domain/types';
import { store, useCollection } from '@/data/store';
import { fmtDate, todayISO } from '@/lib/format';
import { CLASSIFICATION_LABEL } from '@/domain/labels';
import { Field, Input, Modal, Notice, Segmented, TextArea, useToast } from './ui';

export function ClassificationDialog({ patient, open, onClose, assessmentId, initial }: { patient: Patient; open: boolean; onClose: () => void; assessmentId?: string; initial?: Classification }) {
  const toast = useToast();
  const assessments = useCollection('assessments').filter((a) => a.patientId === patient.id);
  const [value, setValue] = useState<Classification>(initial ?? patient.classification);
  const [date, setDate] = useState(todayISO());
  const [justification, setJustification] = useState('');
  const [exams, setExams] = useState('');
  const [notes, setNotes] = useState('');
  const [origin, setOrigin] = useState(assessmentId ?? '');
  const [confirm, setConfirm] = useState(false);
  const changed = value !== patient.classification;

  async function save() {
    try {
      await store.save('classifications', {
        patientId: patient.id, classification: value, previous: patient.classification, date,
        professionalId: store.user?.id, justification, assessmentId: origin || undefined, examsConsidered: exams, notes,
      }, { audit: 'classificar', detail: `${CLASSIFICATION_LABEL[patient.classification]} → ${CLASSIFICATION_LABEL[value]}` });
      await store.save('patients', { id: patient.id, classification: value, classificationDate: date }, { audit: 'classificar' });
      toast('Classificação vocal atualizada. O histórico anterior foi preservado.');
      onClose();
    } catch (e: any) { toast(e.message, 'error'); }
  }

  return (
    <Modal open={open} onClose={onClose} title="Classificação vocal" footer={<>
      <button className="btn-outline" onClick={onClose}>Cancelar</button>
      <button className="btn-primary" disabled={justification.trim().length < 5 || !confirm} onClick={save}>Registrar classificação</button>
    </>}>
      <div className="space-y-4">
        <Notice tone="info">A classificação é definida manualmente pelo fonoaudiólogo responsável, com base na avaliação clínica e nos exames pertinentes. Nenhum escore ou recurso automático classifica o paciente.</Notice>
        <div>
          <div className="label">Nova classificação</div>
          <Segmented value={value} onChange={setValue} options={[
            { value: 'saudavel', label: '✓ Voz saudável', tone: 'healthy' },
            { value: 'patologica', label: '! Voz patológica', tone: 'patho' },
            { value: 'nao_classificada', label: '○ Não classificada', tone: 'pending' },
          ]} />
          <div className="mt-1 text-xs text-muted">Atual: {CLASSIFICATION_LABEL[patient.classification]}{patient.classificationDate ? ` desde ${fmtDate(patient.classificationDate)}` : ''}</div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Data da classificação"><DateInput value={date} onChange={(iso) => setDate(iso)} /></Field>
          <Field label="Avaliação de origem">
            <select className="input" value={origin} onChange={(e) => setOrigin(e.target.value)}>
              <option value="">Nenhuma</option>
              {assessments.map((a) => <option key={a.id} value={a.id}>{fmtDate(a.date)}</option>)}
            </select>
          </Field>
        </div>
        <Field label="Justificativa clínica" required><TextArea value={justification} onChange={(e) => setJustification(e.target.value)} placeholder="Achados que fundamentam a classificação" /></Field>
        <Field label="Exames considerados"><Input value={exams} onChange={(e) => setExams(e.target.value)} /></Field>
        <Field label="Observações"><TextArea value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" className="mt-1" checked={confirm} onChange={(e) => setConfirm(e.target.checked)} />
          <span>Confirmo que esta classificação reflete meu julgamento clínico{changed ? '' : ' (mesma classificação atual, será registrada como reafirmação)'}.</span>
        </label>
      </div>
    </Modal>
  );
}
