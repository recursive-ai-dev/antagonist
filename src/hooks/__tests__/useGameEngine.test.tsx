import { describe, it, expect, vi, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useGameEngine } from '../useGameEngine';
import { checkForEncounter, REGION_ENCOUNTERS } from '../../utils/traversalSystem';

vi.mock('../../utils/traversalSystem', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../utils/traversalSystem')>();
  return {
    ...actual,
    checkForEncounter: vi.fn(actual.checkForEncounter),
  };
});

const grantAwareness = (result: { current: ReturnType<typeof useGameEngine> }, amount: number) => {
  act(() => {
    result.current.dispatch({
      type: 'STATE_TRANSITION',
      payload: {
        mutations: [{ type: 'AWARENESS_CHANGE', amount }],
        gameId: 'test',
      },
    });
  });
};

describe('useGameEngine', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('changes traversal mode through processCommand', () => {
    const { result } = renderHook(() => useGameEngine());

    expect(result.current.gameState.traversalMode).toBe('walk');

    act(() => {
      result.current.processCommand('mode crawl');
    });

    expect(result.current.gameState.traversalMode).toBe('crawl');
  });

  it('stabilize deducts 5 awareness and suppression expires after 60 seconds', () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useGameEngine());

    grantAwareness(result, 10);

    act(() => {
      result.current.processCommand('stabilize');
    });

    expect(result.current.gameState.awareness).toBe(5);
    expect(result.current.gameState.glitchSuppressed).toBe(true);

    act(() => {
      vi.advanceTimersByTime(59000);
    });
    expect(result.current.gameState.glitchSuppressed).toBe(true);

    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(result.current.gameState.glitchSuppressed).toBe(false);
  });

  it('encountered movement sets pending encounter and a valid numeric choice clears it', () => {
    vi.mocked(checkForEncounter).mockReturnValue(REGION_ENCOUNTERS['default'][0]);
    const { result } = renderHook(() => useGameEngine());

    act(() => {
      result.current.processCommand('north');
    });

    expect(result.current.gameState.pendingEncounter).not.toBeNull();
    expect(result.current.gameState.pendingEncounter?.id).toBe('uneven-ground');
    expect(result.current.gameState.pendingEncounterRoom).toBe('queens-antechamber');

    act(() => {
      result.current.processCommand('1');
    });

    expect(result.current.gameState.pendingEncounter).toBeNull();
    expect(result.current.gameState.pendingEncounterRoom).toBeUndefined();
  });

  it('out-of-bounds encounter choice retains pending encounter', () => {
    vi.mocked(checkForEncounter).mockReturnValue(REGION_ENCOUNTERS['default'][0]);
    const { result } = renderHook(() => useGameEngine());

    act(() => {
      result.current.processCommand('north');
    });
    expect(result.current.gameState.pendingEncounter).not.toBeNull();

    act(() => {
      result.current.processCommand('9');
    });

    expect(result.current.gameState.pendingEncounter).not.toBeNull();
    expect(result.current.gameState.pendingEncounter?.id).toBe('uneven-ground');
  });

  it('movement without an encounter produces finite stats and gains', () => {
    vi.mocked(checkForEncounter).mockReturnValue(null);
    const { result } = renderHook(() => useGameEngine());

    act(() => {
      result.current.processCommand('north');
    });

    const state = result.current.gameState;
    expect(state.currentRoom).toBe('queens-antechamber');
    expect(state.pendingEncounter).toBeNull();
    expect(Number.isFinite(state.stats.roomsDiscovered)).toBe(true);
    expect(Number.isFinite(state.awareness)).toBe(true);
    expect(Number.isFinite(state.colonySentience)).toBe(true);
    expect(Number.isFinite(state.traversalMomentum)).toBe(true);
  });
});
