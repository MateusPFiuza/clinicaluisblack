// Verificação local do esquema e das políticas RLS usando PGlite (PostgreSQL em WebAssembly).
// auth.uid() e storage são simulados. Executar: npm run test:sql
import { PGlite } from '@electric-sql/pglite';
import fs from 'fs';
const db = new PGlite();
await db.exec(`
create schema auth; create schema storage;
create table auth.cur(uid uuid);
insert into auth.cur values (null);
create function auth.uid() returns uuid language sql stable as 'select uid from auth.cur limit 1';
create table storage.buckets(id text primary key, name text, public boolean);
create table storage.objects(id serial, bucket_id text, name text); alter table storage.objects enable row level security;
create function storage.foldername(name text) returns text[] language sql as $$ select string_to_array(name,'/') $$;
create role anon; create role authenticated;
`);
await db.exec(fs.readFileSync(new URL('../migrations/0001_init.sql', import.meta.url),'utf8'));
await db.exec(fs.readFileSync(new URL('../migrations/0001_init.sql', import.meta.url),'utf8')); // idempotência
await db.exec(fs.readFileSync(new URL('../migrations/0002_hardening.sql', import.meta.url),'utf8'));
const org = '11111111-1111-1111-1111-111111111111';
const fonoUid = '22222222-2222-2222-2222-222222222222';
const secUid = '33333333-3333-3333-3333-333333333333';
await db.exec(`insert into organizations(id,name) values ('${org}','Teste');
insert into professionals(id,organization_id,auth_user_id,role,data) values ('f1','${org}','${fonoUid}','fono','{"name":"F"}'),('s1','${org}','${secUid}','secretaria','{"name":"S"}');`);
await db.exec(`create role app_user; grant all on all tables in schema public to app_user; grant usage on schema auth, storage to app_user; grant all on all tables in schema auth to app_user; grant all on all tables in schema storage to app_user; grant authenticated to app_user; grant usage on all sequences in schema storage to app_user;`);
const as = async (uid, sql) => { await db.exec(`reset role; update auth.cur set uid='${uid}'; set role app_user;`); try { const r = await db.query(sql); return r.rows; } catch (e) { return 'ERR: ' + e.message; } finally { await db.exec('reset role'); } };
const deriv = JSON.stringify({ id:'a1', status:'concluida', date:'2026-01-02', _derived:{ scores:[{key:'idv:total',label:'IDV total',group:'Autoavaliação',value:44,direction:'maior_pior'}], acoustic:[], aerodynamic:[], range:{lowest:48,highest:72} } });
console.log('fono insere paciente', await as(fonoUid, `insert into patients(id,organization_id,data) values ('p1','${org}','{"fullName":"X"}') returning id`));
console.log('fono insere avaliação concluída', await as(fonoUid, `insert into assessments(id,organization_id,patient_id,data) values ('a1','${org}','p1','${deriv}') returning status`));
console.log('scores derivados', await as(fonoUid, `select metric_key, value from protocol_scores`));
console.log('range', await as(fonoUid, `select lowest_midi, highest_midi from vocal_ranges`));
console.log('sobrescrita bloqueada', await as(fonoUid, `update assessments set data = data || '{"x":1}' where id='a1'`));
const ret = JSON.stringify([{ date: new Date().toISOString(), by: 'f1', reason: 'erro', snapshot: {} }]);
console.log('retificação permitida', await as(fonoUid, `update assessments set data = jsonb_set(data || '{"status":"retificada"}', '{retifications}', '${ret}') where id='a1' returning status`));
console.log('exclusão bloqueada', await as(fonoUid, `delete from assessments where id='a1'`));
console.log('secretaria lê avaliações (esperado vazio)', await as(secUid, `select id from assessments`));
console.log('secretaria lê pacientes', await as(secUid, `select id from patients`));
console.log('secretaria tenta virar admin', await as(secUid, `update professionals set role='admin', data=data||'{"role":"admin"}' where id='s1' returning role`));
console.log('auditoria em nome de outro (bloqueado)', await as(secUid, `insert into audit_logs(id,organization_id,data) values ('l1','${org}','{"userId":"f1"}')`));
console.log('auditoria própria', await as(secUid, `insert into audit_logs(id,organization_id,data) values ('l2','${org}','{"userId":"s1"}')`));
console.log('secretaria apaga auditoria', await as(fonoUid, `delete from audit_logs returning id`));
console.log('contador relatórios', await as(fonoUid, `select next_report_counter('${org}') n`));
console.log('secretaria contador', await as(secUid, `select next_report_counter('${org}') n`));
console.log('anônimo lê pacientes', await as('00000000-0000-0000-0000-000000000000', `select id from patients`));
console.log('storage fono', await as(fonoUid, `insert into storage.objects(bucket_id,name) values ('clinical-files','${org}/rec/1.wav') returning name`));
console.log('storage secretaria', await as(secUid, `select name from storage.objects`));
