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
  },
};
