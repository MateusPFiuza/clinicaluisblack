-- =============================================================================================
-- Luís Black | Gestão Vocal  ·  Esquema inicial (Supabase / PostgreSQL)
-- Cada tabela guarda colunas relacionais de controle e o registro completo em `data jsonb`.
-- Todo acesso passa por Row Level Security. Não há cadastro público: contas são criadas
-- pelo administrador (painel Supabase, Authentication > Users) e vinculadas em `professionals`.
-- =============================================================================================


-- --- Organizações e profissionais -----------------------------------------------------------
create table if not exists organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  report_counter integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists professionals (
  id text primary key,
  organization_id uuid not null references organizations(id),
  auth_user_id uuid unique,
  patient_id text,
  role text not null default 'fono' check (role in ('admin','fono','secretaria','pesquisador','paciente')),
  active boolean not null default true,
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by text, updated_by text,
  data jsonb not null default '{}'::jsonb
);

-- Perfil do usuário autenticado (security definer evita recursão nas políticas)
create or replace function app_role(org uuid) returns text
language sql stable security definer set search_path = public as $$
  select role from professionals
  where auth_user_id = auth.uid() and organization_id = org and active
  limit 1
$$;

create or replace function app_professional_id(org uuid) returns text
language sql stable security definer set search_path = public as $$
  select id from professionals where auth_user_id = auth.uid() and organization_id = org and active limit 1
$$;

-- Papel e vínculo de autenticação só mudam por administrador; o campo data.role acompanha a coluna.
create or replace function professionals_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' and coalesce(app_role(new.organization_id), '') <> 'admin' then
    new.role := old.role;
    new.auth_user_id := old.auth_user_id;
    new.active := old.active;
  elsif coalesce(new.data->>'role', '') <> '' and coalesce(app_role(new.organization_id), '') = 'admin' then
    new.role := new.data->>'role';
    new.active := coalesce((new.data->>'active')::boolean, true);
  end if;
  new.data := jsonb_set(jsonb_set(new.data, '{role}', to_jsonb(new.role)), '{active}', to_jsonb(new.active));
  return new;
end $$;
drop trigger if exists trg_professionals_guard on professionals;
create trigger trg_professionals_guard before insert or update on professionals
  for each row execute function professionals_guard();

-- --- Tabelas genéricas (controle relacional + data jsonb) ------------------------------------
do $$
declare t text;
begin
  foreach t in array array[
    'patients','patient_classifications','patient_consents','assessments','audio_recordings',
    'medical_exams','attachments','treatment_plans','clinical_sessions','appointments','reports',
    'research_groups','audit_logs','protocols','settings'
  ] loop
    execute format($f$
      create table if not exists %I (
        id text primary key,
        organization_id uuid not null references organizations(id),
        patient_id text,
        version integer not null default 1,
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now(),
        created_by text,
        updated_by text,
        data jsonb not null default '{}'::jsonb
      )$f$, t);
    execute format('create index if not exists %I on %I (organization_id, patient_id)', t || '_org_patient_idx', t);
    execute format('alter table %I enable row level security', t);
  end loop;
end $$;

alter table assessments add column if not exists status text;
alter table professionals enable row level security;
alter table organizations enable row level security;

-- Tabelas derivadas para consultas e pesquisa (preenchidas por gatilho a partir de data->'_derived')
create table if not exists protocol_scores (
  assessment_id text not null references assessments(id) on delete cascade,
  organization_id uuid not null, patient_id text, assessed_on date,
  metric_key text not null, label text, grp text, value numeric, unit text, direction text, method text,
  primary key (assessment_id, metric_key)
);
create table if not exists acoustic_measurements (like protocol_scores including all);
create table if not exists aerodynamic_measurements (like protocol_scores including all);
create table if not exists vocal_ranges (
  assessment_id text primary key references assessments(id) on delete cascade,
  organization_id uuid not null, patient_id text, assessed_on date,
  lowest_midi int, highest_midi int, comfort_low_midi int, comfort_high_midi int, passage1_midi int, passage2_midi int
);
alter table protocol_scores enable row level security;
alter table acoustic_measurements enable row level security;
alter table aerodynamic_measurements enable row level security;
alter table vocal_ranges enable row level security;

