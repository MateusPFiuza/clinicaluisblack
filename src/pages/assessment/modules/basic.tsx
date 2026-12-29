import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Download } from 'lucide-react';
import { store, useCollection } from '@/data/store';
import { ASSESSMENT_STATUS_LABEL, ASSESSMENT_TYPE_LABEL, SINGER_PROFILES } from '@/domain/labels';
import { fmtDate } from '@/lib/format';
import { Choice, Notice, Select, useConfirm, useToast } from '@/components/ui';
import { binder, FillRest, FREQ, Group, INTENS, YESNO, type ModProps } from './common';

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
const SINGER_SYMPTOMS = ['Quebra na passagem', 'Perda do pianíssimo', 'Desafinação que não ocorria antes', 'Voz demora a responder'];
const SINCE = ['Menos de 1 semana', '1 a 4 semanas', '1 a 3 meses', '3 a 12 meses', 'Mais de 1 ano'];
const WHEN = ['Ao acordar', 'Ao falar', 'Ao cantar', 'Durante a apresentação', 'Depois de cantar', 'No dia seguinte', 'O tempo todo'];
const withOld = (opts: string[], v?: string) => (v && !opts.includes(v) ? [v, ...opts] : opts);
const HEALTH = ['Doenças prévias', 'Doenças respiratórias', 'Alergias', 'Rinite', 'Sinusite', 'Asma', 'Refluxo diagnosticado', 'Sintomas digestivos', 'Alterações hormonais', 'Alterações tireoidianas', 'Alterações neurológicas', 'Histórico de cirurgias', 'Histórico de intubação', 'Cirurgias laríngeas', 'Acompanhamento médico', 'Tratamentos fonoaudiológicos anteriores', 'Perda auditiva ou zumbido', 'Infecção respiratória recente', 'Histórico familiar relevante'];
const HABITS: [string, string[] | null][] = [
  ['Hidratação diária', ['Menos de 1 L', '1 a 2 L', 'Mais de 2 L', 'Não sabe']], ['Consumo de cafeína', ['Não consome', 'Até 2 xícaras/dia', 'Mais de 2 xícaras/dia']],
  ['Consumo de álcool', ['Não consome', 'Ocasional', 'Semanal', 'Frequente']], ['Tabagismo', ['Nunca fumou', 'Ex-fumante', 'Fumante']],
  ['Uso de cigarros eletrônicos', ['Não', 'Ocasional', 'Frequente']], ['Qualidade do sono', ['Boa', 'Regular', 'Ruim']], ['Horas de sono', null],
  ['Atividade física', ['Não pratica', '1-2x/semana', '3x ou mais/semana']], ['Estresse', ['Baixo', 'Moderado', 'Alto']], ['Ansiedade autorrelatada', ['Não', 'Leve', 'Moderada', 'Intensa']],
  ['Pigarro', FREQ], ['Tosse', FREQ], ['Gritos', FREQ], ['Uso prolongado da voz', FREQ], ['Uso da voz em ambientes ruidosos', FREQ], ['Exposição a ar-condicionado', FREQ],
  ['Uso de microfone', FREQ], ['Repouso vocal', FREQ], ['Rotina de recuperação vocal', null],
  ['Aquecimento vocal', FREQ], ['Desaquecimento vocal', FREQ],
];

