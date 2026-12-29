import { useState, type ReactNode } from 'react';
import clsx from 'clsx';
import { CheckCheck, ChevronDown, Mic } from 'lucide-react';
import type { Assessment, Patient } from '@/domain/types';
import { ChipSelect, Choice, Field, Input, Modal, TextArea, useToast } from '@/components/ui';
import { AudioRecorder } from '@/components/audio/AudioRecorder';

export interface ModProps {
  a: Assessment;
  patient: Patient;
  d: any;
  set: (patch: any) => void;
  ro: boolean;
  a4: number;
}

export function Group({ title, children, defaultOpen = true, subtitle }: { title: string; subtitle?: string; children: ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="card overflow-hidden">
      <button className="flex w-full items-center justify-between px-5 py-3.5 text-left" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <div><div className="font-semibold">{title}</div>{subtitle && <div className="text-xs text-muted">{subtitle}</div>}</div>
        <ChevronDown className={clsx('h-4 w-4 text-muted transition', open && 'rotate-180')} />
      </button>
      {open && <div className="border-t border-line px-5 py-4">{children}</div>}
    </section>
  );
}

/** Helpers de ligação a um objeto aninhado. */
export function binder(obj: any, onChange: (o: any) => void, ro: boolean) {
  const v = obj ?? {};
  return {
    text: (key: string, label: string, opts: { area?: boolean; placeholder?: string; className?: string; type?: string } = {}) => (
      <Field label={label} className={opts.className} key={key}>
        {opts.area
          ? <TextArea disabled={ro} value={v[key] ?? ''} placeholder={opts.placeholder} onChange={(e) => onChange({ ...v, [key]: e.target.value })} />
          : <Input disabled={ro} type={opts.type} value={v[key] ?? ''} placeholder={opts.placeholder} onChange={(e) => onChange({ ...v, [key]: e.target.value })} />}
      </Field>
    ),
    select: (key: string, label: string, options: string[], className?: string) => (
      <Field group label={label} className={className} key={key}>
        <Choice disabled={ro} ariaLabel={label} value={v[key] ?? ''} onChange={(x) => onChange({ ...v, [key]: x })} options={options} />
      </Field>
    ),
    chips: (key: string, label: string, options: string[], single?: boolean) => (
      <div key={key}>
        <div className="label">{label}</div>
        <fieldset disabled={ro}><ChipSelect options={options} value={v[key]} single={single} onChange={(x) => onChange({ ...v, [key]: x })} /></fieldset>
      </div>
    ),
  };
}

export function RecordButton({ patientId, assessmentId, task, category, disabled }: { patientId: string; assessmentId: string; task: string; category: string; disabled?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="btn-ghost px-2 py-1 text-xs" disabled={disabled} onClick={() => setOpen(true)}><Mic className="h-3.5 w-3.5" />Gravar</button>
      {open && (
        <Modal open onClose={() => setOpen(false)} title={`Gravação: ${task}`} wide>
          <AudioRecorder patientId={patientId} assessmentId={assessmentId} task={task} category={category} onSaved={() => setOpen(false)} compact />
        </Modal>
      )}
    </>
  );
}

export const FREQ = ['Nunca', 'Raramente', 'Às vezes', 'Frequentemente', 'Sempre', 'Não avaliado'];
export const INTENS = ['Leve', 'Moderada', 'Intensa', 'Não avaliado'];
export const YESNO = ['Sim', 'Não', 'Não sabe', 'Não avaliado'];

/** Preenche de uma vez só os itens ainda em branco; nunca altera o que já foi respondido. */
export function FillRest({ keys, filled, label, onFill, ro }: { keys: string[]; filled: (k: string) => boolean; label: string; onFill: (empty: string[]) => void; ro: boolean }) {
  const empty = keys.filter((k) => !filled(k));
  const toast = useToast();
  if (ro || !empty.length) return null;
  return (
    <button type="button" className="btn-outline py-1.5 text-xs" onClick={() => { onFill(empty); toast(`${empty.length} ${empty.length === 1 ? 'item preenchido' : 'itens preenchidos'}. Revise antes de avançar.`, 'info'); }}>
      <CheckCheck className="h-3.5 w-3.5" />{label} ({empty.length})
    </button>
  );
}
