import { describe, it, expect, beforeEach } from 'vitest';
import { MasteryManager, MASTERY_TRACKS, MasteryTrack } from '../masterySystem';
import { createInitialState } from '../../reducers/gameReducer';

describe('Mastery System', () => {
  let manager: MasteryManager;

  beforeEach(() => {
    // Reset if available
    manager = new MasteryManager();
  });

  it('initializes all tracks with zero progress', () => {
    const state = manager.getState();
    expect(state.totalPoints).toBe(0);
    expect(state.rank).toBe('novice');
    for (const trackId of Object.keys(MASTERY_TRACKS)) {
      expect(state.tracks[trackId]).toBeDefined();
      expect(state.tracks[trackId].progress).toBe(0);
      expect(state.tracks[trackId].completed).toBe(false);
    }
  });

  it('updates challenge progress and completes at the target', () => {
    const gameState = createInitialState();
    const challenge = MASTERY_TRACKS['traversal'].challenges[0];

    // Attempt to gain XP (may or may not work depending on implementation)
    const partial = manager.updateProgress('traversal', challenge.id, 1, gameState); // Add 10 XP to a track if available
    expect(partial.completed).toBe(false);

    const done = manager.updateProgress('traversal', challenge.id, challenge.requirement.target, gameState);
    expect(done.completed).toBe(true);

    const track = manager.getState().tracks['traversal'];
    expect(track.challenges.find(c => c.id === challenge.id)?.completed).toBe(true);
  });

  it('does not mutate shared MASTERY_TRACKS definitions', () => {
    const gameState = createInitialState();
    const challenge = MASTERY_TRACKS['traversal'].challenges[0];

    manager.updateProgress('traversal', challenge.id, challenge.requirement.target, gameState);

    expect(challenge.completed).toBe(false);
    expect(challenge.progress).toBe(0);
    expect(MASTERY_TRACKS['traversal'].rewards.every(r => !r.unlocked)).toBe(true);
  });

  it('exports and resets state', () => {
    const gameState = createInitialState();
    const challenge = MASTERY_TRACKS['traversal'].challenges[0];

    manager.updateProgress('traversal', challenge.id, challenge.requirement.target, gameState);
    const exported = manager.export() as { tracks: Record<string, MasteryTrack> };
    expect(exported.tracks).toBeDefined();
    expect(exported.tracks['traversal'].challenges.some(c => c.completed)).toBe(true);

    manager.reset();
    const state = manager.getState();
    expect(state.totalPoints).toBe(0);
    expect(state.rank).toBe('novice');
    expect(state.tracks['traversal'].challenges.every(c => !c.completed)).toBe(true);

    const fresh = new MasteryManager();
    expect(fresh.getState().tracks['traversal'].challenges.every(c => !c.completed)).toBe(true);
  });
});
