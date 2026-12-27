import { COTTAGE_LETTERS } from './cottage';
import { INVITATION_LETTER, LetterContent } from './dialogue';
import { FINALE_LETTER, FINALE_LETTER_TITLE } from './finaleLetter';
import { hasAllWishStars } from './secretGarden';
import { WISH_STARS } from './starlight';
import { SaveData } from '../systems/save';

export type JournalTabId = 'letters' | 'keepsakes' | 'moments' | 'wishes';

export interface JournalEntryDef {
  id: string;
  tab: JournalTabId;
  title: string;
  subtitle: string;
  body: string;
  letter?: LetterContent;
  wish?: {
    zh: string;
    pinyin: string;
    en: string;
  };
}

export const JOURNAL_TABS: Array<{ id: JournalTabId; label: string }> = [
  { id: 'letters', label: 'Little Letters' },
  { id: 'keepsakes', label: 'Little Keepsakes' },
  { id: 'moments', label: 'Places & Moments' },
  { id: 'wishes', label: 'Little Wishes' },
];

export const JOURNAL_CATALOG: JournalEntryDef[] = [
  // Little Letters
  {
    id: 'letter_invitation',
    tab: 'letters',
    title: 'An Anonymous Invitation',
    subtitle: 'Found floating in a blue envelope',
    body: 'A warm cream note inviting Nana to wander gently into the Rose Meadow.',
    letter: INVITATION_LETTER,
  },
  {
    id: 'letter_cottage_tea',
    tab: 'letters',
    title: COTTAGE_LETTERS.cottage_letter_tea.title,
    subtitle: COTTAGE_LETTERS.cottage_letter_tea.subtitle,
    body: 'A quiet placeholder note resting beside the cottage teacup.',
    letter: COTTAGE_LETTERS.cottage_letter_tea,
  },
  {
    id: 'letter_cottage_shelf',
    tab: 'letters',
    title: COTTAGE_LETTERS.cottage_letter_shelf.title,
    subtitle: COTTAGE_LETTERS.cottage_letter_shelf.subtitle,
    body: 'A folded placeholder note tucked between pale-blue books.',
    letter: COTTAGE_LETTERS.cottage_letter_shelf,
  },
  {
    id: 'letter_finale_yichen',
    tab: 'letters',
    title: FINALE_LETTER_TITLE,
    subtitle: 'Secret Garden · Signed Yi Chen',
    body: 'The keepsake letter lifted from beneath the giant Blue Rose Tree.',
    letter: FINALE_LETTER,
  },

  // Little Keepsakes
  {
    id: 'keepsake_blue_rose',
    tab: 'keepsakes',
    title: 'Pale-Blue Rose',
    subtitle: 'Rose Meadow',
    body: 'A luminous blue rose whose petals shimmered softly the first time Nana touched it.',
  },
  {
    id: 'keepsake_lanlan_tag',
    tab: 'keepsakes',
    title: "Lanlan's Crescent Tag",
    subtitle: 'Tied with a sky-blue ribbon',
    body: 'The tiny blue charm dangling beside Lanlan’s ribbon, revealing his name: Lanlan 蓝蓝.',
  },
  {
    id: 'keepsake_cottage_decor',
    tab: 'keepsakes',
    title: 'A Corner Made Cozy',
    subtitle: 'Little Cottage',
    body: 'Nana placed her first soft decoration inside the sunlit cottage.',
  },

  // Places & Moments
  {
    id: 'moment_meadow_arrival',
    tab: 'moments',
    title: 'Stepping into Rose Meadow',
    subtitle: 'Chapter I',
    body: 'The silver doorway bloomed open onto drifting blue petals and quiet twilight grass.',
  },
  {
    id: 'moment_lanlan_greet',
    tab: 'moments',
    title: 'Meeting a Little Blue Fox',
    subtitle: 'Rose Meadow',
    body: 'A fluffy sky-blue fox noticed Nana from down the path and trotted right over to say hello.',
  },
  {
    id: 'moment_cottage_unlocked',
    tab: 'moments',
    title: 'The Cottage Path Opens',
    subtitle: 'Storybook Map',
    body: 'After naming Lanlan and touching the blue rose, the winding path to Little Cottage brightened.',
  },
  {
    id: 'moment_cottage_arrival',
    tab: 'moments',
    title: 'Warm Afternoon in Little Cottage',
    subtitle: 'Chapter II',
    body: 'Golden sunlight slanted across oak floorboards and pale-blue sheer curtains.',
  },
  {
    id: 'moment_cottage_reading',
    tab: 'moments',
    title: 'A Quiet Reading Hour',
    subtitle: 'Little Cottage',
    body: 'Nana rested on the sunlit window seat while Lanlan stood watch beside the warm breeze.',
  },
  {
    id: 'moment_starlight_unlocked',
    tab: 'moments',
    title: 'The Hilltop Trail Brightens',
    subtitle: 'Storybook Map',
    body: 'After reading both cottage notes, the winding path up to Starlight Hill opened beneath the dusk.',
  },
  {
    id: 'moment_starlight_arrival',
    tab: 'moments',
    title: 'Sunset on Starlight Hill',
    subtitle: 'Chapter III',
    body: 'Blush-gold clouds melted slowly into deep midnight blue while distant stars began to shimmer.',
  },
  {
    id: 'moment_starlight_sit',
    tab: 'moments',
    title: 'Watching Shooting Stars',
    subtitle: 'Starlight Hill',
    body: 'Beside a warm lantern on the ridge, Nana and Lanlan sat quietly as streaks of silver drifted past.',
  },
  {
    id: 'moment_secret_garden_unlocked',
    tab: 'moments',
    title: 'Lanlan’s Glowing Pawprints',
    subtitle: 'Rose Meadow',
    body: 'Once all three wish stars shone together, Lanlan left a sparkling trail behind the rose tree.',
  },
  {
    id: 'moment_secret_garden_arrival',
    tab: 'moments',
    title: 'The Hidden Blue Rose Tree',
    subtitle: 'Chapter IV',
    body: 'Past the rose arch stood a giant Blue Rose Tree surrounded by crystals and hanging crescent moons.',
  },
  {
    id: 'moment_secret_garden_finale',
    tab: 'moments',
    title: 'Beneath the Deep Blue Sky',
    subtitle: 'Secret Garden Finale',
    body: 'Lanlan opened the midnight-blue keepsake box, releasing drifting petals and a letter signed Yi Chen.',
  },

  // Little Wishes
  {
    id: 'wish_calm',
    tab: 'wishes',
    title: WISH_STARS.wish_calm.title,
    subtitle: WISH_STARS.wish_calm.subtitle,
    body: WISH_STARS.wish_calm.note,
    wish: {
      zh: WISH_STARS.wish_calm.zh,
      pinyin: WISH_STARS.wish_calm.pinyin,
      en: WISH_STARS.wish_calm.en,
    },
  },
  {
    id: 'wish_warmth',
    tab: 'wishes',
    title: WISH_STARS.wish_warmth.title,
    subtitle: WISH_STARS.wish_warmth.subtitle,
    body: WISH_STARS.wish_warmth.note,
    wish: {
      zh: WISH_STARS.wish_warmth.zh,
      pinyin: WISH_STARS.wish_warmth.pinyin,
      en: WISH_STARS.wish_warmth.en,
    },
  },
  {
    id: 'wish_starlight',
    tab: 'wishes',
    title: WISH_STARS.wish_starlight.title,
    subtitle: WISH_STARS.wish_starlight.subtitle,
    body: WISH_STARS.wish_starlight.note,
    wish: {
      zh: WISH_STARS.wish_starlight.zh,
      pinyin: WISH_STARS.wish_starlight.pinyin,
      en: WISH_STARS.wish_starlight.en,
    },
  },
];

