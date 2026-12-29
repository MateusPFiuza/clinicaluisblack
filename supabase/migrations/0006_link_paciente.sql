-- Questionários respondidos pelo próprio paciente, à distância, por link seguro.
-- O link leva um código aleatório de 256 bits. O banco guarda apenas o hash desse código.
-- Quem abre o link enxerga só as perguntas: nunca nome, prontuário ou respostas já enviadas.

create table if not exists patient_links (
  id text primary key,
  organization_id uuid not null references organizations(id),
  patient_id text not null references patients(id) on delete cascade,
  assessment_id text not null references assessments(id) on delete cascade,
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  institute text not null default '',
  form jsonb not null check (jsonb_typeof(form) = 'array' and jsonb_array_length(form) between 1 and 12 and octet_length(form::text) < 100000),
  status text not null default 'pendente' check (status in ('pendente','respondido','importado','cancelado')),
  created_at timestamptz not null default now(),
  created_by text,
  expires_at timestamptz not null,
  submitted_at timestamptz,
  answers jsonb
);
create index if not exists patient_links_assessment_idx on patient_links (organization_id, assessment_id);
create index if not exists patient_links_patient_idx on patient_links (patient_id);
create index if not exists patient_links_assessment_fk_idx on patient_links (assessment_id);
alter table patient_links enable row level security;

-- Visitante não acessa a tabela. A equipe clínica cria, consulta e muda somente a situação do link.
revoke all on patient_links from public, anon, authenticated;
grant select on patient_links to authenticated;
grant insert (id, organization_id, patient_id, assessment_id, token_hash, institute, form, created_by, expires_at) on patient_links to authenticated;
grant update (status) on patient_links to authenticated;

drop policy if exists patient_links_sel on patient_links;
drop policy if exists patient_links_ins on patient_links;
drop policy if exists patient_links_upd on patient_links;
create policy patient_links_sel on patient_links for select to authenticated
  using (app_role(organization_id) in ('fono','fono_admin'));
create policy patient_links_ins on patient_links for insert to authenticated
  with check (
    app_role(organization_id) in ('fono','fono_admin')
    and expires_at <= now() + interval '31 days'
    and exists (select 1 from assessments a where a.id = assessment_id and a.organization_id = patient_links.organization_id and a.patient_id = patient_links.patient_id)
  );
create policy patient_links_upd on patient_links for update to authenticated
  using (app_role(organization_id) in ('fono','fono_admin') and status in ('pendente','respondido'))
  with check (app_role(organization_id) in ('fono','fono_admin')
    and ((status = 'importado' and submitted_at is not null) or (status = 'cancelado' and submitted_at is null)));

-- Abre o formulário pelo código do link
create or replace function patient_link_open(p_token text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare l patient_links;
begin
  if p_token is null or length(p_token) <> 43 then return jsonb_build_object('status', 'invalido'); end if;
  select * into l from patient_links where token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex');
  if not found or l.status = 'cancelado' then return jsonb_build_object('status', 'invalido'); end if;
  if l.status <> 'pendente' then return jsonb_build_object('status', 'respondido'); end if;
  if l.expires_at < now() then return jsonb_build_object('status', 'expirado'); end if;
  return jsonb_build_object('status', 'pendente', 'institute', l.institute, 'form', l.form, 'expiresAt', l.expires_at);
end $$;

-- Recebe as respostas uma única vez, conferindo quantidade e escala de cada pergunta
create or replace function patient_link_submit(p_token text, p_answers jsonb, p_consent boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
declare l patient_links; f jsonb; v jsonb; x jsonb; clean jsonb := '{}'::jsonb; answered int := 0;
begin
  if p_token is null or length(p_token) <> 43 then return jsonb_build_object('status', 'invalido'); end if;
  if p_consent is not true then raise exception 'Confirme a ciência sobre o uso das respostas.'; end if;
  if p_answers is null or jsonb_typeof(p_answers) <> 'object' or octet_length(p_answers::text) > 20000 then raise exception 'Respostas em formato inválido.'; end if;
  select * into l from patient_links where token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex') for update;
  if not found or l.status = 'cancelado' then return jsonb_build_object('status', 'invalido'); end if;
  if l.status <> 'pendente' then return jsonb_build_object('status', 'respondido'); end if;
  if l.expires_at < now() then return jsonb_build_object('status', 'expirado'); end if;
  for f in select * from jsonb_array_elements(l.form) loop
    v := p_answers -> (f->>'id');
    if v is null then continue; end if;
    if jsonb_typeof(v) <> 'array' or jsonb_array_length(v) <> jsonb_array_length(f->'questions') then raise exception 'Respostas em formato inválido.'; end if;
    for x in select * from jsonb_array_elements(v) loop
      if jsonb_typeof(x) = 'null' then continue; end if;
      if jsonb_typeof(x) <> 'number' then raise exception 'Resposta fora da escala.'; end if;
      if (x#>>'{}')::numeric <> trunc((x#>>'{}')::numeric) or (x#>>'{}')::numeric < (f->>'min')::numeric or (x#>>'{}')::numeric > (f->>'max')::numeric then
        raise exception 'Resposta fora da escala.';
      end if;
      answered := answered + 1;
    end loop;
    clean := clean || jsonb_build_object(f->>'id', v);
  end loop;
  if answered = 0 then raise exception 'Nenhuma resposta preenchida.'; end if;
  update patient_links set status = 'respondido', submitted_at = now(), answers = clean where id = l.id;
  return jsonb_build_object('status', 'enviado');
end $$;

revoke execute on function patient_link_open(text) from public;
revoke execute on function patient_link_submit(text, jsonb, boolean) from public;
grant execute on function patient_link_open(text) to anon, authenticated;
grant execute on function patient_link_submit(text, jsonb, boolean) to anon, authenticated;
