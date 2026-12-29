/**
 * Catálogo de instrumentos do PIAV-LB.
 *
 * REGRAS DE INTEGRIDADE
 * - Nenhuma questão de instrumento protegido é reproduzida. A aplicação registra respostas
 *   por número de item (o profissional utiliza a ficha oficial) ou o escore final.
 * - Referências foram registradas a partir do conhecimento da equipe de desenvolvimento e
 *   estão marcadas como "conferência documental pendente" até verificação na fonte primária.
 * - Pontos de corte são exibidos apenas como referência textual e nunca classificam o paciente.
 */

export type ProtocolCategory =
  | 'Avaliação perceptivo-auditiva' | 'Autoavaliação vocal' | 'Qualidade de vida' | 'Sintomas vocais'
  | 'Fadiga vocal' | 'Desconforto do trato vocal' | 'Voz cantada' | 'Voz profissional'
  | 'Voz pediátrica' | 'Voz do idoso' | 'Populações específicas' | 'Avaliação funcional'
  | 'Avaliação acústica e instrumental' | 'Adesão e enfrentamento';

export type Authorization = 'verificar' | 'autorizado' | 'nao_autorizado' | 'uso_livre_declarado';
export type Kind = 'validado' | 'institucional' | 'pendente_investigacao';
export type Direction = 'maior_pior' | 'maior_melhor' | 'indefinida';

export interface DomainDef {
  key: string;
  label: string;
  /** Números dos itens (1-based) quando a correspondência é conhecida com segurança. */
  items?: number[];
  range?: [number, number];
}

export interface ProtocolMeta {
  id: string;
  acronym: string;
  name: string;
  categories: ProtocolCategory[];
  kind: Kind;
  authors?: string;
  year?: number;
  reference?: string;
  brReference?: string;
  link?: string;
  purpose: string;
  population: string;
  instructions?: string;
  itemCount?: number;
  itemMin?: number;
  itemMax?: number;
  responseScale?: string;
  scoring: 'soma' | 'qvv' | 'manual' | 'grbasi' | 'capev' | 'edtv';
  scoringNote?: string;
  range?: [number, number];
  domains?: DomainDef[];
  cutoff?: { value: number; note: string };
  interpretation?: string;
  direction: Direction;
  version?: string;
  language: string;
  validationNote: string;
  authorization: Authorization;
  verification: 'pendente' | 'conferido';
  /** Pode ser aplicado no módulo de autoavaliação. */
  selfReport?: boolean;
  singing?: boolean;
}

const pubmed = (q: string) => `https://pubmed.ncbi.nlm.nih.gov/?term=${encodeURIComponent(q)}`;

const SELF_COMMON = {
  language: 'Português brasileiro (versão adaptada)',
  authorization: 'verificar' as Authorization,
  verification: 'pendente' as const,
  selfReport: true,
};