create or replace function sync_assessment_derived() returns trigger
language plpgsql security definer set search_path = public as $$
declare d jsonb := new.data->'_derived'; m jsonb; tbl text; arr text;
begin
  delete from protocol_scores where assessment_id = new.id;
  delete from acoustic_measurements where assessment_id = new.id;
  delete from aerodynamic_measurements where assessment_id = new.id;
  delete from vocal_ranges where assessment_id = new.id;
  if d is null or new.status not in ('concluida','retificada') then return new; end if;
  foreach arr in array array['scores','acoustic','aerodynamic'] loop
    tbl := case arr when 'scores' then 'protocol_scores' when 'acoustic' then 'acoustic_measurements' else 'aerodynamic_measurements' end;
    for m in select * from jsonb_array_elements(coalesce(d->arr, '[]'::jsonb)) loop
      execute format('insert into %I values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) on conflict do nothing', tbl)
        using new.id, new.organization_id, new.patient_id, (new.data->>'date')::date,
              m->>'key', m->>'label', m->>'group', (m->>'value')::numeric, m->>'unit', m->>'direction', m->>'method';
    end loop;
  end loop;
  insert into vocal_ranges values (new.id, new.organization_id, new.patient_id, (new.data->>'date')::date,
    (d->'range'->>'lowest')::int, (d->'range'->>'highest')::int, (d->'range'->>'comfLow')::int,
    (d->'range'->>'comfHigh')::int, (d->'range'->>'p1')::int, (d->'range'->>'p2')::int);
  return new;
end $$;

create or replace function set_assessment_status() returns trigger language plpgsql as $$
begin new.status := new.data->>'status'; return new; end $$;

-- Avaliação concluída não é sobrescrita: só com nova retificação (justificativa registrada no JSON)
-- feita pelo mesmo profissional nas últimas 24 h. Exclusão de avaliação concluída é bloqueada.
create or replace function protect_assessment() returns trigger
language plpgsql security definer set search_path = public as $$
declare n_old int; n_new int; last jsonb;
begin
  if tg_op = 'DELETE' then
    if old.status in ('concluida','retificada') then raise exception 'Avaliação concluída não pode ser excluída'; end if;
    return old;
  end if;
  if old.status in ('concluida','retificada') then
    n_old := coalesce(jsonb_array_length(old.data->'retifications'), 0);
    n_new := coalesce(jsonb_array_length(new.data->'retifications'), 0);
    last := new.data->'retifications'->(n_new - 1);
    if n_new < n_old then raise exception 'Histórico de retificações não pode ser removido'; end if;
    if n_new = n_old and not (
      last is not null and last->>'by' = app_professional_id(new.organization_id)
      and (last->>'date')::timestamptz > now() - interval '24 hours'
    ) then
      raise exception 'Avaliação concluída protegida. Utilize a retificação com justificativa.';
    end if;
  end if;
  return new;
end $$;

drop trigger if exists trg_assessment_protect on assessments;
create trigger trg_assessment_protect before update or delete on assessments
  for each row execute function protect_assessment();
drop trigger if exists trg_assessment_derived on assessments;
drop trigger if exists trg_assessment_status on assessments;
create trigger trg_assessment_status before insert or update on assessments
  for each row execute function set_assessment_status();
create trigger trg_assessment_derived after insert or update on assessments
  for each row execute function sync_assessment_derived();

-- Relatório emitido fica bloqueado
create or replace function protect_report() returns trigger language plpgsql as $$
begin
  if tg_op = 'DELETE' and old.data->>'status' = 'emitido' then raise exception 'Relatório emitido não pode ser excluído'; end if;
  if tg_op = 'UPDATE' and old.data->>'status' = 'emitido' then raise exception 'Relatório emitido é imutável. Crie uma nova versão.'; end if;
  return coalesce(new, old);
