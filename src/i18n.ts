import type { Localized } from '@shared/i18n';

const en = {
  intro:
    'Solo remakes of arcade and action games, rebuilt with Copilot just for fun. Pick a game and chase a high score.',
  games: 'Games',
  inspiredBy: (title: string) => `Inspired by ${title}`,
  tags: 'Tags',
  play: 'Play',
  install: {
    button: 'Install app',
    iosTitle: 'Install on your iPhone or iPad',
    iosShare: 'In Safari, tap the Share button.',
    iosAdd: 'Choose “Add to Home Screen”.',
    close: 'Close',
  },
  version: (version: string) => `Version ${version}`,
  forceRefresh: 'Force refresh',
  disclaimer:
    'Fan-made recreations for personal play. All original games belong to their designers and publishers.',
};

export const hubText: Localized<typeof en> = {
  en,
  pt: {
    intro:
      'Remakes solo de jogos de fliperama e ação, recriados com o Copilot só por diversão. Escolha um jogo e corra atrás do recorde.',
    games: 'Jogos',
    inspiredBy: (title) => `Inspirado em ${title}`,
    tags: 'Etiquetas',
    play: 'Jogar',
    install: {
      button: 'Instalar app',
      iosTitle: 'Instale no seu iPhone ou iPad',
      iosShare: 'No Safari, toque no botão Compartilhar.',
      iosAdd: 'Escolha “Adicionar à Tela de Início”.',
      close: 'Fechar',
    },
    version: (version) => `Versão ${version}`,
    forceRefresh: 'Forçar atualização',
    disclaimer:
      'Recriações feitas por fã para jogar em casa. Todos os jogos originais pertencem aos seus criadores e editoras.',
  },
};
