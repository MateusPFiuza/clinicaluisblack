import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Download } from 'lucide-react';
import { store, useCollection } from '@/data/store';
import { ASSESSMENT_STATUS_LABEL, ASSESSMENT_TYPE_LABEL, SINGER_PROFILES } from '@/domain/labels';
import { fmtDate } from '@/lib/format';
import { Notice, useConfirm, useToast } from '@/components/ui';
import { binder, FREQ, Group, INTENS, YESNO, type ModProps } from './common';

export function Identificacao({ a, patient, d, set, ro }: ModProps) {
  const b = binder(d, set, ro);
  const previous = useCollection('assessments').filter((x) => x.patientId === patient.id && x.id !== a.id).sort((x, y) => y.date.localeCompare(x.date));
  return (
    <div className="space-y-4">
      <Group title="Contexto da avaliação">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {b.select('context', 'Modalidade', ['Atendimento presencial', 'Teleatendimento', 'Atendimento externo'])}
          {b.select('demand', 'Demanda vocal', ['baixa', 'moderada', 'alta', 'muito_alta'])}
          {b.select('voiceUse', 'Uso vocal avaliado', ['falada', 'cantada', 'ambas'])}
          {b.text('activities', 'Principais atividades vocais', { area: true, className: 'sm:col-span-2' })}
          {b.text('referral', 'Encaminhamento / motivo do agendamento')}
          {b.text('sampleConditions', 'Condições gerais de coleta', { placeholder: 'Ambiente, horário, uso vocal prévio no dia' })}
          {b.text('companion', 'Acompanhante')}
          {b.text('notes', 'Observações', { area: true, className: 'sm:col-span-full' })}
        </div>
      </Group>
      <Group title={`Avaliações anteriores (${previous.length})`} subtitle="Consulta sem cópia automática de resultados" defaultOpen={false}>
        {previous.length === 0 ? <p className="text-sm text-muted">Esta é a primeira avaliação do paciente.</p> : (
          <ul className="divide-y divide-line text-sm">
            {previous.map((p) => (
              <li key={p.id} className="flex items-center justify-between py-2">
                <span>{fmtDate(p.date)} · {ASSESSMENT_TYPE_LABEL[p.type]}</span>
                <span className="flex items-center gap-3"><span className="text-xs text-muted">{ASSESSMENT_STATUS_LABEL[p.status]}</span><Link className="text-xs text-gold hover:underline" to={`/avaliacoes/${p.id}`} target="_blank">Abrir em nova aba</Link></span>
              </li>
            ))}
          </ul>
        )}
      </Group>
    </div>
  );
}

const SYMPTOMS = ['Rouquidão', 'Soprosidade', 'Falhas vocais', 'Fadiga vocal', 'Esforço ao falar', 'Esforço ao cantar', 'Dor durante a fonação', 'Ardor', 'Secura', 'Aperto na garganta', 'Sensação de corpo estranho', 'Perda de extensão vocal', 'Dificuldade nos agudos', 'Dificuldade nos graves', 'Instabilidade vocal', 'Alterações na projeção', 'Perda de resistência vocal', 'Afonia'];
const HEALTH = ['Doenças prévias', 'Doenças respiratórias', 'Alergias', 'Rinite', 'Sinusite', 'Asma', 'Refluxo diagnosticado', 'Sintomas digestivos', 'Alterações hormonais', 'Alterações tireoidianas', 'Alterações neurológicas', 'Histórico de cirurgias', 'Histórico de intubação', 'Cirurgias laríngeas', 'Acompanhamento médico', 'Tratamentos fonoaudiológicos anteriores', 'Histórico familiar relevante'];
const HABITS: [string, string[] | null][] = [
  ['Hidratação diária', ['Menos de 1 L', '1 a 2 L', 'Mais de 2 L', 'Não sabe']], ['Consumo de cafeína', ['Não consome', 'Até 2 xícaras/dia', 'Mais de 2 xícaras/dia']],
  ['Consumo de álcool', ['Não consome', 'Ocasional', 'Semanal', 'Frequente']], ['Tabagismo', ['Nunca fumou', 'Ex-fumante', 'Fumante']],
  ['Uso de cigarros eletrônicos', ['Não', 'Ocasional', 'Frequente']], ['Qualidade do sono', ['Boa', 'Regular', 'Ruim']], ['Horas de sono', null],
  ['Atividade física', ['Não pratica', '1-2x/semana', '3x ou mais/semana']], ['Estresse', ['Baixo', 'Moderado', 'Alto']], ['Ansiedade autorrelatada', ['Não', 'Leve', 'Moderada', 'Intensa']],
  ['Pigarro', FREQ], ['Tosse', FREQ], ['Gritos', FREQ], ['Uso prolongado da voz', FREQ], ['Uso da voz em ambientes ruidosos', FREQ], ['Exposição a ar-condicionado', FREQ],
  ['Uso de microfone', FREQ], ['Aquecimento vocal', FREQ], ['Desaquecimento vocal', FREQ], ['Repouso vocal', FREQ], ['Rotina de recuperação vocal', null],
];

