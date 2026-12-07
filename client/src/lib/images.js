/* Alt text for every site photo, taken from the "What it shows" column of
   the company's Website Image List (11 November 2026). */
const ALT = {
  'hero-poster.jpg': 'A temple seen through a doorway',
  'punakha-riverside.jpg': 'Punakha Dzong above the Mo Chhu river',
  'prayer-wheels.jpg': 'Elders resting by a row of prayer wheels in Thimphu',
  'temple-altar.jpg': 'A Buddhist statue beneath hanging silk offerings',
  'misty-dzong.jpg': 'A dzong rising out of the morning mist',
  'golden-terraces.jpg': 'Golden rice terraces and farmhouses',
  'snow-peak.jpg': 'A snow-dusted Himalayan peak',
  'palace-archery.jpg': 'A palace beside an archery ground',
  'dzong-dance.jpg': 'Festival dancers in a dzong courtyard',
  'artisan-craft.jpg': 'An artisan’s hand at work on a carving',
  'tshechu-mask.jpg': 'A masked dancer at a Tshechu festival',
  'punakha-dzong.jpg': 'Punakha Dzong in daylight',
  'mongar-cuisine.jpg': 'A traditional dish served from a clay pot',
  'sakteng-feast.jpg': 'A spread of local dishes by a window',
  'river-valley.jpg': 'A turquoise river winding through the Punakha valley',
  'museum-gallery.jpg': 'A museum exhibition room',
  'flower-show.jpg': 'A flower show display with a chorten'
};

/* descriptions written in the admin area (Photos & videos) win */
let saved = {};
export const setAltText = map => { saved = map && typeof map === 'object' ? map : {}; };
export const altFor = src => saved[src] || ALT[String(src).split('/').pop()] || '';
