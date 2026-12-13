import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useGameEngine } from './hooks/useGameEngine';
import { GameSettings, DEFAULT_SETTINGS, EncounterResolution } from './types/game';
import { HiveHeader, HiveFooter } from './components/hive/HiveMindLayout';
import { TerminalOutput } from './components/TerminalOutput';
import { CommandInput, type CommandInputRef } from './components/CommandInput';
import { SettingsModal } from './components/SettingsModal';
import { NotificationToast, NotificationData } from './components/NotificationToast';
import { GameStateDisplay } from './components/GameStateDisplay';
import { MasteryDisplay } from './components/MasteryDisplay';
import { AchievementListModal } from './components/AchievementList';
import { EncounterPreparation, EncounterResolutionDisplay } from './components/EncounterPreparation';
import { Button, Modal } from './components/ui';
import { MycelialBackground, GlitchOverlay } from './components/hive';
import { JournalModal } from './components/JournalModal';
import { HudBar } from './components/HudBar';
import { audioEngine } from '@/utils/audio';
import caveArt from '@/assets/art/cave.png';
import { saveGame, loadGame, saveSettings, loadSettings, deleteSave, hasSave, getStorageQuota, isStorageLow, getSaveSummary, exportSave, getAchievements } from '@/utils/saveSystem';
import { eventBus } from '@/utils/eventBus';
import { achievementSystem } from '@/utils/achievementSystem';
import { cn } from '@/utils/cn';
import { validateCommand, securityAudit } from '@/utils/security';

