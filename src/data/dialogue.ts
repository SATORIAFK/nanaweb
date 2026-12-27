export type SpeakerId = 'narrator' | 'nana' | 'lanlan';

export interface DialogueLine {
  id: string;
  speaker: SpeakerId;
  name: string;
  text: string;
  secondary?: string;
}

export interface LetterContent {
  salutation: string;
  paragraphs: string[];
  closing: string;
  signature: string;
  isPlaceholder: boolean;
}

/**
 * Opening sequence copy and short placeholder invitation letter.
 * Structured so English / Simplified Chinese localization can be added cleanly later.
 */
export const OPENING_COPY = {
  kicker: 'A little something has found its way to you...',
  openEnvelopePrompt: 'Click to open',
  openEnvelopePromptTouch: 'Tap to open',
  enterMeadowButton: 'Step through the doorway',
  doorwayWhisper: 'The meadow has been waiting quietly for you.',
} as const;

export const INVITATION_LETTER: LetterContent = {
  salutation: 'Dearest Nana,',
  paragraphs: [
    'Whenever the world feels a little too loud or asks too much of you, there is a small blue meadow tucked just beyond this fold of paper.',
    'There is nothing to finish here, and nowhere you need to rush. Just gentle petals, soft light, and a small companion who has been hoping to meet you.',
    '[Placeholder note — your personal letter will live here.]',
  ],
  closing: 'Whenever you are ready,',
  signature: 'A quiet friend',
  isPlaceholder: true,
};

export const SCENE_TEXT = {
  locationTitle: 'Rose Meadow',
  locationSubtitle: 'Chapter I · Where blue roses drift',
  controlsDesktop: 'Tap to walk · Optional: A/D or Arrows · E/Space',
  controlsMobile: 'Tap where you want to go.',
  tapHint: 'Tap where you want to go.',
  arrivalNarration:
    'The wind carries the scent of soft rain and pale blue roses. There is nowhere you have to be.',
} as const;

export const LANLAN_DIALOGUE = {
  firstGreeting: [
    {
      id: 'lanlan-greet-1',
      speaker: 'lanlan',
      name: 'Little Blue Fox',
      text: 'Oh! Someone really came through the silver doorway!',
    },
    {
      id: 'lanlan-greet-2',
      speaker: 'lanlan',
      name: 'Little Blue Fox',
      text: 'Hehe! Follow me, Your Highness! This meadow is much nicer with company.',
    },
    {
      id: 'lanlan-greet-3',
      speaker: 'narrator',
      name: 'Rose Meadow',
      text: 'A tiny blue ribbon glints beneath his fluffy chin. Something faint is written on the tag attached to it.',
    },
  ] satisfies DialogueLine[],

  nameTagReveal: {
    id: 'lanlan-name-reveal',
    speaker: 'lanlan',
    name: 'Lanlan 蓝蓝',
    text: "Hehe! You found it! That's my name!",
    secondary: 'Crescent-moon charm · Bound with a sky-blue ribbon',
  } satisfies DialogueLine,

  petReactions: [
    {
      id: 'lanlan-pet-1',
      speaker: 'lanlan',
      name: 'Lanlan 蓝蓝',
      text: '慢慢来～ There is no need to hurry. The sky is happy to sit with us.',
    },
    {
      id: 'lanlan-pet-2',
      speaker: 'lanlan',
      name: 'Lanlan 蓝蓝',
      text: 'Mmm… that feels like warm sunlight on my ears.',
    },
    {
      id: 'lanlan-pet-3',
      speaker: 'lanlan',
      name: 'Lanlan 蓝蓝',
      text: 'Nanaaa! I found a petal shaped like a little crescent!',
    },
  ] satisfies DialogueLine[],
};

export const BLUE_ROSE_DIALOGUE = {
  firstInspect: [
    {
      id: 'rose-1',
      speaker: 'narrator',
      name: 'The Sparkling Blue Rose',
      text: 'Among the soft twilight grass blooms a single pale-blue rose, humming gently with quiet silver light.',
    },
    {
      id: 'rose-2',
      speaker: 'nana',
      name: 'Nana',
      text: 'Even its shadow looks calm here… I think I could stay for a while.',
    },
    {
      id: 'rose-3',
      speaker: 'lanlan',
      name: 'Lanlan',
      text: "Nanaaa! I found something too—well, you found this one first. Doesn't it smell like a good dream?",
    },
  ] satisfies DialogueLine[],

  revisitInspect: [
    {
      id: 'rose-revisit',
      speaker: 'narrator',
      name: 'The Sparkling Blue Rose',
      text: 'Its petals catch the breeze and shimmer once, soft as a whispered promise.',
    },
  ] satisfies DialogueLine[],
};

export const BENCH_DIALOGUE: DialogueLine[] = [
  {
    id: 'bench-1',
    speaker: 'narrator',
    name: 'Garden Bench',
    text: 'A weathered wooden bench rests beneath the willow drift. A quiet place to breathe and watch the petals pass.',
  },
];

export const INTERACTION_PROMPTS = {
  nameTag: 'Check blue name tag',
  petLanlan: 'Pet fox',
  petLanlanNamed: 'Pet Lanlan',
  blueRose: 'Touch the blue rose',
  benchSit: 'Sit for a moment',
  benchStand: 'Stand up',
} as const;