export const PROTOCOLS: ProtocolMeta[] = [
  // --- Perceptivo-auditiva ---------------------------------------------------------------
  {
    id: 'grbasi', acronym: 'GRBASI', name: 'Escala GRBASI', categories: ['Avaliação perceptivo-auditiva'],
    kind: 'validado', authors: 'Hirano M (GRBAS); Dejonckere PH et al. (parâmetro I)', year: 1996,
    reference: 'Hirano M. Clinical Examination of Voice. Springer-Verlag; 1981. Dejonckere PH, Remacle M, Fresnel-Elbaz E, et al. Differentiated perceptual evaluation of pathological voice quality: reliability and correlations with acoustic measurements. Rev Laryngol Otol Rhinol. 1996;117(3):219-224.',
    link: pubmed('Dejonckere differentiated perceptual evaluation pathological voice quality 1996'),
    purpose: 'Avaliação perceptivo-auditiva da qualidade vocal por parâmetros: grau geral, rugosidade, soprosidade, astenia, tensão e instabilidade.',
    population: 'Adultos; uso clínico amplo.', responseScale: '0 ausente, 1 discreto, 2 moderado, 3 intenso',
    scoring: 'grbasi', scoringNote: 'Os parâmetros são registrados individualmente. Não há escore total somado.',
    direction: 'maior_pior', language: 'Parâmetros internacionais', validationNote: 'Escala amplamente utilizada; confiabilidade depende de treinamento do avaliador.',
    authorization: 'uso_livre_declarado', verification: 'pendente',
  },
  {
    id: 'capev', acronym: 'CAPE-V', name: 'Consensus Auditory-Perceptual Evaluation of Voice', categories: ['Avaliação perceptivo-auditiva'],
    kind: 'validado', authors: 'Kempster GB, Gerratt BR, Verdolini Abbott K, Barkmeier-Kraemer J, Hillman RE', year: 2009,
    reference: 'Kempster GB, et al. Consensus auditory-perceptual evaluation of voice: development of a standardized clinical protocol. Am J Speech Lang Pathol. 2009;18(2):124-132.',
    brReference: 'Behlau M. Consensus Auditory-Perceptual Evaluation of Voice (CAPE-V), ASHA 2003. Rev Soc Bras Fonoaudiol. 2004;9(3):187-189.',
    link: 'https://doi.org/10.1044/1058-0360(2008/08-0017)',
    purpose: 'Avaliação perceptivo-auditiva padronizada com escalas visuais analógicas de 100 mm.',
    population: 'Adultos.', responseScale: 'Escala visual analógica 0-100, com marcação de consistente (C) ou intermitente (I)',
    scoring: 'capev', range: [0, 100], direction: 'maior_pior', language: 'Versão brasileira (Behlau, 2004)',
    validationNote: 'A versão digital desta aplicação é uma interface de registro. Não constitui nova versão validada.',
    authorization: 'verificar', verification: 'pendente',
    instructions: 'Tarefas: vogais /a/ e /i/ sustentadas, seis frases padronizadas da versão oficial e fala espontânea.',
  },
  {
    id: 'rasati', acronym: 'RASATI', name: 'Escala RASATI', categories: ['Avaliação perceptivo-auditiva'],
    kind: 'validado', authors: 'Pinho SMR, Pontes P', year: 2002,
    reference: 'Pinho SMR, Pontes P. Escala de avaliação perceptiva da fonte glótica: RASAT. Vox Brasilis. 2002;8(3):11-13.',
    purpose: 'Avaliação perceptivo-auditiva: rouquidão, aspereza, soprosidade, astenia, tensão e instabilidade.',
    population: 'Adultos.', responseScale: '0 a 3', scoring: 'manual', direction: 'maior_pior',
    language: 'Português brasileiro', validationNote: 'Estrutura preparada. Registro manual por parâmetro.',
    authorization: 'verificar', verification: 'pendente',
  },
  {
    id: 'vpas', acronym: 'VPAS', name: 'Vocal Profile Analysis Scheme', categories: ['Avaliação perceptivo-auditiva'],
    kind: 'validado', authors: 'Laver J', year: 1980,
    reference: 'Laver J. The Phonetic Description of Voice Quality. Cambridge University Press; 1980.',
    brReference: 'Versão brasileira VPAS-PB (Camargo Z, Madureira S). Conferir referência.',
    purpose: 'Descrição fonética de ajustes de qualidade vocal.', population: 'Adultos.',
    scoring: 'manual', direction: 'indefinida', language: 'Português brasileiro (VPAS-PB)',
    validationNote: 'Requer treinamento específico. Estrutura preparada para registro manual.',
    authorization: 'verificar', verification: 'pendente',
  },

  // --- Autoavaliação ---------------------------------------------------------------------
  {
    id: 'idv', acronym: 'IDV', name: 'Índice de Desvantagem Vocal (VHI)', categories: ['Autoavaliação vocal', 'Qualidade de vida'],
    kind: 'validado', authors: 'Jacobson BH, et al.; versão brasileira: Behlau M, Santos LMA, Oliveira G', year: 1997,
    reference: 'Jacobson BH, Johnson A, Grywalski C, et al. The Voice Handicap Index (VHI): development and validation. Am J Speech Lang Pathol. 1997;6(3):66-70.',
    brReference: 'Behlau M, Santos LMA, Oliveira G. Cross-cultural adaptation and validation of the voice handicap index into Brazilian Portuguese. J Voice. 2011;25(3):354-359.',
    link: pubmed('Behlau voice handicap index Brazilian Portuguese cross-cultural adaptation'),
    purpose: 'Desvantagem vocal percebida nos domínios funcional, físico (orgânico) e emocional.',
    population: 'Adolescentes e adultos com queixa vocal.', itemCount: 30, itemMin: 0, itemMax: 4,
    responseScale: '0 (nunca) a 4 (sempre)', scoring: 'soma', range: [0, 120],
    scoringNote: 'Escore total = soma dos 30 itens. Os escores por domínio (0-40) são registrados conforme a ficha oficial.',
    domains: [
      { key: 'funcional', label: 'Funcional', range: [0, 40] },
      { key: 'fisico', label: 'Físico/orgânico', range: [0, 40] },
      { key: 'emocional', label: 'Emocional', range: [0, 40] },
    ],
    cutoff: { value: 19, note: 'Ponto de corte descrito para a versão brasileira (Behlau et al., J Voice 2016). Conferir na publicação.' },
    direction: 'maior_pior', interpretation: 'Escores maiores indicam maior desvantagem vocal percebida.',
    validationNote: 'Versão brasileira validada.', ...SELF_COMMON,
  },
  {
    id: 'idv10', acronym: 'IDV-10', name: 'Índice de Desvantagem Vocal 10', categories: ['Autoavaliação vocal'],
    kind: 'validado', authors: 'Rosen CA, et al.; versão brasileira: Costa T, Oliveira G, Behlau M', year: 2004,
    reference: 'Rosen CA, Lee AS, Osborne J, Zullo T, Murry T. Development and validation of the voice handicap index-10. Laryngoscope. 2004;114(9):1549-1556.',
    brReference: 'Costa T, Oliveira G, Behlau M. Validação do Índice de Desvantagem Vocal: 10 (IDV-10) para o português brasileiro. CoDAS. 2013;25(5):482-485.',
    link: pubmed('Costa Oliveira Behlau IDV-10 validação'),
    purpose: 'Versão reduzida do IDV.', population: 'Adultos.', itemCount: 10, itemMin: 0, itemMax: 4,
    responseScale: '0 a 4', scoring: 'soma', range: [0, 40],
    cutoff: { value: 7.5, note: 'Ponto de corte descrito para a versão brasileira (Behlau et al., J Voice 2016). Conferir na publicação.' },
    direction: 'maior_pior', interpretation: 'Escores maiores indicam maior desvantagem vocal percebida.',
    validationNote: 'Versão brasileira validada.', ...SELF_COMMON,
  },
  {
    id: 'esv', acronym: 'ESV', name: 'Escala de Sintomas Vocais (VoiSS)', categories: ['Sintomas vocais', 'Autoavaliação vocal'],
    kind: 'validado', authors: 'Deary IJ, et al.; versão brasileira: Moreti F, Zambon F, Oliveira G, Behlau M', year: 2003,
    reference: 'Deary IJ, Wilson JA, Carding PN, MacKenzie K. VoiSS: a patient-derived Voice Symptom Scale. J Psychosom Res. 2003;54(5):483-489.',
    brReference: 'Moreti F, Zambon F, Oliveira G, Behlau M. Cross-cultural adaptation, validation, and cutoff values of the Brazilian version of the Voice Symptom Scale-VoiSS. J Voice. 2014;28(4):458-468.',
    link: pubmed('Moreti Voice Symptom Scale Brazilian version cutoff'),
    purpose: 'Sintomas vocais nos domínios limitação, emocional e físico.', population: 'Adultos.',
    itemCount: 30, itemMin: 0, itemMax: 4, responseScale: '0 (nunca) a 4 (sempre)', scoring: 'soma', range: [0, 120],
    scoringNote: 'Total = soma dos 30 itens. Domínios somados conforme o Anexo 1 da versão brasileira.',
    domains: [
      { key: 'limitacao', label: 'Limitação', items: [1, 2, 4, 5, 6, 8, 9, 14, 16, 17, 20, 23, 24, 25, 27], range: [0, 60] },
      { key: 'emocional', label: 'Emocional', items: [10, 13, 15, 18, 21, 28, 29, 30], range: [0, 32] },
      { key: 'fisico', label: 'Físico', items: [3, 7, 11, 12, 19, 22, 26], range: [0, 28] },
    ],
    cutoff: { value: 16, note: 'Ponto de corte descrito para a versão brasileira. Conferir na publicação.' },
    direction: 'maior_pior', validationNote: 'Versão brasileira validada.', ...SELF_COMMON,
  },
  {
    id: 'qvv', acronym: 'QVV', name: 'Qualidade de Vida em Voz (V-RQOL)', categories: ['Qualidade de vida', 'Autoavaliação vocal'],
    kind: 'validado', authors: 'Hogikyan ND, Sethuraman G; versão brasileira: Gasparini G, Behlau M', year: 1999,
    reference: 'Hogikyan ND, Sethuraman G. Validation of an instrument to measure voice-related quality of life (V-RQOL). J Voice. 1999;13(4):557-569.',
    brReference: 'Gasparini G, Behlau M. Quality of life: validation of the Brazilian version of the voice-related quality of life (V-RQOL) measure. J Voice. 2009;23(1):76-81.',
    link: pubmed('Gasparini Behlau V-RQOL Brazilian version'),
    purpose: 'Impacto da voz na qualidade de vida.', population: 'Adultos.', itemCount: 10, itemMin: 1, itemMax: 5,
    responseScale: '1 (não é um problema) a 5 (é um problema muito grande)', scoring: 'qvv', range: [0, 100],
    scoringNote: 'Escore padronizado = 100 - [(escore bruto - n.º de itens) / (4 × n.º de itens)] × 100. Domínio físico: itens 1, 2, 3, 6, 7 e 9. Domínio socioemocional: itens 4, 5, 8 e 10.',
    domains: [
      { key: 'fisico', label: 'Funcionamento físico', items: [1, 2, 3, 6, 7, 9], range: [0, 100] },
      { key: 'socioemocional', label: 'Socioemocional', items: [4, 5, 8, 10], range: [0, 100] },
    ],
    cutoff: { value: 91.25, note: 'Ponto de corte descrito para a versão brasileira (Behlau et al., J Voice 2016). Conferir na publicação.' },
    direction: 'maior_melhor', interpretation: 'Escores maiores indicam melhor qualidade de vida relacionada à voz.',
    validationNote: 'Versão brasileira validada.', ...SELF_COMMON,
  },
  {
    id: 'ifv', acronym: 'IFV', name: 'Índice de Fadiga Vocal (VFI)', categories: ['Fadiga vocal', 'Voz cantada', 'Voz profissional'],
    kind: 'validado', authors: 'Nanjundeswaran C, et al.; versão brasileira: Zambon F, et al.', year: 2015,
    reference: 'Nanjundeswaran C, Jacobson BH, Gartner-Schmidt J, Verdolini Abbott K. Vocal Fatigue Index (VFI): development and validation. J Voice. 2015;29(4):433-440.',
    brReference: 'Zambon F, Moreti F, Ribeiro VV, Nanjundeswaran C, Behlau M. Vocal Fatigue Index: validation and cut-off values of the Brazilian version. J Voice. Conferir volume e páginas.',
    link: pubmed('Zambon Vocal Fatigue Index Brazilian version'),
    purpose: 'Sintomas de fadiga vocal.', population: 'Adultos, incluindo profissionais da voz.',
    responseScale: 'Conforme versão brasileira', scoring: 'manual',
    scoringNote: 'Fatores e regras de cálculo da versão brasileira devem ser conferidos antes de automatizar. Registro manual dos escores por fator.',
    domains: [
      { key: 'f1', label: 'Fator 1 - Cansaço e evitação do uso da voz' },
      { key: 'f2', label: 'Fator 2 - Desconforto físico' },
      { key: 'f3', label: 'Fator 3 - Recuperação com repouso' },
    ],
    direction: 'indefinida', interpretation: 'A direção difere entre fatores (recuperação com repouso tem interpretação inversa). Conferir manual.',
    validationNote: 'Versão brasileira descrita na literatura; conferir estrutura fatorial final.', ...SELF_COMMON, singing: true,
  },
  {
    id: 'edtv', acronym: 'EDTV', name: 'Escala de Desconforto do Trato Vocal (VTD)', categories: ['Desconforto do trato vocal', 'Voz cantada'],
    kind: 'validado', authors: 'Mathieson L, et al.; versão brasileira: Rodrigues G, Zambon F, Mathieson L, Behlau M', year: 2009,
    reference: 'Mathieson L, Hirani SP, Epstein R, Baken RJ, Wood G, Rubin JS. Laryngeal manual therapy: a preliminary study to examine its treatment effects in the management of muscle tension dysphonia. J Voice. 2009;23(3):353-366.',
    brReference: 'Rodrigues G, Zambon F, Mathieson L, Behlau M. Vocal tract discomfort in teachers: its relationship to self-reported voice disorders. J Voice. 2013;27(4):473-480.',
    link: pubmed('Rodrigues Zambon Mathieson Behlau vocal tract discomfort teachers'),
    purpose: 'Frequência e intensidade de oito sensações de desconforto no trato vocal.', population: 'Adultos.',
    itemCount: 8, itemMin: 0, itemMax: 6, responseScale: 'Frequência e intensidade, 0 a 6, avaliadas separadamente',
    scoring: 'edtv', range: [0, 48],
    scoringNote: 'Escore de frequência e escore de intensidade calculados separadamente (soma de 8 itens cada).',
    direction: 'maior_pior', validationNote: 'Versão brasileira descrita na literatura.', ...SELF_COMMON, singing: true,
  },
  {
    id: 'ppav', acronym: 'PPAV', name: 'Perfil de Participação e Atividades Vocais (VAPP)', categories: ['Autoavaliação vocal', 'Qualidade de vida'],
    kind: 'validado', authors: 'Ma EP, Yiu EM; versão brasileira: Ricarte A, Oliveira G, Behlau M', year: 2001,
    reference: 'Ma EP, Yiu EM. Voice activity and participation profile: assessing the impact of voice disorders on daily activities. J Speech Lang Hear Res. 2001;44(3):511-524.',
    brReference: 'Ricarte A, Oliveira G, Behlau M. Validação do protocolo Perfil de Participação e Atividades Vocais no Brasil. CoDAS. 2013;25(3):242-249.',
    purpose: 'Limitação de atividades e restrição de participação relacionadas à voz.', population: 'Adultos.',
    scoring: 'manual', scoringNote: 'Registro manual dos escores conforme manual oficial.', direction: 'maior_pior',
    validationNote: 'Versão brasileira descrita na literatura.', ...SELF_COMMON,
  },
  {
    id: 'peed', acronym: 'PEED', name: 'Protocolo de Estratégias de Enfrentamento na Disfonia (VDCQ)', categories: ['Adesão e enfrentamento'],
    kind: 'validado', authors: 'Epstein R, et al.; versão brasileira: Oliveira G, et al.', year: 2009,
    reference: 'Epstein R, Hirani SP, Stygall J, Newman SP. How do individuals cope with voice disorders? Introducing the Voice Disability Coping Questionnaire. J Voice. 2009;23(2):209-217.',
    brReference: 'Oliveira G, Hirani SP, Epstein R, Yazigi L, Behlau M. Coping strategies in voice disorders of a Brazilian population. J Voice. 2012;26(2):205-213.',
    purpose: 'Estratégias de enfrentamento da disfonia.', population: 'Adultos com disfonia.',
    scoring: 'manual', direction: 'indefinida', validationNote: 'PEED-15 (versão reduzida) pendente de conferência documental.', ...SELF_COMMON,
  },
  {
    id: 'urica', acronym: 'URICA-VOZ', name: 'Escala URICA-Voz', categories: ['Adesão e enfrentamento'],
    kind: 'validado', authors: 'Teixeira LC, et al.', year: 2013,
    reference: 'Teixeira LC, Rodrigues ALV, Silva AFG, Azevedo R, Gama ACC, Behlau M. Escala URICA-VOZ para identificação de estágios de adesão ao tratamento de voz. CoDAS. 2013;25(1):8-15.',
    purpose: 'Estágios de prontidão para mudança no tratamento vocal.', population: 'Adultos.',
    scoring: 'manual', direction: 'indefinida', validationNote: 'Conferir algoritmo oficial de classificação de estágios.', ...SELF_COMMON,
  },
  {
    id: 'qshv', acronym: 'QSHV', name: 'Questionário de Saúde e Higiene Vocal', categories: ['Voz profissional', 'Autoavaliação vocal'],
    kind: 'pendente_investigacao', purpose: 'Conhecimento sobre saúde e higiene vocal.', population: 'A confirmar.',
    scoring: 'manual', direction: 'indefinida', validationNote: 'Autoria, estrutura e pontuação pendentes de investigação documental.', ...SELF_COMMON,
  },

  // --- Voz cantada -----------------------------------------------------------------------
  {
    id: 'idcm', acronym: 'IDCM', name: 'Índice de Desvantagem para o Canto Moderno', categories: ['Voz cantada'],
    kind: 'validado', authors: 'Moreti F, Rocha C, Borrego MCM, Behlau M (adaptação do MSHI)', year: 2011,
    reference: 'Moreti F, Rocha C, Borrego MCM, Behlau M. Desvantagem vocal no canto: análise do protocolo Índice de Desvantagem para o Canto Moderno - IDCM. Rev Soc Bras Fonoaudiol. 2011;16(2):146-151.',
    purpose: 'Desvantagem vocal no canto popular/moderno.', population: 'Cantores de estilos populares.',
    itemCount: 30, itemMin: 0, itemMax: 4, responseScale: '0 a 4', scoring: 'soma', range: [0, 120],
    scoringNote: 'Total = soma dos itens. Cada subescala soma 10 itens, na ordem da ficha.',
    domains: [
      { key: 'incapacidade', label: 'Incapacidade', items: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], range: [0, 40] },
      { key: 'desvantagem', label: 'Desvantagem', items: [11, 12, 13, 14, 15, 16, 17, 18, 19, 20], range: [0, 40] },
      { key: 'defeito', label: 'Defeito', items: [21, 22, 23, 24, 25, 26, 27, 28, 29, 30], range: [0, 40] },
    ],
    direction: 'maior_pior', validationNote: 'Conferir estrutura de subescalas e eventuais pontos de corte.', ...SELF_COMMON, singing: true,
  },
  {
    id: 'idcc', acronym: 'IDCC', name: 'Índice de Desvantagem Vocal no Canto Clássico', categories: ['Voz cantada'],
    kind: 'validado', authors: 'Ávila MEB, Oliveira G, Behlau M (adaptação do CSHI)', year: 2010,
    reference: 'Ávila MEB, Oliveira G, Behlau M. Índice de desvantagem vocal no canto clássico (IDCC) em cantores eruditos. Pró-Fono R Atual Cient. 2010;22(3):221-226.',
    purpose: 'Desvantagem vocal no canto erudito.', population: 'Cantores eruditos.',
    itemCount: 30, itemMin: 0, itemMax: 4, responseScale: '0 a 4', scoring: 'soma', range: [0, 120],
    domains: [
      { key: 'incapacidade', label: 'Incapacidade', items: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], range: [0, 40] },
      { key: 'desvantagem', label: 'Desvantagem', items: [11, 12, 13, 14, 15, 16, 17, 18, 19, 20], range: [0, 40] },
      { key: 'defeito', label: 'Defeito', items: [21, 22, 23, 24, 25, 26, 27, 28, 29, 30], range: [0, 40] },
    ],
    direction: 'maior_pior', validationNote: 'Conferir estrutura de subescalas.', ...SELF_COMMON, singing: true,
  },
  {
    id: 'svhi', acronym: 'SVHI', name: 'Singing Voice Handicap Index', categories: ['Voz cantada'],
    kind: 'validado', authors: 'Cohen SM, et al.', year: 2007,
    reference: 'Cohen SM, Jacobson BH, Garrett CG, et al. Creation and validation of the Singing Voice Handicap Index. Ann Otol Rhinol Laryngol. 2007;116(6):402-406.',
    purpose: 'Desvantagem vocal no canto.', population: 'Cantores.', itemCount: 36, itemMin: 0, itemMax: 4,
    scoring: 'soma', range: [0, 144], direction: 'maior_pior', language: 'Inglês (original)',
    validationNote: 'Verificar existência de versão brasileira validada antes do uso clínico em português. Não aplicar pontos de corte de outras populações.',
    authorization: 'verificar', verification: 'pendente', selfReport: true, singing: true,
  },
  {
    id: 'svhi10', acronym: 'SVHI-10', name: 'Singing Voice Handicap Index-10', categories: ['Voz cantada'],
    kind: 'validado', authors: 'Cohen SM, Statham M, Rosen CA, Zullo T', year: 2009,
    reference: 'Cohen SM, Statham M, Rosen CA, Zullo T. Development and validation of the Singing Voice Handicap-10. Laryngoscope. 2009;119(9):1864-1869.',
    purpose: 'Versão reduzida do SVHI.', population: 'Cantores.', itemCount: 10, itemMin: 0, itemMax: 4,
    scoring: 'soma', range: [0, 40], direction: 'maior_pior', language: 'Inglês (original)',
    validationNote: 'Verificar existência de versão brasileira validada.',
    authorization: 'verificar', verification: 'pendente', selfReport: true, singing: true,
  },
  {
    id: 'ease', acronym: 'EASE', name: 'Evaluation of the Ability to Sing Easily', categories: ['Voz cantada'],
    kind: 'validado', authors: 'Phyland DJ, et al.', year: 2013,
    reference: 'Phyland DJ, Pallant JF, Benninger MS, et al. Development and preliminary validation of the EASE: a tool to measure perceived singing voice function. J Voice. 2013;27(4):454-462.',
    purpose: 'Percepção da função vocal no canto, sensível a mudanças de curto prazo.', population: 'Cantores.',
    scoring: 'manual', scoringNote: 'Subescalas e pontuação a conferir no manual oficial.', direction: 'maior_pior', language: 'Inglês (original)',
    validationNote: 'Verificar versão brasileira.', authorization: 'verificar', verification: 'pendente', selfReport: true, singing: true,
  },

  // --- Populações específicas --------------------------------------------------------------
  {
    id: 'ravi', acronym: 'RAVI', name: 'Rastreamento de Alterações Vocais em Idosos', categories: ['Voz do idoso', 'Populações específicas'],
    kind: 'validado', authors: 'Pernambuco L, et al.', year: 2017,
    reference: 'Pernambuco L, Espelt A, Góis ACB, Lima KC. Screening for voice disorders in older adults (RAVI) - Part III: cutoff score and clinical consistency. J Voice. 2017;31(1):117.e17-117.e22.',
    purpose: 'Rastreamento de alterações vocais em idosos.', population: 'Idosos.',
    scoring: 'manual', direction: 'maior_pior', language: 'Português brasileiro',
    validationNote: 'Conferir itens, pontuação e ponto de corte na publicação.', authorization: 'verificar', verification: 'pendente', selfReport: true,
  },
  {
    id: 'itdv', acronym: 'ITDV', name: 'Índice de Triagem para Distúrbio de Voz', categories: ['Voz profissional', 'Populações específicas'],
    kind: 'validado', authors: 'Ghirardi ACAM, Ferreira LP, Giannini SPP, Latorre MRDO', year: 2013,
    reference: 'Ghirardi ACAM, Ferreira LP, Giannini SPP, Latorre MRDO. Screening index for voice disorder (SIVD): development and validation. J Voice. 2013;27(2):195-200.',
    purpose: 'Triagem de distúrbio de voz em professores.', population: 'Professores.',
    scoring: 'manual', direction: 'maior_pior', language: 'Português brasileiro',
    validationNote: 'Conferir itens e ponto de corte na publicação.', authorization: 'verificar', verification: 'pendente', selfReport: true,
  },
  {
    id: 'qvvp', acronym: 'QVV-P', name: 'Qualidade de Vida em Voz Pediátrico', categories: ['Voz pediátrica'],
    kind: 'pendente_investigacao', purpose: 'Qualidade de vida relacionada à voz em crianças.', population: 'Crianças (respondido por responsável).',
    scoring: 'manual', direction: 'maior_melhor', language: 'A confirmar',
    validationNote: 'Referência da versão brasileira pendente de investigação.', authorization: 'verificar', verification: 'pendente', selfReport: true,
  },
  {
    id: 'qsvp', acronym: 'QSV-P', name: 'Questionário de Sintomas Vocais Pediátrico', categories: ['Voz pediátrica'],
    kind: 'pendente_investigacao', purpose: 'A confirmar.', population: 'Crianças.', scoring: 'manual', direction: 'indefinida', language: 'A confirmar',
    validationNote: 'Instrumento pendente de investigação documental.', authorization: 'verificar', verification: 'pendente', selfReport: true,
  },
  {
    id: 'cpvp', acronym: 'CPV-P', name: 'Condição de Produção Vocal - Professor', categories: ['Voz profissional'],
    kind: 'pendente_investigacao', purpose: 'Condições de produção vocal do professor.', population: 'Professores.',
    scoring: 'manual', direction: 'indefinida', language: 'Português brasileiro',
    validationNote: 'Autoria e versão pendentes de conferência documental.', authorization: 'verificar', verification: 'pendente', selfReport: true,
  },
  {
    id: 'cpvator', acronym: 'CPV-Ator', name: 'Condição de Produção Vocal - Ator', categories: ['Voz profissional'],
    kind: 'pendente_investigacao', purpose: 'Condições de produção vocal do ator.', population: 'Atores.',
    scoring: 'manual', direction: 'indefinida', language: 'Português brasileiro',
    validationNote: 'Autoria e versão pendentes de conferência documental.', authorization: 'verificar', verification: 'pendente', selfReport: true,
  },
  {
    id: 'tvq', acronym: 'TVQ MtF', name: 'Transsexual Voice Questionnaire (Male-to-Female)', categories: ['Populações específicas'],
    kind: 'validado', authors: 'Dacakis G, Davies S, Oates JM, Douglas JM, Johnston JR', year: 2013,
    reference: 'Dacakis G, Davies S, Oates JM, Douglas JM, Johnston JR. Development and preliminary evaluation of the Transsexual Voice Questionnaire for Male-to-Female Transsexuals. J Voice. 2013;27(3):312-320.',
    purpose: 'Autopercepção vocal de mulheres trans.', population: 'Mulheres trans.', scoring: 'manual', direction: 'maior_pior',
    language: 'Inglês (original)', validationNote: 'Verificar versão brasileira adaptada e validada antes do uso.',
    authorization: 'verificar', verification: 'pendente', selfReport: true,
  },
  {
    id: 'idvv', acronym: 'IDVV', name: 'IDVV (significado a confirmar)', categories: ['Autoavaliação vocal'],
    kind: 'pendente_investigacao', purpose: 'Não definido. A sigla foi citada no briefing e não foi presumida.',
    population: 'A confirmar.', scoring: 'manual', direction: 'indefinida', language: 'A confirmar',
    validationNote: 'Investigar e confirmar cientificamente antes da implementação.', authorization: 'verificar', verification: 'pendente',
  },
  {
    id: 'idve', acronym: 'IDV-E', name: 'IDV-E (significado a confirmar)', categories: ['Autoavaliação vocal'],
    kind: 'pendente_investigacao', purpose: 'Não definido. A sigla foi citada no briefing e não foi presumida.',
    population: 'A confirmar.', scoring: 'manual', direction: 'indefinida', language: 'A confirmar',
    validationNote: 'Investigar e confirmar cientificamente antes da implementação.', authorization: 'verificar', verification: 'pendente',
  },

  // --- Institucionais do PIAV-LB -------------------------------------------------------------
  ...([
    ['piav-resp', 'PIAV-LB Resp', 'Ficha de avaliação respiratória e aerodinâmica', 'Avaliação funcional'],
    ['piav-mus', 'PIAV-LB ME', 'Ficha de avaliação musculoesquelética e funcional', 'Avaliação funcional'],
    ['piav-fal', 'PIAV-LB VF', 'Ficha de avaliação funcional da voz falada', 'Avaliação funcional'],
    ['piav-can', 'PIAV-LB VC', 'Ficha de avaliação funcional da voz cantada', 'Voz cantada'],
    ['piav-acu', 'PIAV-LB AC', 'Registro de medidas acústicas', 'Avaliação acústica e instrumental'],
    ['piav-est', 'PIAV-LB EST', 'Testes de estimulabilidade vocal', 'Avaliação funcional'],
  ] as const).map(([id, acronym, name, cat]): ProtocolMeta => ({
    id, acronym, name, categories: [cat as ProtocolCategory], kind: 'institucional',
    authors: 'Instituto da Voz Luís Black', purpose: 'Formulário clínico complementar institucional do PIAV-LB.',
    population: 'Conforme indicação clínica.', scoring: 'manual', direction: 'indefinida', language: 'Português brasileiro',
    validationNote: 'Formulário clínico institucional. Não é instrumento psicométrico validado.',
    authorization: 'autorizado', verification: 'conferido',
  })),
];