end $$;
drop trigger if exists trg_report_protect on reports;
create trigger trg_report_protect before update or delete on reports for each row execute function protect_report();

-- Numeração de relatórios sem dar escrita nas configurações ao fonoaudiólogo
create or replace function next_report_counter(org uuid) returns integer
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if app_role(org) not in ('admin','fono') then raise exception 'Sem permissão'; end if;
  update organizations set report_counter = report_counter + 1 where id = org returning report_counter into n;
  return n;
end $$;

-- --- Políticas RLS ---------------------------------------------------------------------------
-- Ajuda: macro de política por papel
create or replace function apply_policy(tbl text, sel text[], ins text[], upd text[], del text[]) returns void
language plpgsql as $$
begin
  execute format('drop policy if exists %I on %I', tbl || '_sel', tbl);
  execute format('drop policy if exists %I on %I', tbl || '_ins', tbl);
  execute format('drop policy if exists %I on %I', tbl || '_upd', tbl);
  execute format('drop policy if exists %I on %I', tbl || '_del', tbl);
  if array_length(sel, 1) > 0 then
    execute format('create policy %I on %I for select using (app_role(organization_id) = any(%L::text[]))', tbl || '_sel', tbl, sel);
  end if;
  if array_length(ins, 1) > 0 then
    execute format('create policy %I on %I for insert with check (app_role(organization_id) = any(%L::text[]))', tbl || '_ins', tbl, ins);
  end if;
  if array_length(upd, 1) > 0 then
    execute format('create policy %I on %I for update using (app_role(organization_id) = any(%L::text[])) with check (app_role(organization_id) = any(%L::text[]))', tbl || '_upd', tbl, upd, upd);
  end if;
  if array_length(del, 1) > 0 then
    execute format('create policy %I on %I for delete using (app_role(organization_id) = any(%L::text[]))', tbl || '_del', tbl, del);
  end if;
end $$;

select apply_policy('patients',                array['fono','admin','secretaria'], array['fono','secretaria'], array['fono','secretaria'], array['fono']);
select apply_policy('patient_consents',        array['fono','admin','secretaria'], array['fono','secretaria'], array['fono','secretaria'], array[]::text[]);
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

-- Auditoria: somente inclusão, sempre em nome do próprio usuário. Leitura por administrador e fono.
drop policy if exists audit_ins on audit_logs;
drop policy if exists audit_sel on audit_logs;
create policy audit_ins on audit_logs for insert with check (
  app_role(organization_id) is not null and data->>'userId' = app_professional_id(organization_id)
);
create policy audit_sel on audit_logs for select using (app_role(organization_id) in ('admin','fono'));
revoke update, delete on audit_logs from anon, authenticated;

-- Profissionais: todos da organização leem; escrita pelo administrador; cada um atualiza o próprio
-- registro (CRFa, especialidades), com papel protegido pelo gatilho acima.
drop policy if exists pro_sel on professionals;
drop policy if exists pro_admin on professionals;
drop policy if exists pro_self on professionals;
create policy pro_sel on professionals for select using (app_role(organization_id) is not null);
create policy pro_admin on professionals for all using (app_role(organization_id) = 'admin') with check (app_role(organization_id) = 'admin');
create policy pro_self on professionals for update using (auth_user_id = auth.uid()) with check (auth_user_id = auth.uid());

drop policy if exists org_sel on organizations;
create policy org_sel on organizations for select using (app_role(id) is not null);

-- --- Storage privado ----------------------------------------------------------------------
-- Caminho: <organization_id>/<chave>. Bucket nunca público; acesso por URL assinada curta.
insert into storage.buckets (id, name, public) values ('clinical-files', 'clinical-files', false)
  on conflict (id) do update set public = false;

drop policy if exists clinical_files_rw on storage.objects;
create policy clinical_files_rw on storage.objects for all
  using (bucket_id = 'clinical-files' and app_role(((storage.foldername(name))[1])::uuid) = 'fono')
  with check (bucket_id = 'clinical-files' and app_role(((storage.foldername(name))[1])::uuid) = 'fono');
