import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { store, type SessionUser } from './store';
import { createIdbBackend } from './idbBackend';
import { createSupabaseBackend } from './supabaseBackend';
import { buildDemoData } from './seed';
import { defaultSettings, SETTINGS_ID } from './defaults';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
const ORG_ID = import.meta.env.VITE_ORGANIZATION_ID as string | undefined;

export const MODE: 'demo' | 'supabase' = SUPABASE_URL && SUPABASE_KEY && ORG_ID ? 'supabase' : 'demo';
let sb: SupabaseClient | null = null;
export function supabase() {
  if (!sb && SUPABASE_URL && SUPABASE_KEY) sb = createClient(SUPABASE_URL, SUPABASE_KEY);
  return sb;
}

const SESSION_KEY = 'lb-session';
const DEMO_REMOVED_KEY = 'lb-demo-removed';

export async function bootstrap(): Promise<SessionUser | null> {
  if (MODE === 'supabase') {
    const client = supabase()!;
    const { data } = await client.auth.getSession();
    if (!data.session) {
      store.backend = createSupabaseBackend(client, ORG_ID!);
      return null;
    }
    const user = await loadSupabaseProfile();
    await store.init(createSupabaseBackend(client, ORG_ID!));
    store.setUser(user);
    return user;
  }
  await store.init(createIdbBackend());
  if (!store.raw('settings').length) {
    if (localStorage.getItem(DEMO_REMOVED_KEY)) await store.seed({ settings: [defaultSettings()] });
    else await store.seed(buildDemoData());
  }
  const raw = sessionStorage.getItem(SESSION_KEY);
  if (raw) {
    try {
      const s = JSON.parse(raw) as SessionUser & { exp: number };
      if (s.exp > Date.now()) {
        store.setUser(s);
        touchSession();
        return s;
      }
    } catch { /* sessão inválida */ }
    sessionStorage.removeItem(SESSION_KEY);
  }
  return null;
}

async function loadSupabaseProfile(): Promise<SessionUser> {
  const client = supabase()!;
  const { data: u } = await client.auth.getUser();
  const { data, error } = await client.from('professionals').select('id, data, role').eq('auth_user_id', u.user!.id).single();
  if (error || !data) throw new Error('Usuário sem perfil profissional cadastrado. Solicite acesso ao administrador.');
  return { id: data.id, name: data.data?.name ?? u.user!.email!, role: data.role, email: u.user!.email!, crfa: data.data?.crfa };
}

function timeoutMs() {
  const s = store.raw('settings').find((x) => x.id === SETTINGS_ID);
  return (s?.sessionTimeoutMin ?? 30) * 60_000;
}

export function touchSession() {
  if (MODE !== 'demo' || !store.user) return;
  sessionStorage.setItem(SESSION_KEY, JSON.stringify({ ...store.user, exp: Date.now() + timeoutMs() }));
}

export function sessionExpired(): boolean {
  if (MODE !== 'demo') return false;
  const raw = sessionStorage.getItem(SESSION_KEY);
  if (!raw) return true;
  try { return JSON.parse(raw).exp < Date.now(); } catch { return true; }
}

export async function demoLogin(userId: string) {
  const p = store.raw('professionals').find((x) => x.id === userId);
  if (!p) throw new Error('Usuário não encontrado.');
  const u: SessionUser = { id: p.id, name: p.name, role: p.role, email: p.email, crfa: p.crfa };
  store.setUser(u);
  touchSession();
  await store.audit('login', 'sessao', p.id, 'Acesso em modo demonstrativo');
  return u;
}

export async function passwordLogin(email: string, password: string) {
  const client = supabase()!;
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw new Error('Não foi possível entrar. Verifique e-mail e senha.');
  const user = await loadSupabaseProfile();
  await store.init(createSupabaseBackend(client, ORG_ID!));
  store.setUser(user);
  await store.audit('login', 'sessao', user.id);
  return user;
}

export async function requestPasswordReset(email: string) {
  const client = supabase();
  if (!client) throw new Error('Recuperação de senha disponível apenas com servidor configurado.');
  const { error } = await client.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin + '/login' });
  if (error) throw error;
}

export async function logout() {
  if (store.user) await store.audit('logout', 'sessao', store.user.id);
  sessionStorage.removeItem(SESSION_KEY);
  if (MODE === 'supabase') await supabase()!.auth.signOut();
  store.setUser(null);
}

export function markDemoRemoved() {
  localStorage.setItem(DEMO_REMOVED_KEY, '1');
}
export function unmarkDemoRemoved() {
  localStorage.removeItem(DEMO_REMOVED_KEY);
}

/** Próximo número de relatório. No servidor usa função atômica (sem escrita direta nas configurações). */
export async function nextReportCounter(): Promise<number> {
  if (MODE === 'supabase') {
    const { data, error } = await supabase()!.rpc('next_report_counter', { org: ORG_ID });
    if (error) throw error;
    return data as number;
  }
  const s = store.raw('settings').find((x) => x.id === SETTINGS_ID) ?? defaultSettings();
  const n = (s.reportCounter ?? 0) + 1;
  await store.save('settings', { ...s, reportCounter: n }, { system: true, silent: true });
  return n;
}
