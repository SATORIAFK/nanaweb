import { DialogueLine, LetterContent } from './dialogue';

export type DecorationSlot = 'flowers' | 'shelfObject' | 'cushion';

export type FlowerDecorId = 'none' | 'blue_roses' | 'white_peonies' | 'lavender_sprig';
export type ShelfDecorId = 'none' | 'tea_tin' | 'music_box' | 'snowglobe';
export type CushionDecorId = 'none' | 'sky_silk' | 'blush_floral' | 'cream_knit';

export interface CottageDecorations {
  flowers: FlowerDecorId;
  shelfObject: ShelfDecorId;
  cushion: CushionDecorId;
}

export interface DecorationOption<T extends string = string> {
  id: T;
  label: string;
  description: string;
  swatch: string;
}

export const DECORATION_CATALOG: Record<
  DecorationSlot,
  {
    title: string;
    subtitle: string;
    options: DecorationOption[];
  }
> = {
  flowers: {
    title: 'Window Flowers',
    subtitle: 'Resting beside the sunlit pane',
    options: [
      { id: 'none', label: 'Keep clear', description: 'Just the quiet wooden sill', swatch: '#c9b79f' },
      { id: 'blue_roses', label: 'Blue Roses', description: 'Fresh petals from the meadow', swatch: '#8abce8' },
      { id: 'white_peonies', label: 'White Peonies', description: 'Soft cream afternoon blooms', swatch: '#f5efe2' },
      { id: 'lavender_sprig', label: 'Lavender Sprig', description: 'Sweet, calming twilight stems', swatch: '#b9ace0' },
    ],
  },
  shelfObject: {
    title: 'Shelf Keepsake',
    subtitle: 'Placed on the middle bookshelf',
    options: [
      { id: 'none', label: 'Keep clear', description: 'Room for a book to rest', swatch: '#c9b79f' },
      { id: 'tea_tin', label: 'Blue Tea Tin', description: 'Jasmine leaves in painted porcelain', swatch: '#6d9bc7' },
      { id: 'music_box', label: 'Moon Music Box', description: 'Tiny silver key and soft lullaby', swatch: '#d6e3f0' },
      { id: 'snowglobe', label: 'Rose Snowglobe', description: 'Drifting glass shimmer in the light', swatch: '#a9d0f2' },
    ],
  },
  cushion: {
    title: 'Armchair Cushion',
    subtitle: 'Tucked into the cozy reading chair',
    options: [
      { id: 'none', label: 'Keep clear', description: 'Simple woven linen seat', swatch: '#c9b79f' },
      { id: 'sky_silk', label: 'Sky-Blue Silk', description: 'Embroidered with tiny clouds', swatch: '#9bc7eb' },
      { id: 'blush_floral', label: 'Blush Floral', description: 'Soft pink blossoms stitched by hand', swatch: '#ebc5d2' },
      { id: 'cream_knit', label: 'Warm Cream Knit', description: 'Soft, sleepy afternoon comfort', swatch: '#f3ead8' },
    ],
  },
};

export interface CottageLetterData extends LetterContent {
  id: 'cottage_letter_tea' | 'cottage_letter_shelf';
  title: string;
  subtitle: string;
}

/**
 * Two short placeholder letters found inside Little Cottage.
 * Replace the copy later with your personal notes.
 */
export const COTTAGE_LETTERS: Record<CottageLetterData['id'], CottageLetterData> = {
  cottage_letter_tea: {
    id: 'cottage_letter_tea',
    title: 'Note Beside the Teacup',
    subtitle: 'Left on the warm wooden table',
    salutation: 'For a quiet afternoon,',
    paragraphs: [
      'If you made it this far, put your shoulders down for a second. The kettle is only pretending to be busy.',
      'This little room stays warm for you whenever you want a gentler corner of the day.',
      '[Placeholder letter — replace with your personal note.]',
    ],
    closing: 'With gentle warmth,',
    signature: 'A quiet friend',
    isPlaceholder: true,
  },
  cottage_letter_shelf: {
    id: 'cottage_letter_shelf',
    title: 'Folded in the Bookshelf',
    subtitle: 'Tucked between two pale-blue spines',
    salutation: 'Nana,',
    paragraphs: [
      'Some days ask for big answers, and some days only ask for sunlight across a wooden floor and a good chair by the window.',
      'Take whichever page feels lightest today. Nothing here is ever overdue.',
      '[Placeholder letter — replace with your personal note.]',
    ],
    closing: 'Always cheering softly,',
    signature: 'A quiet friend',
    isPlaceholder: true,
  },
};

export const COTTAGE_TEXT = {
  locationTitle: 'Little Cottage',
  locationSubtitle: 'Chapter II · Warm afternoon light',
  arrivalNarration:
    'Sunlight pours through the tall arched window. Even the dust motes seem content to drift slowly here.',
  unlockWhisper: 'The path to Little Cottage is now open on your storybook map.',
  prompts: {
    letterTea: 'Read note by teacup',
    letterShelf: 'Read folded note',
    readingSpot: 'Rest by the window',
    readingStand: 'Stand up',
    decorFlowers: 'Arrange flowers',
    decorShelf: 'Place shelf keepsake',
    decorCushion: 'Pick cushion',
    exitDoor: 'Return to Rose Meadow',
  },
} as const;

export const COTTAGE_READING_DIALOGUE: DialogueLine[] = [
  {
    id: 'cottage-read-1',
    speaker: 'narrator',
    name: 'Sunlit Window Seat',
    text: 'Warm afternoon light pools across the sill while pale-blue curtains drift lazily in the breeze.',
  },
  {
    id: 'cottage-read-2',
    speaker: 'lanlan',
    name: 'Lanlan 蓝蓝',
    text: '慢慢来～ I can guard the sunny patch right here while you rest.',
  },
];

export function getLanlanCottageHint(
  lanlanNamed: boolean,
  blueRoseDiscovered: boolean
): string {
  if (!lanlanNamed && !blueRoseDiscovered) {
    return 'Psst… there is a cozy cottage beyond this meadow! First, check my blue name tag and touch that sparkling blue rose.';
  }
  if (!lanlanNamed) {
    return 'Almost there! You found the blue rose… now try tapping the little blue tag dangling beside my ribbon.';
  }
  if (!blueRoseDiscovered) {
    return 'You know my name now! Go say hello to that sparkling blue rose further along the path, and the cottage path should open.';
  }
  return 'Hehe! The path to Little Cottage is open on your map whenever you want to visit!';
}
