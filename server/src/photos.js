/* Photos the content refers to but whose file is not in client/public/assets/img
   (for example the Department of Tourism photos, kept off the site until written
   permission arrives). The saved content is left as it is, so a photo appears by
   itself as soon as its file is added; until then, what visitors get is:
     - a stand-in photo, from STAND_INS or DEFAULT
     - in a list of photos (a journey gallery) a stand-in the list already has
       is left out, so no photo shows twice */
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ASSETS_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../client/public/assets');

const STAND_INS = {
  'taktsang-cliff-sunlight.jpg': 'misty-dzong.jpg',
  'gangtey-monastery-aerial.jpg': 'misty-dzong.jpg',
  'phobjikha-crane-feeding.jpg': 'river-valley.jpg',
  'sakteng-valley-village.jpg': 'golden-terraces.jpg',
  'sakteng-brokpa-women.jpg': 'prayer-wheels.jpg',
  'sakteng-food-spread.jpg': 'sakteng-feast.jpg',
  'rangjung-monks-prayer.jpg': 'temple-altar.jpg',
  'dochula-chortens-mist-aerial.jpg': 'snow-peak.jpg',
  'buddha-dordenma-aerial.jpg': 'temple-altar.jpg'
};
const DEFAULT = 'hero-poster.jpg';
const PHOTO = /^\/assets\/img\/([^/\\]+)$/;

const has = name => existsSync(path.join(ASSETS_DIR, 'img', name));
const isPhoto = v => typeof v === 'string' && PHOTO.test(v);

export function missingPhoto(src) {
  const m = PHOTO.exec(src);
  return !!m && !has(m[1]);
}

export function standIn(src) {
  const name = PHOTO.exec(src)[1];
  const pick = STAND_INS[name];
  return `/assets/img/${pick && has(pick) ? pick : DEFAULT}`;
}

/* returns a copy of the content with every missing photo dealt with */
export function withPhotos(value) {
  if (Array.isArray(value)) {
    if (value.length && value.every(isPhoto)) {
      // stand-ins keep a gallery full, but never repeat a photo already in it
      return [...new Set(value.map(src => (missingPhoto(src) ? standIn(src) : src)))];
    }
    return value.map(withPhotos);
  }
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, withPhotos(v)]));
  }
  return isPhoto(value) && missingPhoto(value) ? standIn(value) : value;
}
