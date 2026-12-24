import { watchControlInput } from '@shared/controls';
import { DOG_IMAGE_URLS } from '@shared/dogs';
import { applyDocumentLanguage } from '@shared/i18n';
import { GamePreloader } from '@shared/ui/GamePreloader';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { SPRITE_SHEET_URLS } from './renderer/spriteBank';
import { POSTER_URL } from './ui/Menus';
import './index.css';

/** Every image the game draws, fetched behind the loading screen so no art pops in mid-race. */
const ASSET_URLS = [...SPRITE_SHEET_URLS, ...DOG_IMAGE_URLS, POSTER_URL];

applyDocumentLanguage();
watchControlInput();
const root = document.getElementById('root');
if (!root) throw new Error('Application root is missing.');
createRoot(root).render(
  <StrictMode>
    <GamePreloader title="TD Kart" urls={ASSET_URLS}>
      <App />
    </GamePreloader>
  </StrictMode>,
);
