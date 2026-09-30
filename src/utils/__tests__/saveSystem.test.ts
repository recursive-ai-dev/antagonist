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
});
