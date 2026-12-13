/**
 * One real photograph per month, in four sets.
 * All from Unsplash under the Unsplash License (free to use; credit is kind, not required).
 * `pos` is the CSS object-position that keeps the subject in the wide, short banner.
 * `tone` says how bright the top of the photo is, so the title scrim can be heavier on light skies.
 */
export type MonthPhoto = { id: string; by: string; pos: string; tone: 'light' | 'dark' };
export type ThemeId = 'alps' | 'coast' | 'city' | 'forest';

const p = (id: string, by: string, tone: 'light' | 'dark' = 'light', pos = '50% 50%'): MonthPhoto => ({ id, by, pos, tone });

export const THEMES: Record<ThemeId, { name: string; photos: MonthPhoto[] }> = {
  alps: {
    name: 'Mountains',
    photos: [
      p('1519931760384-a96fedd8dfa9', 'Karl Köhler', 'light', '50% 40%'),
      p('1546593064-053d21199be1', 'Daniele Buso', 'light', '50% 55%'),
      p('1711654077857-851614eb1b4f', 'Siddhant Sharma', 'light', '50% 45%'),
      p('1747137657752-ec5189264477', 'Austris Augusts', 'light', '50% 60%'),
      p('1783653785807-27c917a614d8', 'alizy xiao'),
      p('1739549019964-759fa644f92e', 'Franco Bjr', 'light', '50% 55%'),
      p('1747601831920-32491b78f1c7', 'Luca Caronti', 'light', '50% 40%'),
      p('1710754414281-926e22cf96e9', 'Andreas Slotosch', 'dark', '50% 55%'),
      p('1508255139162-e1f7b7288ab7', 'Federica Galli', 'dark', '50% 45%'),
      p('1729010733988-637a20cc5e37', 'Patrick Federi', 'light', '50% 60%'),
      p('1508108712903-49b7ef9b1df8', 'Alessio Soggetti'),
      p('1585659021623-e64de9430370', 'Alex K', 'dark', '50% 55%'),
    ],
  },
  coast: {
    name: 'Coast',
    photos: [
      p('1523722118216-2d3a111a0473', 'Hannah Domsic'),
      p('1705868663494-9b40f1603994', 'Marcin Kolodziejczak'),
      p('1779997902899-b953178374c5', 'Nisa Yum'),
      p('1760445565562-296b5afdcae2', 'Lex Brogan'),
      p('1793331795645-fa5040565ed0', 'Gordon Goyette'),
      p('1709486851809-ca174bfed7ed', 'Vasi'),
      p('1643311082057-52db178d6f2b', 'manos koutras'),
      p('1785300927367-b8bb772328e7', 'Chris Grant'),
      p('1663316026010-02a7738e1529', 'Eloi Smith', 'light', '50% 60%'),
      p('1718125183293-8ede6e9e419e', 'Karsten Winegeart', 'light', '50% 60%'),
      p('1789170293479-8ccde2ea5ebe', 'Crystal Lamas'),
      p('1612802139996-e0bb9f5c4d1d', 'Julia Sullivan'),
    ],
  },
  city: {
    name: 'Cities',
    photos: [
      p('1609264516311-706afaf3d80e', 'Josh Hild', 'dark'),
      p('1677253171056-616bd9bc84e1', 'Marcin Skalij', 'dark'),
      p('1744204876894-2591d3b1f42e', 'Takashi Miyazaki', 'dark'),
      p('1615296560385-2a67e35c6649', 'MAK'),
      p('1648945740017-1a41985d1145', 'Yasuto Takeuchi'),
      p('1603662060981-0078d55a63e7', 'Ilse Orsel'),
      p('1785140142979-ae0619aff60d', 'Liosha Shyp', 'dark'),
      p('1776066361467-1fdf4f22fc0b', 'Chris Weiher', 'dark'),
      p('1778414702121-00c163860155', 'Tobias Reich', 'dark'),
      p('1665077118314-7eb2319f9463', 'Roxana Zerni'),
      p('1731141028957-72c61f48f861', 'Annie Spratt'),
      p('1758229561242-9b9f1c1a00f7', 'Clay LeConey'),
    ],
  },
  forest: {
    name: 'Forest',
    photos: [
      p('1675373420153-809b8d1da50c', 'Antonia Glaskova'),
      p('1610011722905-a2d4b5fca8c0', 'Patrick Mueller', 'dark'),
      p('1775618189760-792fba0eb0f3', 'Uran Wang', 'dark'),
      p('1779279248477-0eae138ad53a', 'Mohammad Ebesh'),
      p('1590273466070-40c466b4432d', 'Johannes Plenio'),
      p('1425913397330-cf8af2ff40a1', 'Steven Kamenar', 'dark'),
      p('1440581572325-0bea30075d9d', 'Gustav Gullstrand', 'dark'),
      p('1426170042593-200f250dfdaf', 'Lukasz Szmigiel', 'dark'),
      p('1523712999610-f77fbcfc3843', 'Johannes Plenio', 'dark'),
      p('1445855743215-296f71d4b49c', 'Lukasz Szmigiel', 'dark'),
      p('1613985212734-166ffb5a513d', 'Konstantin Dyadyun', 'dark'),
      p('1614630669107-f48325791b57', 'Rolf Blicher Godfrey'),
    ],
  },
};

const BASE = 'https://images.unsplash.com/photo-';
export const photoUrl = (ph: MonthPhoto, w: number) => `${BASE}${ph.id}?w=${w}&q=72&auto=format&fit=crop`;
export const photoSrcSet = (ph: MonthPhoto) => [640, 1080, 1600, 2200].map(w => `${photoUrl(ph, w)} ${w}w`).join(', ');
export const PHOTO_SIZES = '(max-width: 980px) 100vw, 900px';

/** Warm the browser cache so a torn-off page reveals a photo that is already there. */
export function preloadPhoto(ph: MonthPhoto) {
  if (typeof window === 'undefined') return;
  const img = new Image();
  img.sizes = PHOTO_SIZES;
  img.srcset = photoSrcSet(ph);
}