/** Campos de texto das primeiras versões: aparecem só quando já têm conteúdo. */
const OLD_SINGING: [string, string][] = [['formacaoMusical', 'Formação musical'], ['classificacao', 'Classificação vocal'], ['demandas', 'Demandas artísticas'], ['recursos', 'Uso de recursos vocais especiais']];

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
  const symptoms = isSinger ? [...SYMPTOMS, ...SINGER_SYMPTOMS] : SYMPTOMS;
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

      <Group title="Histórico de saúde" subtitle="NAv: não avaliado" defaultOpen={false}>
        <div className="mb-2 flex justify-end">
          <FillRest ro={ro} label="Marcar o restante como Não" keys={HEALTH} filled={(k) => !!saude[k]} onFill={(ks) => set({ saude: { ...saude, ...Object.fromEntries(ks.map((k) => [k, 'Não'])) } })} />
        </div>
        <div className="grid gap-x-6 gap-y-2 md:grid-cols-2">
          {HEALTH.map((h) => (
            <div key={h} className="flex flex-wrap items-start justify-between gap-2 border-b border-line/60 pb-2">
              <div className="min-w-[140px] flex-1">
                <div className="text-sm">{h}</div>
                {saude[h] === 'Sim' && <input disabled={ro} className="input mt-1 py-1 text-xs" placeholder="Detalhar" value={saude[h + ' (detalhe)'] ?? ''} onChange={(e) => set({ saude: { ...saude, [h + ' (detalhe)']: e.target.value } })} />}
              </div>
              <Choice compact ariaLabel={h} disabled={ro} value={saude[h]} onChange={(v) => set({ saude: { ...saude, [h]: v } })} options={YESNO} short={{ 'Não avaliado': 'NAv' }} />
            </div>
          ))}
          <div className="md:col-span-2">{binder(saude, (v) => set({ saude: v }), ro).text('Medicamentos utilizados', 'Medicamentos utilizados', { area: true })}</div>
        </div>
      </Group>

      <Group title="Hábitos vocais e estilo de vida" defaultOpen={false}>
        <div className="grid gap-x-6 gap-y-3 md:grid-cols-2">
          {HABITS.map(([k, opts]) => opts
            ? binder(hab, (v) => set({ habitos: v }), ro).select(k, k, opts)
            : binder(hab, (v) => set({ habitos: v }), ro).text(k, k))}
        </div>
      </Group>

      <Group title="Sintomas vocais" subtitle="Marque a frequência. Intensidade, tempo e momento aparecem quando o sintoma existe." defaultOpen={false}>
        <div className="mb-1 flex justify-end">
          <FillRest ro={ro} label="Marcar o restante como Nunca" keys={symptoms} filled={(k) => !!sint[k]?.freq}
            onFill={(ks) => set({ sintomas: { ...sint, ...Object.fromEntries(ks.map((k) => [k, { ...(sint[k] ?? {}), freq: 'Nunca' }])) } })} />
        </div>
        <div className="divide-y divide-line/60">
          {[...symptoms, ...(sint.__outros ? [sint.__outros] : [])].map((s) => {
            const r = sint[s] ?? {};
            const upd = (k: string, v: string) => set({ sintomas: { ...sint, [s]: { ...r, [k]: v } } });
            const present = !!r.freq && !['Nunca', 'Não avaliado'].includes(r.freq);
            return (
              <div key={s} className="grid gap-2 py-2.5 lg:grid-cols-[170px_1fr] lg:items-start">
                <div className="pt-1 text-sm font-medium">{s}</div>
                <div className="space-y-2">
                  <Choice compact ariaLabel={`Frequência: ${s}`} disabled={ro} value={r.freq} onChange={(v) => upd('freq', v)} options={FREQ} short={{ 'Não avaliado': 'NAv' }} />
                  {present && (
                    <div className="grid gap-2 rounded-lg bg-surface2 p-2 sm:grid-cols-2 [&>:first-child]:sm:col-span-2">
                      <Choice compact ariaLabel={`Intensidade: ${s}`} disabled={ro} value={r.int} onChange={(v) => upd('int', v)} options={INTENS} short={{ 'Não avaliado': 'NAv' }} />
                      <Select disabled={ro} className="py-1 text-xs" placeholder="Há quanto tempo" value={r.dur ?? ''} onChange={(e) => upd('dur', e.target.value)} aria-label={`Há quanto tempo: ${s}`} options={withOld(SINCE, r.dur)} />
                      <Select disabled={ro} className="py-1 text-xs" placeholder="Quando aparece" value={r.ctx ?? ''} onChange={(e) => upd('ctx', e.target.value)} aria-label={`Quando aparece: ${s}`} options={withOld(WHEN, r.ctx)} />
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        <div className="mt-3 max-w-sm">{binder(sint, (v) => set({ sintomas: v }), ro).text('__outros', 'Outros sintomas (nome)')}</div>
      </Group>

      {!isSinger && !ro && <button className="btn-outline" onClick={() => set({ showSinging: true })}>Incluir histórico de voz cantada</button>}
      {isSinger && (
        <Group title="Histórico da voz cantada" subtitle="Exibido automaticamente para perfis de canto" defaultOpen={false}>
          <div className="grid gap-x-6 gap-y-4 md:grid-cols-2">
            {c.chips('estilos', 'Estilos musicais (um ou mais)', ['Gospel/louvor', 'Sertanejo', 'MPB', 'Pop', 'Rock', 'Metal', 'Samba/pagode', 'Forró/piseiro', 'Axé', 'Funk', 'Rap/trap', 'R&B/soul', 'Jazz/blues', 'Teatro musical', 'Lírico/erudito', 'Coral', 'Outro'])}
            {c.chips('funcao', 'Função (uma ou mais)', ['Voz principal', 'Vocal de apoio', 'Coralista', 'Ministério de louvor', 'Professor(a) de canto', 'Regente', 'Cantor(a) de estúdio'])}
            {c.select('tempo', 'Tempo de canto', ['Menos de 1 ano', '1 a 3 anos', '4 a 10 anos', 'Mais de 10 anos'])}
            {c.select('formacaoTecnica', 'Aula de canto', ['Nunca fez', 'Já fez', 'Faz atualmente'])}
            {c.select('ensaios', 'Ensaios por semana', ['Nenhum', '1', '2 a 3', '4 ou mais'])}
            {c.select('apresentacoes', 'Apresentações por semana', ['Nenhuma', '1', '2 a 3', '4 ou mais'])}
            {c.select('duracaoApres', 'Duração habitual da apresentação', ['Até 30 min', '30 a 60 min', '1 a 2 h', 'Mais de 2 h'])}
            {c.select('instrumento', 'Toca enquanto canta', ['Não', 'Violão/guitarra', 'Teclado', 'Bateria/percussão', 'Outro'])}
            {c.select('tonalidades', 'Tom do repertório', ['Escolhido para a voz', 'Tom original da música', 'Definido pela banda ou igreja', 'Varia'])}
            {c.text('horasSemana', 'Horas de canto por semana', { type: 'number' })}
          </div>
          <h4 className="mb-2 mt-6 text-sm font-semibold">Palco, som e retorno</h4>
          <div className="grid gap-x-6 gap-y-4 md:grid-cols-2">
            {c.select('amplificacao', 'Uso de amplificação', ['Sempre', 'Às vezes', 'Nunca', 'Não se aplica'])}
            {c.select('retorno', 'Como se ouve ao cantar', ['In-ear nos dois ouvidos', 'In-ear em um ouvido', 'Caixa de retorno', 'Só o som da casa', 'Sem retorno', 'Varia'])}
            {c.select('ouveBem', 'Consegue se ouvir bem', ['Sempre', 'Na maioria das vezes', 'Raramente', 'Nunca'])}
            {c.select('cantaForte', 'Canta mais forte por não se ouvir', ['Nunca', 'Às vezes', 'Frequentemente', 'Sempre'])}
            {c.chips('ambiente', 'Ambiente', ['Ao ar livre', 'Local fechado', 'Fumaça cênica', 'Ar-condicionado', 'Poeira', 'Ruído alto'])}
            {c.chips('auditivo', 'Depois de cantar ou tocar percebe', ['Zumbido', 'Abafamento', 'Dor de ouvido', 'Nenhum'])}
            {c.select('audiometria', 'Última audiometria', ['Menos de 1 ano', '1 a 3 anos', 'Mais de 3 anos', 'Nunca fez'])}
          </div>
          {['Zumbido', 'Abafamento', 'Dor de ouvido'].some((x) => (d.canto?.auditivo ?? []).includes(x)) && <div className="mt-3"><Notice tone="warn">Há queixa auditiva depois do uso vocal. Considere avaliação da audição.</Notice></div>}
          <h4 className="mb-2 mt-6 text-sm font-semibold">Aquecimento e recuperação</h4>
          <div className="grid gap-x-6 gap-y-4 md:grid-cols-2">
            {c.select('aqueceTempo', 'Quanto tempo aquece antes de cantar', ['Não aquece', 'Menos de 5 min', '5 a 15 min', 'Mais de 15 min'])}
            {c.select('aqueceQuem', 'Quem orientou o aquecimento', ['Fonoaudiólogo', 'Professor de canto', 'Internet', 'Ninguém'])}
            {c.chips('aqueceComo', 'O que faz no aquecimento', ['Vibração de lábios ou língua', 'Canudo/tubo', 'Escalas', 'Alongamento corporal', 'Canta a própria música', 'Outro'])}
            {c.select('recuperacao', 'Tempo para a voz voltar ao normal depois de cantar', ['Não altera', 'Até 1 hora', 'No mesmo dia', 'No dia seguinte', '2 dias ou mais'])}
          </div>
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            {c.text('repertorio', 'Repertório habitual', { area: true })}
            {c.text('dificuldades', 'Dificuldades técnicas', { area: true })}
            {c.text('historicoAlt', 'Alterações durante apresentações', { area: true })}
            {c.text('objetivos', 'Objetivos artísticos', { area: true })}
            {OLD_SINGING.filter(([k]) => d.canto?.[k]).map(([k, l]) => c.text(k, l))}
          </div>
        </Group>
      )}
    </div>
  );
}
