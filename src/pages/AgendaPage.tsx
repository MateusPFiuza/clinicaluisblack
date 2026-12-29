import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import clsx from 'clsx';
import { ChevronLeft, ChevronRight, Plus, Trash2 } from 'lucide-react';
import { store, useCollection, useCurrentUser } from '@/data/store';
import { usePatientMap, useProfessionals } from '@/data/hooks';
import { can, isClinician } from '@/domain/permissions';
import type { Appointment } from '@/domain/types';
import { APPT_KIND_LABEL, APPT_STATUS_LABEL } from '@/domain/labels';
import { addDays, fmtDate, todayISO } from '@/lib/format';
import { Card, Field, Input, Modal, PageHeader, Segmented, Select, TextArea, useConfirm, useToast } from '@/components/ui';

type View = 'dia' | 'semana' | 'mes';
const WD = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const tone: Record<string, string> = {
  agendado: 'border-l-gold bg-gold/10', confirmado: 'border-l-healthy bg-healthy/10', concluido: 'border-l-brand bg-brand/5',
  cancelado: 'border-l-line bg-surface2 line-through opacity-60', falta: 'border-l-patho bg-patho/10',
};
const startOfWeek = (iso: string) => addDays(iso, -new Date(iso + 'T12:00').getDay());

export default function AgendaPage() {
  const appts = useCollection('appointments');
  const pm = usePatientMap();
  const pros = useProfessionals().filter((p) => isClinician(p.role) && p.active);
  const user = useCurrentUser();
  const nav = useNavigate();
  const toast = useToast();
  const confirm = useConfirm();
  const [view, setView] = useState<View>('semana');
  const [day, setDay] = useState(todayISO());
  const [pro, setPro] = useState('');
  const [edit, setEdit] = useState<Partial<Appointment> | null>(null);
  const writable = can(user?.role, 'write', 'appointments');

  const days = useMemo(() => {
    if (view === 'dia') return [day];
    if (view === 'semana') { const s = startOfWeek(day); return Array.from({ length: 7 }, (_, i) => addDays(s, i)); }
    const first = day.slice(0, 8) + '01';
    const s = startOfWeek(first);
    return Array.from({ length: 42 }, (_, i) => addDays(s, i));
  }, [view, day]);
  const byDay = useMemo(() => {
    const m = new Map<string, Appointment[]>();
    for (const a of appts) {
      if (pro && a.professionalId !== pro) continue;
      const k = a.start.slice(0, 10);
      m.set(k, [...(m.get(k) ?? []), a]);
    }
    for (const v of m.values()) v.sort((a, b) => a.start.localeCompare(b.start));
    return m;
  }, [appts, pro]);
  const move = (dir: number) => setDay(view === 'dia' ? addDays(day, dir) : view === 'semana' ? addDays(day, 7 * dir) : (() => { const d = new Date(day + 'T12:00'); d.setMonth(d.getMonth() + dir); return todayISO(d); })());
  const label = view === 'mes' ? new Date(day + 'T12:00').toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }) : view === 'semana' ? `${fmtDate(days[0])} a ${fmtDate(days[6])}` : new Date(day + 'T12:00').toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' });
  const newAt = (d: string) => writable && setEdit({ start: `${d}T09:00`, durationMin: 50, kind: 'sessao', status: 'agendado', professionalId: isClinician(user?.role) ? user!.id : pros[0]?.id });

  async function save() {
    const e = edit!;
    const end = new Date(new Date(e.start!).getTime() + (e.durationMin ?? 50) * 60000);
    const clash = appts.find((x) => x.id !== e.id && x.professionalId === e.professionalId && !['cancelado', 'falta'].includes(x.status) && new Date(x.start) < end && new Date(new Date(x.start).getTime() + x.durationMin * 60000) > new Date(e.start!));
    if (clash && !(await confirm({ title: 'Conflito de horário', text: `Já existe um agendamento para este profissional às ${clash.start.slice(11, 16)}. Salvar mesmo assim?` }))) return;
    await store.save('appointments', e);
    toast('Agendamento salvo.');
    setEdit(null);
  }

  const Item = ({ a }: { a: Appointment }) => {
    const p = a.patientId ? pm.get(a.patientId) : undefined;
    return (
      <button onClick={() => writable && setEdit(a)} className={clsx('w-full rounded-md border-l-4 px-2 py-1 text-left text-xs', tone[a.status])}>
        <span className="font-semibold tabular-nums">{a.start.slice(11, 16)}</span> {p?.socialName || p?.fullName || 'Sem paciente'}
        <div className="text-[10px] text-muted">{APPT_KIND_LABEL[a.kind]} · {APPT_STATUS_LABEL[a.status]}</div>
      </button>
    );
  };

  return (
    <div className="animate-in">
      <PageHeader title="Agenda" subtitle="Agendamentos sem informações clínicas." actions={writable && <button className="btn-primary" onClick={() => newAt(day)}><Plus className="h-4 w-4" />Novo agendamento</button>} />
      <Card className="mb-4 flex flex-wrap items-center gap-2 p-3">
        <button className="btn-ghost p-2" onClick={() => move(-1)} aria-label="Anterior"><ChevronLeft className="h-4 w-4" /></button>
        <button className="btn-outline" onClick={() => setDay(todayISO())}>Hoje</button>
        <button className="btn-ghost p-2" onClick={() => move(1)} aria-label="Próximo"><ChevronRight className="h-4 w-4" /></button>
        <div className="mx-2 font-medium capitalize">{label}</div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <Select value={pro} onChange={(e) => setPro(e.target.value)} placeholder="Todos os profissionais" options={pros.map((p) => ({ value: p.id, label: p.name }))} />
          <Segmented value={view} onChange={setView} options={[{ value: 'dia', label: 'Dia' }, { value: 'semana', label: 'Semana' }, { value: 'mes', label: 'Mês' }]} />
        </div>
      </Card>
      {view === 'dia' ? (
        <Card className="p-4">
          {(byDay.get(day) ?? []).length === 0 ? <div className="py-10 text-center text-sm text-muted">Nenhum agendamento neste dia.</div> : (
            <div className="space-y-2">{(byDay.get(day) ?? []).map((a) => <Item key={a.id} a={a} />)}</div>
          )}
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="grid grid-cols-7 border-b border-line bg-surface2 text-center text-xs text-muted">{WD.map((w) => <div key={w} className="py-2">{w}</div>)}</div>
          <div className="grid grid-cols-7">
            {days.map((d) => {
              const other = view === 'mes' && d.slice(5, 7) !== day.slice(5, 7);
              return (
                <div key={d} className={clsx('min-h-28 border-b border-r border-line p-1.5', view === 'semana' && 'min-h-72', other && 'bg-surface2/60 opacity-60')} onDoubleClick={() => newAt(d)}>
                  <button className={clsx('mb-1 grid h-6 w-6 place-items-center rounded-full text-xs', d === todayISO() ? 'bg-brand text-gold' : 'text-muted hover:bg-ink/5')} onClick={() => { setDay(d); setView('dia'); }}>{Number(d.slice(8))}</button>
                  <div className="space-y-1">{(byDay.get(d) ?? []).slice(0, view === 'mes' ? 3 : 20).map((a) => <Item key={a.id} a={a} />)}{view === 'mes' && (byDay.get(d)?.length ?? 0) > 3 && <div className="text-[10px] text-muted">+{byDay.get(d)!.length - 3}</div>}</div>
                </div>
              );
            })}
          </div>
        </Card>
      )}
      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? 'Editar agendamento' : 'Novo agendamento'} footer={<>
        {edit?.id && <button className="btn-ghost mr-auto text-patho" onClick={async () => { if (await confirm({ title: 'Excluir agendamento', text: 'Excluir este agendamento?', danger: true, confirm: 'Excluir' })) { await store.remove('appointments', edit.id!); setEdit(null); toast('Agendamento excluído.'); } }}><Trash2 className="h-4 w-4" />Excluir</button>}
        {edit?.patientId && can(user?.role, 'read', 'assessments') && <button className="btn-outline" onClick={() => nav(`/pacientes/${edit.patientId}`)}>Abrir prontuário</button>}
        <button className="btn-outline" onClick={() => setEdit(null)}>Cancelar</button>
        <button className="btn-primary" disabled={!edit?.start} onClick={save}>Salvar</button>
      </>}>
        {edit && <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Paciente" className="sm:col-span-2"><Select value={edit.patientId ?? ''} onChange={(e) => setEdit({ ...edit, patientId: e.target.value || undefined })} placeholder="Sem paciente" options={[...pm.values()].filter((p) => p.status !== 'arquivado').sort((a, b) => a.fullName.localeCompare(b.fullName)).map((p) => ({ value: p.id, label: p.fullName }))} /></Field>
          <Field label="Profissional"><Select value={edit.professionalId ?? ''} onChange={(e) => setEdit({ ...edit, professionalId: e.target.value })} options={pros.map((p) => ({ value: p.id, label: p.name }))} /></Field>
          <Field label="Tipo"><Select value={edit.kind} onChange={(e) => setEdit({ ...edit, kind: e.target.value as any })} options={Object.entries(APPT_KIND_LABEL).map(([value, label]) => ({ value, label }))} /></Field>
          <Field label="Início"><Input type="datetime-local" value={edit.start} onChange={(e) => setEdit({ ...edit, start: e.target.value })} /></Field>
          <Field label="Duração (min)"><Input type="number" min={5} value={edit.durationMin ?? 50} onChange={(e) => setEdit({ ...edit, durationMin: Number(e.target.value) || 50 })} /></Field>
          <Field label="Situação"><Select value={edit.status} onChange={(e) => setEdit({ ...edit, status: e.target.value as any })} options={Object.entries(APPT_STATUS_LABEL).map(([value, label]) => ({ value, label }))} /></Field>
          <Field label="Lembrete (min antes)"><Input type="number" min={0} value={edit.reminderMin ?? ''} onChange={(e) => setEdit({ ...edit, reminderMin: Number(e.target.value) || undefined })} /></Field>
          <Field label="Observações administrativas" hint="Não registre informações clínicas na agenda." className="sm:col-span-2"><TextArea value={edit.notes ?? ''} onChange={(e) => setEdit({ ...edit, notes: e.target.value })} /></Field>
        </div>}
      </Modal>
    </div>
  );
}
