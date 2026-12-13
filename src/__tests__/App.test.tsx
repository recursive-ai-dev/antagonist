import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act, waitFor } from '@testing-library/react';
import App from '../App';
import { createInitialState } from '../reducers/gameReducer';
import { DEFAULT_SETTINGS } from '../types/game';
import { saveGame, saveSettings } from '@/utils/saveSystem';

vi.mock('@/utils/audio', () => ({
  audioEngine: {
    initialize: vi.fn(async () => true),
    retryInitialize: vi.fn(async () => true),
    resume: vi.fn(),
    updateSettings: vi.fn(),
    toggleMute: vi.fn(),
    isMuted: vi.fn(() => false),
    playEnding: vi.fn(() => null),
    playTypingSound: vi.fn(),
    testAudio: vi.fn(async () => true),
  },
}));

vi.mock('@/utils/saveSystem', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/utils/saveSystem')>();
  return {
    ...actual,
    saveGame: vi.fn(actual.saveGame),
  };
});

const submitCommand = (command: string) => {
  const input = screen.getByPlaceholderText('Enter command...');
  fireEvent.change(input, { target: { value: command } });
  fireEvent.keyDown(input, { key: 'Enter' });
};

const seedSave = async () => {
  const state = createInitialState();
  state.currentRoom = 'queens-antechamber';
  state.visitedRooms = ['main-tunnel', 'queens-antechamber'];
  state.inventory = ['fungal-memory-spore'];
  state.flags = { 'met-the-guards': true };
  state.settings = DEFAULT_SETTINGS;
  const saved = await saveGame(state, DEFAULT_SETTINGS);
  expect(saved).toBe(true);
};

describe('App integration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    document.documentElement.className = '';
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('Continue restores a non-initial room, inventory, and flags without replaying the intro', async () => {
    await seedSave();
    render(<App />);

    const continueButton = await screen.findByRole('button', { name: 'Continue' });
    await act(async () => {
      fireEvent.click(continueButton);
    });

    await waitFor(() => {
      expect(screen.queryByRole('button', { name: 'Begin Simulation' })).toBeNull();
    });

    expect(screen.getAllByText(/Queen.s Antechamber/i).length).toBeGreaterThan(0);
    expect(screen.queryByText(/You are ant #1,204,847/)).toBeNull();

    act(() => {
      submitCommand('inventory');
    });
    expect(await screen.findByText(/Fungal Memory Spore/)).toBeTruthy();
  });

  it('Load restores saved state after commands have been entered', async () => {
    await seedSave();
    render(<App />);

    const beginButton = await screen.findByRole('button', { name: 'Begin Simulation' });
    await act(async () => {
      fireEvent.click(beginButton);
    });

    act(() => {
      submitCommand('look');
    });
    expect(screen.getAllByText(/Main Tunnel/i).length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('button', { name: 'Menu' }));
    const loadButton = await screen.findByRole('button', { name: /^Load$/i });
    await act(async () => {
      fireEvent.click(loadButton);
    });

    expect((await screen.findAllByText(/Queen.s Antechamber/i)).length).toBeGreaterThan(0);
    await waitFor(() => {
      expect(screen.queryByRole('button', { name: /^Load$/i })).toBeNull();
    });
  });

  it('renders Begin Simulation without crashing when storage access throws', async () => {
    const getItem = vi
      .spyOn(Storage.prototype, 'getItem')
      .mockImplementation(() => {
        throw new DOMException('Access denied', 'SecurityError');
      });

    render(<App />);

    expect(await screen.findByRole('button', { name: 'Begin Simulation' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Continue' })).toBeNull();
    getItem.mockRestore();
  });

  it('a valid-JSON save with an unknown room keeps the start overlay open', async () => {
    await seedSave();
    const raw = localStorage.getItem('ant-sim-save-v2');
    const parsed = JSON.parse(raw!);
    parsed.gameState.currentRoom = 'nonexistent-room';
    localStorage.setItem('ant-sim-save-v2', JSON.stringify(parsed));

    render(<App />);

    const continueButton = await screen.findByRole('button', { name: 'Continue' });
    await act(async () => {
      fireEvent.click(continueButton);
    });

    expect(screen.getByRole('button', { name: 'Begin Simulation' })).toBeTruthy();
    expect(await screen.findByText('Load Failed')).toBeTruthy();
  });

  it('invalid save leaves the start overlay open and shows an error notification', async () => {
    localStorage.setItem('ant-sim-save-v2', '{"corrupted":');
    localStorage.setItem('ant-sim-settings-v2', JSON.stringify(DEFAULT_SETTINGS));
    render(<App />);

    const continueButton = await screen.findByRole('button', { name: 'Continue' });
    await act(async () => {
      fireEvent.click(continueButton);
    });

    expect(screen.getByRole('button', { name: 'Begin Simulation' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Continue' })).toBeTruthy();
    expect(await screen.findByText('Load Failed')).toBeTruthy();
  });

  it('auto-save fires after five minutes despite mid-period commands', async () => {
    vi.useFakeTimers();
    render(<App />);

    const beginButton = screen.getByRole('button', { name: 'Begin Simulation' });
    await act(async () => {
      fireEvent.click(beginButton);
    });

    const saveSystem = await import('@/utils/saveSystem');
    const saveSpy = vi.mocked(saveSystem.saveGame);

    act(() => {
      vi.advanceTimersByTime(120000);
    });
    act(() => {
      submitCommand('look');
    });
    act(() => {
      vi.advanceTimersByTime(120000);
    });
    expect(saveSpy).not.toHaveBeenCalled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(61000);
    });
    expect(saveSpy).toHaveBeenCalled();
  });

  it('changing font size preserves the high-contrast setting', async () => {
    saveSettings({ ...DEFAULT_SETTINGS, highContrast: true });
    render(<App />);

    await waitFor(() => {
      expect(document.documentElement.classList.contains('high-contrast')).toBe(true);
    });

    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    const largeButton = await screen.findByRole('button', { name: 'Large' });
    fireEvent.click(largeButton);
    fireEvent.click(screen.getByRole('button', { name: /Save Settings/ }));

    await waitFor(() => {
      expect(document.documentElement.classList.contains('text-xl')).toBe(true);
    });
    expect(document.documentElement.classList.contains('high-contrast')).toBe(true);
  });
});
