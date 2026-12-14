/**
 * Make MyPaperDay yours: paper colours and the sample notes a first visit starts with.
 * Change values here and rebuild. Nothing else needs touching; the app needs no API keys.
 * (Month photos live in lib/photos.ts; the paper tones shown while they load in lib/scene.ts.)
 */
export const PAPER = {
  yellow: '#ffe47a',
  pink: '#ffc4d2',
  blue: '#bfe0ff',
  green: '#caf0b4',
  orange: '#ffcd9c',
} as const;

export type SampleColor = keyof typeof PAPER;

/** [text, days from today (null = no date), colour, time, done?, project?, priority?] */
export const SAMPLE_NOTES: [string, number | null, SampleColor, string, boolean?, string?, boolean?][] = [
  ['Morning planning', 0, 'yellow', '08:30', true],
  ['Team stand-up', 0, 'blue', '10:00', true, 'Work'],
  ['Packaging review', 0, 'pink', '13:00', false, 'Launch', true],
  ['Send pitch deck', 0, 'green', '15:30', false, 'Launch'],
  ['Book dentist', 0, 'orange', '17:00'],
  ['Site launch', 6, 'yellow', '09:00', false, 'Launch', true],
  ['Pay rent', 1, 'orange', '', false, 'Home'],
  ['Gym, legs', 2, 'blue', '07:00'],
  ['Book train tickets', 3, 'yellow', '', false, 'Trip'],
  ['Photo shoot', 4, 'pink', '11:00', false, 'Launch'],
  ['Finish chapter 4', -2, 'blue', '', true, 'Writing'],
  ['Groceries', -1, 'green', '18:00', true, 'Home'],
  ['Collect samples', -5, 'green', '12:00', true, 'Launch'],
  ['Quarterly notes', -4, 'yellow', '', false, 'Work'],
  ['Birthday gift for Sam', 8, 'orange', ''],
  ['Team retro', 10, 'blue', '16:00', false, 'Work'],
  ['Clean the bike', 14, 'green', '', false, 'Home'],
  ['Logo revisions', null, 'green', '', false, 'Launch'],
  ['Ideas for the garden', null, 'yellow', '', false, 'Home'],
  ['Read more fiction', null, 'pink', ''],
];
