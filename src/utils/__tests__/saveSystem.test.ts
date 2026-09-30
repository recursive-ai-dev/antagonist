import { describe, it, expect, beforeEach, vi } from 'vitest';
import { createInitialState } from '../../reducers/gameReducer';
import { DEFAULT_SETTINGS } from '../../types/game';

const loadSaveSystem = async () => {
  const module = await import('../saveSystem');
  return module;
};

describe('Save System', () => {
  beforeEach(() => {
    // Mock localStorage
    vi.resetModules();
    localStorage.clear();
  });

  it('saves and loads game state with inventory and flags', async () => {
    const { saveGame, loadGame, hasSave } = await loadSaveSystem();

    // Create a mock game state
    const state = createInitialState();
    state.currentRoom = 'deep-tunnels-entrance';
    state.inventory = ['crystal-fragment'];
    state.flags = { 'met-the-archivist': true };
    state.settings = DEFAULT_SETTINGS;

    const saved = await saveGame(state, DEFAULT_SETTINGS);
    expect(saved).toBe(true);
    expect(hasSave()).toBe(true);

    const loaded = await loadGame();
    expect(loaded).not.toBeNull();
    expect(loaded?.gameState.currentRoom).toBe('deep-tunnels-entrance');
    expect(loaded?.gameState.inventory).toContain('crystal-fragment');
    expect(loaded?.gameState.flags?.['met-the-archivist']).toBe(true);
    expect(loaded?.settings.highContrast).toBe(DEFAULT_SETTINGS.highContrast);
    expect(loaded?.settings.fontSize).toBe(DEFAULT_SETTINGS.fontSize);
  });

  it('rejects tampered save data', async () => {
    const { saveGame, loadGame } = await loadSaveSystem();

    const state = createInitialState();
    await saveGame(state, DEFAULT_SETTINGS);

    const raw = localStorage.getItem('ant-sim-save-v2');
    expect(raw).not.toBeNull();
    const tampered = JSON.parse(raw!);
    tampered.gameState.awareness = 999;
    localStorage.setItem('ant-sim-save-v2', JSON.stringify(tampered));

    const loaded = await loadGame();
    expect(loaded).toBeNull();
  });

  it('returns null when exporting without a save', async () => {
    // Should return null if no save exists
    const { exportSave } = await loadSaveSystem();
    expect(exportSave()).toBeNull();
  });

  it('exports saved data reflecting the saved state', async () => {
    const { saveGame, exportSave } = await loadSaveSystem();

    const state = createInitialState();
    state.currentRoom = 'fungus-gardens-entrance';
    await saveGame(state, DEFAULT_SETTINGS);

    const exported = exportSave();
    expect(exported).not.toBeNull();

    const parsed = JSON.parse(exported!);
    expect(parsed.saveData).toBeDefined();
    const innerSave = JSON.parse(parsed.saveData);
    expect(innerSave.gameState.currentRoom).toBe('fungus-gardens-entrance');
  });

  it('hasSave returns false instead of throwing when storage is unavailable', async () => {
    const { hasSave } = await loadSaveSystem();
    const getItem = vi
      .spyOn(Storage.prototype, 'getItem')
      .mockImplementation(() => {
        throw new DOMException('Access denied', 'SecurityError');
      });

    expect(hasSave()).toBe(false);
    getItem.mockRestore();
  });

  it('caps saved output history at 100 lines and command history at 50', async () => {
    const { saveGame, loadGame } = await loadSaveSystem();

    const state = createInitialState();
    state.outputHistory = Array.from({ length: 150 }, (_, i) => ({
      id: `line-${i}`,
      text: `Line ${i}`,
      type: 'narrative' as const,
      timestamp: i,
    }));
    state.commandHistory = Array.from({ length: 80 }, (_, i) => `command-${i}`);

    const saved = await saveGame(state, DEFAULT_SETTINGS);
    expect(saved).toBe(true);

    const loaded = await loadGame();
    expect(loaded).not.toBeNull();
    expect(loaded?.gameState.outputHistory).toHaveLength(100);
    expect(loaded?.gameState.commandHistory).toHaveLength(50);
    expect(loaded?.gameState.commandHistory?.[0]).toBe('command-30');
  });

  it('rejects a save with an unknown room id', async () => {
    const { saveGame, loadGame } = await loadSaveSystem();

    const state = createInitialState();
    await saveGame(state, DEFAULT_SETTINGS);

    const raw = localStorage.getItem('ant-sim-save-v2');
    const parsed = JSON.parse(raw!);
    parsed.gameState.currentRoom = 'nonexistent-room';
    localStorage.setItem('ant-sim-save-v2', JSON.stringify(parsed));

    expect(await loadGame()).toBeNull();
  });

  it('rejects missing, array, and malformed gameState/settings payloads', async () => {
    const { saveGame, loadGame } = await loadSaveSystem();

    const state = createInitialState();
    await saveGame(state, DEFAULT_SETTINGS);
    const validSave = localStorage.getItem('ant-sim-save-v2')!;
    const validSettings = localStorage.getItem('ant-sim-settings-v2')!;

    for (const mutated of [
      (parsed: Record<string, unknown>) => {
        delete parsed.gameState;
      },
      (parsed: Record<string, unknown>) => {
        parsed.gameState = [1, 2, 3];
      },
      (parsed: Record<string, unknown>) => {
        parsed.gameState = 'not-an-object';
      },
    ]) {
      const parsed = JSON.parse(validSave);
      mutated(parsed);
      localStorage.setItem('ant-sim-save-v2', JSON.stringify(parsed));
      localStorage.setItem('ant-sim-settings-v2', validSettings);
      expect(await loadGame()).toBeNull();
    }

    localStorage.setItem('ant-sim-save-v2', validSave);
    for (const badSettings of ['null', '[]', '"just a string"']) {
      localStorage.setItem('ant-sim-settings-v2', badSettings);
      expect(await loadGame()).toBeNull();
    }
    localStorage.setItem('ant-sim-settings-v2', validSettings);
    expect(await loadGame()).not.toBeNull();
  });
});
