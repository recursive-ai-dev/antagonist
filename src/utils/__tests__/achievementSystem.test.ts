import { describe, it, expect, beforeEach, vi } from 'vitest';
import { AchievementSystem } from '../achievementSystem';
import { getAchievements } from '../saveSystem';
import { createInitialState } from '../../reducers/gameReducer';

describe('Achievement System', () => {
  beforeEach(() => {
    // Clear achievement state before each test
    localStorage.clear();
  });

  it('initializes trackers from achievements', () => {
    const system = new AchievementSystem();
    expect(system.getTotalCount()).toBeGreaterThan(0);
    expect(system.getUnlockedCount()).toBe(0);
  });

  it('unlocks an achievement once and invokes the callback once', () => {
    const system = new AchievementSystem();
    const onUnlock = vi.fn();
    system.setOnUnlock(onUnlock);

    const state = { ...createInitialState(), awareness: 10 };
    system.checkAllAchievements(state);
    system.checkAllAchievements(state);

    expect(onUnlock).toHaveBeenCalledTimes(1);
    expect(onUnlock.mock.calls[0][0].id).toBe('awakening');
  });

  it('persists unlocked achievements across instances', () => {
    const first = new AchievementSystem();
    first.setOnUnlock(vi.fn());
    first.checkAllAchievements({ ...createInitialState(), awareness: 10 });

    const persisted = getAchievements().find(a => a.id === 'awakening');
    expect(persisted?.unlocked).toBe(true);

    const second = new AchievementSystem();
    const onUnlock = vi.fn();
    second.setOnUnlock(onUnlock);
    second.checkAllAchievements({ ...createInitialState(), awareness: 10 });
    expect(onUnlock).not.toHaveBeenCalled();
  });
});
