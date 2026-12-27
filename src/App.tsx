import { useCallback, useEffect, useRef, useState } from 'react';
import { OpeningSequence } from './components/OpeningSequence';
import { PhaserGame } from './components/PhaserGame';
import { StorybookUI } from './components/StorybookUI';
import { WelcomeScreen } from './components/WelcomeScreen';
import {
  CottageLetterData,
  DecorationSlot,
} from './data/cottage';
import { deriveJournalEntries } from './data/journal';
import { hasAllWishStars } from './data/secretGarden';
import { audioSystem } from './systems/audio';
import { recordLastAction } from './systems/crashReporter';
import { gameBus } from './systems/gameBus';
import {
  clearSave,
  createDefaultSave,
  GameSettings,
  loadSave,
  LocationId,
  SaveData,
  writeSave,
} from './systems/save';

type AppScreen = 'opening' | 'welcome' | 'playing';

function normalizeWithJournal(save: SaveData): SaveData {
  const unlocked = new Set<LocationId>(save.unlockedLocations);
  unlocked.add('rose_meadow');
  if (save.discoveries.lanlanNamed && save.discoveries.blueRoseDiscovered) {
    unlocked.add('little_cottage');
  }
  if (
    save.cottageLettersRead.includes('cottage_letter_tea') &&
    save.cottageLettersRead.includes('cottage_letter_shelf')
  ) {
    unlocked.add('starlight_hill');
  }
  if (hasAllWishStars(save.wishStarsFound)) {
    unlocked.add('secret_garden');
  }
  const withUnlocks: SaveData = {
    ...save,
    unlockedLocations: Array.from(unlocked),
  };
  return {
    ...withUnlocks,
    journalEntries: deriveJournalEntries(withUnlocks),
  };
}

function initBootState(): { save: SaveData; initialScreen: AppScreen } {
  const existing = loadSave();
  if (existing) {
    const synced = normalizeWithJournal(existing);
    return {
      save: synced,
      initialScreen: synced.discoveries.openingCompleted ? 'welcome' : 'opening',
    };
  }
  return {
    save: createDefaultSave(),
    initialScreen: 'opening',
  };
}

