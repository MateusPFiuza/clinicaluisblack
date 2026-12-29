import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import clsx from 'clsx';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { brToIso, fmtDate, maskDate, todayISO } from '@/lib/format';

const MONTHS = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const pad = (n: number) => String(n).padStart(2, '0');

/**
 * Campo de data DD/MM/AAAA: aceita digitação livre e calendário com escolha direta de mês e ano.
 * O texto em edição fica no próprio campo; o formulário só recebe datas completas e válidas (ou vazio).
 */
export function DateInput({ value, onChange, disabled, className, birth, ...aria }: {
  value?: string; onChange: (iso: string) => void; disabled?: boolean; className?: string;
  /** Data de nascimento: sem datas futuras e o calendário começa pela escolha do ano. */
  birth?: boolean;
  'aria-label'?: string; 'aria-invalid'?: boolean;
}) {
  const shown = (iso?: string) => (iso ? fmtDate(iso) : '');
  const [text, setText] = useState(shown(value));
  const [bad, setBad] = useState(false);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  const emitted = useRef(value ?? '');
  const box = useRef<HTMLDivElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const today = todayISO();
  const base = value || today;
  const [ym, setYm] = useState<[number, number]>([Number(base.slice(0, 4)), Number(base.slice(5, 7))]);

  // só acompanha o valor de fora quando ele muda por outro motivo que não a digitação
  useEffect(() => {
    if ((value ?? '') === emitted.current) return;
    emitted.current = value ?? '';
    setText(shown(value));
    setBad(false);
  }, [value]);

  const emit = (iso: string) => { emitted.current = iso; onChange(iso); };
  const type = (raw: string) => {
    const t = maskDate(raw);
    setText(t);
    const iso = brToIso(t);
    setBad(t.length === 10 && !iso);
    emit(iso ?? '');
  };
  const choose = (iso: string) => { setText(shown(iso)); setBad(false); emit(iso); setPos(null); };
  const open = () => {
    if (pos) return setPos(null);
    const r = box.current!.getBoundingClientRect();
    const b = value || today;
    setYm([Number(b.slice(0, 4)), Number(b.slice(5, 7))]);
    setPos({ left: Math.max(8, Math.min(r.left, window.innerWidth - 296)), top: r.bottom + 330 > window.innerHeight ? Math.max(8, r.top - 326) : r.bottom + 4 });
  };

  useEffect(() => {
    if (!pos) return;
    const close = (e: Event) => { const t = e.target as Node; if (!pop.current?.contains(t) && !box.current?.contains(t)) setPos(null); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); setPos(null); } };
    document.addEventListener('mousedown', close);
    window.addEventListener('scroll', close, true);
    document.addEventListener('keydown', key);
    pop.current?.querySelector<HTMLElement>('select[data-year]')?.focus({ preventScroll: true });
    return () => { document.removeEventListener('mousedown', close); window.removeEventListener('scroll', close, true); document.removeEventListener('keydown', key); };
  }, [pos]);

  const [y, m] = ym;
  const thisYear = Number(today.slice(0, 4));
  const years = Array.from({ length: birth ? 121 : 131 }, (_, i) => (birth ? thisYear : thisYear + 10) - i);
  if (!years.includes(y)) years.push(y);
  const move = (d: number) => { const t = new Date(y, m - 1 + d, 1); setYm([t.getFullYear(), t.getMonth() + 1]); };
  const first = new Date(y, m - 1, 1).getDay();
  const days = new Date(y, m, 0).getDate();

  return (
    <>
      <div ref={box} className={clsx('relative', className)}>
        <input {...aria} data-date-incomplete={!!text && !brToIso(text) ? '' : undefined} disabled={disabled} className={clsx('input pr-9 tabular-nums', bad && 'border-patho')} inputMode="numeric" autoComplete="off" placeholder="DD/MM/AAAA"
          value={text} onChange={(e) => type(e.target.value)} onBlur={() => setBad(!!text && !brToIso(text))} aria-invalid={bad || aria['aria-invalid']} />
        <button type="button" disabled={disabled} onClick={(e) => { e.preventDefault(); open(); }} aria-label="Abrir calendário"
          className="absolute right-1 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-muted hover:text-ink disabled:opacity-50"><CalendarDays className="h-4 w-4" /></button>
      </div>
      {bad && <span className="mt-1 block text-[11px] text-patho">Data incompleta ou inexistente. Use dia, mês e ano com 4 dígitos.</span>}
      {pos && createPortal(
        <div ref={pop} role="dialog" aria-label="Escolher data" className="card fixed z-[70] w-72 p-3 shadow-lg" style={pos}>
          <div className="mb-2 flex items-center gap-1">
            <button type="button" className="btn-ghost p-1" aria-label="Mês anterior" onClick={() => move(-1)}><ChevronLeft className="h-4 w-4" /></button>
            <select className="input min-w-0 flex-1 px-2 py-1" aria-label="Mês" value={m} onChange={(e) => setYm([y, Number(e.target.value)])}>{MONTHS.map((l, i) => <option key={l} value={i + 1}>{l}</option>)}</select>
            <select data-year className="input w-[78px] px-2 py-1" aria-label="Ano" value={y} onChange={(e) => setYm([Number(e.target.value), m])}>{years.map((k) => <option key={k} value={k}>{k}</option>)}</select>
            <button type="button" className="btn-ghost p-1" aria-label="Próximo mês" onClick={() => move(1)}><ChevronRight className="h-4 w-4" /></button>
          </div>
          <div className="grid grid-cols-7 text-center text-[10px] text-muted" aria-hidden>{['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((d, i) => <span key={i}>{d}</span>)}</div>
          <div className="mt-1 grid grid-cols-7 gap-0.5">
            {Array.from({ length: first }, (_, i) => <span key={'v' + i} />)}
            {Array.from({ length: days }, (_, i) => {
              const iso = `${y}-${pad(m)}-${pad(i + 1)}`;
              return (
                <button key={iso} type="button" disabled={birth && iso > today} aria-label={fmtDate(iso)} aria-pressed={iso === value} onClick={() => choose(iso)}
                  className={clsx('h-8 rounded-md text-sm tabular-nums disabled:opacity-30', iso === value ? 'bg-brand text-white dark:bg-gold dark:text-brand' : iso === today ? 'border border-gold text-ink' : 'text-ink hover:bg-ink/5')}>{i + 1}</button>
              );
            })}
          </div>
          <div className="mt-2 flex justify-between text-xs">
            <button type="button" className="text-muted hover:text-ink" onClick={() => choose('')}>Limpar</button>
            {!birth && <button type="button" className="text-gold hover:underline" onClick={() => choose(today)}>Hoje</button>}
          </div>
        </div>, document.body)}
    </>
  );
}
