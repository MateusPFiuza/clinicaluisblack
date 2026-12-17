-- Ajustes apontados pelo verificador de segurança do Supabase.
-- 1) search_path fixo em todas as funções.
alter function set_assessment_status() set search_path = public;
alter function protect_report() set search_path = public;
alter function apply_policy(text, text[], text[], text[], text[]) set search_path = public;

-- 2) Nenhuma função executável por visitante sem login.
revoke execute on all functions in schema public from public, anon;
alter default privileges in schema public revoke execute on functions from public, anon;

-- 3) Funções de gatilho e utilitárias não são chamáveis pela API (os gatilhos continuam disparando).
revoke execute on function professionals_guard(), protect_assessment(), sync_assessment_derived(),
  set_assessment_status(), protect_report(), apply_policy(text, text[], text[], text[], text[]) from authenticated;

-- 4) Usuários autenticados mantêm somente o necessário para as políticas RLS e a numeração de relatórios.
grant execute on function app_role(uuid), app_professional_id(uuid), next_report_counter(uuid) to authenticated;
