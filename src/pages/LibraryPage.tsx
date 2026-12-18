import { RecordingsPanel } from '@/components/audio/RecordingsPanel';
import { Notice, PageHeader } from '@/components/ui';

export default function LibraryPage() {
  return (
    <div className="animate-in">
      <PageHeader title="Biblioteca de áudios" subtitle="Gravações e arquivos importados de todos os pacientes, em armazenamento privado." />
      <div className="mb-4"><Notice tone="info">Os arquivos originais são preservados sem filtros. Visualizações de sinal são auxiliares e não substituem análise acústica em software especializado.</Notice></div>
      <RecordingsPanel showPatient />
    </div>
  );
}
