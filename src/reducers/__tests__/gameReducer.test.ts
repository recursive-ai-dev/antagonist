import { describe, it, expect } from 'vitest';
import {
  applyMutations,
  createInitialState,
  gameReducer,
  hashStateSync,
  stripMetadata,
  validateState,
} from '../gameReducer';
import { validateSaveSchema } from '../../utils/security';
import { StateMutation } from '../../types/game';

describe('gameReducer', () => {
  it('applies FLAG_SET, BUILD_ACTION, and NPC_STATE_UPDATE payloads in one transition', () => {
    const initial = createInitialState();
    const mutations: StateMutation[] = [
      { type: 'FLAG_SET', flag: 'test_flag', value: true },
      {
        type: 'BUILD_ACTION',
        actionType: 'move',
        roomId: 'main-tunnel',
        awarenessDelta: 2,
        sentienceDelta: 1,
      },
      { type: 'NPC_STATE_UPDATE', npcId: 'npc-1', state: { trust: 5 } },
    ];

    const applied = applyMutations(initial, mutations, { _gameId: 'test', _lastTick: 1 });
    expect(applied.failedMutations).toHaveLength(0);
    expect(applied.appliedMutations).toBe(3);

    const result = gameReducer(initial, {
      type: 'STATE_TRANSITION',
      payload: { mutations, gameId: 'test' },
    });

    expect(result.flags['test_flag']).toBe(true);
    expect(result.actionHistory).toHaveLength(1);
    expect(result.actionHistory[0].type).toBe('move');
    expect(result.actionHistory[0].roomId).toBe('main-tunnel');
    expect(result.actionHistory[0].awarenessDelta).toBe(2);
    expect(result.npcStates['npc-1']).toEqual({ trust: 5 });
    expect(validateState(result).valid).toBe(true);
  });

  it('LOAD_COMPLETE merges partial saves over fresh defaults without leaking the running state', () => {
    const running = createInitialState();
    running.inventory = ['stale-item'];
    running.flags = { 'old-flag': true };
    running.settings = { ...running.settings, masterVolume: 0.1 };
    running.commandHistory = ['old-command'];

    const result = gameReducer(running, {
      type: 'LOAD_COMPLETE',
      payload: {
        gameState: {
          currentRoom: 'queens-antechamber',
          stats: { ...createInitialState().stats, commandsEntered: 5 },
        },
      },
    });

    expect(result.currentRoom).toBe('queens-antechamber');
    expect(result.inventory).toEqual([]);
    expect(result.flags).toEqual({});
    expect(result.settings.masterVolume).toBe(createInitialState().settings.masterVolume);
    expect(result.commandHistory).toEqual([]);
    expect(result.stats.commandsEntered).toBe(5);
    expect(result.stats.roomsDiscovered).toBe(0);
  });

  it('LOAD_COMPLETE recalculates a valid hash over the merged state', () => {
    const result = gameReducer(createInitialState(), {
      type: 'LOAD_COMPLETE',
      payload: { gameState: { awareness: 42 } },
    });

    expect(result.awareness).toBe(42);
    expect(result._stateHash).toBe(hashStateSync(stripMetadata(result)));
    expect(validateState(result).valid).toBe(true);
  });

  it('save schema accepts ordinary objects and rejects own dangerous keys', () => {
    const ordinary = validateSaveSchema({
      version: '2.0',
      timestamp: Date.now(),
      gameState: { awareness: 10, colonySentience: 20 },
    });
    expect(ordinary.valid).toBe(true);

    const polluted = JSON.parse(
      '{"version":"2.0","timestamp":1,"__proto__":{"polluted":true},"gameState":{"awareness":10}}'
    );
    const pollutedResult = validateSaveSchema(polluted);
    expect(pollutedResult.valid).toBe(false);
    expect(pollutedResult.errors.some((e) => e.includes('__proto__'))).toBe(true);

    const ownConstructor = validateSaveSchema(
      JSON.parse('{"version":"2.0","timestamp":1,"constructor":{"name":"x"}}')
    );
    expect(ownConstructor.valid).toBe(false);
  });
});
