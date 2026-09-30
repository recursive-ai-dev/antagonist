import { describe, it, expect, vi, beforeEach } from 'vitest';
import { DEFAULT_SETTINGS } from '../../types/game';
import { liminalSoundscape } from '../liminalSoundscape';

vi.mock('../liminalSoundscape', () => ({
  liminalSoundscape: {
    initialize: vi.fn(async () => {}),
    setVolume: vi.fn(),
    resume: vi.fn(),
    stop: vi.fn(),
    begin: vi.fn(),
    update: vi.fn(),
  },
}));

vi.mock('../elevenLabsAudio', () => ({
  elevenLabsAudio: {
    initialize: vi.fn(async () => true),
    narrate: vi.fn(async () => null),
    queenDialogue: vi.fn(async () => null),
    collectiveVoice: vi.fn(async () => null),
    glitchVoice: vi.fn(async () => null),
    playEnding: vi.fn(async () => null),
    clearCache: vi.fn(),
    getCacheSize: vi.fn(() => 0),
  },
}));

const createdContexts: FakeAudioContext[] = [];

class FakeAudioContext {
  state: AudioContextState = 'suspended';
  currentTime = 0;
  destination = {};
  resume = vi.fn(async () => {
    this.state = 'running';
  });
  close = vi.fn(async () => {
    this.state = 'closed';
  });
  createGain() {
    return {
      connect: vi.fn(),
      disconnect: vi.fn(),
      gain: { value: 0, setTargetAtTime: vi.fn() },
    };
  }
  createBufferSource() {
    return { connect: vi.fn(), start: vi.fn(), stop: vi.fn() };
  }
  constructor() {
    createdContexts.push(this);
  }
}

const loadAudioEngine = async () => {
  const module = await import('../audio');
  return module.audioEngine;
};

describe('AudioEngine', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    createdContexts.length = 0;
    (window as unknown as Record<string, unknown>).AudioContext = FakeAudioContext;
  });

  it('applies the effective music volume to the liminal master gain on init', async () => {
    const engine = await loadAudioEngine();
    await engine.initialize(DEFAULT_SETTINGS);

    expect(liminalSoundscape.initialize).toHaveBeenCalled();
    expect(liminalSoundscape.setVolume).toHaveBeenCalledWith(
      DEFAULT_SETTINGS.masterVolume * DEFAULT_SETTINGS.musicVolume
    );
  });

  it('resume() resumes both the engine context and the liminal context', async () => {
    const engine = await loadAudioEngine();
    await engine.initialize(DEFAULT_SETTINGS);

    engine.resume();

    expect(createdContexts[0].resume).toHaveBeenCalled();
    expect(liminalSoundscape.resume).toHaveBeenCalled();
  });

  it('mute silences the liminal master gain and unmute restores the volume product', async () => {
    const engine = await loadAudioEngine();
    await engine.initialize(DEFAULT_SETTINGS);

    engine.toggleMute();
    expect(vi.mocked(liminalSoundscape.setVolume).mock.calls.at(-1)?.[0]).toBe(0);

    engine.toggleMute();
    expect(vi.mocked(liminalSoundscape.setVolume).mock.calls.at(-1)?.[0]).toBe(
      DEFAULT_SETTINGS.masterVolume * DEFAULT_SETTINGS.musicVolume
    );
  });

  it('updateSettings keeps the liminal gain in sync, including zero music volume', async () => {
    const engine = await loadAudioEngine();
    await engine.initialize(DEFAULT_SETTINGS);

    engine.updateSettings({ ...DEFAULT_SETTINGS, musicVolume: 0 });
    expect(vi.mocked(liminalSoundscape.setVolume).mock.calls.at(-1)?.[0]).toBe(0);

    engine.updateSettings({ ...DEFAULT_SETTINGS, masterVolume: 0.5, musicVolume: 0.4 });
    expect(vi.mocked(liminalSoundscape.setVolume).mock.calls.at(-1)?.[0]).toBeCloseTo(0.2);
  });

  it('closes the temporary decode context after pre-generation', async () => {
    const real = await vi.importActual<typeof import('../elevenLabsAudio')>(
      '../elevenLabsAudio'
    );
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: false }))
    );

    await real.elevenLabsAudio.initialize();

    expect(createdContexts).toHaveLength(1);
    expect(createdContexts[0].close).toHaveBeenCalled();
    expect(createdContexts[0].state).toBe('closed');
  });
});
