import type { Settings } from './types';
import { EDTV_ITEMS, PROTOCOL_BY_ID, type ProtocolMeta } from './protocols';

/**
 * Enunciados dos questionários.
 * REGRA: só entra aqui texto copiado de publicação conferida, com a fonte registrada.
 * O que não foi conferido é cadastrado pela clínica na ficha do instrumento (Protocolos),
 * a partir da ficha oficial, e fica em settings.instrumentItems.
 */
export interface ItemSource { items: string[]; source: string; url: string }
export const ITEM_TEXTS: Record<string, ItemSource> = {
  idv: {
    source: 'Behlau, Alves dos Santos e Oliveira, 2011. Ficha do CEV reproduzida em anexo de TCC da UNIVAG.',
    url: 'https://www.repositoriodigital.univag.com.br/index.php/tccfono/article/download/1901/1810',
    items: [
      'As pessoas têm dificuldade em me ouvir por causa da minha voz',
      'Fico sem ar quando falo',
      'As pessoas têm dificuldade de me entender em lugares barulhentos',
      'Minha voz varia ao longo do dia',
      'Minha família tem dificuldade em me ouvir quando os chamo de um outro cômodo da casa',
      'Uso menos o telefone do que eu gostaria',
      'Fico tenso quando falo com os outros por causa da minha voz',
      'Tenho tendência a evitar grupos de pessoas por causa da minha voz',
      'As pessoas parecem se irritar com a minha voz',
      'As pessoas perguntam: “O que você tem na voz?”',
      'Falo menos com amigos, vizinhos e parentes por causa da minha voz',
      'As pessoas pedem para eu repetir o que falo quando conversamos pessoalmente',
      'Minha voz parece rouca e seca',
      'Sinto que tenho que fazer força para a minha voz sair',
      'Acho que as pessoas não entendem o meu problema de voz',
      'Meu problema de voz limita minha vida social e pessoal',
      'Não consigo prever quando minha voz vai sair clara',
      'Tento mudar minha voz para que ela saia diferente',
      'Eu me sinto excluído nas conversas por causa da minha voz',
      'Faço muito esforço para falar',
      'Minha voz é pior no final do dia',
      'Meu problema de voz me causa prejuízos econômicos',
      'Meu problema de voz me chateia',
      'Fiquei menos expansivo por causa do meu problema de voz',
      'Minha voz faz com que eu me sinta em desvantagem',
      'Minha voz falha no meio da fala',
      'Fico irritado quando as pessoas me pedem para repetir o que falei',
      'Fico constrangido quando as pessoas me pedem para repetir o que falei',
      'Minha voz me faz sentir incompetente',
      'Tenho vergonha do meu problema de voz',
    ],
  },
  esv: {
    source: 'Moreti, Zambon, Oliveira e Behlau, 2011. Anexo 1 do artigo da adaptação brasileira.',
    url: 'https://www.scielo.br/j/jsbf/a/XdwbJP9NjKxNrPbJDZmDVkh/?lang=pt',
    items: [
      'Você tem dificuldade de chamar a atenção das pessoas?',
      'Você tem dificuldades para cantar?',
      'Sua garganta dói?',
      'Sua voz é rouca?',
      'Quando você conversa em grupo, as pessoas têm dificuldade para ouvi-lo?',
      'Você perde a voz?',
      'Você tosse ou pigarreia?',
      'Sua voz é fraca/baixa?',
      'Você tem dificuldades para falar ao telefone?',
      'Você se sente mal ou deprimido por causa do seu problema de voz?',
      'Você sente alguma coisa parada na garganta?',
      'Você tem nódulos inchados (íngua) no pescoço?',
      'Você se sente constrangido por causa do seu problema de voz?',
      'Você se cansa para falar?',
      'Seu problema de voz deixa você estressado ou nervoso?',
      'Você tem dificuldade para falar em locais barulhentos?',
      'É difícil falar forte (alto) ou gritar?',
      'O seu problema de voz incomoda sua família ou amigos?',
      'Você tem muita secreção ou pigarro na garganta?',
      'O som da sua voz muda durante o dia?',
      'As pessoas parecem se irritar com sua voz?',
      'Você tem o nariz entupido?',
      'As pessoas perguntam o que você tem na voz?',
      'Sua voz parece rouca e seca?',
      'Você tem que fazer força para falar?',
      'Com que frequência você tem infecções de garganta?',
      'Sua voz falha no meio das frases?',
      'Sua voz faz você se sentir incompetente?',
      'Você tem vergonha do seu problema de voz?',
      'Você se sente solitário por causa do seu problema de voz?',
    ],
  },
  qvv: {
    source: 'Gasparini e Behlau, 2009. Ficha reproduzida em anexo de TCC da UFPB.',
    url: 'https://repositorio.ufpb.br/jspui/bitstream/123456789/28374/1/PVLS05122017.pdf',
    items: [
      'Tenho dificuldades em falar forte (alto) ou ser ouvido em lugares barulhentos',
      'O ar acaba rápido e preciso respirar muitas vezes enquanto eu falo',
      'Às vezes, quando começo a falar não sei como minha voz vai sair',
      'Às vezes, fico ansioso ou frustrado (por causa da minha voz)',
      'Às vezes, fico deprimido (por causa da minha voz)',
      'Tenho dificuldades em falar ao telefone (por causa da minha voz)',
      'Tenho problemas no meu trabalho ou para desenvolver minha profissão (por causa da minha voz)',
      'Evito sair socialmente (por causa da minha voz)',
      'Tenho que repetir o que falo para ser compreendido',
      'Tenho me tornado menos expansivo (por causa da minha voz)',
    ],
  },
  idcm: {
    source: 'Moreti, Rocha, Borrego e Behlau, 2011. Ficha reproduzida em anexo de TCC da PUC Goiás.',
    url: 'https://repositorio.pucgoias.edu.br/jspui/bitstream/123456789/7778/1/LAGARES%20RAMOS%20RAG.pdf',
    items: [
      'Sinto minha voz cansada desde o começo de uma apresentação',
      'Minha voz fica cansada ou alterada durante a apresentação',
      'Tenho que ajustar a minha técnica vocal, porque o problema de voz prejudica a minha emissão',
      'Meu problema vocal me obriga a modificar as músicas, limitar meu repertório ou mesmo mudar o tom',
      'Por causa do meu problema de voz sou forçado a limitar meu tempo de estudo/ensaio',
      'Sinto dificuldade nas apresentações por causa das alterações no meu rendimento vocal',
      'Não consigo fazer duas ou mais apresentações consecutivas',
      'Preciso da ajuda do operador de som para mascarar meu problema de voz',
      'Preciso tomar remédios continuamente para mascarar meu problema de voz',
      'Meu problema vocal me obriga a limitar o uso social da voz',
      'Minha ansiedade antes das apresentações está maior que a habitual',
      'As pessoas com as quais convivo não compreendem minha queixa de voz',
      'As pessoas com as quais convivo têm criticado a minha voz',
      'Meu problema de voz me deixa nervoso e/ou menos sociável',
      'Fico preocupado quando me pedem para repetir um vocalize ou uma frase musical',
      'Sinto que minha carreira está em risco por causa do meu problema de voz',
      'Colegas, empresários e críticos já perceberam minhas dificuldades vocais',
      'Sou obrigado a cancelar alguns compromissos profissionais por causa da voz',
      'Evito agendar futuros compromissos profissionais',
      'Evito conversar com as pessoas',
      'Tenho problemas com o controle da respiração para o canto',
      'Meu rendimento vocal varia durante o dia',
      'Sinto que minha voz está fraca ou tem ar na voz',
      'Sinto minha voz rouca',
      'Sinto que tenho que forçar minha voz para produzir os sons',
      'Meu rendimento vocal varia de modo imprevisível durante as apresentações',
      'Tento modificar minha voz para melhorar a qualidade',
      'Cantar está sendo uma tarefa difícil ou cansativa',
      'Minha voz fica pior à noite',
      'Minha voz fica facilmente cansada durante as apresentações',
    ],
  },
  idcc: {
    source: 'Ávila, Oliveira e Behlau, 2010. Ficha reproduzida em anexo de TCC da PUC Goiás.',
    url: 'https://repositorio.pucgoias.edu.br/jspui/bitstream/123456789/7776/1/TCC%20SENA%20REZENDE%20RAMOS%20RAG.pdf',
    items: [
      'Tenho dificuldades durante as apresentações por causa de alterações de meu rendimento vocal',
      'Tenho levado mais tempo para aquecer a minha voz',
      'Minha voz fica cansada ou alterada durante as apresentações',
      'Tenho que mudar aspectos da minha técnica vocal, porque o problema de voz prejudica a minha emissão',
      'Meu problema vocal me obriga a modificar músicas ou limitar meu repertório',
      'Por causa do meu problema de voz sou forçado a limitar meu tempo habitual de estudo/ensaio',
      'Sou obrigado a fazer períodos de descanso vocal mais longos entre as apresentações ou produções',
      'Preciso evitar dinâmicas de volume em “pianíssimo”',
      'Preciso tomar remédios continuamente para mascarar meu problema de voz',
      'Meu problema vocal me obriga a limitar o uso social da voz',
      'Minha ansiedade antes das apresentações está maior que a habitual',
      'As pessoas com as quais convivo não compreendem minha queixa de voz',
      'As pessoas com as quais convivo têm criticado a minha voz',
      'Meu problema de voz me deixa nervoso ou menos sociável',
      'Fico preocupado quando me pedem para repetir um vocalise ou uma frase musical',
      'Sinto que minha carreira está em risco por causa do meu problema de voz',
      'Colegas, diretores e críticos já notaram minhas dificuldades vocais',
      'Sou obrigado a cancelar alguns compromissos profissionais por causa da voz',
      'Evito agendar futuros compromissos profissionais',
      'Evito conversar com as pessoas',
      'Tenho dificuldades com o controle respiratório por causa do meu problema de voz',
      'Meu rendimento vocal varia durante o dia',
      'Acho que minha voz cantada está rouca ou ruidosa',
      'Tenho dificuldades em sustentar as notas (quebra de nota)',
      'Minha extensão vocal reduziu ou mudou',
      'Tenho dificuldades para equilibrar a ressonância ou os registros vocais',
      'Cantar tem sido difícil ou cansativo e tenho que forçar a voz para produzir os sons',
      'Minha qualidade vocal piora durante as apresentações',
      'Após as apresentações, minha voz fica cansada ou alterada',
      'Meu rendimento vocal piora em alguns momentos do dia',
    ],
  },
};

