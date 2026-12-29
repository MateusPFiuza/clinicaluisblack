import { store } from './store';
import { MODE, supabase } from './session';
import type { LinkForm } from '@/domain/itemTexts';
import type { InstrumentEntry } from '@/domain/scoring';
import { uid } from '@/lib/format';

export type LinkStatus = 'pendente' | 'respondido' | 'importado' | 'cancelado';
export type Answers = Record<string, (number | null)[]>;
export interface PatientLink {
  id: string; patient_id: string; assessment_id: string; form: LinkForm[]; status: LinkStatus;
  created_at: string; expires_at: string; submitted_at?: string | null; answers?: Answers | null;
}
export interface OpenResult { status: 'pendente' | 'respondido' | 'expirado' | 'invalido'; institute?: string; form?: LinkForm[]; expiresAt?: string }

const ORG_ID = import.meta.env.VITE_ORGANIZATION_ID as string | undefined;
const COLS = 'id, patient_id, assessment_id, form, status, created_at, expires_at, submitted_at, answers';
const DEMO_KEY = 'lb-demo-links';
type DemoLink = PatientLink & { token_hash: string; institute: string };
const demoAll = (): DemoLink[] => { try { return JSON.parse(localStorage.getItem(DEMO_KEY) ?? '[]'); } catch { return []; } };
const demoSave = (l: DemoLink[]) => localStorage.setItem(DEMO_KEY, JSON.stringify(l));

function newToken(): string {
  const b = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
async function sha256(t: string): Promise<string> {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t));
  return [...new Uint8Array(h)].map((x) => x.toString(16).padStart(2, '0')).join('');
}

/** Cria o link. O código só existe na URL devolvida aqui: o banco guarda apenas o hash. */
export async function createLink(p: { patientId: string; assessmentId: string; form: LinkForm[]; institute: string; days: number }): Promise<string> {
  const token = newToken();
  const row = {
    id: uid(), patient_id: p.patientId, assessment_id: p.assessmentId, token_hash: await sha256(token), institute: p.institute,
    form: p.form, expires_at: new Date(Date.now() + p.days * 86_400_000).toISOString(),
  };
  if (MODE === 'supabase') {
    const { error } = await supabase()!.from('patient_links').insert({ ...row, organization_id: ORG_ID, created_by: store.user?.id ?? null });
    if (error) throw new Error('Não foi possível criar o link. Tente de novo.');
  } else demoSave([...demoAll(), { ...row, status: 'pendente', created_at: new Date().toISOString() }]);
  void store.audit('criar', 'patient_links', row.id, `Questionário enviado ao paciente: ${p.form.map((f) => f.id).join(', ')}`);
  // o código vai depois do # para nunca aparecer em registros de servidor
  return `${window.location.origin}/responder#${token}`;
}

export async function listLinks(assessmentId: string): Promise<PatientLink[]> {
  if (MODE !== 'supabase') return demoAll().filter((l) => l.assessment_id === assessmentId).reverse();
  const { data, error } = await supabase()!.from('patient_links').select(COLS).eq('assessment_id', assessmentId).order('created_at', { ascending: false });
  if (error) throw new Error('Não foi possível consultar os links enviados.');
  return data as PatientLink[];
}

export async function setLinkStatus(id: string, status: 'importado' | 'cancelado') {
  if (MODE === 'supabase') {
    const { data, error } = await supabase()!.from('patient_links').update({ status }).eq('id', id).select('id');
    if (error || !data?.length) throw new Error('Não foi possível atualizar o link. Atualize a lista e tente de novo.');
  } else demoSave(demoAll().map((l) => (l.id === id ? { ...l, status } : l)));
  void store.audit('editar', 'patient_links', id, status === 'cancelado' ? 'Link cancelado' : 'Respostas do paciente trazidas para a avaliação');
}

// --- Lado do paciente (sem login) ---------------------------------------------------------
export async function openLink(token: string): Promise<OpenResult> {
  if (MODE === 'supabase') {
    const { data, error } = await supabase()!.rpc('patient_link_open', { p_token: token });
    if (error) throw new Error('Sem conexão com o servidor. Verifique a internet e tente de novo.');
    return data as OpenResult;
  }
  const h = await sha256(token);
  const l = demoAll().find((x) => x.token_hash === h);
  if (!l || l.status === 'cancelado') return { status: 'invalido' };
  if (l.status !== 'pendente') return { status: 'respondido' };
  if (l.expires_at < new Date().toISOString()) return { status: 'expirado' };
  return { status: 'pendente', institute: l.institute, form: l.form, expiresAt: l.expires_at };
}

export async function submitLink(token: string, answers: Answers): Promise<'enviado' | OpenResult['status']> {
  if (MODE === 'supabase') {
    const { data, error } = await supabase()!.rpc('patient_link_submit', { p_token: token, p_answers: answers, p_consent: true });
    if (error) throw new Error('Não foi possível enviar. Suas respostas continuam aqui: verifique a internet e tente de novo.');
    return data.status;
  }
  const o = await openLink(token);
  if (o.status !== 'pendente') return o.status;
  const h = await sha256(token);
  demoSave(demoAll().map((l) => (l.token_hash === h ? { ...l, status: 'respondido', submitted_at: new Date().toISOString(), answers } : l)));
  return 'enviado';
}

/** Junta as respostas do link aos instrumentos da avaliação, sem apagar o que o profissional já registrou. */
export function mergeAnswers(entries: InstrumentEntry[], link: PatientLink, version: (id: string) => string | undefined): InstrumentEntry[] {
  const out = [...entries];
  for (const f of link.form) {
    const a = link.answers?.[f.id];
    if (!a || a.every((x) => x === null)) continue;
    const isVtd = f.questions.some((q) => q.part);
    const half = f.questions.length / 2;
    const data: Partial<InstrumentEntry> = {
      mode: 'itens', applicationMode: 'link', date: (link.submitted_at ?? new Date().toISOString()).slice(0, 10),
      ...(isVtd ? { edtvFreq: a.slice(0, half), edtvInt: a.slice(half) } : { responses: a }),
    };
    const blank = (e: InstrumentEntry) => e.protocolId === f.id && e.manualTotal == null
      && ![...(e.responses ?? []), ...(e.edtvFreq ?? []), ...(e.edtvInt ?? []), ...Object.values(e.manualDomains ?? {})].some((x) => x != null);
    const i = out.findIndex(blank);
    if (i >= 0) out[i] = { ...out[i], ...data };
    else out.push({ id: uid(), protocolId: f.id, version: version(f.id), responses: [], manualDomains: {}, ...data } as InstrumentEntry);
  }
  return out;
}