export function Anamnese({ a, patient, d, set, ro }: ModProps) {
  const confirm = useConfirm();
  const toast = useToast();
  const all = useCollection('assessments');
  const prev = useMemo(() => all.filter((x) => x.patientId === patient.id && x.id !== a.id && x.data?.anamnese && x.date <= a.date).sort((x, y) => y.date.localeCompare(x.date))[0], [all, patient.id, a.id, a.date]);
  const isSinger = patient.vocalProfiles.some((p) => SINGER_PROFILES.includes(p)) || d.showSinging;
  const q = binder(d.queixa, (v) => set({ queixa: v }), ro);
  const hab = d.habitos ?? {};
  const sint = d.sintomas ?? {};
  const saude = d.saude ?? {};
  const c = binder(d.canto, (v) => set({ canto: v }), ro);

  async function importPrev() {
    if (!prev) return;
    const ok = await confirm({ title: 'Importar anamnese anterior', text: `Copiar a anamnese registrada em ${fmtDate(prev.date)} para revisão? Os campos atuais serão substituídos. Revise cada informação com o paciente; resultados clínicos não são copiados.`, confirm: 'Importar para revisão' });
    if (!ok) return;
    set({ ...prev.data.anamnese, importedFrom: prev.id, importedAt: new Date().toISOString() });
    toast('Anamnese importada. Revise os dados com o paciente.');
    void store.audit('editar', 'assessments', a.id, `Anamnese importada da avaliação ${prev.id}`);
  }

  return (
    <div className="space-y-4">
      {!ro && prev && <div className="flex items-center justify-between rounded-xl border border-dashed border-gold/50 px-4 py-3 text-sm"><span>Há uma anamnese anterior ({fmtDate(prev.date)}).</span><button className="btn-outline" onClick={importPrev}><Download className="h-4 w-4" />Importar para revisão</button></div>}
      {d.importedFrom && <Notice tone="warn">Anamnese importada de avaliação anterior. Confirme as informações com o paciente.</Notice>}
      <Group title="Queixa principal">
        <div className="grid gap-3 sm:grid-cols-2">
          {q.text('motivo', 'Motivo da consulta', { area: true })}
          {q.text('principal', 'Queixa vocal principal', { area: true })}
          {q.text('secundarias', 'Queixas secundárias')}
          {q.text('objetivos', 'Objetivos do paciente')}
          {q.text('expectativas', 'Expectativas')}
          {q.text('inicio', 'Início dos sintomas')}
          {q.select('evolucao', 'Evolução', ['Estável', 'Progressiva', 'Flutuante', 'Em melhora', 'Não se aplica'])}
          {q.select('frequencia', 'Frequência', ['Constante', 'Diária', 'Semanal', 'Ocasional', 'Não se aplica'])}
          {q.text('melhora', 'Fatores de melhora')}
          {q.text('piora', 'Fatores de piora')}
          {q.select('impProf', 'Impacto profissional', ['Nenhum', 'Leve', 'Moderado', 'Intenso', 'Não avaliado'])}
          {q.select('impSocial', 'Impacto social', ['Nenhum', 'Leve', 'Moderado', 'Intenso', 'Não avaliado'])}
          {q.select('impEmoc', 'Impacto emocional', ['Nenhum', 'Leve', 'Moderado', 'Intenso', 'Não avaliado'])}
        </div>
      </Group>

      <Group title="Histórico de saúde" defaultOpen={false}>
        <div className="grid gap-x-6 gap-y-2 md:grid-cols-2">
          {HEALTH.map((h) => (
            <div key={h} className="grid grid-cols-[1fr_120px] items-start gap-2 border-b border-line/60 pb-2">
              <div>
                <div className="text-sm">{h}</div>
                {saude[h] === 'Sim' && <input disabled={ro} className="input mt-1 py-1 text-xs" placeholder="Detalhar" value={saude[h + ' (detalhe)'] ?? ''} onChange={(e) => set({ saude: { ...saude, [h + ' (detalhe)']: e.target.value } })} />}
              </div>
              <select disabled={ro} className="input py-1.5 text-xs" value={saude[h] ?? ''} onChange={(e) => set({ saude: { ...saude, [h]: e.target.value } })}>
                <option value="">—</option>{YESNO.map((o) => <option key={o}>{o}</option>)}
              </select>
            </div>
          ))}
          <div className="md:col-span-2">{binder(saude, (v) => set({ saude: v }), ro).text('Medicamentos utilizados', 'Medicamentos utilizados', { area: true })}</div>
        </div>
      </Group>

      <Group title="Hábitos vocais e estilo de vida" defaultOpen={false}>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {HABITS.map(([k, opts]) => opts
            ? binder(hab, (v) => set({ habitos: v }), ro).select(k, k, opts)
            : binder(hab, (v) => set({ habitos: v }), ro).text(k, k))}
        </div>
      </Group>

      <Group title="Sintomas vocais" subtitle="Frequência, intensidade, duração e contexto" defaultOpen={false}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="text-left text-xs text-muted"><tr><th className="py-2">Sintoma</th><th>Frequência</th><th>Intensidade</th><th>Duração</th><th>Contexto</th></tr></thead>
            <tbody className="divide-y divide-line/60">
              {[...SYMPTOMS, ...(sint.__outros ? [sint.__outros] : [])].map((s) => {
                const r = sint[s] ?? {};
                const upd = (k: string, v: string) => set({ sintomas: { ...sint, [s]: { ...r, [k]: v } } });
                return (
                  <tr key={s}>
                    <td className="py-1.5 pr-2">{s}</td>
                    <td className="pr-2"><select disabled={ro} className="input py-1 text-xs" value={r.freq ?? ''} onChange={(e) => upd('freq', e.target.value)}><option value="">—</option>{FREQ.map((o) => <option key={o}>{o}</option>)}</select></td>
                    <td className="pr-2"><select disabled={ro || !r.freq || r.freq === 'Nunca' || r.freq === 'Não avaliado'} className="input py-1 text-xs" value={r.int ?? ''} onChange={(e) => upd('int', e.target.value)}><option value="">—</option>{INTENS.map((o) => <option key={o}>{o}</option>)}</select></td>
                    <td className="pr-2"><input disabled={ro} className="input py-1 text-xs" value={r.dur ?? ''} onChange={(e) => upd('dur', e.target.value)} /></td>
                    <td><input disabled={ro} className="input py-1 text-xs" value={r.ctx ?? ''} onChange={(e) => upd('ctx', e.target.value)} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="mt-3 max-w-sm">{binder(sint, (v) => set({ sintomas: v }), ro).text('__outros', 'Outros sintomas (nome)')}</div>
      </Group>

      {!isSinger && !ro && <button className="btn-outline" onClick={() => set({ showSinging: true })}>Incluir histórico de voz cantada</button>}
      {isSinger && (
        <Group title="Histórico da voz cantada" subtitle="Exibido automaticamente para perfis de canto" defaultOpen={false}>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {c.text('tempo', 'Tempo de experiência com canto')}
            {c.text('formacaoMusical', 'Formação musical')}
            {c.text('formacaoTecnica', 'Formação em técnica vocal')}
            {c.text('estilos', 'Estilos musicais')}
            {c.text('classificacao', 'Classificação vocal (quando pertinente)')}
            {c.text('ensaios', 'Frequência de ensaios')}
            {c.text('apresentacoes', 'Frequência de apresentações')}
            {c.text('duracaoApres', 'Duração das apresentações')}
            {c.text('horasSemana', 'Horas de canto por semana', { type: 'number' })}
            {c.select('amplificacao', 'Uso de amplificação', ['Sempre', 'Às vezes', 'Nunca', 'Não se aplica'])}
            {c.text('repertorio', 'Repertório habitual')}
            {c.text('tonalidades', 'Tonalidades utilizadas')}
            {c.text('dificuldades', 'Dificuldades técnicas', { area: true })}
            {c.text('demandas', 'Demandas artísticas', { area: true })}
            {c.text('historicoAlt', 'Alterações durante apresentações', { area: true })}
            {c.text('recursos', 'Uso de recursos vocais especiais')}
            {c.text('objetivos', 'Objetivos artísticos', { area: true })}
          </div>
        </Group>
      )}
    </div>
  );
}
