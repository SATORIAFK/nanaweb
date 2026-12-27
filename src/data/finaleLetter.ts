import { LetterContent } from './dialogue';

/**
 * Editable finale letter for the Secret Garden keepsake box.
 *
 * Replace the salutation, lines, closing, and signature below whenever you'd
 * like to add your own personal message for Nana. Every entry in `paragraphs`
 * appears line by line during the Secret Garden finale and is also saved in
 * the Memory Journal under "Little Letters".
 */
export const FINALE_LETTER_TITLE = 'From the Midnight-Blue Keepsake Box';

export const FINALE_LETTER: LetterContent = {
  salutation: 'My dearest Nana,',
  paragraphs: [
    'If you are reading this beneath the Blue Rose Tree, then you followed every petal, note, and wish star all the way here.',
    'Thank you for taking things slowly—for noticing the quiet blue rose, for giving Lanlan his name, and for lingering where the evening felt warm.',
    'I wanted to leave you one small corner of the sky that never rushes you, never asks anything of you, and always welcomes you back.',
    'No matter what kind of day you have, remember: the stars keep gentle watch over you, and you never have to hurry through the dark.',
    '(Placeholder letter — edit src/data/finaleLetter.ts to write your personal message.)',
  ],
  closing: 'Always beside you,',
  signature: 'Yi Chen',
  isPlaceholder: true,
};
