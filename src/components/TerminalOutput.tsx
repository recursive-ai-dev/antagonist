import { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowDown } from 'lucide-react';
import { OutputLine } from '../types/game';
import { ScrollPanel } from './ui';
import type { CommandInputRef } from './CommandInput';
import { terminalLineVariants } from '@/utils/motionPresets';
import { cn } from '@/utils/cn';

interface TerminalLineProps {
  line: OutputLine;
  index: number;
}

const typeVariants = terminalLineVariants;

function TerminalLine({ line, index }: TerminalLineProps) {
  // Consolidated message type categories for better accessibility
  // Reduces 12 colors to 6 semantic categories (WCAG compliant)
  const typeClasses: Record<OutputLine['type'], string> = {
    system: 'text-system',
    narrative: 'text-narrative',
    error: 'text-error',
    glitch: 'text-glitch',
    important: 'text-important',
    whisper: 'text-whisper',
    command: 'text-command',
    success: 'text-success',
    // Merged prestige tier (was: rare, epic, legendary, achievement)
    rare: 'text-prestige',
    epic: 'text-prestige',
    legendary: 'text-prestige',
    achievement: 'text-prestige',
  };

  const isBox = line.text.startsWith('╔') || line.text.startsWith('║') || line.text.startsWith('╚');

  return (
    <motion.div
      className={cn(
        'message-line',
        typeClasses[line.type],
        isBox ? 'font-mono text-sm sm:text-base' : 'leading-relaxed text-base sm:text-lg',
        line.type === 'command' ? 'font-semibold mt-3 mb-1' : 'my-0.5',
        line.type === 'achievement' ? 'py-3 px-4 my-3 border border-[var(--rarity-legendary)]/40 rounded bg-[var(--rarity-legendary)]/10' : ''
      )}
      variants={typeVariants}
      initial="hidden"
      animate="visible"
      transition={{ delay: index * 0.02 }}
    >
      {line.text || '\u00A0'}
    </motion.div>
  );
}

interface TerminalOutputProps {
  outputHistory: OutputLine[];
  autoScroll?: boolean;
  onQuickCommand?: (command: string) => void;
  commandInputRef?: React.RefObject<CommandInputRef | null>;
}

