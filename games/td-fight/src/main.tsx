import { watchControlInput } from '@shared/controls';
import { DOG_IMAGE_URLS } from '@shared/dogs';
import { applyDocumentLanguage } from '@shared/i18n';
import { GamePreloader } from '@shared/ui/GamePreloader';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { SPRITE_ASSET_URLS } from './renderer/spriteLoader';
import './index.css';

/** Every image the game draws, fetched behind the loading screen so no art pops in mid-game. */
const ASSET_URLS = [
  ...SPRITE_ASSET_URLS,
  ...DOG_IMAGE_URLS,
  `${import.meta.env.BASE_URL}td-fight/poster.jpg`,
];

applyDocumentLanguage();
watchControlInput();
const root = document.getElementById('root');
if (!root) throw new Error('Application root is missing.');
createRoot(root).render(
  <StrictMode>
    <GamePreloader title="TD Fight" urls={ASSET_URLS}>
      <App />
    </GamePreloader>
  </StrictMode>,
);