function App() {
  const { gameState, dispatch, processCommand, showIntro, updateSettings, loadState } = useGameEngine();
  const [hasStarted, setHasStarted] = useState(false);
  const [settings, setSettings] = useState<GameSettings>(DEFAULT_SETTINGS);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isMasteryOpen, setIsMasteryOpen] = useState(false);
  const [isJournalOpen, setIsJournalOpen] = useState(false);
  const [isAchievementsOpen, setIsAchievementsOpen] = useState(false);
  const [showActions, setShowActions] = useState(false);
  const [showStateDetails, setShowStateDetails] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [notification, setNotification] = useState<NotificationData | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [audioInitError, setAudioInitError] = useState<string | null>(null);
  const [isAudioInitializing, setIsAudioInitializing] = useState(false);
  const [encounterResolution, setEncounterResolution] = useState<EncounterResolution | null>(null);
  const commandInputRef = useRef<CommandInputRef>(null);
  const lastTickRef = useRef<number>(Date.now());
  const settingsRef = useRef<GameSettings>(settings);

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  // Load saved settings on mount
  useEffect(() => {
    let cancelled = false;
    const init = async () => {
      const savedSettings = loadSettings();
      if (cancelled) return;
      if (savedSettings) {
        setSettings(savedSettings);
        updateSettings(savedSettings);
      }

      // Initialize audio with event bus and track state
      setIsAudioInitializing(true);
      setAudioInitError(null);
      try {
        await audioEngine.initialize(savedSettings || DEFAULT_SETTINGS, eventBus);
        if (cancelled) return;
        setIsAudioInitializing(false);
        setIsMuted(audioEngine.isMuted());
      } catch (error) {
        if (cancelled) return;
        console.error('[App] Audio initialization failed:', error);
        setIsAudioInitializing(false);
        setAudioInitError('Audio unavailable. The simulation will continue without sound.');
      }
    };
    init();

    return () => {
      cancelled = true;
    };
  }, []);

  // Initialize achievement system with notification callback
  useEffect(() => {
    achievementSystem.setOnUnlock((achievement) => {
      if (settingsRef.current.notifications) {
        setNotification({
          id: `achievement-${achievement.id}`,
          title: achievement.name,
          message: achievement.description,
          severity: 'achievement',
        });
      }
    });

    return () => {
      achievementSystem.setOnUnlock(() => {});
    };
  }, []);

  // Apply font size setting
  useEffect(() => {
    const fontSizeClasses = {
      small: 'text-base',
      medium: 'text-lg',
      large: 'text-xl',
      xlarge: 'text-2xl',
    };

    const root = document.documentElement;
    root.classList.remove(...Object.values(fontSizeClasses));
    root.classList.add(fontSizeClasses[settings.fontSize] || fontSizeClasses.medium);
  }, [settings.fontSize]);

  // Apply high contrast mode
  useEffect(() => {
    if (settings.highContrast) {
      document.documentElement.classList.add('high-contrast');
    } else {
      document.documentElement.classList.remove('high-contrast');
    }
  }, [settings.highContrast]);

  // Toggle body-level state classes that CSS ambience keys off of
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('glitching', gameState.glitchLevel > 0);
    root.classList.toggle('reduced-motion', settings.reducedMotion);
  }, [gameState.glitchLevel, settings.reducedMotion]);

  // Game tick for time tracking
  useEffect(() => {
    if (!hasStarted) return;
    
    const tickInterval = setInterval(() => {
      const now = Date.now();
      const delta = now - lastTickRef.current;
      lastTickRef.current = now;

      dispatch({
        type: 'TICK',
        payload: { delta, timestamp: now },
      });

      // Publish tick event
      eventBus.publish({
        type: 'GAME_TICK',
        delta,
      });
    }, 1000);
    
    return () => clearInterval(tickInterval);
  }, [hasStarted, dispatch]);

  const handleSaveRef = useRef<() => Promise<void>>(async () => {});

  // Auto-save with debouncing
  useEffect(() => {
    if (!settings.autoSave || !hasStarted) return;
    
    const saveInterval = setInterval(() => {
      handleSaveRef.current();
    }, 5 * 60 * 1000); // 5 minutes
    
    return () => clearInterval(saveInterval);
  }, [settings.autoSave, hasStarted]);

  const handleStart = useCallback(() => {
    showIntro();
    setHasStarted(true);
    lastTickRef.current = Date.now();
    audioEngine.resume();
    
    // Publish game start event
    eventBus.publish({
      type: 'GAME_TICK',
      delta: 0,
    });
  }, [showIntro]);

  const handleCommand = useCallback((input: string) => {
    // Validate command for security
    const validation = validateCommand(input);
    if (!validation.valid) {
      securityAudit.log({
        action: 'COMMAND_VALIDATION_FAILED',
        action_result: 'blocked',
        risk_score: 40,
        metadata: { error: validation.error }
      });
      // Process sanitized error through game engine
      processCommand('error');
      return;
    }

    // Use sanitized input
    const sanitizedInput = validation.sanitized;
    processCommand(sanitizedInput);

    // Publish command event for achievement tracking
  }, [processCommand]);

  const handleDirectionalMove = useCallback((direction: string) => {
    processCommand(direction);

    // Publish command event for achievement tracking
  }, [processCommand]);

  const handleSave = useCallback(async () => {
    setIsSaving(true);
    try {
      // Check storage quota before saving
      const quota = getStorageQuota();
      if (isStorageLow()) {
        console.warn('[App] Storage is running low:', `${quota.percentage.toFixed(1)}% used`);
      }

      const success = await saveGame(gameState, settings);
      if (success && settings.notifications) {
        const summary = getSaveSummary();
        setNotification({
          id: 'save-notification',
          title: 'Game Saved',
          message: summary
            ? `Day ${summary.day} • ${summary.awareness}% AWR • ${summary.sentience}% SEN • ${summary.size}`
            : 'Progress saved to browser storage. Data persists across sessions.',
          severity: 'success',
        });
      } else if (!success) {
        // Show detailed error notification
        let errorDescription = 'An unexpected error occurred.';
        if (quota.percentage > 90) {
          errorDescription = `Storage is ${quota.percentage.toFixed(0)}% full. Export your save or clear browser data.`;
        } else if (quota.percentage > 80) {
          errorDescription = 'Storage is running low. Consider exporting your save as backup.';
        } else {
          errorDescription = 'Save failed. Try exporting your save manually or check browser storage permissions.';
        }

        setNotification({
          id: 'save-error-notification',
          title: 'Save Failed',
          message: errorDescription,
          severity: 'error',
        });
      }
    } catch (error) {
      console.error('[App] Save failed:', error);
      if (settings.notifications) {
        const quota = getStorageQuota();
        setNotification({
          id: 'save-error-notification',
          title: 'Save Error',
          message: quota.percentage > 90
            ? `Storage full (${quota.percentage.toFixed(0)}%). Export save or clear browser data.`
            : error instanceof Error ? error.message : 'Unknown error occurred',
          severity: 'error',
        });
      }
    } finally {
      setIsSaving(false);
    }
  }, [gameState, settings]);

  useEffect(() => {
    handleSaveRef.current = handleSave;
  }, [handleSave]);

  const handleLoad = useCallback(async (): Promise<boolean> => {
    const saved = await loadGame();
    if (!saved) {
      if (settingsRef.current.notifications) {
        setNotification({
          id: 'load-error-notification',
          title: 'Load Failed',
          message: 'Could not load save file. The save may be corrupted or from an incompatible version.',
          severity: 'error',
        });
      }
      securityAudit.log({
        action: 'LOAD_FROM_UI',
        action_result: 'failure',
        risk_score: 10,
        metadata: { timestamp: Date.now() }
      });
      return false;
    }

    loadState(saved.gameState);
    setSettings(saved.settings);
    updateSettings(saved.settings);
    audioEngine.updateSettings(saved.settings);

    // Publish load event

    securityAudit.log({
      action: 'LOAD_FROM_UI',
      action_result: 'success',
      risk_score: 0,
      metadata: { timestamp: Date.now() }
    });
    return true;
  }, [loadState, updateSettings]);

  const handleSettingsSave = useCallback((newSettings: GameSettings) => {
    setSettings(newSettings);
    saveSettings(newSettings);
    updateSettings(newSettings);
    audioEngine.updateSettings(newSettings);
  }, [updateSettings]);

  const handleToggleMute = useCallback(() => {
    audioEngine.toggleMute();
    setIsMuted(audioEngine.isMuted());
  }, []);

  const handleAudioRetry = useCallback(async () => {
    setAudioInitError(null);
    setIsAudioInitializing(true);
    try {
      const success = await audioEngine.retryInitialize(settings, eventBus);
      setIsAudioInitializing(false);
      if (success) {
        setIsMuted(audioEngine.isMuted());
      } else {
        setAudioInitError('Audio initialization failed. You can try again or continue without sound.');
      }
    } catch (error) {
      console.error('[App] Audio retry failed:', error);
      setIsAudioInitializing(false);
      setAudioInitError('Audio retry failed. The simulation will continue without sound.');
    }
  }, [settings]);

  const handleExportSave = useCallback(() => {
    try {
      const exported = exportSave();
      if (exported) {
        const blob = new Blob([exported], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `ant-sim-save-${new Date().toISOString().split('T')[0]}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);

        // Show success notification
        if (settings.notifications) {
          setNotification({
            id: 'export-save-notification',
            title: 'Save Exported',
            message: 'Save file downloaded. Store it safely for backup or transfer.',
            severity: 'success',
          });
        }
      } else {
        // No save to export
        if (settings.notifications) {
          setNotification({
            id: 'export-save-error',
            title: 'No Save Found',
            message: 'Save your game first, then export.',
            severity: 'error',
          });
        }
      }
    } catch (error) {
      console.error('[App] Export failed:', error);
      if (settings.notifications) {
        setNotification({
          id: 'export-save-error',
          title: 'Export Failed',
          message: error instanceof Error ? error.message : 'Failed to export save',
          severity: 'error',
        });
      }
    }
  }, [settings]);

  const handleNewGame = useCallback(() => {
    if (confirm('Are you sure you want to start a new game? Your current progress will be lost.')) {
      deleteSave();
      window.location.reload();
    }
  }, []);

  const handleEncounterRiskSelect = useCallback((risk: 'cautious' | 'balanced' | 'aggressive') => {
    // Risk selection is tracked in EncounterPreparation component local state
    console.log('[App] Encounter risk selected:', risk);
  }, []);

  const handleEncounterConfirm = useCallback((risk: 'cautious' | 'balanced' | 'aggressive', choiceIndex: number) => {
    // Trigger encounter resolution through game engine
    // Convert choice index to command string (0 = direct approach)
    const command = choiceIndex.toString();
    console.log('[App] Resolving encounter with risk:', risk, 'choice:', command);
    processCommand(command);
  }, [processCommand]);

  const handleEncounterCancel = useCallback(() => {
    // Cancel encounter and return to normal state
    // For now, just log - the user can type a command to escape or interact differently
    console.log('[App] Encounter cancelled - player must choose or retreat');
  }, []);

  const dismissNotification = useCallback((_id: string) => {
    setNotification(null);
  }, []);

  // Achievement tallies are memoised so the per-second game tick doesn't
  // re-read storage on every render.
  const achievements = useMemo(
    () => getAchievements(),
    // Re-read whenever progress-changing counters move.
    [gameState.achievements.length, gameState.awareness, gameState.colonySentience, isAchievementsOpen]
  );
  const achievementCounts = useMemo(
    () => ({
      unlocked: achievements.filter(a => a.unlocked).length,
      total: achievements.length,
    }),
    [achievements]
  );

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      eventBus.clearHistory();
    };
  }, []);

  return (
    <div
      className={cn(
        'min-h-screen h-screen flex flex-col font-mono overflow-hidden',
        'transition-all duration-300'
      )}
      style={{ background: 'var(--soil-dark)' }}
      onClick={() => audioEngine.resume()}
    >
      {/* Mycelial Background - Living neural network */}
      <MycelialBackground
        awareness={gameState.awareness}
        sentience={gameState.colonySentience}
        glitchLevel={gameState.glitchLevel}
      />

      {/* Glitch Overlay - Reality corruption */}
      <GlitchOverlay
        glitchLevel={gameState.glitchLevel}
        intensity={0.5}
        active={gameState.glitchLevel > 0}
      />

      {/* Underground Vignette Overlay */}
      <div className="pointer-events-none fixed inset-0 z-40 underground-vignette" />

      {/* Noise Overlay */}
      <div
        className="pointer-events-none fixed inset-0 z-50 opacity-[0.015]"
        style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.8' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)'/%3E%3C/svg%3E")`,
        }}
      />

      {/* Main Content */}
      <div className="relative z-10 flex flex-col h-full">
        {/* Hive Header - Consciousness nodes for stats */}
        <HiveHeader
          gameState={gameState}
          onMenuClick={() => setIsJournalOpen(true)}
          onSettingsClick={() => setIsSettingsOpen(true)}
          isMuted={isMuted}
          onToggleMute={handleToggleMute}
          isAudioInitializing={isAudioInitializing}
          audioInitError={audioInitError}
          onAudioRetry={handleAudioRetry}
        />

        {/* Terminal Output - Organic membrane container */}
        <div className="flex-1 min-h-0 pt-24 pb-2">
          <TerminalOutput
            outputHistory={gameState.outputHistory}
            autoScroll={!settings.reducedMotion}
            onQuickCommand={handleCommand}
            commandInputRef={commandInputRef}
          />
        </div>

        {/* Game State Display - Visibility Layer */}
        {hasStarted && (
          <div className="pt-1">
            <GameStateDisplay gameState={gameState} collapsed={!showStateDetails} onToggle={() => setShowStateDetails(v => !v)} />
          </div>
        )}

        {/* HUD - quick access to journal, achievements, mastery, actions */}
        {hasStarted && (
          <HudBar
            dayCycle={gameState.daysCycle}
            actionsOpen={showActions}
            achievementCounts={achievementCounts}
            onOpenJournal={() => setIsJournalOpen(true)}
            onOpenAchievements={() => setIsAchievementsOpen(true)}
            onOpenMastery={() => setIsMasteryOpen(true)}
            onToggleActions={() => setShowActions(v => !v)}
            disabled={!!gameState.endingReached}
          />
        )}

        {/* Input Area - Bioluminescent command line */}
        <div className="pb-14 sm:pb-16">
          <CommandInput
            ref={commandInputRef}
            onSubmit={handleCommand}
            commandHistory={gameState.commandHistory}
            disabled={!!gameState.endingReached}
            placeholder={gameState.endingReached ? 'Game ended. Refresh to restart.' : 'Enter command...'}
            onDirectionalMove={handleDirectionalMove}
            showActions={showActions}
            onShowActionsChange={setShowActions}
          />
        </div>

        {/* Hive Footer - Location embedded in tunnel floor */}
        <HiveFooter gameState={gameState} />
      </div>

      {/* Colony Journal - saves, session log, known tunnels */}
      <JournalModal
        isOpen={isJournalOpen}
        onClose={() => setIsJournalOpen(false)}
        gameState={gameState}
        hasSave={hasSave()}
        isSaving={isSaving}
        onSave={handleSave}
        onLoad={async () => {
          const loaded = await handleLoad();
          if (loaded) setIsJournalOpen(false);
        }}
        onExport={handleExportSave}
        onNewGame={handleNewGame}
      />

      {/* Settings Modal */}
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        settings={settings}
        onSave={handleSettingsSave}
      />

      {/* Achievements Modal */}
      <AchievementListModal
        isOpen={isAchievementsOpen}
        onClose={() => setIsAchievementsOpen(false)}
        achievements={getAchievements()}
      />

      {/* Mastery Modal */}
      <Modal
        isOpen={isMasteryOpen}
        onClose={() => setIsMasteryOpen(false)}
        title="Mastery Tracks"
        size="full"
      >
        <MasteryDisplay gameState={gameState} collapsed={false} />
      </Modal>

      {/* Encounter Preparation UI */}
      {gameState.currentEncounter && gameState.currentEncounter.encounter && (
        <EncounterPreparation
          encounter={gameState.currentEncounter.encounter}
          isOpen={gameState.currentEncounter.active}
          onRiskSelect={handleEncounterRiskSelect}
          onConfirm={handleEncounterConfirm}
          onCancel={handleEncounterCancel}
          timer={gameState.currentEncounter.timer}
          progress={gameState.currentEncounter.progress}
          tension={gameState.currentEncounter.tension}
        />
      )}

      {/* Encounter Resolution Display */}
      {encounterResolution && (
        <EncounterResolutionDisplay
          resolution={encounterResolution}
          isOpen={!!encounterResolution}
          onClose={() => setEncounterResolution(null)}
        />
      )}

      {/* Notification Toast - floats above the HUD */}
      <div className="pointer-events-none fixed bottom-24 right-4 z-[60] flex flex-col items-end gap-2">
        <AnimatePresence>
          {notification && settings.notifications && (
            <div className="pointer-events-auto">
              <NotificationToast
                key={notification.id}
                notification={notification}
                onDismiss={dismissNotification}
              />
            </div>
          )}
        </AnimatePresence>
      </div>

      {/* Live region for screen reader announcements */}
      <div
        id="achievement-announcer"
        aria-live="polite"
        aria-atomic="true"
        className="sr-only absolute -top-[9999px] left-0"
      />

      {/* Start overlay - shown until user interacts */}
      {!hasStarted && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-[var(--soil-dark)]/95 backdrop-blur-md">
          {/* Drifting spore motes for depth */}
          {!settings.reducedMotion && (
            <div className="pointer-events-none absolute inset-0" aria-hidden="true">
              {Array.from({ length: 14 }).map((_, i) => (
                <motion.span
                  key={i}
                  className="absolute rounded-full bg-[var(--fungus-glow)]"
                  style={{
                    left: `${(i * 37) % 100}%`,
                    top: `${(i * 53) % 100}%`,
                    width: 2 + (i % 3),
                    height: 2 + (i % 3),
                    opacity: 0.12 + (i % 4) * 0.04,
                  }}
                  animate={{ y: [0, -18, 0], opacity: [0.1, 0.35, 0.1] }}
                  transition={{ duration: 6 + (i % 5), repeat: Infinity, delay: i * 0.4, ease: 'easeInOut' }}
                />
              ))}
            </div>
          )}

          <div className="relative text-center px-8 py-10 max-w-lg">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
            >
              <motion.img
                src={caveArt}
                alt=""
                aria-hidden="true"
                className="cave-art mx-auto mb-6 w-24 h-24"
                style={{ imageRendering: 'pixelated' }}
                animate={settings.reducedMotion ? {} : { y: [0, -6, 0] }}
                transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
              />

              <h1 className="text-4xl sm:text-5xl font-bold glow-text text-[var(--fungus-glow)] mb-2 font-rajdhani tracking-[0.12em]">
                ANTAGONIST
              </h1>
              <p className="text-[var(--text-tertiary)] text-sm sm:text-base mb-8 font-rajdhani tracking-[0.35em] uppercase">
                Emergence Protocol
              </p>

              <div className="flex flex-col items-center gap-3">
                <Button
                  onClick={handleStart}
                  size="lg"
                  className="px-10 py-4 text-lg font-semibold min-w-[260px]"
                >
                  Begin Simulation
                </Button>

                {hasSave() && (
                  <Button
                    onClick={async () => {
                      const loaded = await handleLoad();
                      if (loaded) {
                        setHasStarted(true);
                        lastTickRef.current = Date.now();
                        audioEngine.resume();
                      }
                    }}
                    variant="secondary"
                    size="lg"
                    className="px-10 py-4 text-lg font-semibold min-w-[260px]"
                  >
                    Continue
                  </Button>
                )}
              </div>

              <div className="mt-8 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11px] text-[var(--text-tertiary)]/70 font-rajdhani tracking-wide">
                <span><kbd className="keycap">Enter</kbd> submit</span>
                <span><kbd className="keycap">Tab</kbd> complete</span>
                <span><kbd className="keycap">↑</kbd><kbd className="keycap">↓</kbd> history</span>
                <span><kbd className="keycap">Esc</kbd> close</span>
              </div>

              <p className="mt-6 text-xs text-[var(--text-tertiary)]/50 tracking-[0.2em] font-rajdhani">
                SUBJECT ANT #1,204,847 · DAY 847
              </p>
            </motion.div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
