import { useEffect, useMemo, useRef, useState } from 'react';
import clsx from 'clsx';
import { ArrowLeft, CheckCircle2, Loader2, LockKeyhole, Send } from 'lucide-react';
import { openLink, submitLink, type Answers, type OpenResult } from '@/data/patientLinks';
import { Notice } from '@/components/ui';

const END: Record<string, { title: string; text: string }> = {
  enviado: { title: 'Respostas enviadas', text: 'Obrigado. Seu fonoaudiólogo vai conversar com você sobre elas na consulta. Você já pode fechar esta página.' },
  respondido: { title: 'Questionário já respondido', text: 'As respostas deste link já foram enviadas. Se precisar corrigir algo, avise a clínica.' },
  expirado: { title: 'Este link venceu', text: 'Peça um novo link para a clínica.' },
  invalido: { title: 'Link não encontrado', text: 'Confira se o endereço foi copiado inteiro ou peça um novo link para a clínica.' },
};

/** Página pública do paciente: uma pergunta por vez, pensada para o celular. */
export default function RespondPage() {
  const token = window.location.hash.slice(1);
  const draftKey = 'lb-resp-' + token.slice(0, 8);
  const [link, setLink] = useState<OpenResult | null>(null);
  const [end, setEnd] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [ok, setOk] = useState(false);
  const [step, setStep] = useState(-1);
  const [answers, setAnswers] = useState<Answers>(() => { try { return JSON.parse(sessionStorage.getItem(draftKey) ?? '{}'); } catch { return {}; } });
  const heading = useRef<HTMLHeadingElement>(null);

  const load = () => { setError(null); openLink(token).then((r) => { setLink(r); if (r.status !== 'pendente') setEnd(r.status); }).catch((e) => setError(e.message)); };
  useEffect(load, [token]);
  useEffect(() => { heading.current?.focus(); window.scrollTo(0, 0); }, [step, end]);

  const flat = useMemo(() => (link?.form ?? []).flatMap((f) => f.questions.map((q, i) => ({ f, q, i }))), [link]);
  const get = (n: number) => { const x = flat[n]; return x ? answers[x.f.id]?.[x.i] ?? null : null; };
  const missing = flat.map((_, n) => n).filter((n) => get(n) === null);
  const put = (n: number, v: number | null) => {
    const { f, i } = flat[n];
    setAnswers((cur) => {
      const arr = f.questions.map((_, k) => cur[f.id]?.[k] ?? null);
      arr[i] = v;
      const nx = { ...cur, [f.id]: arr };
      sessionStorage.setItem(draftKey, JSON.stringify(nx));
      return nx;
    });
    setStep(n + 1);
  };

  async function send() {
    setBusy(true); setError(null);
    try { const r = await submitLink(token, answers); sessionStorage.removeItem(draftKey); setEnd(r); } catch (e: any) { setError(e.message); } finally { setBusy(false); }
  }

  const cur = flat[step];
  return (
    <div className="flex min-h-full flex-col bg-bg">
      <header className="bg-brand px-4 py-4"><img src="/logo-luis-black.png" alt="Instituto da Voz Luís Black" className="mx-auto h-12 object-contain" /></header>
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col p-5">
        {error && <div className="mb-4"><Notice tone="danger">{error}{!link && <button className="ml-2 underline" onClick={load}>Tentar de novo</button>}</Notice></div>}
        {!link && !error && <div className="grid flex-1 place-items-center"><Loader2 className="h-6 w-6 animate-spin text-muted" aria-label="Carregando" /></div>}
        {end && (
          <div className="my-auto text-center">
            {end === 'enviado' && <CheckCircle2 className="mx-auto mb-4 h-14 w-14 text-healthy" aria-hidden />}
            <h1 ref={heading} tabIndex={-1} className="font-serif text-3xl font-semibold outline-none">{END[end].title}</h1>
            <p className="mt-3 text-muted">{END[end].text}</p>
          </div>
        )}
        {!end && link && step < 0 && (
          <div className="my-auto">
            <h1 ref={heading} tabIndex={-1} className="font-serif text-3xl font-semibold outline-none">Sobre a sua voz</h1>
            <p className="mt-3">São {flat.length} perguntas rápidas. Responda pensando em como você tem se sentido. Não existe resposta certa ou errada.</p>
            <p className="mt-3 text-sm text-muted">Se uma pergunta não servir para você, pode pular. Fique nesta mesma aba até enviar.</p>
            <div className="mt-5 flex gap-2 rounded-xl border border-line bg-surface p-4 text-sm"><LockKeyhole className="mt-0.5 h-4 w-4 shrink-0 text-gold" /><span>Suas respostas vão direto para o seu prontuário em {link.institute || 'nossa clínica'} e só a equipe que atende você pode ver. Este link é pessoal, não repasse.</span></div>
            <button className="btn-primary mt-6 w-full py-3 text-base" onClick={() => setStep(0)}>{Object.keys(answers).length ? 'Continuar' : 'Começar'}</button>
          </div>
        )}
        {!end && cur && (
          <>
            <div className="mb-1 flex items-center justify-between text-xs text-muted"><span>{cur.f.title}</span><span className="tabular-nums">{step + 1} de {flat.length}</span></div>
            <div className="h-1.5 overflow-hidden rounded bg-line" role="progressbar" aria-valuemin={0} aria-valuemax={flat.length} aria-valuenow={step}><div className="h-full bg-gold transition-all" style={{ width: `${(step / flat.length) * 100}%` }} /></div>
            <div className="my-auto py-6">
              {cur.q.part && <p className="mb-1 text-sm text-muted">{cur.q.part}</p>}
              <h1 ref={heading} tabIndex={-1} className="font-serif text-2xl font-semibold leading-snug outline-none">{cur.q.text}</h1>
              <Scale f={cur.f} part={cur.q.part} value={get(step)} onPick={(v) => put(step, v)} />
            </div>
            <div className="flex justify-between">
              <button className="btn-ghost" onClick={() => setStep(step - 1)}><ArrowLeft className="h-4 w-4" />Voltar</button>
              <button className="btn-ghost text-muted" onClick={() => (get(step) === null ? put(step, null) : setStep(step + 1))}>{get(step) === null ? 'Pular' : 'Avançar'}</button>
            </div>
          </>
        )}
        {!end && link?.form && step >= flat.length && (
          <div className="my-auto">
            <h1 ref={heading} tabIndex={-1} className="font-serif text-3xl font-semibold outline-none">Tudo pronto para enviar</h1>
            {missing.length > 0 && <div className="mt-4"><Notice tone="warn">Você pulou {missing.length} {missing.length === 1 ? 'pergunta' : 'perguntas'}. O resultado só é calculado com todas respondidas. <button className="text-gold underline" onClick={() => setStep(missing[0])}>Voltar às que faltam</button></Notice></div>}
            <label className="mt-5 flex cursor-pointer items-start gap-3 rounded-xl border border-line bg-surface p-4 text-sm">
              <input type="checkbox" className="mt-0.5 h-5 w-5" checked={ok} onChange={(e) => setOk(e.target.checked)} />
              <span>Entendo que estas respostas são informações de saúde e serão usadas no meu atendimento, dentro do meu prontuário.</span>
            </label>
            <button className="btn-primary mt-5 w-full py-3 text-base" disabled={!ok || busy || missing.length === flat.length} onClick={send}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}Enviar respostas</button>
            <button className="btn-ghost mt-2 w-full" onClick={() => setStep(flat.length - 1)}>Rever respostas</button>
          </div>
        )}
      </main>
    </div>
  );
}

