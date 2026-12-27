import { CottageDecorations, CottageLetterData, DecorationSlot } from '../data/cottage';
import { WishStarId } from '../data/starlight';
import { LocationId } from './save';

export type InteractableKind =
  | 'lanlan_tag'
  | 'lanlan_pet'
  | 'blue_rose'
  | 'bench'
  | 'cottage_letter_tea'
  | 'cottage_letter_shelf'
  | 'cottage_reading'
  | 'cottage_flowers'
  | 'cottage_shelf'
  | 'cottage_cushion'
  | 'cottage_exit'
  | 'starlight_bench'
  | 'wish_calm'
  | 'wish_warmth'
  | 'wish_starlight'
  | 'garden_entrance'
  | 'garden_keepsake_box'
  | 'garden_exit'
  | null;

export interface NearbyPrompt {
  kind: InteractableKind;
  label: string;
  keyHint: string;
}

export interface DialoguePayload {
  id: string;
  speaker: 'narrator' | 'nana' | 'lanlan';
  name: string;
  text: string;
  secondary?: string;
}

export interface TravelPayload {
  to: LocationId;
  nanaX?: number;
  cottageNanaX?: number;
  starlightNanaX?: number;
  secretGardenNanaX?: number;
  lanlanGreeted?: boolean;
  lanlanNamed?: boolean;
  blueRoseDiscovered?: boolean;
  cottageDecorations?: CottageDecorations;
  cottageLettersRead?: Array<'cottage_letter_tea' | 'cottage_letter_shelf'>;
  cottageEntered?: boolean;
  cottageReadingDone?: boolean;
  starlightEntered?: boolean;
  starlightSittingDone?: boolean;
  wishStarsFound?: WishStarId[];
  secretGardenEntered?: boolean;
  finaleCompleted?: boolean;
  secretGardenUnlocked?: boolean;
  reducedMotion?: boolean;
  paused?: boolean;
}

export type GameEventMap = {
  // React -> Phaser
  'input:move': { direction: -1 | 0 | 1 };
  'input:interact': undefined;
  'input:toggle-sit': undefined;
  'nana:read-letter': { active: boolean };
  'dialogue:closed': { tag?: string };
  'scene:begin': undefined;
  'scene:pause': { paused: boolean };
  'scene:reduced-motion': { enabled: boolean };
  'scene:request-save': { reason: 'manual' | 'return_welcome' | 'travel' };
  'scene:apply-save': {
    nanaX: number;
    lanlanGreeted: boolean;
    lanlanNamed: boolean;
    blueRoseDiscovered: boolean;
  };
  'scene:reset-fresh': undefined;
  'scene:travel': TravelPayload;
  'cottage:decor-changed': CottageDecorations;
  'meadow:secret-garden-unlocked': { unlocked: boolean; entered?: boolean };

  // Phaser -> React
  'prompt:change': NearbyPrompt | null;
  'dialogue:open': {
    lines: DialoguePayload[];
    tag?: string;
  };
  'nametag:reveal': {
    name: string;
    line: string;
    secondary?: string;
  };
  'narration:flash': {
    text: string;
    durationMs?: number;
  };
  'cottage:open-letter': { letterId: CottageLetterData['id'] };
  'cottage:open-decor': { slot: DecorationSlot };
  'cottage:exit-request': undefined;
  'garden:enter-request': undefined;
  'garden:exit-request': undefined;
  'garden:open-finale-letter': undefined;
  'garden:finale-letter-closed': undefined;
  'starlight:open-wish': { starId: WishStarId };
  'save:snapshot': {
    location: LocationId;
    nanaX?: number;
    cottageNanaX?: number;
    starlightNanaX?: number;
    secretGardenNanaX?: number;
    lanlanGreeted: boolean;
    lanlanNamed: boolean;
    blueRoseDiscovered: boolean;
    cottageReadingDone?: boolean;
    starlightSittingDone?: boolean;
    wishStarsFound?: WishStarId[];
    finaleCompleted?: boolean;
    reason: 'auto' | 'manual' | 'return_welcome' | 'travel';
  };
  'state:lanlan-named': boolean;
  'state:rose-discovered': boolean;
  'state:nana-sitting': boolean;
  'walk-hint:dismiss': undefined;
  'perf:fps': { fps: number; lowPerf: boolean };
  'audio:sfx': {
    kind: 'step' | 'chime' | 'rose' | 'fox' | 'paper' | 'doorway' | 'sit';
  };
  'scene:ready': { location: LocationId };
};

type Listener<T> = (payload: T) => void;

class TypedGameBus {
  private listeners = new Map<string, Set<Listener<unknown>>>();
  public sceneStarted = false;

  on<K extends keyof GameEventMap>(
    event: K,
    listener: Listener<GameEventMap[K]>
  ): () => void {
    const key = String(event);
    let set = this.listeners.get(key);
    if (!set) {
      set = new Set();
      this.listeners.set(key, set);
    }
    set.add(listener as Listener<unknown>);
    return () => {
      set?.delete(listener as Listener<unknown>);
    };
  }

  emit<K extends keyof GameEventMap>(
    event: K,
    ...args: GameEventMap[K] extends undefined ? [] : [GameEventMap[K]]
  ): void {
    if (event === 'scene:begin') {
      this.sceneStarted = true;
    }
    const set = this.listeners.get(String(event));
    if (!set) return;
    const payload = args[0] as unknown;
    set.forEach((listener) => listener(payload));
  }

  clear(): void {
    this.listeners.clear();
    this.sceneStarted = false;
  }
}

export const gameBus = new TypedGameBus();