export default function App() {
  const bootRef = useRef<{ save: SaveData; initialScreen: AppScreen } | null>(null);
  if (!bootRef.current) {
    bootRef.current = initBootState();
  }

  const [screen, setScreen] = useState<AppScreen>(bootRef.current.initialScreen);
  const [openingKey, setOpeningKey] = useState(0);
  const [saveData, setSaveData] = useState<SaveData>(bootRef.current.save);
  const [muted, setMuted] = useState<boolean>(bootRef.current.save.settings.muted);
  const [cottageUnlockToast, setCottageUnlockToast] = useState(false);
  const [starlightUnlockToast, setStarlightUnlockToast] = useState(false);
  const [gardenUnlockToast, setGardenUnlockToast] = useState(false);
  const [showCottageUnlockAnim, setShowCottageUnlockAnim] = useState(false);
  const [showStarlightUnlockAnim, setShowStarlightUnlockAnim] = useState(false);
  const [showGardenUnlockAnim, setShowGardenUnlockAnim] = useState(false);

  const saveRef = useRef<SaveData>(bootRef.current.save);
  const screenRef = useRef<AppScreen>(bootRef.current.initialScreen);
  const pendingTravelRef = useRef<LocationId | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const persistSave = useCallback((candidate: SaveData): SaveData => {
    const wasCottageUnlocked = saveRef.current.unlockedLocations.includes('little_cottage');
    const wasStarlightUnlocked = saveRef.current.unlockedLocations.includes('starlight_hill');
    const wasGardenUnlocked = saveRef.current.unlockedLocations.includes('secret_garden');
    const synced = normalizeWithJournal(candidate);
    const nowCottageUnlocked = synced.unlockedLocations.includes('little_cottage');
    const nowStarlightUnlocked = synced.unlockedLocations.includes('starlight_hill');
    const nowGardenUnlocked = synced.unlockedLocations.includes('secret_garden');

    saveRef.current = synced;
    setSaveData(synced);
    writeSave(synced);

    if (!wasCottageUnlocked && nowCottageUnlocked) {
      setCottageUnlockToast(true);
      setShowCottageUnlockAnim(true);
      audioSystem.playSfx('chime');
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      toastTimerRef.current = window.setTimeout(() => {
        setCottageUnlockToast(false);
        toastTimerRef.current = null;
      }, 9000);
    }

    if (!wasStarlightUnlocked && nowStarlightUnlocked) {
      setStarlightUnlockToast(true);
      setShowStarlightUnlockAnim(true);
      audioSystem.playSfx('chime');
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      toastTimerRef.current = window.setTimeout(() => {
        setStarlightUnlockToast(false);
        toastTimerRef.current = null;
      }, 9000);
    }

    if (!wasGardenUnlocked && nowGardenUnlocked) {
      setGardenUnlockToast(true);
      setShowGardenUnlockAnim(true);
      audioSystem.playSfx('chime');
      gameBus.emit('meadow:secret-garden-unlocked', {
        unlocked: true,
        entered: synced.secretGardenEntered,
      });
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      toastTimerRef.current = window.setTimeout(() => {
        setGardenUnlockToast(false);
        toastTimerRef.current = null;
      }, 10500);
    }

    return synced;
  }, []);

  const applyReducedMotion = useCallback((enabled: boolean) => {
    document.documentElement.classList.toggle('reduced-motion', enabled);
    gameBus.emit('scene:reduced-motion', { enabled });
  }, []);

  const triggerTravel = useCallback((target: LocationId, current: SaveData) => {
    recordLastAction(`app:travel:${target}`);
    const next: SaveData = {
      ...current,
      location: target,
      cottageEntered: current.cottageEntered || target === 'little_cottage',
      starlightEntered: current.starlightEntered || target === 'starlight_hill',
      secretGardenEntered: current.secretGardenEntered || target === 'secret_garden',
    };
    const saved = persistSave(next);
    gameBus.emit('scene:travel', {
      to: target,
      nanaX: saved.nanaX,
      cottageNanaX: saved.cottageNanaX,
      starlightNanaX: saved.starlightNanaX,
      secretGardenNanaX: saved.secretGardenNanaX,
      lanlanGreeted: saved.discoveries.lanlanGreeted,
      lanlanNamed: saved.discoveries.lanlanNamed,
      blueRoseDiscovered: saved.discoveries.blueRoseDiscovered,
      cottageDecorations: saved.cottageDecorations,
      cottageLettersRead: saved.cottageLettersRead,
      cottageEntered: saved.cottageEntered,
      cottageReadingDone: saved.cottageReadingDone,
      starlightEntered: saved.starlightEntered,
      starlightSittingDone: saved.starlightSittingDone,
      secretGardenEntered: saved.secretGardenEntered,
      finaleCompleted: saved.finaleCompleted,
      secretGardenUnlocked: saved.unlockedLocations.includes('secret_garden'),
      wishStarsFound: saved.wishStarsFound,
      reducedMotion: saved.settings.reducedMotion,
      paused: false,
    });
  }, [persistSave]);

  useEffect(() => {
    screenRef.current = screen;
  }, [screen]);

  // Apply initial settings & subscribe to audio, FPS, scene lifecycle, and snapshots
  useEffect(() => {
    const initialSettings = saveRef.current.settings;
    audioSystem.applySettings(initialSettings);
    applyReducedMotion(initialSettings.reducedMotion);

    const unsubscribeAudio = audioSystem.subscribe((nextMuted) => {
      setMuted(nextMuted);
    });
    const unsubscribeReady = gameBus.on('scene:ready', ({ location }) => {
      gameBus.emit('scene:reduced-motion', {
        enabled: saveRef.current.settings.reducedMotion,
      });
      if (screenRef.current === 'playing' && saveRef.current.discoveries.openingCompleted) {
        const current = saveRef.current;
        if (
          current.location === 'secret_garden' &&
          location === 'rose_meadow' &&
          current.unlockedLocations.includes('secret_garden')
        ) {
          triggerTravel('secret_garden', current);
        } else if (
          current.location === 'starlight_hill' &&
          location === 'rose_meadow' &&
          current.unlockedLocations.includes('starlight_hill')
        ) {
          triggerTravel('starlight_hill', current);
        } else if (
          current.location === 'little_cottage' &&
          location === 'rose_meadow' &&
          current.unlockedLocations.includes('little_cottage')
        ) {
          triggerTravel('little_cottage', current);
        } else if (location === 'rose_meadow') {
          gameBus.emit('scene:apply-save', {
            nanaX: current.nanaX,
            lanlanGreeted: current.discoveries.lanlanGreeted,
            lanlanNamed: current.discoveries.lanlanNamed,
            blueRoseDiscovered: current.discoveries.blueRoseDiscovered,
          });
          gameBus.emit('meadow:secret-garden-unlocked', {
            unlocked: current.unlockedLocations.includes('secret_garden'),
            entered: current.secretGardenEntered,
          });
          gameBus.emit('scene:pause', { paused: false });
        }
      }
    });
    const unsubscribeExitCottage = gameBus.on('cottage:exit-request', () => {
      triggerTravel('rose_meadow', saveRef.current);
    });
    const unsubscribeEnterGarden = gameBus.on('garden:enter-request', () => {
      if (!saveRef.current.unlockedLocations.includes('secret_garden')) return;
      audioSystem.playSfx('doorway');
      triggerTravel('secret_garden', saveRef.current);
    });
    const unsubscribeExitGarden = gameBus.on('garden:exit-request', () => {
      audioSystem.playSfx('doorway');
      triggerTravel('rose_meadow', saveRef.current);
    });
    const unsubscribeSnapshot = gameBus.on(
      'save:snapshot',
      ({
        location,
        nanaX,
        cottageNanaX,
        starlightNanaX,
        secretGardenNanaX,
        lanlanGreeted,
        lanlanNamed,
        blueRoseDiscovered,
        cottageReadingDone,
        starlightSittingDone,
        finaleCompleted,
        wishStarsFound,
        reason,
      }) => {
        const mergedWishStars = Array.from(
          new Set([...saveRef.current.wishStarsFound, ...(wishStarsFound ?? [])])
        );
        const next: SaveData = {
          ...saveRef.current,
          location,
          nanaX: typeof nanaX === 'number' ? nanaX : saveRef.current.nanaX,
          cottageNanaX:
            typeof cottageNanaX === 'number' ? cottageNanaX : saveRef.current.cottageNanaX,
          starlightNanaX:
            typeof starlightNanaX === 'number' ? starlightNanaX : saveRef.current.starlightNanaX,
          secretGardenNanaX:
            typeof secretGardenNanaX === 'number'
              ? secretGardenNanaX
              : saveRef.current.secretGardenNanaX,
          cottageReadingDone: saveRef.current.cottageReadingDone || Boolean(cottageReadingDone),
          starlightSittingDone:
            saveRef.current.starlightSittingDone || Boolean(starlightSittingDone),
          finaleCompleted: saveRef.current.finaleCompleted || Boolean(finaleCompleted),
          wishStarsFound: mergedWishStars,
          discoveries: {
            ...saveRef.current.discoveries,
            openingCompleted: true,
            lanlanGreeted: saveRef.current.discoveries.lanlanGreeted || lanlanGreeted,
            lanlanNamed: saveRef.current.discoveries.lanlanNamed || lanlanNamed,
            blueRoseDiscovered:
              saveRef.current.discoveries.blueRoseDiscovered || blueRoseDiscovered,
          },
        };
        const saved = persistSave(next);

        if (reason === 'return_welcome') {
          gameBus.emit('scene:pause', { paused: true });
          setScreen('welcome');
        } else if (reason === 'travel' && pendingTravelRef.current) {
          const target = pendingTravelRef.current;
          pendingTravelRef.current = null;
          triggerTravel(target, saved);
        }
      }
    );

    return () => {
      unsubscribeAudio();
      unsubscribeReady();
      unsubscribeExitCottage();
      unsubscribeEnterGarden();
      unsubscribeExitGarden();
      unsubscribeSnapshot();
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      audioSystem.dispose();
    };
  }, [applyReducedMotion, persistSave, triggerTravel]);

  const handleUpdateSettings = (patch: Partial<GameSettings>) => {
    const nextSettings: GameSettings = {
      ...saveRef.current.settings,
      ...patch,
    };
    audioSystem.applySettings(nextSettings);
    if (patch.reducedMotion !== undefined) {
      applyReducedMotion(nextSettings.reducedMotion);
    }
    persistSave({
      ...saveRef.current,
      settings: nextSettings,
    });
  };

  const handleToggleMute = () => {
    handleUpdateSettings({ muted: !saveRef.current.settings.muted });
  };

  const handleEnterMeadowFromOpening = () => {
    const next: SaveData = {
      ...saveRef.current,
      location: 'rose_meadow',
      nanaX: 295,
      discoveries: {
        openingCompleted: true,
        lanlanGreeted: false,
        lanlanNamed: false,
        blueRoseDiscovered: false,
      },
    };
    persistSave(next);
    setScreen('playing');
    gameBus.emit('scene:pause', { paused: false });
    gameBus.emit('scene:begin');
  };

  const handleContinueAdventure = () => {
    const current = saveRef.current;
    audioSystem.unlock();
    audioSystem.applySettings(current.settings);
    audioSystem.enterMeadow();
    applyReducedMotion(current.settings.reducedMotion);
    setScreen('playing');

    if (current.location === 'secret_garden' && current.unlockedLocations.includes('secret_garden')) {
      triggerTravel('secret_garden', current);
    } else if (current.location === 'starlight_hill' && current.unlockedLocations.includes('starlight_hill')) {
      triggerTravel('starlight_hill', current);
    } else if (current.location === 'little_cottage' && current.unlockedLocations.includes('little_cottage')) {
      triggerTravel('little_cottage', current);
    } else {
      gameBus.emit('scene:apply-save', {
        nanaX: current.nanaX,
        lanlanGreeted: current.discoveries.lanlanGreeted,
        lanlanNamed: current.discoveries.lanlanNamed,
        blueRoseDiscovered: current.discoveries.blueRoseDiscovered,
      });
      gameBus.emit('meadow:secret-garden-unlocked', {
        unlocked: current.unlockedLocations.includes('secret_garden'),
        entered: current.secretGardenEntered,
      });
      gameBus.emit('scene:pause', { paused: false });
      gameBus.emit('scene:begin');
    }
  };

  const handleSelectLocation = (loc: LocationId) => {
    recordLastAction(`map:select:${loc}`);
    if (!saveRef.current.unlockedLocations.includes(loc)) return;
    if (loc === saveRef.current.location) {
      gameBus.emit('scene:pause', { paused: false });
      return;
    }
    pendingTravelRef.current = loc;
    audioSystem.playSfx('doorway');
    gameBus.emit('scene:request-save', { reason: 'travel' });
  };

  const handleSelectDecoration = useCallback(
    (slot: DecorationSlot, optionId: string) => {
      const nextDecor = {
        ...saveRef.current.cottageDecorations,
        [slot]: optionId,
      } as SaveData['cottageDecorations'];
      persistSave({
        ...saveRef.current,
        cottageDecorations: nextDecor,
      });
      gameBus.emit('cottage:decor-changed', nextDecor);
    },
    [persistSave]
  );

  const handleCottageLetterRead = useCallback(
    (letterId: CottageLetterData['id']) => {
      if (saveRef.current.cottageLettersRead.includes(letterId)) return;
      persistSave({
        ...saveRef.current,
        cottageLettersRead: [...saveRef.current.cottageLettersRead, letterId],
      });
    },
    [persistSave]
  );

  const handleStartOver = () => {
    clearSave();
    const fresh = createDefaultSave();
    saveRef.current = fresh;
    setSaveData(fresh);
    setCottageUnlockToast(false);
    setStarlightUnlockToast(false);
    setGardenUnlockToast(false);
    setShowCottageUnlockAnim(false);
    setShowStarlightUnlockAnim(false);
    setShowGardenUnlockAnim(false);
    audioSystem.applySettings(fresh.settings);
    applyReducedMotion(fresh.settings.reducedMotion);
    gameBus.sceneStarted = false;
    gameBus.emit('meadow:secret-garden-unlocked', { unlocked: false, entered: false });
    gameBus.emit('scene:travel', { to: 'rose_meadow' });
    gameBus.emit('scene:reset-fresh');
    gameBus.emit('scene:pause', { paused: false });
    setOpeningKey((k) => k + 1);
    setScreen('opening');
  };

  const handleReturnToWelcome = () => {
    gameBus.emit('scene:request-save', { reason: 'return_welcome' });
  };

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#091326]">
      {/* Live Phaser world mounts immediately behind menus so transitions stay seamless */}
      <PhaserGame />

      {/* Returning player Welcome screen */}
      {screen === 'welcome' && (
        <WelcomeScreen
          save={saveData}
          onContinue={handleContinueAdventure}
          onStartOver={handleStartOver}
        />
      )}

      {/* First-time Opening floating envelope -> parchment letter -> glowing doorway */}
      {screen === 'opening' && (
        <OpeningSequence
          key={openingKey}
          muted={muted}
          onToggleMute={handleToggleMute}
          onEnterMeadow={handleEnterMeadowFromOpening}
        />
      )}

      {/* Translucent blue fantasy UI, Map, Journal, Decor, Wishes, Pause & Settings */}
      <StorybookUI
        visible={screen === 'playing'}
        muted={muted}
        currentLocation={saveData.location}
        unlockedLocations={saveData.unlockedLocations}
        lanlanNamedInitial={saveData.discoveries.lanlanNamed}
        blueRoseDiscovered={saveData.discoveries.blueRoseDiscovered}
        journalEntries={saveData.journalEntries}
        cottageDecorations={saveData.cottageDecorations}
        cottageLettersRead={saveData.cottageLettersRead}
        wishStarsFound={saveData.wishStarsFound}
        cottageUnlockToast={cottageUnlockToast}
        starlightUnlockToast={starlightUnlockToast}
        gardenUnlockToast={gardenUnlockToast}
        showCottageUnlockAnim={showCottageUnlockAnim}
        showStarlightUnlockAnim={showStarlightUnlockAnim}
        showGardenUnlockAnim={showGardenUnlockAnim}
        settings={saveData.settings}
        onToggleMute={handleToggleMute}
        onUpdateSettings={handleUpdateSettings}
        onSelectLocation={handleSelectLocation}
        onSelectDecoration={handleSelectDecoration}
        onCottageLetterRead={handleCottageLetterRead}
        onDismissUnlockToast={() => setCottageUnlockToast(false)}
        onDismissStarlightToast={() => setStarlightUnlockToast(false)}
        onDismissGardenToast={() => setGardenUnlockToast(false)}
        onUnlockAnimComplete={() => setShowCottageUnlockAnim(false)}
        onStarlightUnlockAnimComplete={() => setShowStarlightUnlockAnim(false)}
        onGardenUnlockAnimComplete={() => setShowGardenUnlockAnim(false)}
        onReturnToWelcome={handleReturnToWelcome}
      />
    </main>
  );
}
