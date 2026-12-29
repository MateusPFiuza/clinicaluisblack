import { useState, type ReactNode } from 'react';
import { DateInput } from '@/components/DateInput';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Camera, Save, Trash2 } from 'lucide-react';
import { store, useRecord } from '@/data/store';
import { can, isClinician } from '@/domain/permissions';
import { useProfessionals } from '@/data/hooks';
import type { Patient } from '@/domain/types';
import { DEMAND_LABEL, PURPOSES, SINGER_PROFILES, STATUS_LABEL, VOCAL_PROFILES, VOICE_USE_LABEL } from '@/domain/labels';
import { ageFrom, cpfValid, maskCpf, maskPhone, todayISO } from '@/lib/format';
import { readFileAsDataURL } from '@/lib/export';
import { Avatar, Card, CardHeader, ChipSelect, Choice, ClassificationBadge, Field, Input, Notice, PageHeader, Select, TextArea, useConfirm, useToast } from '@/components/ui';

const UFS = ['AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO'];

export default function PatientFormPage() {
  const { id } = useParams();
  const existing = useRecord('patients', id);
  const pros = useProfessionals();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const toast = useToast();
  const confirm = useConfirm();
  const [p, setP] = useState<Partial<Patient>>(() => existing ?? {
    vocalProfiles: [], purposes: [], classification: 'nao_classificada', status: 'ativo', firstVisit: todayISO(),
    professionalId: isClinician(store.user?.role) ? store.user!.id : undefined, state: 'SP',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = <K extends keyof Patient>(k: K, v: Patient[K]) => setP((s) => ({ ...s, [k]: v }));
  const age = ageFrom(p.birthDate);

  function validate() {
    const e: Record<string, string> = {};
    if (!p.fullName?.trim() || p.fullName.trim().length < 3) e.fullName = 'Informe o nome completo.';
    if (p.cpf && !cpfValid(p.cpf)) e.cpf = 'CPF inválido.';
    if (p.email && !/^\S+@\S+\.\S+$/.test(p.email)) e.email = 'E-mail inválido.';
    if (p.birthDate && p.birthDate > todayISO()) e.birthDate = 'Data futura.';
    if (document.querySelector('[data-date-incomplete]')) e.dates = 'Complete ou apague a data que ficou pela metade.';
    if (age !== null && age < 18 && !p.guardian?.trim()) e.guardian = 'Paciente menor de idade: informe o responsável legal.';
    setErrors(e);
    return !Object.keys(e).length;
  }

  async function save() {
    if (!validate()) return toast(document.querySelector('[data-date-incomplete]') ? 'Há uma data incompleta. Complete ou apague antes de salvar.' : 'Revise os campos destacados.', 'error');
    try {
      const rec = await store.save('patients', { ...p, fullName: p.fullName!.trim() } as Patient);
      if (!existing && can(store.user?.role, 'write', 'classifications')) {
        // registro inicial da classificação "não classificada" para o histórico (só perfis clínicos)
        await store.save('classifications', { patientId: rec.id, classification: 'nao_classificada', date: todayISO(), professionalId: store.user?.id, justification: 'Cadastro inicial' }, { silent: true });
      }
      toast(existing ? 'Dados atualizados.' : 'Paciente cadastrado.');
      const next = params.get('next');
      nav(next === 'avaliacao' ? `/avaliacoes/nova?paciente=${rec.id}` : `/pacientes/${rec.id}`);
    } catch (err: any) { toast(err.message, 'error'); }
  }

  async function archive() {
    if (!existing) return;
    const ok = await confirm({ title: 'Arquivar paciente', text: 'O paciente será marcado como arquivado. Nenhum registro clínico será excluído.', confirm: 'Arquivar' });
    if (!ok) return;
    await store.save('patients', { id: existing.id, status: 'arquivado' });
    toast('Paciente arquivado.');
    nav('/pacientes');
  }

  const isSinger = (p.vocalProfiles ?? []).some((x) => SINGER_PROFILES.includes(x));

  return (
    <div className="animate-in mx-auto max-w-5xl">
      <PageHeader title={existing ? 'Editar paciente' : 'Novo paciente'} subtitle="Campos marcados com * são obrigatórios. Evite registrar dados pessoais que não sejam necessários à finalidade clínica."
        actions={<>
          {existing && <button className="btn-outline" onClick={archive}><Trash2 className="h-4 w-4" />Arquivar</button>}
          <button className="btn-outline" onClick={() => nav(-1)}>Cancelar</button>
          <button className="btn-primary" onClick={save}><Save className="h-4 w-4" />Salvar</button>
        </>} />

      <div className="space-y-5">
        <Section title="Dados pessoais">
          <div className="flex flex-col gap-5 md:flex-row">
            <div className="flex flex-col items-center gap-2">
              <Avatar name={p.fullName || '?'} photo={p.photo} size={88} />
              <label className="btn-ghost cursor-pointer text-xs"><Camera className="h-3.5 w-3.5" />Foto (opcional)
                <input type="file" accept="image/*" className="hidden" onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  if (f.size > 1.5e6) return toast('Imagem acima de 1,5 MB.', 'error');
                  set('photo', await readFileAsDataURL(f));
                }} />
              </label>
              {p.photo && <button className="text-xs text-patho" onClick={() => set('photo', undefined)}>Remover foto</button>}
            </div>
            <div className="grid flex-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <Field label="Nome completo" required className="sm:col-span-2" hint={errors.fullName}><Input value={p.fullName ?? ''} onChange={(e) => set('fullName', e.target.value)} aria-invalid={!!errors.fullName} /></Field>
              <Field label="Nome social"><Input value={p.socialName ?? ''} onChange={(e) => set('socialName', e.target.value)} /></Field>
              <Field label="Data de nascimento" hint={errors.birthDate ?? (age !== null ? `${age} anos` : undefined)}><DateInput birth value={p.birthDate ?? ''} onChange={(iso) => set('birthDate', iso)} /></Field>
              <Field group label="Sexo" info="Registre apenas quando clinicamente pertinente." className="sm:col-span-2"><Choice ariaLabel="Sexo" value={p.sex ?? ''} onChange={(v) => set('sex', v)} options={['Feminino', 'Masculino', 'Intersexo', 'Prefere não informar']} /></Field>
              <Field label="Gênero"><Input value={p.gender ?? ''} onChange={(e) => set('gender', e.target.value)} placeholder="Quando pertinente" /></Field>
              <Field label="Pronomes"><Input value={p.pronouns ?? ''} onChange={(e) => set('pronouns', e.target.value)} placeholder="Ex.: ela/dela" /></Field>
              <Field label="CPF" hint={errors.cpf ?? 'Somente quando necessário (ex.: emissão de documentos).'}><Input value={p.cpf ?? ''} onChange={(e) => set('cpf', maskCpf(e.target.value))} inputMode="numeric" placeholder="000.000.000-00" aria-invalid={!!errors.cpf} /></Field>
              <Field label="Escolaridade"><Select value={p.education ?? ''} onChange={(e) => set('education', e.target.value)} placeholder="Não informada" options={['Fundamental', 'Médio', 'Superior', 'Pós-graduação']} /></Field>
              <Field label="Profissão"><Input value={p.profession ?? ''} onChange={(e) => set('profession', e.target.value)} /></Field>
            </div>
          </div>
        </Section>

        <Section title="Contato">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Telefone"><Input value={p.phone ?? ''} onChange={(e) => set('phone', maskPhone(e.target.value))} inputMode="tel" placeholder="(11) 91234-5678" /></Field>
            <Field label="WhatsApp" hint={p.phone && p.whatsapp !== p.phone ? <button type="button" className="text-gold hover:underline" onClick={() => set('whatsapp', p.phone)}>Usar o mesmo número do telefone</button> : undefined}>
              <Input value={p.whatsapp ?? ''} onChange={(e) => set('whatsapp', maskPhone(e.target.value))} inputMode="tel" placeholder="(11) 91234-5678" />
            </Field>
            <Field label="E-mail" hint={errors.email}><Input type="email" value={p.email ?? ''} onChange={(e) => set('email', e.target.value)} /></Field>
            <Field label="Cidade"><Input value={p.city ?? ''} onChange={(e) => set('city', e.target.value)} /></Field>
            <Field label="Estado"><Select value={p.state ?? ''} onChange={(e) => set('state', e.target.value)} placeholder="-" options={UFS} /></Field>
            <Field label="Responsável legal" hint={errors.guardian ?? 'Quando aplicável.'}><Input value={p.guardian ?? ''} onChange={(e) => set('guardian', e.target.value)} /></Field>
            <Field label="Contato de emergência"><Input value={p.emergencyContact ?? ''} onChange={(e) => set('emergencyContact', e.target.value)} placeholder="Opcional" /></Field>
          </div>
        </Section>

        <Section title="Atendimento">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Primeiro atendimento"><DateInput value={p.firstVisit ?? ''} onChange={(iso) => set('firstVisit', iso)} /></Field>
            <Field label="Profissional responsável"><Select value={p.professionalId ?? ''} onChange={(e) => set('professionalId', e.target.value)} placeholder="Selecione" options={pros.filter((x) => isClinician(x.role)).map((x) => ({ value: x.id, label: x.name }))} /></Field>
            <Field label="Origem do encaminhamento"><Input value={p.referralSource ?? ''} onChange={(e) => set('referralSource', e.target.value)} /></Field>
            <Field label="Próximo retorno"><DateInput value={p.nextReturn ?? ''} onChange={(iso) => set('nextReturn', iso)} /></Field>
            <Field label="Situação do acompanhamento"><Select value={p.status} onChange={(e) => set('status', e.target.value as any)} options={Object.entries(STATUS_LABEL).map(([value, label]) => ({ value, label }))} /></Field>
            <Field group label="Demanda vocal" className="sm:col-span-2"><Choice ariaLabel="Demanda vocal" value={p.vocalDemand ?? ''} onChange={(v) => set('vocalDemand', (v || undefined) as any)} options={Object.keys(DEMAND_LABEL)} short={DEMAND_LABEL} /></Field>
            <Field group label="Uso vocal principal" className="sm:col-span-2"><Choice ariaLabel="Uso vocal principal" value={p.voiceUse ?? ''} onChange={(v) => set('voiceUse', (v || undefined) as any)} options={Object.keys(VOICE_USE_LABEL)} short={VOICE_USE_LABEL} /></Field>
            <div>
              <div className="label">Classificação vocal atual</div>
              <ClassificationBadge value={p.classification} />
              <div className="mt-1 text-[11px] text-muted">{existing ? 'Alterada pelo prontuário, com justificativa e histórico.' : 'Definida após avaliação.'}</div>
            </div>
          </div>
        </Section>

        <Section title="Perfil vocal" subtitle="Selecione uma ou mais categorias.">
          <ChipSelect options={VOCAL_PROFILES} value={p.vocalProfiles} onChange={(v) => set('vocalProfiles', v)} />
          {isSinger && <div className="mt-3"><Notice>Perfil de canto selecionado: os campos de voz cantada serão exibidos automaticamente na anamnese e na avaliação.</Notice></div>}
        </Section>

        <Section title="Finalidade do atendimento">
          <ChipSelect options={PURPOSES} value={p.purposes} onChange={(v) => set('purposes', v)} />
        </Section>

        <Section title="Observações">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Alteração vocal registrada" hint="Texto descritivo usado em estatísticas. Não substitui o diagnóstico médico."><Input value={p.alterationType ?? ''} onChange={(e) => set('alterationType', e.target.value)} /></Field>
            <Field label="Observações gerais"><TextArea value={p.notes ?? ''} onChange={(e) => set('notes', e.target.value)} /></Field>
          </div>
        </Section>

        <div className="sticky bottom-0 z-20 -mx-2 flex items-center justify-end gap-2 border-t border-line bg-bg/90 px-2 py-3 backdrop-blur">
          {Object.keys(errors).length > 0 && <span className="mr-auto text-xs text-patho">Revise {Object.keys(errors).length} campo(s) destacado(s).</span>}
          <button className="btn-outline" onClick={() => nav(-1)}>Cancelar</button>
          <button className="btn-primary" onClick={save}><Save className="h-4 w-4" />{existing ? 'Salvar alterações' : 'Cadastrar paciente'}</button>
        </div>
      </div>
    </div>
  );
}

function Section({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  return <Card><CardHeader title={title} subtitle={subtitle} /><div className="p-5">{children}</div></Card>;
}
