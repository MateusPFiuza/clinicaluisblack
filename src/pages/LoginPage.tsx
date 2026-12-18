import { useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { Loader2, LockKeyhole, ShieldCheck } from 'lucide-react';
import { demoLogin, MODE, passwordLogin, requestPasswordReset } from '@/data/session';
import { store, useCurrentUser, useStoreVersion } from '@/data/store';
import { ROLE_LABEL } from '@/domain/labels';
import { Avatar, Field, Input, Notice } from '@/components/ui';

export function LoginPage() {
  useStoreVersion();
  const user = useCurrentUser();
  const [params] = useSearchParams();
  const nav = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: 'danger' | 'ok'; text: string } | null>(null);
  const next = params.get('voltar') || '/';
  if (user) return <Navigate to={next} replace />;
  const pros = store.raw('professionals').filter((p) => p.active);

  return (
    <div className="grid min-h-full lg:grid-cols-[1.1fr_1fr]">
      <div className="relative hidden flex-col justify-between overflow-hidden bg-brand p-12 text-white lg:flex">
        <img src="/logo-luis-black.png" alt="Instituto da Voz Luís Black" className="h-20 w-auto self-start object-contain" />
        <div className="max-w-lg">
          <div className="mb-3 text-xs uppercase tracking-[0.22em] text-gold">Instituto da Voz Luís Black</div>
          <h1 className="font-serif text-5xl leading-[1.05]">Gestão vocal integrada, da clínica ao palco.</h1>
          <p className="mt-5 text-white/70">Avaliação, acompanhamento longitudinal e relatórios fonoaudiológicos com o Protocolo Integrado de Avaliação Vocal Luís Black (PIAV-LB).</p>
        </div>
        <div className="flex items-center gap-2 text-xs text-white/50"><ShieldCheck className="h-4 w-4" />Acesso restrito a profissionais autorizados.</div>
        <div className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full border border-gold/20" />
        <div className="pointer-events-none absolute -right-10 -top-10 h-64 w-64 rounded-full border border-gold/10" />
      </div>
      <div className="flex items-center justify-center p-6">
        <div className="w-full max-w-md">
          <div className="mb-6 rounded-xl bg-brand p-4 lg:hidden"><img src="/logo-luis-black.png" alt="" className="mx-auto h-14" /></div>
          <h2 className="font-serif text-3xl font-semibold">Entrar</h2>
          <p className="mt-1 text-sm text-muted">Luís Black | Gestão Vocal</p>
          {params.get('expirada') && <div className="mt-4"><Notice tone="warn">Sessão encerrada por inatividade.</Notice></div>}
          {msg && <div className="mt-4"><Notice tone={msg.tone === 'ok' ? 'ok' : 'danger'}>{msg.text}</Notice></div>}

          {MODE === 'supabase' ? (
            <form className="mt-6 space-y-4" onSubmit={async (e) => {
              e.preventDefault(); setBusy(true); setMsg(null);
              try { await passwordLogin(email, password); nav(next); } catch (err: any) { setMsg({ tone: 'danger', text: err.message }); } finally { setBusy(false); }
            }}>
              <Field label="E-mail"><Input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
              <Field label="Senha"><Input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
              <button className="btn-primary w-full" disabled={busy}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <LockKeyhole className="h-4 w-4" />}Entrar</button>
              <button type="button" className="btn-ghost w-full text-xs" onClick={async () => {
                try { await requestPasswordReset(email); setMsg({ tone: 'ok', text: 'Se o e-mail estiver cadastrado, enviaremos instruções de recuperação.' }); } catch (err: any) { setMsg({ tone: 'danger', text: err.message }); }
              }}>Esqueci minha senha</button>
              <p className="text-[11px] text-muted">Cadastro de profissionais somente por convite do administrador. Autenticação multifator pode ser exigida pela instituição.</p>
            </form>
          ) : (
            <div className="mt-6 space-y-4">
              <Notice tone="warn" title="Modo demonstrativo">
                Nenhum servidor está configurado. Os dados ficam apenas neste navegador e são fictícios. Não cadastre pacientes reais neste modo. Escolha um perfil para conhecer as permissões de cada função.
              </Notice>
              <div className="space-y-2">
                {pros.map((p) => (
                  <button key={p.id} disabled={busy} onClick={async () => { setBusy(true); await demoLogin(p.id); nav(next); }}
                    className="card flex w-full items-center gap-3 p-3 text-left transition hover:border-gold/60">
                    <Avatar name={p.name} />
                    <div className="min-w-0 flex-1"><div className="truncate text-sm font-medium">{p.name}</div><div className="text-xs text-muted">{ROLE_LABEL[p.role]}</div></div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
