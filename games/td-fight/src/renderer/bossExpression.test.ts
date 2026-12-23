import { describe, expect, it } from 'vitest';
import { createBoss } from '../engine/boss';
import { bossExpression } from './bossExpression';

describe('bossExpression', () => {
  it('picks the face from what Yvolanda is doing', () => {
    const boss = createBoss();
    expect(bossExpression(boss)).toBe('normal');
    boss.action = 'telegraph';
    expect(bossExpression(boss)).toBe('evil');
    boss.action = 'patrol';
    boss.phase = 3;
    expect(bossExpression(boss)).toBe('evil');
    boss.hurtTimer = 5;
    expect(bossExpression(boss)).toBe('hurt');
    boss.hurtTimer = 0;
    boss.action = 'dizzy';
    expect(bossExpression(boss)).toBe('hurt');
    boss.action = 'ko';
    expect(bossExpression(boss)).toBe('defeated');
  });
});
