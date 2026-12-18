import { useState } from 'react';
import { FileInput } from 'lucide-react';
import { useCollection } from '@/data/store';
import { ACOUSTIC_FIELDS } from '@/domain/derive';
import { parsePraatVoiceReport } from '@/lib/dsp';
import { AudioPlayer } from '@/components/audio/AudioPlayer';
import { Field, Notice, NumberInput, Select, TextArea, useToast } from '@/components/ui';
import { binder, Group, type ModProps } from './common';

export function Acustica({ patient, d, set, ro }: ModProps) {
  const toast = useToast();
  const m = d.measures ?? {};
  const recs = useCollection('recordings').filter((r) => r.patientId === patient.id);
  const [praat, setPraat] = useState('');
  const rec = recs.find((r) => r.id === d.recordingId);
  const b = binder(d, set, ro);

  return (
    <div className="space-y-4">
      <Notice tone="warn" title="Medidas acústicas">
        Registre valores obtidos em software validado, informando método e amostra. A aplicação não simula nem estima jitter, shimmer, HNR, CPP ou CPPS. Intensidade em dB SPL somente com procedimento de calibração.
      </Notice>
      <Group title="Medidas">
        <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {ACOUSTIC_FIELDS.map((f) => (
            <Field key={f.key} label={`${f.label} (${f.unit})`}>
              <NumberInput value={m[f.key]} onChange={(v) => !ro && set({ measures: { ...m, [f.key]: v } })} className={f.key === 'intensity' && !d.intensityCalibrated ? 'opacity-50' : ''} />
            </Field>
          ))}
          {binder(m, (v) => set({ measures: v }), ro).text('rangeText', 'Extensão (semitons / Hz)')}
          {binder(m, (v) => set({ measures: v }), ro).text('formants', 'Formantes (Hz)', { placeholder: 'F1, F2, F3...', className: 'sm:col-span-2' })}
        </div>
        <label className="mt-3 flex items-center gap-2 text-sm">
          <input type="checkbox" disabled={ro} checked={!!d.intensityCalibrated} onChange={(e) => set({ intensityCalibrated: e.target.checked })} />
          A intensidade foi obtida com procedimento de calibração documentado (sem isso, o valor não é exibido em relatórios e gráficos).
        </label>
      </Group>
      <Group title="Metodologia e controle de qualidade">
        <div className="grid gap-3 sm:grid-cols-2">
          {b.text('software', 'Software e versão', { placeholder: 'Ex.: Praat 6.x' })}
          {b.text('sample', 'Amostra analisada', { placeholder: 'Ex.: trecho estável de /a/ sustentada, 3 s centrais' })}
          {b.text('extractionCriteria', 'Critérios de extração e configuração', { area: true })}
          {b.text('qc', 'Controle de qualidade da amostra', { area: true, placeholder: 'Relação sinal-ruído, saturação, ambiente' })}
          {b.text('harmonics', 'Organização harmônica', { area: true })}
          {b.text('spectroNotes', 'Observações espectrográficas', { area: true })}
        </div>
      </Group>
      {!ro && (
        <Group title="Importar relatório de voz do Praat" defaultOpen={false} subtitle="Cole o texto do 'Voice report'">
          <TextArea value={praat} onChange={(e) => setPraat(e.target.value)} placeholder="Pitch: Median pitch... Jitter (local): ...% ..." className="min-h-[120px] font-mono text-xs" />
          <button className="btn-outline mt-2" onClick={() => {
            const vals = parsePraatVoiceReport(praat);
            const n = Object.keys(vals).length;
            if (!n) return toast('Nenhuma medida reconhecida no texto.', 'error');
            set({ measures: { ...m, ...vals }, software: d.software || 'Praat (relatório de voz importado)', praatRaw: praat });
            toast(`${n} medida(s) importada(s). Confira os valores.`);
          }}><FileInput className="h-4 w-4" />Extrair medidas</button>
          <p className="mt-1 text-[11px] text-muted">Reconhece: F0 média, mínima, máxima e desvio-padrão; jitter (local); shimmer (local); HNR médio.</p>
        </Group>
      )}
      <Group title="Visualização do sinal" defaultOpen={!!rec}>
        <Field label="Gravação"><Select disabled={ro} value={d.recordingId ?? ''} onChange={(e) => set({ recordingId: e.target.value })} placeholder="Selecione uma gravação do paciente" options={recs.map((r) => ({ value: r.id, label: `${r.name} (${r.category})` }))} /></Field>
        {rec && <div className="mt-3"><AudioPlayer rec={rec} /></div>}
      </Group>
    </div>
  );
}
