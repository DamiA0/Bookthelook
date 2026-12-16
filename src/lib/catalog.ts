import { artURL } from './art';

export const CATEGORIES = [
  { id: 'braids', name: 'Braids', blurb: 'Knotless, box and boho braids, parted clean and finished to last six to eight weeks.' },
  { id: 'cornrows', name: 'Cornrows', blurb: 'Straight-backs, stitch braids, feed-ins and freestyle patterns.' },
  { id: 'twists', name: 'Twists', blurb: 'Senegalese and passion twists with a soft, lightweight finish.' },
  { id: 'locs', name: 'Locs', blurb: 'Retwists for established locs, and faux locs installed by hand.' },
  { id: 'natural', name: 'Natural & silk press', blurb: 'Wash days, treatments and a glossy silk press.' },
];

/** Illustration for a service (real photos come in a later phase). */
export const serviceImage = (art: string | null, seed = 3) => artURL(art ?? 'cornrows', seed);
