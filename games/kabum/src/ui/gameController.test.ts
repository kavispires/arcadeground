import { KEY_CHEAT_CODE } from '@shared/cheat';
import { describe, expect, it } from 'vitest';
import { testConfig } from '../engine/testkit';
import { GameController } from './gameController';

const type = (controller: GameController, letters: string) => {
  for (const letter of letters) {
    controller.keyDown(`Key${letter}`, false);
    controller.keyUp(`Key${letter}`);
  }
};

describe('SKIP cheat', () => {
  it('wins the Battle match on the spot in debug mode', () => {
    const controller = new GameController(testConfig({ trophiesToWin: 3 }), { cheats: true });
    type(controller, `AB${KEY_CHEAT_CODE}`);
    expect(controller.state.phase).toBe('round_end');
    expect(controller.state.lastRound).toMatchObject({ winnerId: 'p1', guessed: false });
    expect(controller.state.lastRound?.ranking[0]).toBe('p1');
    expect(controller.state.matchWinnerId).toBe('p1');
    // The code's final P wins instead of pausing.
    expect(controller.paused).toBe(false);
  });

  it('puts the player ahead in Coin Rush', () => {
    const controller = new GameController(testConfig({ mode: 'coin_rush' }), { cheats: true });
    controller.state.bombers[1].coins = 7;
    type(controller, KEY_CHEAT_CODE);
    expect(controller.state.matchWinnerId).toBe('p1');
    expect(controller.state.bombers[0].coins).toBeGreaterThan(7);
  });

  it('does nothing outside debug mode or with the wrong order', () => {
    const off = new GameController(testConfig(), { cheats: false });
    type(off, KEY_CHEAT_CODE);
    expect(off.state.matchWinnerId).toBeNull();
    const typo = new GameController(testConfig(), { cheats: true });
    type(typo, 'SKIO');
    expect(typo.state.matchWinnerId).toBeNull();
  });
});
