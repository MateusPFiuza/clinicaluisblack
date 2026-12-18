import type { Settings } from '@/domain/types';
import { ALL_MODULES } from '@/domain/labels';

/** Cores institucionais conferidas no site oficial (variáveis globais do tema em luisblack.com.br, 12/2026):
 *  principal #181818, dourado #B47D2A, cobre #A85310. Cores semânticas e fundo seguem o briefing. */
export const DEFAULT_COLORS: Record<string, string> = {
  brand: '#181818',
  gold: '#B47D2A',
  copper: '#A85310',
  bg: '#F6F5F2',
  surface: '#FFFFFF',
  ink: '#222624',
  healthy: '#386D56',
  patho: '#A44B45',
  pending: '#B28C43',
};

export const COLOR_LABEL: Record<string, string> = {
  brand: 'Cor principal',
  gold: 'Dourado institucional',
  copper: 'Cobre da logo',
  bg: 'Fundo principal',
  surface: 'Branco (superfícies)',
  ink: 'Texto principal',
  healthy: 'Voz saudável',
  patho: 'Voz patológica',
  pending: 'Avaliação pendente',
};

export const SETTINGS_ID = 'settings-main';

export function defaultSettings(): Settings {
  const now = new Date().toISOString();
  return {
    id: SETTINGS_ID, createdAt: now, updatedAt: now, version: 1,
    instituteName: 'Instituto da Voz Luís Black',
    appName: 'Luís Black | Gestão Vocal',
    logo: '/logo-luis-black.png',
    colors: { ...DEFAULT_COLORS },
    reportHeader: 'Instituto da Voz Luís Black',
    reportFooter: 'Documento gerado pelo sistema Luís Black | Gestão Vocal. Uso clínico restrito.',
    a4: 440,
    noteConvention: 'cientifica',
    defaultModules: ALL_MODULES,
    sessionTimeoutMin: 30,
    reportCounter: 0,
  };
}
