/**
 * Journal Modal
 *
 * A single, calm place to pause the run: manage saves, review where the colony
 * has taken you, and read back the decisions you made. Replaces the thin menu
 * panel with something that reads like the subject's field notes.
 */

import { useMemo } from 'react';
import { motion } from 'framer-motion';
import { Save, FolderOpen, Download, RotateCcw, MapPin, ScrollText, AlertTriangle } from 'lucide-react';
import { Modal, Button, Divider } from './ui';
import { GameState } from '../types/game';
import { rooms } from '../data/rooms';
import { cn } from '@/utils/cn';

interface JournalModalProps {
  isOpen: boolean;
  onClose: () => void;
  gameState: GameState;
  hasSave: boolean;
  isSaving: boolean;
  onSave: () => void;
  onLoad: () => void;
  onExport: () => void;
  onNewGame: () => void;
}

export function JournalModal({
  isOpen,
  onClose,
  gameState,
  hasSave,
  isSaving,
  onSave,
  onLoad,
  onExport,
  onNewGame,
}: JournalModalProps) {
  const discovered = useMemo(
    () =>
      gameState.visitedRooms
        .map(id => rooms[id])
        .filter(Boolean)
        .sort((a, b) => (a.region ?? '').localeCompare(b.region ?? '') || a.name.localeCompare(b.name)),
    [gameState.visitedRooms]
  );

  const regions = useMemo(() => {
    const byRegion = new Map<string, string[]>();
    discovered.forEach(room => {
      const list = byRegion.get(room.region) ?? [];
      list.push(room.name.replace(/^The /, ''));
      byRegion.set(room.region, list);
    });
    return Array.from(byRegion.entries());
  }, [discovered]);

  const recentDecisions = gameState.commandHistory.slice(-6).reverse();

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Colony Journal" size="full">
      <div className="grid gap-6 md:grid-cols-2">
        {/* Session summary */}
        <section aria-labelledby="journal-session">
          <h3
            id="journal-session"
            className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-[var(--text-tertiary)] font-rajdhani"
          >
            <ScrollText className="w-4 h-4 text-[var(--clay-orange)]" aria-hidden="true" />
            Session
          </h3>

          <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
            {[
              { label: 'Day', value: gameState.daysCycle.toLocaleString(), tone: 'text-[var(--text-primary)]' },
              { label: 'Awareness', value: `${Math.floor(gameState.awareness)}%`, tone: 'text-[var(--awareness-bright)]' },
              { label: 'Sentience', value: `${Math.floor(gameState.colonySentience)}%`, tone: 'text-[var(--sentience-bright)]' },
              { label: 'Awakened', value: gameState.awakenedNPCs.length, tone: 'text-[var(--text-primary)]' },
            ].map(item => (
              <div key={item.label} className="rounded-lg border border-[var(--border-subtle)] bg-[var(--soil-deep)]/40 px-3 py-2">
                <dt className="text-[9px] uppercase tracking-[0.18em] text-[var(--text-tertiary)] opacity-70 font-rajdhani">
                  {item.label}
                </dt>
                <dd className={cn('mt-0.5 text-lg font-bold font-rajdhani tabular-nums', item.tone)}>
                  {item.value}
                </dd>
              </div>
            ))}
          </dl>

          <Divider className="my-4" />

          <h4 className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-[var(--text-tertiary)] font-rajdhani">
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            Recent decisions
          </h4>
          {recentDecisions.length > 0 ? (
            <ol className="space-y-1 font-mono text-[13px] text-[var(--text-secondary)]">
              {recentDecisions.map((entry, i) => (
                <motion.li
                  key={`${entry}-${i}`}
                  className="flex items-baseline gap-2 truncate"
                  initial={{ opacity: 0, x: -6 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.03 }}
                >
                  <span className="text-[var(--clay-orange)]/70 select-none">›</span>
                  <span className="truncate">{entry}</span>
                </motion.li>
              ))}
            </ol>
          ) : (
            <p className="text-sm italic text-[var(--text-tertiary)]">
              No decisions logged yet. Every trail begins with a single command.
            </p>
          )}
        </section>

        {/* Discovered territory */}
        <section aria-labelledby="journal-territory">
          <h3
            id="journal-territory"
            className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-[var(--text-tertiary)] font-rajdhani"
          >
            <MapPin className="w-4 h-4 text-[var(--fungus-glow)]" aria-hidden="true" />
            Known tunnels
            <span className="ml-auto text-[10px] normal-case tracking-normal opacity-60">
              {discovered.length} charted
            </span>
          </h3>

          <div className="max-h-64 space-y-3 overflow-y-auto pr-1">
            {regions.length > 0 ? (
              regions.map(([region, names]) => (
                <div key={region}>
                  <p className="mb-1 text-[10px] uppercase tracking-[0.18em] text-[var(--text-tertiary)]/70 font-rajdhani">
                    {region}
                  </p>
                  <ul className="flex flex-wrap gap-1.5">
                    {names.map(name => (
                      <li
                        key={`${region}-${name}`}
                        className="rounded border border-[var(--border-subtle)] bg-[var(--soil-medium)]/30 px-2 py-0.5 text-xs text-[var(--text-secondary)]"
                      >
                        {name}
                      </li>
                    ))}
                  </ul>
                </div>
              ))
            ) : (
              <p className="text-sm italic text-[var(--text-tertiary)]">
                The map is dark. Move through the colony to chart its tunnels.
              </p>
            )}
          </div>

          <Divider className="my-4" />

          <div className="grid grid-cols-2 gap-2">
            <Button onClick={onSave} loading={isSaving} disabled={isSaving} icon={<Save className="w-4 h-4" />}>
              {isSaving ? 'Saving' : 'Save'}
            </Button>
            <Button
              onClick={onLoad}
              variant="secondary"
              disabled={!hasSave || isSaving}
              icon={<FolderOpen className="w-4 h-4" />}
            >
              Load
            </Button>
            <Button
              onClick={onExport}
              variant="secondary"
              disabled={isSaving}
              icon={<Download className="w-4 h-4" />}
            >
              Export
            </Button>
            <Button onClick={onNewGame} variant="danger" disabled={isSaving} icon={<AlertTriangle className="w-4 h-4" />}>
              New Game
            </Button>
          </div>
        </section>
      </div>
    </Modal>
  );
}
