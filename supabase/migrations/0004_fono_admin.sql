-- Perfil "Fonoaudiólogo responsável" (fono_admin): soma o acesso clínico do fonoaudiólogo
-- com a gestão do administrador, para quem cuida dos pacientes e também administra o sistema.

-- 1) Novo valor permitido na coluna de papel
do $$
declare c text;
begin
  for c in
    select conname from pg_constraint
    where conrelid = 'professionals'::regclass and contype = 'c' and pg_get_constraintdef(oid) ilike '%role%'
  loop
    execute format('alter table professionals drop constraint %I', c);
  end loop;
end $$;
alter table professionals add constraint professionals_role_check
  check (role in ('admin','fono','fono_admin','secretaria','pesquisador','paciente'));

-- 2) Macro de políticas: onde entra 'fono' ou 'admin', entra também 'fono_admin'
create or replace function apply_policy(tbl text, sel text[], ins text[], upd text[], del text[]) returns void
language plpgsql set search_path = public as $$
declare
  s text[] := sel; i text[] := ins; u text[] := upd; d text[] := del;
begin
  if (s && array['fono','admin']) and not ('fono_admin' = any(s)) then s := array_append(s, 'fono_admin'); end if;
  if (i && array['fono','admin']) and not ('fono_admin' = any(i)) then i := array_append(i, 'fono_admin'); end if;
  if (u && array['fono','admin']) and not ('fono_admin' = any(u)) then u := array_append(u, 'fono_admin'); end if;
  if (d && array['fono','admin']) and not ('fono_admin' = any(d)) then d := array_append(d, 'fono_admin'); end if;
  execute format('drop policy if exists %I on %I', tbl || '_sel', tbl);
  execute format('drop policy if exists %I on %I', tbl || '_ins', tbl);
  execute format('drop policy if exists %I on %I', tbl || '_upd', tbl);
  execute format('drop policy if exists %I on %I', tbl || '_del', tbl);
  if array_length(s, 1) > 0 then
    execute format('create policy %I on %I for select using (app_role(organization_id) = any(%L::text[]))', tbl || '_sel', tbl, s);
  end if;
  if array_length(i, 1) > 0 then
    execute format('create policy %I on %I for insert with check (app_role(organization_id) = any(%L::text[]))', tbl || '_ins', tbl, i);
  end if;
  if array_length(u, 1) > 0 then
    execute format('create policy %I on %I for update using (app_role(organization_id) = any(%L::text[])) with check (app_role(organization_id) = any(%L::text[]))', tbl || '_upd', tbl, u, u);
  end if;
  if array_length(d, 1) > 0 then
    execute format('create policy %I on %I for delete using (app_role(organization_id) = any(%L::text[]))', tbl || '_del', tbl, d);
  end if;
end $$;
revoke execute on function apply_policy(text, text[], text[], text[], text[]) from public, anon, authenticated;

-- 3) Reaplica todas as políticas (mesmas regras de 0001 e 0003)
select apply_policy('patients',                array['fono','admin','secretaria'], array['fono','admin','secretaria'], array['fono','admin','secretaria'], array['fono']);
select apply_policy('patient_consents',        array['fono','admin','secretaria'], array['fono','admin','secretaria'], array['fono','admin','secretaria'], array[]::text[]);
select apply_policy('patient_classifications', array['fono'], array['fono'], array[]::text[], array[]::text[]);
select apply_policy('assessments',             array['fono'], array['fono'], array['fono'], array['fono']);
select apply_policy('audio_recordings',        array['fono'], array['fono'], array['fono'], array['fono']);
select apply_policy('medical_exams',           array['fono'], array['fono'], array['fono'], array['fono']);
select apply_policy('attachments',             array['fono'], array['fono'], array['fono'], array['fono']);
select apply_policy('treatment_plans',         array['fono'], array['fono'], array['fono'], array['fono']);
select apply_policy('clinical_sessions',       array['fono'], array['fono'], array['fono'], array['fono']);
select apply_policy('reports',                 array['fono'], array['fono'], array['fono'], array['fono']);
select apply_policy('appointments',            array['fono','admin','secretaria'], array['fono','admin','secretaria'], array['fono','admin','secretaria'], array['fono','admin','secretaria']);
select apply_policy('research_groups',         array['fono','admin','pesquisador'], array['fono','admin','pesquisador'], array['fono','admin','pesquisador'], array['fono','admin','pesquisador']);
select apply_policy('protocols',               array['fono','admin','pesquisador','secretaria'], array['admin'], array['admin'], array['admin']);
select apply_policy('settings',                array['fono','admin','pesquisador','secretaria'], array['admin'], array['admin'], array[]::text[]);
select apply_policy('protocol_scores',         array['fono'], array[]::text[], array[]::text[], array[]::text[]);
select apply_policy('acoustic_measurements',   array['fono'], array[]::text[], array[]::text[], array[]::text[]);
select apply_policy('aerodynamic_measurements',array['fono'], array[]::text[], array[]::text[], array[]::text[]);
select apply_policy('vocal_ranges',            array['fono'], array[]::text[], array[]::text[], array[]::text[]);

-- 4) Regras fora da macro
drop policy if exists audit_sel on audit_logs;
create policy audit_sel on audit_logs for select using (app_role(organization_id) in ('admin','fono','fono_admin'));

drop policy if exists pro_admin on professionals;
create policy pro_admin on professionals for all
  using (app_role(organization_id) in ('admin','fono_admin'))
  with check (app_role(organization_id) in ('admin','fono_admin'));

create or replace function professionals_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare mgr boolean := coalesce(app_role(new.organization_id), '') in ('admin','fono_admin');
begin
  if tg_op = 'UPDATE' and not mgr then
    new.role := old.role;
    new.auth_user_id := old.auth_user_id;
    new.active := old.active;
  elsif coalesce(new.data->>'role', '') <> '' and mgr then
    new.role := new.data->>'role';
    new.active := coalesce((new.data->>'active')::boolean, true);
  end if;
  new.data := jsonb_set(jsonb_set(new.data, '{role}', to_jsonb(new.role)), '{active}', to_jsonb(new.active));
  return new;
end $$;
revoke execute on function professionals_guard() from public, anon, authenticated;

create or replace function next_report_counter(org uuid) returns integer
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if coalesce(app_role(org), '') not in ('admin','fono','fono_admin') then raise exception 'Sem permissão'; end if;
  update organizations set report_counter = report_counter + 1 where id = org returning report_counter into n;
  return n;
end $$;
revoke execute on function next_report_counter(uuid) from public, anon;
grant execute on function next_report_counter(uuid) to authenticated;

drop policy if exists clinical_files_rw on storage.objects;
create policy clinical_files_rw on storage.objects for all
  using (bucket_id = 'clinical-files' and app_role(((storage.foldername(name))[1])::uuid) in ('fono','fono_admin'))
  with check (bucket_id = 'clinical-files' and app_role(((storage.foldername(name))[1])::uuid) in ('fono','fono_admin'));
