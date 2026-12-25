import { watchControlInput } from '@shared/controls';
import { DOG_IMAGE_URLS } from '@shared/dogs';
import { applyDocumentLanguage } from '@shared/i18n';
import { GamePreloader } from '@shared/ui/GamePreloader';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { SPRITE_SHEET_URLS } from './renderer/spriteBank';
import './index.css';

/** Every image the game draws, fetched behind the loading screen so no art pops in mid-fight. */
const ASSET_URLS = [
  ...SPRITE_SHEET_URLS,
  ...DOG_IMAGE_URLS,
  `${import.meta.env.BASE_URL}boss-battles/poster.jpg`,
];

applyDocumentLanguage();
watchControlInput();
const root = document.getElementById('root');
if (!root) throw new Error('Application root is missing.');
createRoot(root).render(
  <StrictMode>
    <GamePreloader title="Boss Battles" urls={ASSET_URLS}>
      <App />
    </GamePreloader>
  </StrictMode>,
);
