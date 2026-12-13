/**
 * HUD Bar
 *
 * A compact, always-available control strip that sits just above the command
 * prompt. It surfaces the views and status that would otherwise be buried in
 * menus (journal, achievements, mastery, custom actions) so players can reach
 * them without leaving the flow of typing commands.
 */

import { motion, AnimatePresence } from 'framer-motion';
import { BookOpen, Trophy, Sparkles, Command, Save } from 'lucide-react';
import { cn } from '@/utils/cn';

interface HudBarProps {
  dayCycle: number;
  isMenuOpen?: boolean;
  actionsOpen: boolean;
  achievementCounts: { unlocked: number; total: number };
  onOpenJournal: () => void;
  onOpenAchievements: () => void;
  onOpenMastery: () => void;
  onToggleActions: () => void;
  autosaveLabel?: string | null;
  disabled?: boolean;
}

interface HudButtonProps {
  icon: React.ReactNode;
  label: string;
  badge?: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  title?: string;
}

function HudButton({ icon, label, badge, active, disabled, onClick, title }: HudButtonProps) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      title={title ?? label}
      aria-label={title ?? label}
      aria-pressed={active}
      className={cn(
        'group inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5',
        'font-rajdhani text-[11px] uppercase tracking-[0.12em]',
        'transition-colors duration-150',
        'focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--clay-orange)] focus-visible:ring-offset-1 focus-visible:ring-offset-[var(--soil-deep)]',
        active
          ? 'border-[var(--clay-orange)]/70 bg-[var(--clay-orange)]/15 text-[var(--fungus-glow)]'
          : 'border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--clay-orange)]/60 hover:bg-[var(--soil-medium)]/50 hover:text-[var(--fungus-glow)]',
        disabled && 'opacity-40 cursor-not-allowed hover:border-[var(--border-subtle)] hover:bg-transparent'
      )}
    >
      <span aria-hidden="true" className="opacity-80 group-hover:opacity-100">
        {icon}
      </span>
      <span className="hidden sm:inline">{label}</span>
      {badge && (
        <span className="text-[10px] tabular-nums text-[var(--text-tertiary)] group-hover:text-[var(--fungus-glow)]">
          {badge}
        </span>
      )}
    </button>
  );
}

export function HudBar({
  dayCycle,
  actionsOpen,
  achievementCounts,
  onOpenJournal,
  onOpenAchievements,
  onOpenMastery,
  onToggleActions,
  autosaveLabel,
  disabled = false,
}: HudBarProps) {
  const { unlocked, total } = achievementCounts;
  const completion = total > 0 ? Math.round((unlocked / total) * 100) : 0;

  return (
    <motion.div
      className="mx-2 sm:mx-3 mb-2 flex items-center justify-between gap-2"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: 0.35 }}
    >
      {/* Left - Day marker + autosave whisper */}
      <div className="flex items-center gap-3 min-w-0">
        <div className="hidden md:flex items-center gap-2 min-w-0">
          <span className="text-[9px] font-rajdhani tracking-[0.3em] uppercase text-[var(--text-tertiary)] opacity-60">
            Cycle
          </span>
          <span className="text-xs font-rajdhani font-semibold text-[var(--text-primary)] tabular-nums">
            {dayCycle.toLocaleString()}
          </span>
        </div>

        <AnimatePresence>
          {autosaveLabel && (
            <motion.span
              className="hidden md:inline-flex items-center gap-1.5 text-[10px] font-rajdhani tracking-wide text-[var(--text-tertiary)]"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              role="status"
              aria-live="polite"
            >
              <Save className="w-3 h-3" aria-hidden="true" />
              {autosaveLabel}
            </motion.span>
          )}
        </AnimatePresence>
      </div>

      {/* Right - Quick access controls */}
      <div className="flex items-center gap-1.5 sm:gap-2">
        <HudButton
          icon={<BookOpen className="w-3.5 h-3.5" />}
          label="Journal"
          onClick={onOpenJournal}
          disabled={disabled}
          title="Open the colony journal and saves"
        />
        <HudButton
          icon={<Trophy className="w-3.5 h-3.5" />}
          label="Achievements"
          badge={total > 0 ? `${unlocked}/${total}` : undefined}
          onClick={onOpenAchievements}
          disabled={disabled}
          title={`Achievements (${completion}% complete)`}
        />
        <HudButton
          icon={<Sparkles className="w-3.5 h-3.5" />}
          label="Mastery"
          onClick={onOpenMastery}
          disabled={disabled}
          title="View mastery tracks"
        />
        <HudButton
          icon={<Command className="w-3.5 h-3.5" />}
          label="Actions"
          active={actionsOpen}
          onClick={onToggleActions}
          disabled={disabled}
          title={actionsOpen ? 'Hide the action palette' : 'Show the action palette'}
        />
      </div>
    </motion.div>
  );
}
