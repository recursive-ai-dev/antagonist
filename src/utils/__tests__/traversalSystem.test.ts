import { describe, it, expect } from 'vitest';
import {
  TRAVERSAL_MODES,
  MOMENTUM_CONFIG,
  decayMomentumOnAction,
  updateMomentum,
  checkStanceBonus,
  calculateTraversalEffects,
} from '../traversalSystem';

describe('Traversal System', () => {
  it('exports traversal modes with proper stats', () => {
    expect(TRAVERSAL_MODES.walk).toBeDefined();
    expect(TRAVERSAL_MODES.crawl).toBeDefined();
    expect(TRAVERSAL_MODES.burrow).toBeDefined();
    // Verify stat structure
    expect(TRAVERSAL_MODES.walk.speed).toBeGreaterThan(0);
    expect(TRAVERSAL_MODES.crawl.noise).toBeLessThan(TRAVERSAL_MODES.walk.noise);
    expect(TRAVERSAL_MODES.burrow.observation).toBe(0);
  });

  it('has valid momentum configuration', () => {
    expect(MOMENTUM_CONFIG.MAX_MOMENTUM).toBeGreaterThan(0);
    expect(MOMENTUM_CONFIG.MOMENTUM_GAIN_PER_MOVE).toBeGreaterThan(0);
    expect(MOMENTUM_CONFIG.STANCE_THRESHOLD).toBeLessThan(MOMENTUM_CONFIG.MAX_MOMENTUM);
  });

  it('decays momentum on non-movement actions', () => {
    expect(decayMomentumOnAction(50)).toBe(35);
  });

  it('crossing the stance threshold returns new momentum and activates a stance bonus', () => {
    const result = updateMomentum('walk', 'walk', 45, 0, { walk: 0, crawl: 0, burrow: 0 });
    expect(result.momentum).toBe(60);
    expect(result.streak).toBe(1);
    expect(result.bonusActivated).toBe(true);
    expect(result.stanceBonus).toBeDefined();
    expect(result.stanceBonus?.type).toBe('speed');
    expect(result.masteryGained).toBeGreaterThan(0);
  });

  it('produces finite traversal effects and ignores expired stance bonuses', () => {
    const expired = {
      type: 'speed' as const,
      multiplier: 1.5,
      expiresAt: Date.now() - 1,
    };
    const active = checkStanceBonus(expired, Date.now()); // Max momentum
    expect(active).toBeNull();

    const effects = calculateTraversalEffects('walk', 50, 60, active);
    expect(Number.isFinite(effects.awarenessMultiplier)).toBe(true);
    expect(Number.isFinite(effects.sentienceMultiplier)).toBe(true);
    expect(Number.isFinite(effects.encounterChance)).toBe(true);
    expect(effects.stanceActive).toBe(false);
  });
});
