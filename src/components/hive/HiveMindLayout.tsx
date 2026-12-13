/**
 * Hive Mind Layout Component
 *
 * Re-imagined game layout where the player is embedded within the colony's consciousness.
 * UI elements emerge organically from the mycelial network.
 */

import { motion } from 'framer-motion';
import { Clock, Volume2, VolumeX, Settings, Menu, MapPin, Compass, Users, Backpack } from 'lucide-react';
import { GameState } from '../../types/game';
import { Button, Tooltip } from '../ui';
import { ConsciousnessNode } from './ConsciousnessNode';
import { MembranePanel } from './MembranePanel';
import { rooms } from '../../data/rooms';
import { cn } from '@/utils/cn';

interface HiveHeaderProps {
  gameState: GameState;
  isMuted: boolean;
  onToggleMute: () => void;
  onSettingsClick: () => void;
  onMenuClick: () => void;
  isAudioInitializing?: boolean;
  audioInitError?: string | null;
  onAudioRetry?: () => void;
}

export function HiveHeader({
  gameState,
  isMuted,
  onToggleMute,
  onSettingsClick,
  onMenuClick,
  isAudioInitializing = false,
  audioInitError = null,
  onAudioRetry
}: HiveHeaderProps) {
  return (
    <motion.header
      className="hive-header fixed top-0 left-0 right-0 z-30 px-4 py-3"
      initial={{ y: -100, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.5, delay: 0.2 }}
    >
      <div className="flex items-center justify-between gap-4 max-w-7xl mx-auto">
        {/* Left - Title embedded in network */}
        <motion.div
          className="flex items-center gap-3"
          initial={{ x: -20, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
        >
          <div className="relative">
            <span className="text-[var(--fungus-glow)] font-bold text-lg tracking-wider font-rajdhani glow-text">
              ANTAGONIST
            </span>
            <span className="absolute -bottom-1 left-0 text-[8px] tracking-[0.3em] text-[var(--text-tertiary)] opacity-60 font-rajdhani">
              EMERGENCE
            </span>
            <span
              className={cn(
                'absolute -right-3 top-1 h-1.5 w-1.5 rounded-full',
                audioInitError
                  ? 'bg-[var(--error)]'
                  : isMuted
                    ? 'bg-[var(--text-tertiary)]/50'
                    : 'bg-[var(--success)] shadow-[0_0_6px_var(--success)] animate-pulse'
              )}
              aria-hidden="true"
              title={audioInitError ? 'Audio offline' : isMuted ? 'Muted' : 'Audio online'}
            />
          </div>
        </motion.div>

        {/* Center - Consciousness nodes for stats */}
        <div className="flex items-center gap-6">
          <ConsciousnessNode
            label="AWR"
            value={gameState.awareness}
            type="awareness"
            size="small"
            showLabel={true}
            showValue={true}
            pulsing={true}
          />
          
          <ConsciousnessNode
            label="SEN"
            value={gameState.colonySentience}
            type="sentience"
            size="small"
            showLabel={true}
            showValue={true}
            pulsing={true}
          />

          <div className="flex items-center gap-2 text-[var(--text-tertiary)]">
            <Clock className="w-4 h-4" />
            <span className="font-rajdhani tracking-wider">
              Day {gameState.daysCycle.toLocaleString()}
            </span>
          </div>
        </div>

        {/* Right - Action nodes */}
        <div className="flex items-center gap-2">
          {isAudioInitializing && (
            <span className="text-xs text-[var(--fungus-glow)] animate-pulse flex items-center gap-1">
              <Volume2 className="w-3 h-3" />
              Initializing...
            </span>
          )}

          {audioInitError && (
            <div className="flex items-center gap-2">
              <span className="text-xs text-error flex items-center gap-1">
                <VolumeX className="w-3 h-3" />
                Audio unavailable
              </span>
              {onAudioRetry && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={onAudioRetry}
                  className="p-1 h-6 w-6"
                >
                  ⟳
                </Button>
              )}
            </div>
          )}

          <Tooltip content={isMuted ? 'Unmute' : 'Mute'}>
            <Button
              variant="ghost"
              size="sm"
              onClick={onToggleMute}
              className="p-2 hover:bg-[var(--soil-medium)]/50"
              disabled={isAudioInitializing || !!audioInitError}
              aria-label={isMuted ? 'Unmute' : 'Mute'}
            >
              {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </Button>
          </Tooltip>

          <Tooltip content="Settings">
            <Button
              variant="ghost"
              size="sm"
              onClick={onSettingsClick}
              aria-label="Settings"
              className="p-2 hover:bg-[var(--soil-medium)]/50"
            >
              <Settings className="w-4 h-4" />
            </Button>
          </Tooltip>

          <Tooltip content="Journal">
            <Button
              variant="ghost"
              size="sm"
              onClick={onMenuClick}
              className="p-2 hover:bg-[var(--soil-medium)]/50"
              aria-label="Menu"
            >
              <Menu className="w-4 h-4" />
            </Button>
          </Tooltip>
        </div>
      </div>

      {/* Progress toward threshold - quiet presence until it matters */}
      {gameState.colonySentience > 0 && gameState.colonySentience < 70 && (
        <div className="max-w-7xl mx-auto mt-2 flex items-center gap-2" aria-hidden="true">
          <span className="text-[8px] font-rajdhani tracking-[0.3em] text-[var(--text-tertiary)] opacity-50">
            THRESHOLD
          </span>
          <div className="flex-1 h-px bg-[var(--soil-medium)] overflow-hidden">
            <motion.div
              className="h-full bg-[var(--sentience-medium)]/60"
              initial={{ width: 0 }}
              animate={{ width: `${Math.min(100, (gameState.colonySentience / 70) * 100)}%` }}
              transition={{ duration: 0.8, ease: 'easeOut' }}
            />
          </div>
        </div>
      )}

      {/* Threshold alert - emerges at 70% sentience */}
      {gameState.colonySentience >= 70 && (
        <motion.div
          className="text-center mt-2"
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
        >
          <span className="text-xs font-rajdhani tracking-[0.2em] text-[var(--awareness-bright)] threshold-glow">
            ◈ THRESHOLD REACHED — THE CORE AWAITS ◈
          </span>
        </motion.div>
      )}
    </motion.header>
  );
}

/**
 * Hive Footer Component
 *
 * Location and status information embedded in the tunnel floor.
 */

interface HiveFooterProps {
  gameState: GameState;
}

export function HiveFooter({ gameState }: HiveFooterProps) {
  const room = rooms[gameState.currentRoom];
  const roomName = room?.name ?? gameState.currentRoom.replace(/-/g, ' ');
  const region = room?.region;

  const stats = [
    { label: 'Explored', value: gameState.visitedRooms.length, icon: <Compass className="w-3 h-3" />, tone: 'text-[var(--text-primary)]' },
    { label: 'Awakened', value: gameState.awakenedNPCs.length, icon: <Users className="w-3 h-3" />, tone: 'text-[var(--sentience-bright)]' },
    { label: 'Items', value: gameState.inventory.length, icon: <Backpack className="w-3 h-3" />, tone: 'text-[var(--text-primary)]' },
  ];

  return (
    <motion.footer
      className="hive-footer fixed bottom-0 left-0 right-0 z-30 px-3 sm:px-4 py-2"
      initial={{ y: 100, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.5, delay: 0.4 }}
    >
      <MembranePanel
        variant="default"
        className="max-w-7xl mx-auto flex items-center justify-between gap-4 !py-2"
      >
        {/* Left - Location */}
        <div className="flex items-center gap-3 min-w-0">
          <div className="hidden md:flex flex-col leading-tight">
            <span className="text-[8px] text-[var(--text-tertiary)] font-rajdhani tracking-[0.2em] opacity-70">
              SUBJECT
            </span>
            <span className="text-[11px] text-[var(--text-secondary)] font-rajdhani tracking-wide">
              ANT #1,204,847
            </span>
          </div>

          <div className="hidden md:block h-7 w-px bg-[var(--border-subtle)]" />

          <div className="flex items-center gap-2 min-w-0">
            <MapPin className="w-3.5 h-3.5 text-[var(--fungus-glow)] flex-shrink-0" aria-hidden="true" />
            <div className="flex flex-col leading-tight min-w-0">
              <span className="text-[13px] text-[var(--text-primary)] font-rajdhani tracking-wide truncate">
                {roomName}
              </span>
              {region && (
                <span className="text-[9px] text-[var(--text-tertiary)] font-rajdhani tracking-wider uppercase opacity-60 truncate">
                  {region}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Right - Stats as label-over-value blocks */}
        <div className="flex items-center gap-4 sm:gap-6">
          {stats.map((stat, i) => (
            <div key={stat.label} className="flex items-center gap-3">
              {i > 0 && <div className="hidden sm:block h-7 w-px bg-[var(--border-subtle)]" />}
              <div className="flex flex-col items-end leading-tight">
                <span className="flex items-center gap-1 text-[8px] text-[var(--text-tertiary)] font-rajdhani tracking-[0.18em] uppercase opacity-70">
                  <span aria-hidden="true">{stat.icon}</span>
                  {stat.label}
                </span>
                <span className={cn('text-sm font-bold font-rajdhani tabular-nums', stat.tone)}>
                  {stat.value}
                </span>
              </div>
            </div>
          ))}
        </div>
      </MembranePanel>
    </motion.footer>
  );
}
