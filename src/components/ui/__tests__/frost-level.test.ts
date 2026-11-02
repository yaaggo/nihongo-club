import { describe, it, expect } from 'vitest';
import { frostLevelFor } from '../AppBackground';

describe('frostLevelFor', () => {
  it('keeps the scenery light on scenic screens', () => {
    expect(frostLevelFor('/dashboard')).toBe('light');
    expect(frostLevelFor('/stage/hiragana')).toBe('light');
    expect(frostLevelFor('/stage/hiragana/module/hiragana-vogais')).toBe('light');
  });

  it('uses medium for navigation and reading screens', () => {
    expect(frostLevelFor('/login')).toBe('medium');
    expect(frostLevelFor('/leaderboard')).toBe('medium');
    expect(frostLevelFor('/profile')).toBe('medium');
    expect(frostLevelFor('/stage/hiragana/learn/hiragana-vogais')).toBe('medium');
  });

  it('uses heavy for focus activities', () => {
    expect(frostLevelFor('/stage/hiragana/exercise/ex-hiragana-vowels-mixed')).toBe('heavy');
    expect(frostLevelFor('/stage/hiragana/challenge/challenge-hiragana')).toBe('heavy');
    expect(frostLevelFor('/stage/hiragana/module/hiragana-vogais/write')).toBe('heavy');
  });
});