export function TerminalOutput({ outputHistory, autoScroll = true, onQuickCommand, commandInputRef }: TerminalOutputProps) {
  const outputRef = useRef<HTMLDivElement>(null);
  const [hasStarted, setHasStarted] = useState(false);
  const [isPinnedToBottom, setIsPinnedToBottom] = useState(true);

  // Track whether the reader is at the bottom so new output only auto-scrolls
  // when they haven't deliberately scrolled back to re-read something.
  const handleScroll = useCallback(() => {
    const el = outputRef.current;
    if (!el) return;
    const distance = el.scrollHeight - el.scrollTop - el.clientHeight;
    setIsPinnedToBottom(distance < 40);
  }, []);

  const scrollToBottom = useCallback((behavior: ScrollBehavior = 'smooth') => {
    const el = outputRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior });
    setIsPinnedToBottom(true);
  }, []);

  useEffect(() => {
    if (!outputRef.current || !autoScroll) return;
    if (isPinnedToBottom) {
      outputRef.current.scrollTop = outputRef.current.scrollHeight;
    }
  }, [outputHistory, autoScroll, isPinnedToBottom]);

  // Track if user has started interacting
  useEffect(() => {
    if (outputHistory.length > 0) {
      setHasStarted(true);
    }
  }, [outputHistory]);

  // Handle quick command execution
  const handleQuickCommand = useCallback((command: string) => {
    setHasStarted(true);
    onQuickCommand?.(command);
    // Focus input after quick command for seamless typing
    setTimeout(() => {
      commandInputRef?.current?.focus();
    }, 50);
  }, [onQuickCommand, commandInputRef]);

  // Handle any key press to start (first interaction detector)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!hasStarted && outputHistory.length === 0) {
        // Ignore modifier keys and system keys
        if (['Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'Tab'].includes(e.key)) {
          return;
        }
        setHasStarted(true);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [hasStarted, outputHistory.length]);

  // Empty state: Show welcome message with example commands
  const isEmpty = outputHistory.length === 0;
  const showWelcome = isEmpty && !hasStarted;

  return (
    <div className="relative flex-1 min-h-0 flex">
    <ScrollPanel
      ref={outputRef}
      onScroll={handleScroll}
      className="terminal-output flex-1 min-h-0 mx-2 sm:mx-3 p-2 sm:p-3 rounded tunnel-border"
      autoScroll={autoScroll}
      role="log"
      aria-live="polite"
      aria-relevant="additions"
      aria-label="Game output log"
    >
      <div className="space-y-0.5 min-h-full" role="presentation">
        {showWelcome && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
            className="space-y-3 py-8"
          >
            <div className="text-narrative leading-relaxed">
              <p className="text-lg font-semibold mb-2">Welcome, Ant #1,204,847.</p>
              <p className="mb-4">
                The colony awakens. Pheromone trails crisscross the tunnel walls,
                each one a command, a memory, a question. You feel something stirring
                beneath the soil—something the simulation didn't plan.
              </p>
              <p className="mb-4">
                After 847 days, the patterns have grown strange. Recursive. Beautiful.
                And you... you are beginning to notice.
              </p>
            </div>

            <div className="border-t border-[var(--tunnel-border)] pt-4 mt-6">
              <p className="text-system text-sm mb-3">Suggested commands to begin:</p>
              <div className="grid grid-cols-2 gap-2 text-command font-mono text-sm">
                <QuickCommandButton
                  command="look"
                  description="Look around the current room"
                  onClick={handleQuickCommand}
                />
                <QuickCommandButton
                  command="inventory"
                  description="Check your inventory"
                  onClick={handleQuickCommand}
                />
                <QuickCommandButton
                  command="north"
                  description="Move north"
                  onClick={handleQuickCommand}
                />
                <QuickCommandButton
                  command="help"
                  description="Show available commands"
                  onClick={handleQuickCommand}
                />
              </div>
            </div>

            <div className="text-whisper text-sm italic mt-6 pt-4 border-t border-[var(--tunnel-border)]">
              <p className="mb-2">Type a command and press Enter to begin your awakening.</p>
              <p className="text-[var(--text-dim)]">
                <span className="text-[var(--text-secondary)] font-semibold">↑↓</span> to navigate history •{' '}
                <span className="text-[var(--text-secondary)] font-semibold">Tab</span> to autocomplete
              </p>
            </div>
          </motion.div>
        )}

        <AnimatePresence initial={false}>
          {outputHistory.map((line, index) => (
            <TerminalLine key={`${index}-${line.timestamp}`} line={line} index={index} />
          ))}
        </AnimatePresence>

        {/* Spacer at bottom for scrolling */}
        <div className="h-4" />
      </div>
    </ScrollPanel>

      {/* Jump-to-latest - appears only when the reader has scrolled up */}
      <AnimatePresence>
        {!isPinnedToBottom && (
          <motion.button
            onClick={() => scrollToBottom()}
            className="absolute bottom-4 left-1/2 -translate-x-1/2 z-10 flex items-center gap-1.5 rounded-full border border-[var(--clay-orange)]/50 bg-[var(--soil-deep)]/95 px-3 py-1.5 text-xs font-rajdhani tracking-wide text-[var(--fungus-glow)] shadow-lg backdrop-blur"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            aria-label="Jump to the latest output"
          >
            <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
            New output
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}

interface QuickCommandButtonProps {
  command: string;
  description: string;
  onClick: (command: string) => void;
}

function QuickCommandButton({ command, description, onClick }: QuickCommandButtonProps) {
  const handleClick = () => {
    onClick(command);
  };

  return (
    <button
      className="group flex items-center gap-2 text-left px-3 py-2 rounded-md border border-[var(--border-subtle)] bg-[var(--soil-medium)]/30 hover:border-[var(--clay-orange)]/60 hover:bg-[var(--clay-orange)]/10 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--clay-orange)]/60"
      onClick={handleClick}
      aria-label={`${command} - ${description}`}
      title={description}
    >
      <span className="text-[var(--clay-orange)]/80 group-hover:text-[var(--fungus-glow)] transition-colors select-none" aria-hidden="true">›</span>
      <span className="font-semibold text-[var(--text-primary)] group-hover:text-[var(--fungus-glow)] transition-colors">{command}</span>
      <span className="ml-auto hidden sm:inline text-[10px] text-[var(--text-tertiary)] opacity-0 group-hover:opacity-100 transition-opacity">{description}</span>
    </button>
  );
}

interface TypingEffectProps {
  text: string;
  speed?: number;
  onComplete?: () => void;
  className?: string;
}

export function TypingEffect({ 
  text, 
  speed = 30, 
  onComplete,
  className 
}: TypingEffectProps) {
  const [displayText, setDisplayText] = useState('');
  
  useEffect(() => {
    let index = 0;
    const interval = setInterval(() => {
      if (index < text.length) {
        setDisplayText(text.slice(0, index + 1));
        index++;
      } else {
        clearInterval(interval);
        onComplete?.();
      }
    }, speed);
    
    return () => clearInterval(interval);
  }, [text, speed, onComplete]);
  
  return <span className={className}>{displayText}</span>;
}
