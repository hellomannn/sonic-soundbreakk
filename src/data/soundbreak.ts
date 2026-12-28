export interface NarrativeBeat {
  id: string;
  indexLabel: string;
  headline: string;
  visualType: 'sky' | 'stance' | 'shadow-tone' | 'emblem' | 'climax';
}

/**
 * 5 background MP3 tracks cycled silently 24/7 in continuous order.
 * Never exposed in UI copy or controls.
 */
export const BACKGROUND_TRACK_URLS: readonly string[] = [
  'https://sonicsoundbreak.lovable.app/__l5e/assets-v1/5f24e74b-c3ae-4a07-abd4-90da5b7b5cae/Sonic_movie_2_-_Emerald_Hill_Zone__full_theme__43848d6c.mp3',
  'https://sonicsoundbreak.lovable.app/__l5e/assets-v1/3ea5a77c-0748-404f-be80-542f8af74912/LIVE_AND_LEARN_Junkie_XL_Sonic_3_movie_Oficial_Soundtrack_0082408d.mp3',
  'https://sonicsoundbreak.lovable.app/__l5e/assets-v1/b680eee3-427f-4960-a8be-06bbc53c6d1b/Escape_From_the_City__City_Escape__-_Sonic_Adventure_2__OST__7d408f98.mp3',
  'https://sonicsoundbreak.lovable.app/__l5e/assets-v1/e59c391e-e0d8-41dc-80c8-a69cfd152b6c/Sonic_Mania_OST_-_Studiopolis_Act_2_1e278fb4.mp3',
  'https://sonicsoundbreak.lovable.app/__l5e/assets-v1/e4083e02-f759-4e53-a835-3f146a6e1dc8/Sonic_-_Marble_Orchestra_3caa9724.mp3',
];

/**
 * Strictly verbatim promo lines provided by the creator — zero plot spoilers added.
 */
export const NARRATIVE_BEATS: NarrativeBeat[] = [
  {
    id: 'beat-1',
    indexLabel: '01',
    headline: "Something Has Taken the Death Egg, You Won't Believe Who..",
    visualType: 'sky',
  },
  {
    id: 'beat-2',
    indexLabel: '02',
    headline: 'Watch as Sonic tries to find why,',
    visualType: 'stance',
  },
  {
    id: 'beat-3',
    indexLabel: '03',
    headline: 'Shadow battling his deepest darkness,',
    visualType: 'shadow-tone',
  },
  {
    id: 'beat-4',
    indexLabel: '04',
    headline: 'and the thing plotting its ultimate revenge.',
    visualType: 'emblem',
  },
  {
    id: 'beat-5',
    indexLabel: '05',
    headline: 'Sonic Soundbreak is here..',
    visualType: 'climax',
  },
];

/**
 * Every single visual asset has its background removed cleanly to transparent PNG.
 */
export const PROCESSED_ASSETS = {
  logo: '/assets/processed/logo-soundbreak-transparent.png',
  sonicLeap: '/assets/processed/sonic-leap-transparent.png',
  sonicStance: '/assets/processed/sonic-stance-transparent.png',
  sonicSky: '/assets/processed/sonic-sky-transparent.png',
  emblem: '/assets/processed/sonic-emblem-transparent.png',
  shadowPortrait: '/assets/processed/shadow-portrait.png',
  sonicIdle: '/assets/processed/sprite-idle.png',
  sonicRun: '/assets/processed/sprite-run.png',
  sonicSpin: '/assets/processed/sprite-spin.png',
  shadowIdle: '/assets/processed/shadow-idle.png',
  shadowRun: '/assets/processed/shadow-run.png',
  shadowDash: '/assets/processed/shadow-dash.png',
} as const;

/**
 * Key art backdrop URLs resolved directly from the original asset manifests.
 */
export const KEY_ART = {
  heroBackdrop:
    'https://sonicsoundbreak.lovable.app/__l5e/assets-v1/24eb6278-d181-4a44-85dd-52fa1397dbca/hero_speed_backdrop_1798372678021.jpg',
  chapterCobalt:
    'https://sonicsoundbreak.lovable.app/__l5e/assets-v1/5b117365-2795-4f09-8613-b855cdb41288/chapter_cobalt_bg_1798372678912.jpg',
  chapterShadow:
    'https://sonicsoundbreak.lovable.app/__l5e/assets-v1/d2cd2e79-4b7a-4fd8-81c3-1c624ce1ff7d/chapter_shadow_bg_1798372679570.jpg',
  arcadeBanner:
    'https://sonicsoundbreak.lovable.app/__l5e/assets-v1/acc0182c-ed90-481d-adb0-6200c4a7b348/arcade_header_banner_1798372679497.jpg',
  cityEscape16Bit:
    'https://sonicsoundbreak.lovable.app/__l5e/assets-v1/f5f36a13-360e-434b-97b1-8b9a67355d79/city_escape_16bit_bg_1798373804171.jpg',
  shadowCity16Bit:
    'https://sonicsoundbreak.lovable.app/__l5e/assets-v1/7c130aa5-a615-4bff-a4e5-8e8358c3ac27/shadow_city_16bit_bg_1798373802210.jpg',
  emeraldSky16Bit:
    'https://sonicsoundbreak.lovable.app/__l5e/assets-v1/e887bbc7-071f-4335-8656-6fbd97f345ed/emerald_sky_16bit_bg_1798373801337.jpg',
} as const;

export interface UpcomingMediaSlot {
  id: string;
  indexLabel: string;
  kind: 'video' | 'image';
  title: string;
  subtitle: string;
  src: string | null;
}

/**
 * Release download & upcoming media spots.
 */
export const UPCOMING_RELEASE: {
  downloadUrl: string;
  downloadLabel: string;
  mediaSlots: readonly UpcomingMediaSlot[];
} = {
  downloadUrl: 'https://example.com',
  downloadLabel: 'Download Game (1 GB)',
  mediaSlots: [
    {
      id: 'slot-trailer',
      indexLabel: '01',
      kind: 'video',
      title: 'Official Trailer',
      subtitle: 'Video Spot',
      src: null,
    },
    {
      id: 'slot-image-1',
      indexLabel: '02',
      kind: 'image',
      title: 'Screenshot 01',
      subtitle: 'Standard Image',
      src: null,
    },
    {
      id: 'slot-image-2',
      indexLabel: '03',
      kind: 'image',
      title: 'Screenshot 02',
      subtitle: 'Standard Image',
      src: null,
    },
    {
      id: 'slot-image-3',
      indexLabel: '04',
      kind: 'image',
      title: 'Screenshot 03',
      subtitle: 'Standard Image',
      src: null,
    },
    {
      id: 'slot-image-4',
      indexLabel: '05',
      kind: 'image',
      title: 'Screenshot 04',
      subtitle: 'Standard Image',
      src: null,
    },
  ],
};