export const PROTOCOL_BY_ID = Object.fromEntries(PROTOCOLS.map((p) => [p.id, p]));
export const SELF_REPORT_PROTOCOLS = PROTOCOLS.filter((p) => p.selfReport);

export const PROTOCOL_CATEGORIES: ProtocolCategory[] = [
  'Avaliação perceptivo-auditiva', 'Autoavaliação vocal', 'Qualidade de vida', 'Sintomas vocais',
  'Fadiga vocal', 'Desconforto do trato vocal', 'Voz cantada', 'Voz profissional', 'Voz pediátrica',
  'Voz do idoso', 'Populações específicas', 'Avaliação funcional', 'Avaliação acústica e instrumental',
  'Adesão e enfrentamento',
];

export const KIND_LABEL: Record<Kind, string> = {
  validado: 'Instrumento científico publicado',
  institucional: 'Formulário institucional PIAV-LB',
  pendente_investigacao: 'Pendente de investigação',
};
export const AUTH_LABEL: Record<Authorization, string> = {
  verificar: 'Autorização de reprodução a verificar',
  autorizado: 'Uso autorizado',
  nao_autorizado: 'Reprodução não autorizada',
  uso_livre_declarado: 'Uso livre declarado (conferir)',
};

/** Frases da versão brasileira do CAPE-V. Conferir com a ficha oficial antes do uso. */
export const CAPEV_SENTENCES_BR = [
  'Érica tomou suco de pera e amora.',
  'Sônia sabe sambar sozinha.',
  'Olha lá o avião azul.',
  'Agora é hora de acabar.',
  'Minha mãe namorou um anjo.',
  'Papai trouxe pipoca quente.',
];

/** Sensações da EDTV conforme listadas no briefing; conferir terminologia da versão oficial. */
export const EDTV_ITEMS = ['Queimação', 'Aperto', 'Secura', 'Garganta dolorida', 'Coceira', 'Garganta sensível', 'Garganta irritada', 'Bola na garganta'];