/**
 * Computes all journal entry IDs earned by the current save state.
 * Ensures older saves automatically backfill everything already discovered.
 */
export function deriveJournalEntries(save: SaveData): string[] {
  const earned = new Set<string>(save.journalEntries);
  const d = save.discoveries;

  if (d.openingCompleted) {
    earned.add('letter_invitation');
    earned.add('moment_meadow_arrival');
  }
  if (d.lanlanGreeted || d.lanlanNamed) {
    earned.add('moment_lanlan_greet');
  }
  if (d.lanlanNamed) {
    earned.add('keepsake_lanlan_tag');
  }
  if (d.blueRoseDiscovered) {
    earned.add('keepsake_blue_rose');
  }
  if (save.unlockedLocations.includes('little_cottage') || (d.lanlanNamed && d.blueRoseDiscovered)) {
    earned.add('moment_cottage_unlocked');
  }
  if (save.cottageEntered) {
    earned.add('moment_cottage_arrival');
  }
  if (save.cottageReadingDone) {
    earned.add('moment_cottage_reading');
  }
  if (save.cottageLettersRead.includes('cottage_letter_tea')) {
    earned.add('letter_cottage_tea');
  }
  if (save.cottageLettersRead.includes('cottage_letter_shelf')) {
    earned.add('letter_cottage_shelf');
  }
  const decor = save.cottageDecorations;
  if (decor.flowers !== 'none' || decor.shelfObject !== 'none' || decor.cushion !== 'none') {
    earned.add('keepsake_cottage_decor');
  }
  if (
    save.unlockedLocations.includes('starlight_hill') ||
    (save.cottageLettersRead.includes('cottage_letter_tea') &&
      save.cottageLettersRead.includes('cottage_letter_shelf'))
  ) {
    earned.add('moment_starlight_unlocked');
  }
  if (save.starlightEntered) {
    earned.add('moment_starlight_arrival');
  }
  if (save.starlightSittingDone) {
    earned.add('moment_starlight_sit');
  }
  for (const starId of save.wishStarsFound) {
    earned.add(starId);
  }
  if (
    save.unlockedLocations.includes('secret_garden') ||
    hasAllWishStars(save.wishStarsFound)
  ) {
    earned.add('moment_secret_garden_unlocked');
  }
  if (save.secretGardenEntered) {
    earned.add('moment_secret_garden_arrival');
  }
  if (save.finaleCompleted) {
    earned.add('moment_secret_garden_finale');
    earned.add('letter_finale_yichen');
  }

  return Array.from(earned);
}
