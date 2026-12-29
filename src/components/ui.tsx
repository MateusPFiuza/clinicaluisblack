import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import clsx from 'clsx';
import { AlertTriangle, CheckCircle2, ChevronLeft, ChevronRight, CircleDashed, HelpCircle, Info, ShieldAlert, X, XCircle } from 'lucide-react';
import type { Classification, FollowUpStatus } from '@/domain/types';
import { CLASSIFICATION_LABEL, STATUS_LABEL } from '@/domain/labels';
import { initials } from '@/lib/format';

export function Card({ className, children, ...rest }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={clsx('card', className)} {...rest}>{children}</div>;
}

export function CardHeader({ title, subtitle, action, icon }: { title: ReactNode; subtitle?: ReactNode; action?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
      <div className="flex items-start gap-3 min-w-0">
        {icon && <div className="mt-0.5 text-gold">{icon}</div>}
        <div className="min-w-0">
          <h3 className="font-semibold text-[15px] leading-tight">{title}</h3>
          {subtitle && <p className="text-xs text-muted mt-1">{subtitle}</p>}
        </div>
      </div>
      {action}
    </div>
  );
}

export function PageHeader({ title, subtitle, actions, eyebrow }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode; eyebrow?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div>
        {eyebrow && <div className="text-xs font-medium uppercase tracking-[0.14em] text-gold mb-1.5">{eyebrow}</div>}
        <h1 className="h-title">{title}</h1>
        {subtitle && <p className="mt-1.5 text-sm text-muted max-w-3xl">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

const CLS_STYLE: Record<Classification, { cls: string; Icon: typeof CheckCircle2 }> = {
  saudavel: { cls: 'bg-healthy/10 text-healthy border-healthy/30', Icon: CheckCircle2 },
  patologica: { cls: 'bg-patho/10 text-patho border-patho/30', Icon: AlertTriangle },
  nao_classificada: { cls: 'bg-pending/10 text-pending border-pending/30', Icon: CircleDashed },
};

export function ClassificationBadge({ value, size = 'sm' }: { value: Classification | 'pendente' | undefined; size?: 'sm' | 'lg' }) {
  const v: Classification = value === 'pendente' || !value ? 'nao_classificada' : value;
  const { cls, Icon } = CLS_STYLE[v];
  const label = value === 'pendente' ? 'Classificação pendente' : CLASSIFICATION_LABEL[v];
  return (
    <span className={clsx('chip', cls, size === 'lg' && 'px-3 py-1.5 text-sm')}>
      <Icon className={size === 'lg' ? 'h-4 w-4' : 'h-3.5 w-3.5'} aria-hidden /> {label}
    </span>
  );
}

export function StatusBadge({ value }: { value: FollowUpStatus }) {
  const tone = value === 'alta' ? 'text-healthy border-healthy/30' : value === 'arquivado' || value === 'inativo' ? 'text-muted border-line' : 'text-ink border-line';
  return <span className={clsx('chip bg-surface2', tone)}>{STATUS_LABEL[value]}</span>;
}

export function Badge({ children, tone = 'neutral', className }: { children: ReactNode; tone?: 'neutral' | 'gold' | 'healthy' | 'patho' | 'pending' | 'brand'; className?: string }) {
  const m = {
    neutral: 'bg-surface2 text-muted border-line',
    gold: 'bg-gold/10 text-gold border-gold/30 dark:text-gold',
    healthy: 'bg-healthy/10 text-healthy border-healthy/30',
    patho: 'bg-patho/10 text-patho border-patho/30',
    pending: 'bg-pending/10 text-pending border-pending/30',
    brand: 'bg-brand text-white border-brand',
  };
  return <span className={clsx('chip', m[tone], className)}>{children}</span>;
}

export function Avatar({ name, photo, size = 36 }: { name: string; photo?: string; size?: number }) {
  if (photo) return <img src={photo} alt="" className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />;
  return (
    <div className="grid shrink-0 place-items-center rounded-full bg-brand/90 text-gold font-semibold dark:bg-gold/15" style={{ width: size, height: size, fontSize: size * 0.36 }}>
      {initials(name)}
    </div>
  );
}

/** Rótulo de campo. Use `group` quando o conteúdo for um grupo de botões: um <label> ativaria o primeiro botão ao clicar no texto. */
export function Field({ label, hint, children, className, required, info, group }: { label: ReactNode; hint?: ReactNode; children: ReactNode; className?: string; required?: boolean; info?: string; group?: boolean }) {
  const Tag = group ? 'div' : 'label';
  return (
    <Tag className={clsx('block', className)}>
      <span className="label flex items-center gap-1">
        {label}{required && <span className="text-patho">*</span>}
        {info && <Tip text={info} />}
      </span>
      {children}
      {hint && <span className="mt-1 block text-[11px] text-muted">{hint}</span>}
    </Tag>
  );
}

export function Tip({ text }: { text: string }) {
  return (
    <span className="group relative inline-flex">
      <HelpCircle className="h-3.5 w-3.5 text-muted" aria-label={text} />
      <span role="tooltip" className="pointer-events-none absolute bottom-full left-1/2 z-50 mb-1 hidden w-64 -translate-x-1/2 rounded-lg bg-brand px-3 py-2 text-[11px] font-normal leading-snug text-white shadow-lg group-hover:block">
        {text}
      </span>
    </span>
  );
}

type InputProps = React.InputHTMLAttributes<HTMLInputElement>;
export function Input({ className, ...p }: InputProps) {
  return <input className={clsx('input', className)} {...p} />;
}
export function TextArea({ className, ...p }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={clsx('input min-h-[76px] resize-y', className)} {...p} />;
}
export function Select({ className, options, placeholder, ...p }: React.SelectHTMLAttributes<HTMLSelectElement> & { options: (string | { value: string; label: string })[]; placeholder?: string }) {
  return (
    <select className={clsx('input pr-8', className)} {...p}>
      {placeholder !== undefined && <option value="">{placeholder}</option>}
      {options.map((o) => typeof o === 'string' ? <option key={o} value={o}>{o}</option> : <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  );
}

/** Campo de texto ligado a objeto, com atualização imediata. */
export function TextBind({ value, onChange, area, ...rest }: { value?: string; onChange: (v: string) => void; area?: boolean; placeholder?: string; type?: string; className?: string }) {
  return area
    ? <TextArea value={value ?? ''} onChange={(e) => onChange(e.target.value)} {...rest} />
    : <Input value={value ?? ''} onChange={(e) => onChange(e.target.value)} {...rest} />;
}

export function Segmented<T extends string | number>({ value, onChange, options, size = 'md', ariaLabel }: {
  value: T | undefined | null; onChange: (v: T) => void; options: { value: T; label: ReactNode; title?: string; tone?: 'healthy' | 'patho' | 'pending' | 'muted' }[]; size?: 'sm' | 'md'; ariaLabel?: string;
}) {
  return (
    <div role="radiogroup" aria-label={ariaLabel} className="inline-flex flex-wrap rounded-lg border border-line bg-surface2 p-0.5">
      {options.map((o) => {
        const active = value === o.value;
        const tone = o.tone === 'healthy' ? 'bg-healthy text-white' : o.tone === 'patho' ? 'bg-patho text-white' : o.tone === 'pending' ? 'bg-pending text-white' : o.tone === 'muted' ? 'bg-muted text-white' : 'bg-brand text-white dark:bg-gold dark:text-brand';
        return (
          <button key={String(o.value)} type="button" role="radio" aria-checked={active} title={o.title}
            onClick={() => onChange(o.value)}
            className={clsx('rounded-md font-medium transition', size === 'sm' ? 'px-2 py-1 text-xs min-w-[32px]' : 'px-3 py-1.5 text-sm min-w-[40px]', active ? tone + ' shadow-sm' : 'text-muted hover:text-ink')}>
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/** Opções que registram ausência de dado: aparecem separadas e em tom neutro. */
const META_OPTIONS = ['Não avaliado', 'Não se aplica', 'Não sabe', 'Não informado', 'A definir', 'Indeterminado'];
/** Vocabulário de gradação: quando todas as opções principais pertencem a ele, a escolha vira uma escala visual. */
const ORDINAL_STEPS: Record<string, number> = {
  nenhum: 0, nenhuma: 0, ausente: 0, ausencia: 0, 'ausencia de alteracao': 0, nunca: 0, adequado: 0, adequada: 0,
  leve: 1, discreto: 1, discreta: 1, raramente: 1, 'alterada discretamente': 1,
  baixa: 1, moderado: 2, moderada: 2, 'as vezes': 2, alta: 3, 'muito alta': 4, 'alterada moderadamente': 2,
  intenso: 3, intensa: 3, frequentemente: 3, 'alterada intensamente': 3, sempre: 4,
};
const norm = (o: string) => o.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/_/g, ' ').replace(/^alteracao /, '');
export const prettyOption = (o: string) => o.includes('_') || o === o.toLowerCase() ? (o.charAt(0).toUpperCase() + o.slice(1)).replace(/_/g, ' ') : o;

/**
 * Escolha única em botões, no lugar de uma lista suspensa. Clicar de novo na opção ativa limpa o registro.
 * Opções de gradação (ausente, discreto, moderado, intenso...) ganham barras de intensidade.
 */
export function Choice({ value, onChange, options: opts, disabled, ariaLabel, compact, short, titles }: {
  value?: string; onChange: (v: string) => void; options: string[]; disabled?: boolean; ariaLabel?: string; compact?: boolean; short?: Record<string, string>; titles?: Record<string, string>;
}) {
  // valor antigo, gravado antes de uma mudança nas opções, continua visível
  const options = value && !opts.includes(value) ? [value, ...opts] : opts;
  const main = options.filter((o) => !META_OPTIONS.includes(o));
  const meta = options.filter((o) => META_OPTIONS.includes(o));
  const steps = main.map((o) => ORDINAL_STEPS[norm(o)]);
  const ordinal = main.length >= 3 && steps.every((x) => x !== undefined);
  const max = ordinal ? Math.max(...(steps as number[]), 1) : 0;
  const btn = (o: string, i: number, isMeta: boolean) => {
    const on = value === o;
    const level = ordinal && !isMeta ? (steps[i] as number) : -1;
    return (
      <button key={o} type="button" role="radio" aria-checked={on} disabled={disabled} title={titles?.[o] ? titles[o] : short?.[o] && short[o] !== o && !o.includes('_') ? o : undefined}
        onClick={() => onChange(on ? '' : o)}
        className={clsx('inline-flex items-center gap-1.5 rounded-lg border font-medium transition disabled:cursor-not-allowed',
          compact ? 'px-2 py-1 text-[11px]' : 'px-2.5 py-1.5 text-xs',
          on ? (isMeta ? 'border-muted bg-muted text-white' : 'border-brand bg-brand text-white dark:border-gold dark:bg-gold dark:text-brand')
            : clsx('border-line bg-surface hover:border-gold/60', isMeta ? 'italic text-muted' : 'text-ink'))}>
        {level >= 0 && (
          <span className="flex items-end gap-px" aria-hidden>
            {Array.from({ length: max }, (_, k) => (
              <span key={k} className={clsx('w-[3px] rounded-sm', k < level ? (on ? 'bg-current' : 'bg-copper') : on ? 'bg-current opacity-30' : 'bg-line')} style={{ height: 4 + k * 3 }} />
            ))}
          </span>
        )}
        {short?.[o] ?? prettyOption(o)}
      </button>
    );
  };
  return (
    <div role="radiogroup" aria-label={ariaLabel} className="flex flex-wrap items-center gap-1">
      {main.map((o, i) => btn(o, i, false))}
      {meta.length > 0 && <span className="mx-0.5 h-5 w-px bg-line" aria-hidden />}
      {meta.map((o) => btn(o, -1, true))}
    </div>
  );
}

export function ChipSelect({ options, value, onChange, single }: { options: string[]; value: string[] | string | undefined; onChange: (v: any) => void; single?: boolean }) {
  const arr = Array.isArray(value) ? value : value ? [value] : [];
  return (
    <div className="flex flex-wrap gap-1.5">
      {[...arr.filter((x) => x && !options.includes(x)), ...options].map((o) => {
        const on = arr.includes(o);
        return (
          <button key={o} type="button" aria-pressed={on}
            onClick={() => single ? onChange(on ? '' : o) : onChange(on ? arr.filter((x) => x !== o) : [...arr, o])}
            className={clsx('rounded-full border px-3 py-1 text-xs font-medium transition', on ? 'border-brand bg-brand text-white dark:border-gold dark:bg-gold dark:text-brand' : 'border-line bg-surface text-ink hover:border-gold/60')}>
            {o}
          </button>
        );
      })}
    </div>
  );
}

export function Tabs({ tabs, value, onChange }: { tabs: { value: string; label: ReactNode; hidden?: boolean }[]; value: string; onChange: (v: string) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [edge, setEdge] = useState({ left: false, right: false });
  const measure = () => { const el = ref.current; if (el) setEdge({ left: el.scrollLeft > 4, right: el.scrollLeft + el.clientWidth < el.scrollWidth - 4 }); };
  useEffect(() => {
    measure();
    ref.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [value, tabs.length]);
  const scroll = (dir: number) => ref.current?.scrollBy({ left: dir * 240, behavior: 'smooth' });
  return (
    <div className="relative -mx-1">
      <div ref={ref} onScroll={measure} className="overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <div role="tablist" className="flex min-w-max gap-1 border-b border-line px-1">
          {tabs.filter((t) => !t.hidden).map((t) => (
            <button key={t.value} role="tab" aria-selected={value === t.value} onClick={() => onChange(t.value)}
              className={clsx('relative whitespace-nowrap px-3 py-2.5 text-sm font-medium transition', value === t.value ? 'text-ink' : 'text-muted hover:text-ink')}>
              {t.label}
              {value === t.value && <span className="absolute inset-x-2 -bottom-px h-0.5 rounded bg-gold" />}
            </button>
          ))}
        </div>
      </div>
      {edge.left && <button type="button" aria-label="Rolar abas para a esquerda" onClick={() => scroll(-1)} className="absolute inset-y-0 left-0 flex w-10 items-center bg-gradient-to-r from-surface via-surface/90 to-transparent pl-1 text-muted hover:text-ink"><ChevronLeft className="h-4 w-4" /></button>}
      {edge.right && <button type="button" aria-label="Rolar abas para a direita" onClick={() => scroll(1)} className="absolute inset-y-0 right-0 flex w-10 items-center justify-end bg-gradient-to-l from-surface via-surface/90 to-transparent pr-1 text-muted hover:text-ink"><ChevronRight className="h-4 w-4" /></button>}
    </div>
  );
}

export function Empty({ icon, title, text, action }: { icon?: ReactNode; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
      {icon && <div className="mb-1 grid h-12 w-12 place-items-center rounded-full bg-gold/10 text-gold">{icon}</div>}
      <div className="font-medium">{title}</div>
      {text && <p className="max-w-md text-sm text-muted">{text}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function Notice({ tone = 'info', children, title }: { tone?: 'info' | 'warn' | 'danger' | 'ok'; children: ReactNode; title?: string }) {
  const m = {
    info: ['border-gold/40 bg-gold/5', Info, 'text-gold'],
    warn: ['border-pending/40 bg-pending/5', AlertTriangle, 'text-pending'],
    danger: ['border-patho/40 bg-patho/5', ShieldAlert, 'text-patho'],
    ok: ['border-healthy/40 bg-healthy/5', CheckCircle2, 'text-healthy'],
  } as const;
  const [cls, Icon, ic] = m[tone];
  return (
    <div className={clsx('flex gap-3 rounded-xl border px-4 py-3 text-sm', cls)}>
      <Icon className={clsx('mt-0.5 h-4 w-4 shrink-0', ic)} aria-hidden />
      <div>{title && <div className="font-medium mb-0.5">{title}</div>}<div className="text-ink/80">{children}</div></div>
    </div>
  );
}

export function Modal({ open, onClose, title, children, footer, wide }: { open: boolean; onClose: () => void; title: ReactNode; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h);
    ref.current?.querySelector<HTMLElement>('input,select,textarea,button')?.focus();
    return () => window.removeEventListener('keydown', h);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 backdrop-blur-[2px] sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} role="dialog" aria-modal="true" className={clsx('animate-in card flex max-h-[92vh] w-full flex-col', wide ? 'sm:max-w-4xl' : 'sm:max-w-lg')}>
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <h2 className="font-semibold">{title}</h2>
          <button className="btn-ghost p-1.5" onClick={onClose} aria-label="Fechar"><X className="h-4 w-4" /></button>
        </div>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-line px-5 py-3">{footer}</div>}
      </div>
    </div>
  );
}

// --- Confirmação ----------------------------------------------------------------------------
type ConfirmOpts = { title: string; text: ReactNode; confirm?: string; danger?: boolean; requireReason?: boolean };
const ConfirmCtx = createContext<(o: ConfirmOpts) => Promise<string | false>>(async () => false);
export const useConfirm = () => useContext(ConfirmCtx);

// --- Toasts -------------------------------------------------------------------------------
type Toast = { id: number; tone: 'ok' | 'error' | 'info'; text: string };
const ToastCtx = createContext<(text: string, tone?: Toast['tone']) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [confirm, setConfirm] = useState<(ConfirmOpts & { resolve: (v: string | false) => void }) | null>(null);
  const [reason, setReason] = useState('');
  const push = useCallback((text: string, tone: Toast['tone'] = 'ok') => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, tone, text }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4200);
  }, []);
  const ask = useCallback((o: ConfirmOpts) => new Promise<string | false>((resolve) => { setReason(''); setConfirm({ ...o, resolve }); }), []);
  const close = (v: string | false) => { confirm?.resolve(v); setConfirm(null); };
  const rid = useId();
  return (
    <ToastCtx.Provider value={push}>
      <ConfirmCtx.Provider value={ask}>
        {children}
        <Modal open={!!confirm} onClose={() => close(false)} title={confirm?.title}
          footer={<>
            <button className="btn-outline" onClick={() => close(false)}>Cancelar</button>
            <button className={confirm?.danger ? 'btn-danger' : 'btn-primary'} disabled={confirm?.requireReason && reason.trim().length < 5} onClick={() => close(reason || 'ok')}>{confirm?.confirm ?? 'Confirmar'}</button>
          </>}>
          <div className="text-sm text-ink/80">{confirm?.text}</div>
          {confirm?.requireReason && (
            <div className="mt-4">
              <label className="label" htmlFor={rid}>Justificativa (obrigatória)</label>
              <TextArea id={rid} value={reason} onChange={(e) => setReason(e.target.value)} />
            </div>
          )}
        </Modal>
        <div className="no-print fixed bottom-4 right-4 z-[60] flex flex-col gap-2" aria-live="polite">
          {toasts.map((t) => (
            <div key={t.id} className={clsx('animate-in flex items-center gap-2 rounded-xl px-4 py-3 text-sm text-white shadow-lg', t.tone === 'error' ? 'bg-patho' : t.tone === 'info' ? 'bg-brand' : 'bg-healthy')}>
              {t.tone === 'error' ? <XCircle className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />} {t.text}
            </div>
          ))}
        </div>
      </ConfirmCtx.Provider>
    </ToastCtx.Provider>
  );
}

export function StatCard({ label, value, hint, onClick, tone, icon }: { label: string; value: ReactNode; hint?: ReactNode; onClick?: () => void; tone?: 'healthy' | 'patho' | 'pending' | 'gold'; icon?: ReactNode }) {
  const bar = tone === 'healthy' ? 'bg-healthy' : tone === 'patho' ? 'bg-patho' : tone === 'pending' ? 'bg-pending' : 'bg-gold';
  const Comp: any = onClick ? 'button' : 'div';
  return (
    <Comp onClick={onClick} className={clsx('card relative overflow-hidden p-4 text-left transition', onClick && 'hover:-translate-y-0.5 hover:shadow-lg focus-visible:-translate-y-0.5')}>
      <span className={clsx('absolute left-0 top-0 h-full w-1', bar)} />
      <div className="flex items-start justify-between">
        <div className="text-xs font-medium text-muted">{label}</div>
        {icon && <div className="text-muted">{icon}</div>}
      </div>
      <div className="mt-2 font-serif text-3xl font-semibold tabular-nums">{value}</div>
      {hint && <div className="mt-1 text-[11px] text-muted">{hint}</div>}
    </Comp>
  );
}

export function DemoBadge() {
  return <Badge tone="pending">Dados fictícios</Badge>;
}

export function NumberInput({ value, onChange, step = 'any', min, max, placeholder, className, suffix }: { value: number | string | null | undefined; onChange: (v: number | null) => void; step?: string | number; min?: number; max?: number; placeholder?: string; className?: string; suffix?: string }) {
  return (
    <div className="relative">
      <input type="number" inputMode="decimal" step={step} min={min} max={max} placeholder={placeholder}
        className={clsx('input tabular-nums', suffix && 'pr-12', className)}
        value={value === null || value === undefined ? '' : value}
        onChange={(e) => onChange(e.target.value === '' ? null : Number(e.target.value))} />
      {suffix && <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted">{suffix}</span>}
    </div>
  );
}