function Scale({ f, part, value, onPick }: { f: NonNullable<OpenResult['form']>[number]; part?: string; value: number | null; onPick: (v: number) => void }) {
  const vals = Array.from({ length: f.max - f.min + 1 }, (_, i) => f.min + i);
  const on = 'border-brand bg-brand text-white', off = 'border-line bg-surface hover:border-gold';
  if (f.labels) {
    return <div className="mt-6 space-y-2" role="radiogroup">{vals.map((v, i) => <button key={v} role="radio" aria-checked={value === v} onClick={() => onPick(v)} className={clsx('w-full rounded-xl border px-4 py-3.5 text-left text-base font-medium', value === v ? on : off)}>{f.labels![i]}</button>)}</div>;
  }
  const side = part ? (part.includes('intensidade') ? 1 : 0) : -1;
  const pick = (s?: string) => (s && side >= 0 ? s.split(' / ')[side] : s);
  return (
    <div className="mt-6">
      <div className="flex gap-1.5" role="radiogroup">{vals.map((v) => <button key={v} role="radio" aria-checked={value === v} onClick={() => onPick(v)} className={clsx('h-14 min-w-0 flex-1 rounded-xl border text-lg font-semibold', value === v ? on : off)}>{v}</button>)}</div>
      {(f.low || f.high) && <div className="mt-2 flex justify-between text-sm text-muted"><span>{f.min} = {pick(f.low)}</span><span>{f.max} = {pick(f.high)}</span></div>}
    </div>
  );
}