/** Rótulos de cada ponto da escala de resposta, na ordem do valor mínimo ao máximo. */
const FREQ = ['Nunca', 'Quase nunca', 'Às vezes', 'Quase sempre', 'Sempre'];
export const SCALE_LABELS: Record<string, string[]> = {
  idv: FREQ, idv10: FREQ, idcm: FREQ, idcc: FREQ,
  esv: ['Nunca', 'Raramente', 'Às vezes', 'Quase sempre', 'Sempre'],
  qvv: ['Não é um problema', 'É um problema pequeno', 'É um problema moderado/médio', 'É um grande problema', 'É um problema muito grande'],
};

export function itemTexts(id: string, settings?: Settings): string[] | undefined {
  const own = settings?.instrumentItems?.[id];
  if (own?.length) return own;
  return ITEM_TEXTS[id]?.items;
}

export interface LinkQuestion { text: string; part?: string }
/** Fotografia do questionário enviada ao paciente: guarda exatamente o que ele leu. */
export interface LinkForm {
  id: string; title: string; min: number; max: number;
  labels?: string[]; low?: string; high?: string; hint?: string;
  questions: LinkQuestion[];
}

const ends = (m: ProtocolMeta) => {
  const r = /^\d+ \(([^)]+)\) a \d+ \(([^)]+)\)/.exec(m.responseScale ?? '');
  return r ? { low: r[1], high: r[2] } : {};
};

/** Monta o questionário do paciente. Retorna null quando faltam os enunciados. */
export function buildLinkForm(id: string, settings?: Settings): LinkForm | null {
  const m = PROTOCOL_BY_ID[id];
  if (!m) return null;
  if (m.scoring === 'edtv') {
    return {
      id, title: m.name.replace(/ \(.*\)$/, ''), min: 0, max: 6, low: 'nunca / nenhuma', high: 'sempre / severa',
      questions: [
        ...EDTV_ITEMS.map((t) => ({ text: t, part: 'Com que frequência você sente na garganta:' })),
        ...EDTV_ITEMS.map((t) => ({ text: t, part: 'Com que intensidade você sente na garganta:' })),
      ],
    };
  }
  const items = itemTexts(id, settings);
  if (!items || !m.itemCount || items.length !== m.itemCount) return null;
  const min = m.itemMin ?? 0, max = m.itemMax ?? 4;
  const labels = SCALE_LABELS[id];
  return { id, title: m.name.replace(/ \(.*\)$/, ''), min, max, labels: labels?.length === max - min + 1 ? labels : undefined, ...ends(m), questions: items.map((text) => ({ text })) };
}
