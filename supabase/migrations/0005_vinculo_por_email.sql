-- Vínculo automático: quando o administrador cria a conta no Supabase Auth com o mesmo e-mail
-- de um profissional já cadastrado (e ainda sem conta), o perfil é ligado à conta.
-- Só vincula com e-mail confirmado, para que um cadastro não confirmado nunca herde um perfil.
create or replace function link_professional_by_email() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.email_confirmed_at is not null and new.email is not null then
    perform set_config('app.linking_auth_user', new.id::text, true);
    update professionals
       set auth_user_id = new.id
     where auth_user_id is null
       and lower(data->>'email') = lower(new.email)
       and not exists (select 1 from professionals p2 where p2.auth_user_id = new.id);
    perform set_config('app.linking_auth_user', '', true);
  end if;
  return new;
end $$;
revoke execute on function link_professional_by_email() from public, anon, authenticated;

drop trigger if exists trg_link_professional on auth.users;
create trigger trg_link_professional
  after insert or update of email_confirmed_at on auth.users
  for each row execute function link_professional_by_email();

-- A trava de profissionais passa a aceitar esse vínculo (somente vindo do gatilho acima,
-- para a conta que está sendo vinculada e num perfil que ainda não tinha conta).
create or replace function professionals_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  mgr boolean := coalesce(app_role(new.organization_id), '') in ('admin','fono_admin');
  linking boolean := tg_op = 'UPDATE' and pg_trigger_depth() > 1
    and old.auth_user_id is null
    and new.auth_user_id::text = coalesce(current_setting('app.linking_auth_user', true), '-');
begin
  if tg_op = 'UPDATE' and not mgr then
    new.role := old.role;
    if not linking then new.auth_user_id := old.auth_user_id; end if;
    new.active := old.active;
  elsif coalesce(new.data->>'role', '') <> '' and mgr then
    new.role := new.data->>'role';
    new.active := coalesce((new.data->>'active')::boolean, true);
  end if;
  new.data := jsonb_set(jsonb_set(new.data, '{role}', to_jsonb(new.role)), '{active}', to_jsonb(new.active));
  return new;
end $$;
revoke execute on function professionals_guard() from public, anon, authenticated;
