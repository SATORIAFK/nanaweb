import { DialogueLine } from './dialogue';

export type WishStarId = 'wish_calm' | 'wish_warmth' | 'wish_starlight';

export interface WishStarData {
  id: WishStarId;
  title: string;
  subtitle: string;
  zh: string;
  pinyin: string;
  en: string;
  note: string;
  /** Normalized position across the Starlight Hill 16:9 sky */
  u: number;
  v: number;
  color: number;
}

/**
 * Three gentle wish stars scattered across Starlight Hill.
 * Each pairs a short Chinese phrase with pinyin and English.
 */
export const WISH_STARS: Record<WishStarId, WishStarData> = {
  wish_calm: {
    id: 'wish_calm',
    title: 'Star of Quiet Steps',
    subtitle: 'First wish star · Starlight Hill',
    zh: '慢慢来',
    pinyin: 'màn màn lái',
    en: 'Take it slowly; there is no need to hurry.',
    note: 'A reminder that the softest pace is always enough.',
    u: 0.23,
    v: 0.30,
    color: 0xdff0ff,
  },
  wish_warmth: {
    id: 'wish_warmth',
    title: 'Star of Peace & Joy',
    subtitle: 'Second wish star · Starlight Hill',
    zh: '平安喜乐',
    pinyin: 'píng ān xǐ lè',
    en: 'May you always know peace and quiet joy.',
    note: 'Tucked into the lavender dusk like a warm lantern.',
    u: 0.49,
    v: 0.21,
    color: 0xffe8c2,
  },
  wish_starlight: {
    id: 'wish_starlight',
    title: 'Star of Bright Days',
    subtitle: 'Third wish star · Starlight Hill',
    zh: '星光不负你',
    pinyin: 'xīng guāng bù fù nǐ',
    en: 'Even the starlight keeps gentle watch over you.',
    note: 'Glowing softly above the ridge where the moon rests.',
    u: 0.84,
    v: 0.26,
    color: 0xd8d0ff,
  },
};

export const WISH_STAR_LIST: WishStarData[] = [
  WISH_STARS.wish_calm,
  WISH_STARS.wish_warmth,
  WISH_STARS.wish_starlight,
];

export const STARLIGHT_TEXT = {
  locationTitle: 'Starlight Hill',
  locationSubtitle: 'Chapter III · Sunset to starry night',
  arrivalNarration:
    'Warm sunset clouds soften into indigo. Above the hillside, three quiet stars wait to be whispered to.',
  unlockWhisper: 'The path to Starlight Hill is now open on your storybook map.',
  prompts: {
    sitSpot: 'Rest by the lantern bench',
    sitStand: 'Stand up',
    wishStar: 'Touch wish star',
    revisitWish: 'Recall wish star',
  },
} as const;

export const STARLIGHT_SIT_DIALOGUE: DialogueLine[] = [
  {
    id: 'starlight-sit-1',
    speaker: 'narrator',
    name: 'Lantern Bench',
    text: 'The lantern hums softly beside you while the sky turns slowly from blush gold to deep midnight blue.',
  },
  {
    id: 'starlight-sit-2',
    speaker: 'lanlan',
    name: 'Lanlan 蓝蓝',
    text: 'Look, Nanaaa! A shooting star! Make a wish—or just sit here with me. Both are perfect.',
  },
];

export function getLanlanStarlightHint(
  cottageLettersRead: ReadonlyArray<'cottage_letter_tea' | 'cottage_letter_shelf'>
): string {
  const readTea = cottageLettersRead.includes('cottage_letter_tea');
  const readShelf = cottageLettersRead.includes('cottage_letter_shelf');
  if (!readTea && !readShelf) {
    return 'Psst… Starlight Hill opens once you read both notes inside Little Cottage—one by the teacup and one tucked in the bookshelf!';
  }
  if (!readTea) {
    return 'One note left! Peek beside the teacup in Little Cottage, and the trail up to Starlight Hill should open.';
  }
  if (!readShelf) {
    return 'Almost there! Look for the folded note tucked in Little Cottage’s bookshelf to brighten the path to Starlight Hill.';
  }
  return 'Hehe! Starlight Hill is glowing on your storybook map whenever you want to watch the stars!';
}
