// Catalogue data for the demo studio. Prices in GBP, durations in minutes.

export const BRAND = {
  name: 'Book the Look',
  owner: 'Zuri',
  address: 'Studio 4, 21 Mercer Yard, London E8',
  phone: '+44 7700 900000',
  email: 'studio@bookthelook.demo',
};

// Opening hours by weekday (0 = Sunday). null = closed.
export const HOURS = {
  0: null,
  1: null,
  2: { open: 9 * 60, close: 18 * 60 },
  3: { open: 9 * 60, close: 18 * 60 },
  4: { open: 10 * 60, close: 19 * 60 },
  5: { open: 9 * 60, close: 18 * 60 },
  6: { open: 8 * 60, close: 17 * 60 },
};
export const SLOT_STEP = 30;
export const BOOKING_WINDOW_DAYS = 75;

export const CATEGORIES = [
  { id: 'braids', name: 'Braids', blurb: 'Knotless, box and boho braids, parted clean and finished to last six to eight weeks.' },
  { id: 'cornrows', name: 'Cornrows', blurb: 'Straight-backs, stitch braids, feed-ins and freestyle patterns, sculpted close to the scalp.' },
  { id: 'twists', name: 'Twists', blurb: 'Senegalese and passion twists with a soft, lightweight finish.' },
  { id: 'locs', name: 'Locs', blurb: 'Retwists for established locs, and faux locs installed by hand.' },
  { id: 'natural', name: 'Natural & silk press', blurb: 'Wash days, treatments and a glossy silk press, done with heat protection.' },
];

// Add-ons. price: number = fixed price; null = priced at the appointment.
export const ADDONS = {
  hair: { name: 'Braiding hair supplied', price: 25, mins: 0 },
  length: { name: 'Extra length (waist)', price: 20, mins: 45 },
  boho: { name: 'Boho curls throughout', price: 35, mins: 30 },
  beads: { name: 'Beads & gold cuffs', price: null, note: 'Priced at your appointment', mins: 15 },
  design: { name: 'Heart or zig-zag part design', price: null, note: 'Priced at your appointment', mins: 15 },
  takedown: { name: 'Takedown of previous style', price: null, note: 'Depends on the style, quoted on the day', mins: 60 },
  wash: { name: 'Wash & blow-dry', price: 20, mins: 30 },
  scalp: { name: 'Scalp treatment', price: 15, mins: 15 },
  trim: { name: 'Split-end trim', price: 10, mins: 15 },
  colour: { name: 'Colour-blend hair (ombré)', price: 15, mins: 0 },
};

export const SERVICES = [
  { id: 'knotless-medium', cat: 'braids', name: 'Knotless braids, medium', price: 150, duration: 300, art: 'knotless',
    desc: 'Feed-in method with no knot at the root, so they lie flat and feel light from day one. Mid-back length.',
    addons: ['hair', 'length', 'boho', 'beads', 'takedown', 'wash'] },
  { id: 'knotless-small', cat: 'braids', name: 'Knotless braids, small', price: 190, duration: 390, art: 'knotless-small',
    desc: 'Finer parts for a fuller, longer-lasting look. Mid-back length.',
    addons: ['hair', 'length', 'boho', 'beads', 'takedown', 'wash'] },
  { id: 'box-braids', cat: 'braids', name: 'Box braids', price: 130, duration: 270, art: 'box',
    desc: 'Classic square parts with a crisp finish and sealed ends.',
    addons: ['hair', 'length', 'beads', 'colour', 'takedown'] },
  { id: 'boho-knotless', cat: 'braids', name: 'Boho knotless', price: 185, duration: 360, art: 'boho',
    desc: 'Knotless braids with human-hair curls left out through every section.',
    addons: ['length', 'beads', 'takedown', 'wash'] },
  { id: 'straight-backs', cat: 'cornrows', name: 'Straight-back cornrows', price: 45, duration: 90, art: 'cornrows',
    desc: 'Eight to twelve neat cornrows straight back. Natural hair only.',
    addons: ['design', 'beads', 'wash', 'scalp'] },
  { id: 'stitch-braids', cat: 'cornrows', name: 'Stitch braids', price: 70, duration: 120, art: 'stitch',
    desc: 'Cornrows with visible horizontal stitches for a sharp, graphic look.',
    addons: ['hair', 'design', 'beads', 'wash'] },
  { id: 'feed-in', cat: 'cornrows', name: 'Feed-in cornrows', price: 85, duration: 150, art: 'feedin',
    desc: 'Hair is fed in gradually so each row starts slim and builds to a full braid.',
    addons: ['hair', 'length', 'design', 'beads'] },
  { id: 'freestyle', cat: 'cornrows', name: 'Freestyle & tribal braids', price: 110, duration: 210, art: 'freestyle',
    desc: 'Curved cornrow patterns at the front with braids left long at the back.',
    addons: ['hair', 'design', 'beads', 'boho', 'takedown'] },
  { id: 'senegalese', cat: 'twists', name: 'Senegalese twists', price: 140, duration: 300, art: 'senegalese',
    desc: 'Smooth two-strand rope twists with a soft sheen.',
    addons: ['hair', 'length', 'beads', 'takedown'] },
  { id: 'passion', cat: 'twists', name: 'Passion twists', price: 150, duration: 300, art: 'passion',
    desc: 'Bohemian, springy twists with a soft, curly texture.',
    addons: ['hair', 'length', 'takedown'] },
  { id: 'retwist', cat: 'locs', name: 'Loc retwist', price: 65, duration: 120, art: 'locs',
    desc: 'Root maintenance for established locs, with palm rolling and a moisturising finish.',
    addons: ['wash', 'scalp', 'beads'] },
  { id: 'faux-locs', cat: 'locs', name: 'Faux locs', price: 170, duration: 360, art: 'fauxlocs',
    desc: 'Lightweight wrapped locs with a natural, lived-in texture.',
    addons: ['hair', 'length', 'colour', 'beads', 'takedown'] },
  { id: 'silk-press', cat: 'natural', name: 'Silk press', price: 70, duration: 120, art: 'silkpress',
    desc: 'Deep cleanse, treatment and a flat-iron finish with movement and shine.',
    addons: ['trim', 'scalp'] },
  { id: 'wash-style', cat: 'natural', name: 'Wash, treat & style', price: 45, duration: 60, art: 'curls',
    desc: 'Cleanse, deep condition and a defined wash-and-go or twist-out.',
    addons: ['trim', 'scalp'] },
];

export const serviceById = (id) => SERVICES.find((s) => s.id === id);
export const catById = (id) => CATEGORIES.find((c) => c.id === id);

// Built-in gallery: three looks per service, drawn in js/art.js.
export const GALLERY = SERVICES.flatMap((s, i) =>
  [0, 1, 2].map((k) => ({
    id: `g-${s.id}-${k}`,
    cat: s.cat,
    serviceId: s.id,
    title: s.name.replace(/,.*$/, ''),
    art: s.art,
    seed: i * 7 + k * 13 + 3,
  }))
);
