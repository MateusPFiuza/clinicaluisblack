import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Copy, Download, Mail, MessageCircle, RefreshCw, Send } from 'lucide-react';
import type { Assessment, Patient } from '@/domain/types';
import { PROTOCOL_BY_ID, SELF_REPORT_PROTOCOLS } from '@/domain/protocols';
import { buildLinkForm, type LinkForm } from '@/domain/itemTexts';
import type { InstrumentEntry } from '@/domain/scoring';
import { createLink, listLinks, mergeAnswers, setLinkStatus, type PatientLink } from '@/data/patientLinks';
import { useSettings } from '@/data/hooks';
import { fmtDate } from '@/lib/format';
import { Badge, Field, Modal, Notice, Segmented, useConfirm, useToast } from './ui';

/** Envio do questionário para o paciente responder sozinho e retorno das respostas para a avaliação. */
export function PatientLinks({ a, patient, entries, onEntries, ro, open, onOpen }: {
  a: Assessment; patient: Patient; entries: InstrumentEntry[]; onEntries: (e: InstrumentEntry[]) => void; ro: boolean;
  /** Instrumentos já marcados ao abrir a janela; null fecha. */
  open: string[] | null; onOpen: (ids: string[] | null) => void;
}) {
  const toast = useToast();
  const confirm = useConfirm();
  const [links, setLinks] = useState<PatientLink[]>([]);
  const refresh = useCallback(() => listLinks(a.id).then(setLinks).catch((e) => toast(e.message, 'error')), [a.id, toast]);
  useEffect(() => { void refresh(); window.addEventListener('focus', refresh); return () => window.removeEventListener('focus', refresh); }, [refresh]);

  const visible = links.filter((l) => l.status !== 'cancelado');
  async function bring(l: PatientLink) {
    try {
      await setLinkStatus(l.id, 'importado');
      onEntries(mergeAnswers(entries, l, (id) => PROTOCOL_BY_ID[id]?.language));
      toast('Respostas do paciente incluídas na avaliação.');
    } catch (e: any) { toast(e.message, 'error'); }
    void refresh();
  }
  async function cancel(l: PatientLink) {
    if (!(await confirm({ title: 'Cancelar link', text: 'O paciente não vai mais conseguir abrir este questionário.', confirm: 'Cancelar link', danger: true }))) return;
    try { await setLinkStatus(l.id, 'cancelado'); } catch (e: any) { toast(e.message, 'error'); }
    void refresh();
  }

  return (
    <>
      {visible.length > 0 && (
        <section className="card px-5 py-3">
          <div className="flex items-center justify-between"><h3 className="text-sm font-semibold">Enviados ao paciente</h3><button className="btn-ghost px-2 py-1 text-xs" onClick={refresh}><RefreshCw className="h-3.5 w-3.5" />Atualizar</button></div>
          <ul className="divide-y divide-line/60">
            {visible.map((l) => {
              const expired = l.status === 'pendente' && l.expires_at < new Date().toISOString();
              return (
                <li key={l.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm">
                  <span className="font-medium">{l.form.map((f) => PROTOCOL_BY_ID[f.id]?.acronym ?? f.id).join(', ')}</span>
                  <Badge tone={l.status === 'pendente' ? (expired ? 'patho' : 'pending') : 'healthy'}>{expired ? 'Vencido' : l.status === 'pendente' ? 'Aguardando resposta' : l.status === 'respondido' ? 'Respondido' : 'Na avaliação'}</Badge>
                  <span className="text-xs text-muted">{l.submitted_at ? `respondido em ${fmtDate(l.submitted_at)}` : `enviado em ${fmtDate(l.created_at)}, vale até ${fmtDate(l.expires_at)}`}</span>
                  {!ro && l.status === 'respondido' && <button className="btn-primary ml-auto py-1.5 text-xs" onClick={() => bring(l)}><Download className="h-3.5 w-3.5" />Trazer respostas</button>}
                  {!ro && l.status === 'pendente' && <button className="btn-ghost ml-auto py-1 text-xs text-muted" onClick={() => cancel(l)}>Cancelar</button>}
                </li>
              );
            })}
          </ul>
        </section>
      )}
      {open && <SendDialog a={a} patient={patient} preset={open} onClose={() => { onOpen(null); void refresh(); }} />}
    </>
  );
}

function SendDialog({ a, patient, preset, onClose }: { a: Assessment; patient: Patient; preset: string[]; onClose: () => void }) {
  const settings = useSettings();
  const toast = useToast();
  const options = SELF_REPORT_PROTOCOLS.map((p) => ({ p, form: buildLinkForm(p.id, settings) }));
  const ready = options.filter((o) => o.form);
  const missing = options.filter((o) => !o.form && o.p.itemCount);
  const [sel, setSel] = useState<string[]>(preset.filter((id) => ready.some((o) => o.p.id === id)));
  const [days, setDays] = useState(7);
  const [url, setUrl] = useState('');
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const total = ready.filter((o) => sel.includes(o.p.id)).reduce((s, o) => s + o.form!.questions.length, 0);
  const phone = (patient.whatsapp || patient.phone || '').replace(/\D/g, '');
  const text = `Olá! Para preparar a sua consulta no ${settings.instituteName}, responda este questionário sobre a sua voz. O link é pessoal e vale por ${days} dias: ${url}`;

  async function go() {
    setBusy(true);
    try { setUrl(await createLink({ patientId: patient.id, assessmentId: a.id, form: ready.filter((o) => sel.includes(o.p.id)).map((o) => o.form as LinkForm), institute: settings.instituteName, days })); }
    catch (e: any) { toast(e.message, 'error'); } finally { setBusy(false); }
  }
  const copy = async () => { try { await navigator.clipboard.writeText(url); setCopied(true); } catch { toast('Selecione o endereço e copie manualmente.', 'info'); } };

  return (
    <Modal open onClose={onClose} title="Enviar para o paciente responder"
      footer={url ? <button className="btn-primary" onClick={onClose}>Concluir</button> : <><button className="btn-outline" onClick={onClose}>Cancelar</button><button className="btn-primary" disabled={!sel.length || busy} onClick={go}><Send className="h-4 w-4" />Gerar link</button></>}>
      {url ? (
        <div className="space-y-4">
          <p className="text-sm">Link pronto. Ele só aparece agora: envie antes de fechar esta janela.</p>
          <div className="flex gap-2"><input readOnly className="input text-xs" value={url} onFocus={(e) => e.target.select()} aria-label="Endereço do questionário" /><button className="btn-outline" onClick={copy}>{copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}{copied ? 'Copiado' : 'Copiar'}</button></div>
          <div className="flex flex-wrap gap-2">
            <a className="btn-primary" target="_blank" rel="noreferrer noopener" href={`https://wa.me/${phone.length >= 10 ? '55' + phone : ''}?text=${encodeURIComponent(text)}`}><MessageCircle className="h-4 w-4" />WhatsApp</a>
            <a className="btn-outline" href={`mailto:${patient.email ?? ''}?subject=${encodeURIComponent('Questionário antes da consulta')}&body=${encodeURIComponent(text)}`}><Mail className="h-4 w-4" />E-mail</a>
          </div>
          <p className="text-xs text-muted">Quando o paciente enviar, o botão Trazer respostas aparece nesta etapa.</p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="space-y-1">
            {ready.map(({ p, form }) => (
              <label key={p.id} className="flex cursor-pointer items-center gap-3 rounded-lg px-2 py-2 hover:bg-ink/5">
                <input type="checkbox" checked={sel.includes(p.id)} onChange={(e) => setSel(e.target.checked ? [...sel, p.id] : sel.filter((x) => x !== p.id))} />
                <span className="flex-1 text-sm"><b>{p.acronym}</b> · {p.name}</span><span className="text-xs text-muted">{form!.questions.length} perguntas</span>
              </label>
            ))}
          </div>
          {total > 45 && <Notice tone="warn">São {total} perguntas. Questionários longos costumam voltar incompletos: prefira enviar um ou dois.</Notice>}
          {missing.length > 0 && <p className="text-xs text-muted">Sem perguntas cadastradas: {missing.map((o, i) => <span key={o.p.id}>{i > 0 && ', '}<Link className="text-gold hover:underline" to={`/protocolos/${o.p.id}`} target="_blank">{o.p.acronym}</Link></span>)}. Abra a ficha para incluir.</p>}
          <Field group label="Validade do link"><Segmented size="sm" value={days} onChange={setDays} options={[3, 7, 15, 30].map((d) => ({ value: d, label: `${d} dias` }))} /></Field>
        </div>
      )}
    </Modal>
  );
}
