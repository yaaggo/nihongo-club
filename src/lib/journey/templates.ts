import { JourneyStep } from './steps';

export interface ModuleTemplate {
  key: string;
  title: string;
  description: string;
  badge: string;
  steps: JourneyStep[];
}

export const MODULE_TEMPLATES: Record<string, ModuleTemplate> = {
  standard: {
    key: 'standard',
    title: 'Template Padrão (6 Etapas)',
    description: 'A jornada pedagógica completa recomendada: aprenda, treine reconhecimento, pratique caligrafia, relacione romaji, aprenda vocabulário e vença o desafio final.',
    badge: 'Recomendado',
    steps: [
      { key: 'learn', number: 1, title: 'Aprender os caracteres', description: 'Conheça os caracteres e o que cada um representa.' },
      { key: 'questions', number: 2, title: 'Perguntas e respostas', description: 'Teste o que aprendeu com os caracteres.', exerciseId: 'ex-hiragana-vowels-char-to-romaji' },
      { key: 'writing', number: 3, title: 'Escrita dos caracteres', description: 'Pratique o traçado de cada caractere no canvas com pincel de tinta japonesa.' },
      { key: 'romaji', number: 4, title: 'Romaji para caractere', description: 'Exercício inverso com teclado virtual: leia o romaji e escolha o caractere.', exerciseId: 'ex-hiragana-vowels-romaji-to-char' },
      { key: 'words', number: 5, title: 'Palavras com vogais', description: 'Aplique tudo em palavras e vocabulário formado com os caracteres aprendidos.', exerciseId: 'ex-hiragana-vowels-words' },
      { key: 'summit', number: 6, title: 'Desafio final', description: 'Teste de fogo do módulo antes do topo do Monte Fuji.', exerciseId: 'ex-hiragana-vowels-mixed' },
    ],
  },

  express: {
    key: 'express',
    title: 'Template Express (4 Etapas)',
    description: 'Fluxo direto e ágil para revisões rápidas: aprendizado inicial, reconhecimento, caligrafia e desafio final.',
    badge: 'Rápido',
    steps: [
      { key: 'learn', number: 1, title: 'Aprender os caracteres', description: 'Apresentação dos caracteres e áudio de pronúncia.' },
      { key: 'questions', number: 2, title: 'Perguntas e respostas', description: 'Reconhecimento rápido de caracteres.', exerciseId: 'ex-hiragana-vowels-char-to-romaji' },
      { key: 'writing', number: 3, title: 'Escrita dos caracteres', description: 'Prática de traçado e proporção.' },
      { key: 'summit', number: 4, title: 'Desafio final', description: 'Teste de fixação rápida.', exerciseId: 'ex-hiragana-vowels-mixed' },
    ],
  },

  audio_focus: {
    key: 'audio_focus',
    title: 'Template Fonético / Áudio (4 Etapas)',
    description: 'Focado em acuidade auditiva e treino do ouvido para os sons e fonemas japoneses sem muletas textuais.',
    badge: 'Fonética',
    steps: [
      { key: 'learn', number: 1, title: 'Aprender e Ouvir', description: 'Imersão auditiva com repetição da pronúncia nativa.' },
      { key: 'audio_pure', number: 2, title: 'Áudio Puro ➔ Caractere', description: 'Escute com os olhos fechados e escolha o caractere ouvido.', exerciseId: 'ex-hiragana-vowels-romaji-to-char' },
      { key: 'audio_romaji', number: 3, title: 'Áudio Puro ➔ Romaji', description: 'Diferenciação sutil de fonemas e sons vocálicos.', exerciseId: 'ex-hiragana-vowels-char-to-romaji' },
      { key: 'summit', number: 4, title: 'Desafio Sonoro Final', description: 'Desafio de alta velocidade focado em audição.', exerciseId: 'ex-hiragana-vowels-mixed' },
    ],
  },

  calligraphy_focus: {
    key: 'calligraphy_focus',
    title: 'Template Caligrafia & Vocabulário (5 Etapas)',
    description: 'Ideal para fixação motora da ordem dos traços (shodō) associada diretamente ao significado das palavras.',
    badge: 'Escrita',
    steps: [
      { key: 'learn', number: 1, title: 'Aprender os caracteres', description: 'Apresentação com traçados e mnemônica visual.' },
      { key: 'writing', number: 2, title: 'Escrita e Traçado Guiado', description: 'Treino de caligrafia com detecção de traços.' },
      { key: 'writing_free', number: 3, title: 'Caligrafia Livre', description: 'Desenho de memória sem traçado de apoio.' },
      { key: 'words', number: 4, title: 'Palavras & Significado', description: 'Aplicação prática em vocabulário japonês.', exerciseId: 'ex-hiragana-vowels-words' },
      { key: 'summit', number: 5, title: 'Desafio Final', description: 'Revisão geral de escrita e vocabulário.', exerciseId: 'ex-hiragana-vowels-mixed' },
    ],
  },
};
