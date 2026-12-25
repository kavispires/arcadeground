import type { Localized } from '../i18n';

const en = {
  settings: {
    title: 'Settings',
    audio: 'Audio',
    mute: 'Mute sound (M)',
    music: 'Music',
    effects: 'Effects',
    volume: (channel: string) => `${channel} volume`,
    done: 'Done',
  },
  pause: {
    title: 'Paused',
    resume: 'Resume',
    restart: 'Restart',
    quit: 'Quit',
  },
};

export const kitText: Localized<typeof en> = {
  en,
  pt: {
    settings: {
      // "Configurações" overflows the menu buttons.
      title: 'Opções',
      audio: 'Áudio',
      mute: 'Silenciar (M)',
      music: 'Música',
      effects: 'Efeitos',
      volume: (channel) => `Volume: ${channel.toLowerCase()}`,
      done: 'Pronto',
    },
    pause: {
      title: 'Pausado',
      resume: 'Continuar',
      restart: 'Recomeçar',
      quit: 'Sair',
    },
  },
};
