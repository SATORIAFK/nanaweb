import { WishStarId } from './starlight';

export const ALL_WISH_STAR_IDS: WishStarId[] = [
  'wish_calm',
  'wish_warmth',
  'wish_starlight',
];

export function hasAllWishStars(wishStarsFound: ReadonlyArray<WishStarId>): boolean {
  return ALL_WISH_STAR_IDS.every((id) => wishStarsFound.includes(id));
}

export const SECRET_GARDEN_TEXT = {
  locationTitle: 'Secret Garden',
  locationSubtitle: 'Chapter IV · Beneath the Blue Rose Tree',
  arrivalNarration:
    'The hidden garden opens around a giant Blue Rose Tree. Under its silver crescent charms waits a midnight-blue keepsake box.',
  unlockWhisper:
    'All three wish stars shimmered awake. Follow Lanlan’s glowing pawprints behind the rose tree in Rose Meadow—or open the map.',
  meadowEntranceHint: 'Glowing pawprints slip behind the rose tree…',
  prompts: {
    enterGarden: 'Follow pawprints to Secret Garden',
    openBox: 'Open keepsake box',
    replayBox: 'Replay keepsake box',
    exitGarden: 'Return to Rose Meadow',
  },
  lanlanMagicLine: 'Hehe… ready, Your Highness? Watch closely!',
  finaleEndNarration:
    'The night sky settles softly above the garden. Lanlan curls beside you beneath the blue roses. You can revisit any place—or replay this moment—whenever you like.',
} as const;

export function getLanlanSecretGardenHint(
  wishStarsFound: ReadonlyArray<WishStarId>
): string {
  const remaining = Math.max(0, ALL_WISH_STAR_IDS.length - new Set(wishStarsFound).size);
  if (remaining === 3) {
    return 'Secret Garden sleeps behind the rose tree! Collect all three wish stars on Starlight Hill to wake the path.';
  }
  if (remaining === 2) {
    return 'Two wish stars left on Starlight Hill! Once all three glow in your journal, I’ll lead you to the Secret Garden.';
  }
  if (remaining === 1) {
    return 'Just one wish star left on Starlight Hill! Touch it and watch the rose tree in Rose Meadow.';
  }
  return 'Follow my glowing pawprints behind the rose tree in Rose Meadow—the Secret Garden is waiting!';
}
