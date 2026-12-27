import { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  Home,
  MailOpen,
  Map as MapIcon,
  Menu,
  Pause,
  Play,
  Save,
  Settings,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { ASSETS } from '../assets/manifest';
import {
  COTTAGE_LETTERS,
  COTTAGE_TEXT,
  CottageDecorations,
  CottageLetterData,
  DecorationSlot,
} from '../data/cottage';
import { INVITATION_LETTER, LetterContent, SCENE_TEXT } from '../data/dialogue';
import { SECRET_GARDEN_TEXT } from '../data/secretGarden';
import { STARLIGHT_TEXT, WISH_STARS, WishStarData, WishStarId } from '../data/starlight';
import { audioSystem } from '../systems/audio';
import { recordLastAction } from '../systems/crashReporter';
import { DialoguePayload, gameBus, NearbyPrompt } from '../systems/gameBus';
import { GameSettings, LocationId } from '../systems/save';
import { DecorationPicker } from './DecorationPicker';
import { FinaleLetterModal } from './FinaleLetterModal';
import { MemoryJournalModal } from './MemoryJournalModal';
import { SettingsPanel } from './SettingsPanel';
import { StorybookMapModal } from './StorybookMapModal';

interface StorybookUIProps {
  visible: boolean;
  muted: boolean;
  currentLocation: LocationId;
  unlockedLocations: LocationId[];
  lanlanNamedInitial: boolean;
  blueRoseDiscovered: boolean;
  journalEntries: string[];
  cottageDecorations: CottageDecorations;
  cottageLettersRead: Array<'cottage_letter_tea' | 'cottage_letter_shelf'>;
  wishStarsFound: WishStarId[];
  cottageUnlockToast: boolean;
  starlightUnlockToast: boolean;
  gardenUnlockToast: boolean;
  showCottageUnlockAnim: boolean;
  showStarlightUnlockAnim: boolean;
  showGardenUnlockAnim: boolean;
  settings: GameSettings;
  onToggleMute: () => void;
  onUpdateSettings: (next: Partial<GameSettings>) => void;
  onSelectLocation: (loc: LocationId) => void;
  onSelectDecoration: (slot: DecorationSlot, optionId: string) => void;
  onCottageLetterRead: (letterId: CottageLetterData['id']) => void;
  onDismissUnlockToast: () => void;
  onDismissStarlightToast: () => void;
  onDismissGardenToast: () => void;
  onUnlockAnimComplete: () => void;
  onStarlightUnlockAnimComplete: () => void;
  onGardenUnlockAnimComplete: () => void;
  onReturnToWelcome: () => void;
}

interface NameTagRevealData {
  name: string;
  line: string;
  secondary?: string;
}

const CONTROLS_HINT_KEY = 'nanas_little_universe_controls_hint_seen_v1';

function hasSeenControlsHint(): boolean {
  try {
    return window.localStorage.getItem(CONTROLS_HINT_KEY) === '1';
  } catch {
    return false;
  }
}

function markControlsHintSeen(): void {
  try {
    window.localStorage.setItem(CONTROLS_HINT_KEY, '1');
  } catch {
    // ignore storage errors
  }
}

export function StorybookUI({
  visible,
  muted,
  currentLocation,
  unlockedLocations,
  lanlanNamedInitial,
  blueRoseDiscovered,
  journalEntries,
  cottageDecorations,
  cottageLettersRead,
  wishStarsFound,
  cottageUnlockToast,
  starlightUnlockToast,
  gardenUnlockToast,
  showCottageUnlockAnim,
  showStarlightUnlockAnim,
  showGardenUnlockAnim,
  settings,
  onToggleMute,
  onUpdateSettings,
  onSelectLocation,
  onSelectDecoration,
  onCottageLetterRead,
  onDismissUnlockToast,
  onDismissStarlightToast,
  onDismissGardenToast,
  onUnlockAnimComplete,
  onStarlightUnlockAnimComplete,
  onGardenUnlockAnimComplete,
  onReturnToWelcome,
}: StorybookUIProps) {
  const [prompt, setPrompt] = useState<NearbyPrompt | null>(null);
  const [narration, setNarration] = useState<string | null>(null);
  const [showTapHint, setShowTapHint] = useState(false);
  const [titleVisible, setTitleVisible] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);
  const [dialogueQueue, setDialogueQueue] = useState<DialoguePayload[]>([]);
  const [dialogueIndex, setDialogueIndex] = useState(0);
  const [dialogueTag, setDialogueTag] = useState<string | undefined>(undefined);
  const [nameTagReveal, setNameTagReveal] = useState<NameTagRevealData | null>(null);
  const [activeLetter, setActiveLetter] = useState<LetterContent | null>(null);
  const [activeLetterTitle, setActiveLetterTitle] = useState<string>('An anonymous invitation');
  const [activeWish, setActiveWish] = useState<WishStarData | null>(null);
  const [finaleLetterOpen, setFinaleLetterOpen] = useState(false);
  const [pauseOpen, setPauseOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const [journalOpen, setJournalOpen] = useState(false);
  const [decorSlot, setDecorSlot] = useState<DecorationSlot | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);
  const [lanlanNamed, setLanlanNamed] = useState(lanlanNamedInitial);
  const [portraitFailed, setPortraitFailed] = useState<Record<string, boolean>>({});
  const keyActionRef = useRef<((e: KeyboardEvent) => void) | null>(null);
  const savedTimerRef = useRef<number | null>(null);
  const narrationTimerRef = useRef<number | null>(null);
  const titleTimerRef = useRef<number | null>(null);
  const hintCheckedRef = useRef(false);

  useEffect(() => {
    setLanlanNamed(lanlanNamedInitial);
  }, [lanlanNamedInitial]);

  useEffect(() => {
    return () => {
      if (savedTimerRef.current !== null) {
        window.clearTimeout(savedTimerRef.current);
      }
      if (narrationTimerRef.current !== null) {
        window.clearTimeout(narrationTimerRef.current);
      }
      if (titleTimerRef.current !== null) {
        window.clearTimeout(titleTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const offs = [
      gameBus.on('prompt:change', (next) => setPrompt(next)),
      gameBus.on('state:lanlan-named', (val) => setLanlanNamed(val)),
      gameBus.on('walk-hint:dismiss', () => setShowTapHint(false)),
      gameBus.on('narration:flash', ({ text, durationMs = 5200 }) => {
        setNarration(text);
        if (narrationTimerRef.current !== null) {
          window.clearTimeout(narrationTimerRef.current);
        }
        narrationTimerRef.current = window.setTimeout(() => {
          setNarration((curr) => (curr === text ? null : curr));
          narrationTimerRef.current = null;
        }, durationMs);
      }),
      gameBus.on('dialogue:open', ({ lines, tag }) => {
        setDialogueQueue(lines);
        setDialogueIndex(0);
        setDialogueTag(tag);
      }),
      gameBus.on('nametag:reveal', (data) => {
        setNameTagReveal(data);
      }),
      gameBus.on('cottage:open-letter', ({ letterId }) => {
        const data = COTTAGE_LETTERS[letterId];
        if (!data) return;
        recordLastAction(`ui:open-letter:${letterId}`);
        setActiveLetterTitle(data.title);
        setActiveLetter(data);
        onCottageLetterRead(letterId);
      }),
      gameBus.on('cottage:open-decor', ({ slot }) => {
        recordLastAction(`ui:open-decor:${slot}`);
        setDecorSlot(slot);
        gameBus.emit('scene:pause', { paused: true });
      }),
      gameBus.on('starlight:open-wish', ({ starId }) => {
        const star = WISH_STARS[starId];
        if (!star) return;
        recordLastAction(`ui:open-wish:${starId}`);
        setActiveWish(star);
      }),
      gameBus.on('garden:open-finale-letter', () => {
        recordLastAction('ui:open-finale-letter');
        setFinaleLetterOpen(true);
        audioSystem.playFinaleResolution();
      }),
      gameBus.on('audio:sfx', ({ kind }) => {
        audioSystem.playSfx(kind);
      }),
    ];
    return () => {
      offs.forEach((off) => off());
    };
  }, [onCottageLetterRead]);

  // Show the small location title card for 3 seconds on arrival or travel, then fade it out
  useEffect(() => {
    if (!visible) return;
    setTitleVisible(true);
    if (titleTimerRef.current !== null) {
      window.clearTimeout(titleTimerRef.current);
    }
    titleTimerRef.current = window.setTimeout(() => {
      setTitleVisible(false);
      titleTimerRef.current = null;
    }, 3000);
    return () => {
      if (titleTimerRef.current !== null) {
        window.clearTimeout(titleTimerRef.current);
        titleTimerRef.current = null;
      }
    };
  }, [visible, currentLocation]);

  // Show the controls hint only once ever (persisted in localStorage) for 4 seconds
  useEffect(() => {
    if (!visible || hintCheckedRef.current) return;
    hintCheckedRef.current = true;
    if (hasSeenControlsHint()) return;
    markControlsHintSeen();
    setShowTapHint(true);
    const timer = window.setTimeout(() => {
      setShowTapHint(false);
    }, 4000);
    return () => window.clearTimeout(timer);
  }, [visible]);

  const currentLine = dialogueQueue[dialogueIndex] ?? null;

  const advanceDialogue = (e?: React.MouseEvent | React.PointerEvent) => {
    e?.stopPropagation();
    if (!currentLine) return;
    if (dialogueIndex + 1 < dialogueQueue.length) {
      setDialogueIndex((i) => i + 1);
    } else {
      const closingTag = dialogueTag;
      setDialogueQueue([]);
      setDialogueIndex(0);
      setDialogueTag(undefined);
      gameBus.emit('dialogue:closed', { tag: closingTag });
    }
    audioSystem.unlock();
  };

  const closeNameTagReveal = (e?: React.MouseEvent | React.PointerEvent) => {
    e?.stopPropagation();
    setNameTagReveal(null);
    gameBus.emit('dialogue:closed', { tag: 'nametag_reveal' });
    audioSystem.unlock();
  };

  const openInvitationLetter = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    setMenuOpen(false);
    if (activeLetter) {
      closeLetter();
      return;
    }
    setActiveLetterTitle('An anonymous invitation');
    setActiveLetter(INVITATION_LETTER);
    gameBus.emit('nana:read-letter', { active: true });
    audioSystem.unlock();
    audioSystem.playSfx('paper');
  };

  const closeLetter = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    setActiveLetter(null);
    gameBus.emit('nana:read-letter', { active: false });
    audioSystem.unlock();
    audioSystem.playSfx('paper');
  };

  const closeWishCard = (e?: React.MouseEvent | React.PointerEvent) => {
    e?.stopPropagation();
    setActiveWish(null);
    gameBus.emit('dialogue:closed', { tag: 'wish_star' });
    audioSystem.unlock();
  };

  const closeFinaleLetter = () => {
    setFinaleLetterOpen(false);
    gameBus.emit('garden:finale-letter-closed');
    audioSystem.unlock();
  };

  const openMap = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    recordLastAction('ui:open-map');
    onDismissUnlockToast();
    onDismissStarlightToast();
    onDismissGardenToast();
    setMenuOpen(false);
    setJournalOpen(false);
    setPauseOpen(false);
    setSettingsOpen(false);
    setDecorSlot(null);
    setMapOpen(true);
    gameBus.emit('scene:pause', { paused: true });
    audioSystem.unlock();
  };

  const closeMap = () => {
    setMapOpen(false);
    gameBus.emit('scene:pause', { paused: false });
  };

  const openJournal = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    setMenuOpen(false);
    setMapOpen(false);
    setPauseOpen(false);
    setSettingsOpen(false);
    setDecorSlot(null);
    setJournalOpen(true);
    gameBus.emit('scene:pause', { paused: true });
    audioSystem.unlock();
    audioSystem.playSfx('paper');
  };

  const closeJournal = () => {
    setJournalOpen(false);
    gameBus.emit('scene:pause', { paused: false });
  };

  const closeDecorPicker = () => {
    setDecorSlot(null);
    gameBus.emit('scene:pause', { paused: false });
  };

  const openPause = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    setMenuOpen(false);
    setMapOpen(false);
    setJournalOpen(false);
    setDecorSlot(null);
    setPauseOpen(true);
    setSettingsOpen(false);
    setSavedNotice(false);
    gameBus.emit('scene:pause', { paused: true });
    audioSystem.unlock();
  };

  const closePause = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    setPauseOpen(false);
    setSettingsOpen(false);
    setSavedNotice(false);
    gameBus.emit('scene:pause', { paused: false });
    audioSystem.unlock();
  };

  const handleManualSave = (e: React.MouseEvent) => {
    e.stopPropagation();
    gameBus.emit('scene:request-save', { reason: 'manual' });
    setSavedNotice(true);
    if (savedTimerRef.current !== null) {
      window.clearTimeout(savedTimerRef.current);
    }
    savedTimerRef.current = window.setTimeout(() => {
      setSavedNotice(false);
      savedTimerRef.current = null;
    }, 2000);
    audioSystem.unlock();
  };

  const handleReturnWelcomeClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    setPauseOpen(false);
    setSettingsOpen(false);
    setSavedNotice(false);
    onReturnToWelcome();
    audioSystem.unlock();
  };

  const handleMuteClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    onToggleMute();
    audioSystem.unlock();
  };

  keyActionRef.current = (e: KeyboardEvent) => {
    if (e.code === 'Escape') {
      e.preventDefault();
      if (decorSlot) {
        closeDecorPicker();
      } else if (journalOpen) {
        closeJournal();
      } else if (mapOpen) {
        closeMap();
      } else if (settingsOpen) {
        setSettingsOpen(false);
      } else if (pauseOpen) {
        closePause();
      } else if (activeLetter) {
        closeLetter();
      } else if (activeWish) {
        closeWishCard();
      } else if (finaleLetterOpen) {
        closeFinaleLetter();
      } else if (menuOpen) {
        setMenuOpen(false);
      } else if (!nameTagReveal && !currentLine) {
        openPause();
      }
      return;
    }

    if (pauseOpen || settingsOpen || mapOpen || journalOpen || decorSlot || finaleLetterOpen) return;

    if (e.code === 'Space' || e.code === 'KeyE' || e.code === 'Enter') {
      if (nameTagReveal) {
        e.preventDefault();
        closeNameTagReveal();
      } else if (activeWish) {
        e.preventDefault();
        closeWishCard();
      } else if (currentLine) {
        e.preventDefault();
        advanceDialogue();
      } else if (activeLetter) {
        e.preventDefault();
        closeLetter();
      }
    }
  };

  // Single stable window keydown listener while visible
  useEffect(() => {
    if (!visible) return;
    const onKeyDown = (e: KeyboardEvent) => {
      keyActionRef.current?.(e);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [visible]);

  const handleInteractClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (pauseOpen || settingsOpen || mapOpen || journalOpen || decorSlot || menuOpen) return;
    if (nameTagReveal) closeNameTagReveal();
    else if (activeWish) closeWishCard();
    else if (currentLine) advanceDialogue();
    else gameBus.emit('input:interact');
    audioSystem.unlock();
  };

  if (!visible) return null;

  const isOverlayOpen = Boolean(
    currentLine ||
      nameTagReveal ||
      activeLetter ||
      activeWish ||
      finaleLetterOpen ||
      pauseOpen ||
      mapOpen ||
      journalOpen ||
      decorSlot
  );

  const locationTitle =
    currentLocation === 'secret_garden'
      ? SECRET_GARDEN_TEXT.locationTitle
      : currentLocation === 'starlight_hill'
      ? STARLIGHT_TEXT.locationTitle
      : currentLocation === 'little_cottage'
      ? COTTAGE_TEXT.locationTitle
      : SCENE_TEXT.locationTitle;
  const locationSubtitle =
    currentLocation === 'secret_garden'
      ? SECRET_GARDEN_TEXT.locationSubtitle
      : currentLocation === 'starlight_hill'
      ? STARLIGHT_TEXT.locationSubtitle
      : currentLocation === 'little_cottage'
      ? COTTAGE_TEXT.locationSubtitle
      : lanlanNamed
      ? 'With Lanlan 蓝蓝'
      : SCENE_TEXT.locationSubtitle;

  return (
    <div
      className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between"
      style={{
        paddingTop: 'max(0.75rem, env(safe-area-inset-top))',
        paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))',
        paddingLeft: 'max(0.75rem, env(safe-area-inset-left))',
        paddingRight: 'max(0.75rem, env(safe-area-inset-right))',
      }}
    >
      {/* Tap-outside backdrop when the compact top-right menu dropdown is open */}
      {menuOpen && !isOverlayOpen && (
        <div
          onPointerDown={(e) => {
            e.stopPropagation();
            setMenuOpen(false);
          }}
          onClick={(e) => {
            e.stopPropagation();
            setMenuOpen(false);
          }}
          className="pointer-events-auto fixed inset-0 z-10"
          aria-hidden="true"
        />
      )}

      {/* Minimal top storybook bar: fading small title card + Menu & Pause */}
      <header className="relative z-20 flex items-start justify-between gap-2">
        <div
          className={`pointer-events-none fantasy-panel rounded-lg px-2.5 py-1.5 sm:px-3 transition-opacity duration-700 ${
            titleVisible && !isOverlayOpen ? 'opacity-100' : 'opacity-0'
          }`}
          aria-hidden={!titleVisible || isOverlayOpen}
        >
          <h1 className="font-serif-story text-sm sm:text-base font-medium leading-tight tracking-wide text-[#f0f6ff] whitespace-nowrap">
            {locationTitle}
          </h1>
          <p className="font-ui text-[10px] leading-tight text-[#bdd6f2]/80 whitespace-nowrap">
            {locationSubtitle}
          </p>
        </div>

        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="pointer-events-auto relative flex items-center gap-2"
        >
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              setMenuOpen((prev) => !prev);
              audioSystem.unlock();
            }}
            className="fantasy-button pointer-events-auto flex h-11 w-11 min-h-[44px] min-w-[44px] items-center justify-center rounded-full cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#dcecff]"
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={menuOpen}
            title="Menu"
          >
            {menuOpen ? (
              <X className="pointer-events-none h-4 w-4" />
            ) : (
              <Menu className="pointer-events-none h-4 w-4" />
            )}
          </button>

          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={openPause}
            className="fantasy-button pointer-events-auto flex h-11 w-11 min-h-[44px] min-w-[44px] items-center justify-center rounded-full cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#dcecff]"
            aria-label="Open pause menu"
            title="Pause (Esc)"
          >
            <Pause className="pointer-events-none h-4 w-4" />
          </button>

          {menuOpen && !isOverlayOpen && (
            <nav
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => e.stopPropagation()}
              aria-label="Storybook menu"
              className="fantasy-panel absolute right-0 top-[calc(100%+0.5rem)] z-30 flex min-w-[184px] flex-col gap-1 rounded-xl p-1.5 animate-fade-rise"
            >
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={openMap}
                className="flex min-h-[44px] w-full items-center gap-3 rounded-lg px-3 text-left font-ui text-xs sm:text-sm text-[#edf4fc] transition-colors hover:bg-[#31548a]/60 cursor-pointer whitespace-nowrap"
              >
                <MapIcon className="pointer-events-none h-4 w-4 shrink-0 text-[#c9e2ff]" />
                <span className="pointer-events-none">Storybook Map</span>
              </button>

              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={openJournal}
                className="flex min-h-[44px] w-full items-center gap-3 rounded-lg px-3 text-left font-ui text-xs sm:text-sm text-[#edf4fc] transition-colors hover:bg-[#31548a]/60 cursor-pointer whitespace-nowrap"
              >
                <BookOpen className="pointer-events-none h-4 w-4 shrink-0 text-[#c9e2ff]" />
                <span className="pointer-events-none">Memory Journal</span>
              </button>

              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={openInvitationLetter}
                className="flex min-h-[44px] w-full items-center gap-3 rounded-lg px-3 text-left font-ui text-xs sm:text-sm text-[#edf4fc] transition-colors hover:bg-[#31548a]/60 cursor-pointer whitespace-nowrap"
              >
                <MailOpen className="pointer-events-none h-4 w-4 shrink-0 text-[#c9e2ff]" />
                <span className="pointer-events-none">Invitation Letter</span>
              </button>

              <div className="mx-2 my-0.5 h-px bg-[#bfd9f2]/20" />

              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  handleMuteClick(e);
                  setMenuOpen(false);
                }}
                className="flex min-h-[44px] w-full items-center gap-3 rounded-lg px-3 text-left font-ui text-xs sm:text-sm text-[#edf4fc] transition-colors hover:bg-[#31548a]/60 cursor-pointer whitespace-nowrap"
              >
                {muted ? (
                  <VolumeX className="pointer-events-none h-4 w-4 shrink-0 text-[#f2cad6]" />
                ) : (
                  <Volume2 className="pointer-events-none h-4 w-4 shrink-0 text-[#c9e2ff]" />
                )}
                <span className="pointer-events-none">{muted ? 'Unmute Sound' : 'Mute Sound'}</span>
              </button>
            </nav>
          )}
        </div>
      </header>

      {/* Location unlock celebratory gentle toast */}
      {(cottageUnlockToast || starlightUnlockToast || gardenUnlockToast) && !isOverlayOpen && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="pointer-events-auto mx-auto mt-2 flex max-w-md items-center gap-3 rounded-2xl border border-[#e3f0ff]/45 bg-[#19325c]/88 px-3.5 py-2.5 text-left shadow-[0_14px_38px_rgba(6,16,36,0.5)] backdrop-blur-md animate-fade-rise"
        >
          <Sparkles className="h-4 w-4 shrink-0 text-[#f5e1a4]" />
          <p className="font-serif-story flex-1 text-sm sm:text-base italic leading-snug text-[#f2f8ff]">
            {gardenUnlockToast
              ? SECRET_GARDEN_TEXT.unlockWhisper
              : starlightUnlockToast
              ? STARLIGHT_TEXT.unlockWhisper
              : COTTAGE_TEXT.unlockWhisper}
          </p>
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={openMap}
            className="fantasy-button shrink-0 min-h-[44px] rounded-full px-3.5 text-xs font-medium cursor-pointer whitespace-nowrap"
          >
            Open Map
          </button>
        </div>
      )}

      {/* Subtle arrival serif narration */}
      {narration &&
        !isOverlayOpen &&
        !cottageUnlockToast &&
        !starlightUnlockToast &&
        !gardenUnlockToast && (
        <div className="pointer-events-none mx-auto mb-auto mt-3 max-w-md px-3 text-center animate-fade-rise">
          <p className="font-serif-story rounded-2xl bg-[#0e1d38]/52 px-4 py-2 text-base sm:text-lg italic leading-relaxed text-[#eef5ff] backdrop-blur-sm border border-[#bfd9f2]/18">
            {narration}
          </p>
        </div>
      )}

      {/* One-time controls hint (shown once ever for 4 seconds) */}
      {showTapHint && !isOverlayOpen && !menuOpen && (
        <div className="pointer-events-none mt-auto mb-2 flex justify-center">
          <p className="pointer-events-none font-serif-story rounded-full bg-[#0e1d38]/62 px-4 py-1.5 text-sm sm:text-base italic text-[#eef5ff] backdrop-blur-sm border border-[#bfd9f2]/25 animate-fade-rise">
            <span className="md:hidden">{SCENE_TEXT.tapHint}</span>
            <span className="hidden md:inline">{SCENE_TEXT.tapHint} · A/D &amp; E</span>
          </p>
        </div>
      )}

      {/* Compact bottom-right interact button (never covers Nana, Lanlan, or props) */}
      {prompt && !isOverlayOpen && !menuOpen && (
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={handleInteractClick}
          style={{
            right: 'max(0.875rem, env(safe-area-inset-right))',
            bottom: 'max(0.875rem, env(safe-area-inset-bottom))',
          }}
          className="pointer-events-auto fantasy-button fixed z-20 flex h-11 min-h-[44px] items-center gap-2 rounded-full px-4 text-xs sm:text-sm font-medium shadow-[0_10px_26px_rgba(8,18,38,0.45)] animate-fade-rise cursor-pointer max-w-[calc(100vw-1.75rem)]"
        >
          <Sparkles className="pointer-events-none h-4 w-4 shrink-0 text-[#cde5ff]" />
          <span className="pointer-events-none font-ui truncate">{prompt.label}</span>
          <span className="pointer-events-none hidden md:inline font-ui text-[11px] text-[#b9d4f2]/75 shrink-0">
            · {prompt.keyHint}
          </span>
        </button>
      )}

      {/* Tap anywhere to advance dialogue */}
      {currentLine && !nameTagReveal && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          onClick={advanceDialogue}
          role="button"
          tabIndex={0}
          aria-label="Tap anywhere to continue dialogue"
          className="pointer-events-auto fixed inset-0 z-30 flex items-end justify-center p-4 sm:p-6 cursor-pointer"
        >
          <div className="pointer-events-none fantasy-panel flex w-full max-w-2xl items-center gap-4 rounded-2xl px-5 py-4 sm:px-6 sm:py-5 text-left animate-fade-rise">
            {currentLine.speaker !== 'narrator' && (
              <div className="pointer-events-none relative h-16 w-16 sm:h-20 sm:w-20 shrink-0 overflow-hidden rounded-xl border border-[#cde2f8]/40 bg-[#182c50]">
                {!portraitFailed[currentLine.speaker] ? (
                  <img
                    src={
                      currentLine.speaker === 'lanlan'
                        ? ASSETS.lanlanPortrait
                        : ASSETS.nanaPortrait
                    }
                    alt={currentLine.name}
                    referrerPolicy="no-referrer"
                    onError={() =>
                      setPortraitFailed((prev) => ({
                        ...prev,
                        [currentLine.speaker]: true,
                      }))
                    }
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center font-serif-story text-sm text-[#dbe9fb]">
                    {currentLine.name}
                  </div>
                )}
              </div>
            )}

            <div className="pointer-events-none min-w-0 flex-1">
              <div className="mb-1 flex items-center justify-between gap-2">
                <span className="font-ui text-xs font-medium tracking-wide text-[#bfd9f2]">
                  {currentLine.name}
                </span>
                <span className="font-ui text-[11px] text-[#b8d0ec]/65 whitespace-nowrap">
                  {dialogueIndex + 1} / {dialogueQueue.length}
                </span>
              </div>
              <p className="font-serif-story text-lg sm:text-[21px] leading-snug text-[#f4f8ff]">
                {currentLine.text}
              </p>
              <p className="font-ui mt-2 text-right text-[11px] text-[#bcd4f0]/75">
                Tap anywhere to continue
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Special Zoom-In Name Tag Reveal Card for Lanlan 蓝蓝 */}
      {nameTagReveal && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          onClick={closeNameTagReveal}
          role="button"
          tabIndex={0}
          aria-label="Close Lanlan name card"
          className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-[#091428]/28 px-5 backdrop-blur-[2px] cursor-pointer"
        >
          <div className="fantasy-panel flex w-full max-w-md flex-col items-center rounded-2xl px-7 py-8 text-center animate-fade-rise">
            <div className="mb-5 h-28 w-28 overflow-hidden rounded-full border-2 border-[#d4e8ff]/70 bg-[#182c50] shadow-[0_0_32px_rgba(162,208,252,0.4)]">
              {!portraitFailed['lanlan_card'] ? (
                <img
                  src={ASSETS.lanlanPortrait}
                  alt="Lanlan the little sky-blue fox"
                  referrerPolicy="no-referrer"
                  onError={() =>
                    setPortraitFailed((prev) => ({ ...prev, lanlan_card: true }))
                  }
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center font-serif-story text-lg text-[#e4f0ff]">
                  蓝蓝
                </div>
              )}
            </div>
            <h2 className="font-serif-story text-3xl font-medium tracking-wide text-[#f2f8ff]">
              {nameTagReveal.name}
            </h2>
            {nameTagReveal.secondary && (
              <p className="font-ui mt-1 text-xs text-[#bdd6f2]/80">
                {nameTagReveal.secondary}
              </p>
            )}
            <div className="my-4 h-px w-24 bg-[#bfd9f2]/30" />
            <p className="font-serif-story text-xl italic leading-relaxed text-[#eef6ff]">
              “{nameTagReveal.line}”
            </p>
            <button
              type="button"
              onClick={closeNameTagReveal}
              className="fantasy-button pointer-events-auto mt-6 rounded-full px-7 py-2.5 text-sm font-medium cursor-pointer"
            >
              Nice to meet you, Lanlan
            </button>
          </div>
        </div>
      )}

      {/* Readable Letter Modal (Invitation & Cottage Notes) */}
      {activeLetter && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          onClick={closeLetter}
          className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-[#091326]/55 px-5 backdrop-blur-sm cursor-pointer"
        >
          <div
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            className="parchment-sheet relative w-full max-w-lg rounded-xl px-7 py-8 sm:px-10 sm:py-9 animate-fade-rise cursor-default"
          >
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={closeLetter}
              aria-label="Close letter"
              className="pointer-events-auto absolute right-3 top-3 flex h-11 w-11 min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-[#a99478]/35 text-[#42516b] transition-colors hover:bg-[#e5d8c0]/60 cursor-pointer"
            >
              <X className="pointer-events-none h-4 w-4" />
            </button>

            <p className="font-serif-story mb-1 text-xs tracking-[0.14em] text-[#6d7c94]">
              {activeLetterTitle}
            </p>
            <div className="mb-5 h-px w-full bg-[#cbbba2]/50" />

            <div className="font-handwritten space-y-4 text-2xl leading-[1.35] text-[#26344d]">
              <p>{activeLetter.salutation}</p>
              {activeLetter.paragraphs.map((para, idx) => (
                <p
                  key={idx}
                  className={
                    idx === activeLetter.paragraphs.length - 1
                      ? 'text-[18px] text-[#667387]'
                      : ''
                  }
                >
                  {para}
                </p>
              ))}
              <div className="pt-2 text-right">
                <p className="text-xl text-[#4a5a75]">{activeLetter.closing}</p>
                <p className="text-2xl text-[#2b3f63]">{activeLetter.signature}</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Cottage Decoration Slot Picker */}
      {decorSlot && (
        <DecorationPicker
          slot={decorSlot}
          current={cottageDecorations}
          onSelect={(slot, optionId) => onSelectDecoration(slot, optionId)}
          onClose={closeDecorPicker}
        />
      )}

      {/* Wish Star Phrase Card (Chinese + Pinyin + English) */}
      {activeWish && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          onClick={closeWishCard}
          role="button"
          tabIndex={0}
          aria-label="Close wish star"
          className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-[#081224]/45 px-5 backdrop-blur-[2px] cursor-pointer"
        >
          <div className="fantasy-panel flex w-full max-w-md flex-col items-center rounded-2xl px-7 py-8 text-center animate-fade-rise">
            <Sparkles className="mb-3 h-7 w-7 text-[#f2e2b6]" />
            <p className="font-ui text-[11px] tracking-[0.14em] uppercase text-[#c2daf4]/80">
              {activeWish.title}
            </p>
            <h2 className="font-serif-story mt-3 text-4xl font-medium tracking-wider text-[#f4f9ff]">
              {activeWish.zh}
            </h2>
            <p className="font-ui mt-1.5 text-sm text-[#c8e0f7]/90">
              {activeWish.pinyin}
            </p>
            <div className="my-4 h-px w-24 bg-[#bfd9f2]/30" />
            <p className="font-serif-story text-xl italic leading-relaxed text-[#eef6ff]">
              “{activeWish.en}”
            </p>
            <p className="font-ui mt-2 text-xs text-[#bdd6f2]/75">
              {activeWish.note} · Saved in Little Wishes
            </p>
            <button
              type="button"
              onClick={closeWishCard}
              className="fantasy-button pointer-events-auto mt-6 rounded-full px-7 py-2.5 text-sm font-medium cursor-pointer"
            >
              Keep this star
            </button>
          </div>
        </div>
      )}

      {/* Secret Garden Handwritten Finale Letter (line-by-line reveal + Show all) */}
      {finaleLetterOpen && (
        <FinaleLetterModal
          reducedMotion={settings.reducedMotion}
          onClose={closeFinaleLetter}
        />
      )}

      {/* Illustrated Parchment Storybook Map */}
      {mapOpen && (
        <StorybookMapModal
          currentLocation={currentLocation}
          unlockedLocations={unlockedLocations}
          lanlanNamed={lanlanNamed}
          blueRoseDiscovered={blueRoseDiscovered}
          cottageLettersRead={cottageLettersRead}
          wishStarsFound={wishStarsFound}
          showCottageUnlockAnim={showCottageUnlockAnim}
          showStarlightUnlockAnim={showStarlightUnlockAnim}
          showGardenUnlockAnim={showGardenUnlockAnim}
          onUnlockAnimComplete={onUnlockAnimComplete}
          onStarlightUnlockAnimComplete={onStarlightUnlockAnimComplete}
          onGardenUnlockAnimComplete={onGardenUnlockAnimComplete}
          onSelectLocation={(loc) => {
            setMapOpen(false);
            onSelectLocation(loc);
          }}
          onClose={closeMap}
        />
      )}

      {/* Memory Journal (blue cover + parchment pages + 4 tabs) */}
      {journalOpen && (
        <MemoryJournalModal
          earnedEntryIds={journalEntries}
          onClose={closeJournal}
        />
      )}

      {/* Pause & Settings Overlay (world paused while open) */}
      {pauseOpen && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          onClick={closePause}
          className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-[#081224]/58 px-5 backdrop-blur-sm"
        >
          {settingsOpen ? (
            <SettingsPanel
              settings={settings}
              onChange={onUpdateSettings}
              onBack={() => setSettingsOpen(false)}
            />
          ) : (
            <div
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => e.stopPropagation()}
              className="fantasy-panel flex w-full max-w-xs flex-col items-center rounded-2xl px-6 py-7 text-center animate-fade-rise"
            >
              <h2 className="font-serif-story text-3xl font-medium tracking-wide text-[#f2f8ff]">
                Paused
              </h2>
              <p className="font-serif-story mt-1 text-base italic text-[#cfe2f7]/80">
                Take all the time you need.
              </p>

              <div className="my-5 h-px w-20 bg-[#bfd9f2]/25" />

              <div className="flex w-full flex-col gap-2.5">
                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={closePause}
                  className="fantasy-button flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#30548c]/75 text-sm font-medium hover:bg-[#3a63a2]/85 cursor-pointer"
                >
                  <Play className="pointer-events-none h-4 w-4" />
                  <span className="pointer-events-none">Continue</span>
                </button>

                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSettingsOpen(true);
                  }}
                  className="fantasy-button flex h-11 w-full items-center justify-center gap-2 rounded-full text-sm cursor-pointer"
                >
                  <Settings className="pointer-events-none h-4 w-4" />
                  <span className="pointer-events-none">Settings</span>
                </button>

                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={handleManualSave}
                  className="fantasy-button flex h-11 w-full items-center justify-center gap-2 rounded-full text-sm cursor-pointer"
                >
                  {savedNotice ? (
                    <>
                      <Check className="pointer-events-none h-4 w-4 text-[#bfe8cf]" />
                      <span className="pointer-events-none text-[#e5f8ed]">Saved</span>
                    </>
                  ) : (
                    <>
                      <Save className="pointer-events-none h-4 w-4" />
                      <span className="pointer-events-none">Save</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={handleReturnWelcomeClick}
                  className="fantasy-button flex h-11 w-full items-center justify-center gap-2 rounded-full text-sm text-[#d4e5f8]/88 cursor-pointer"
                >
                  <Home className="pointer-events-none h-4 w-4" />
                  <span className="pointer-events-none">Return to Welcome</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
