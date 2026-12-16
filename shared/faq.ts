// Scripted answers for common questions. They're matched in the browser, so
// they appear instantly and cost nothing. Anything they don't cover goes to the AI.
//
// `keys` maps words or phrases to a weight. A question must score at least
// MIN_SCORE to count as a match, so one vague word isn't enough.
// Answers may contain internal links written as [text](/path), and {{hours}},
// which the help panel replaces with the live opening hours.

export type Faq = { id: string; q: string; a: string; keys: Record<string, number> };

export const MIN_SCORE = 2;

export const FAQ: Faq[] = [
  {
    id: 'how-booking-works', q: 'How does booking work?',
    a: "Choose a service and any add-ons on the [booking page](/book), pick a free date and time, sign in or create a free account, and send your request. Your time is held while the stylist reviews it, and you'll get an email and a text once it's confirmed, usually within 24 hours.",
    keys: { account: 2, 'sign up': 3, register: 3, 'sign in': 2, 'how do i book': 3, 'how to book': 3, 'how does booking work': 3, 'make a booking': 2, 'book an appointment': 2, request: 1, booking: 1, book: 1 },
  },
  {
    id: 'hours', q: 'What are your opening hours?',
    a: 'Our opening hours are:\n{{hours}}\nWe also close on some holidays. Dates we are closed are greyed out on the [booking calendar](/book).',
    keys: { 'opening hours': 3, 'open on': 2, 'what time': 2, 'when are you open': 3, hours: 2, open: 1, close: 1, closed: 1, sunday: 2, monday: 2, weekend: 2, saturday: 1 },
  },
  {
    id: 'prices', q: 'How much do styles cost?',
    a: "Every price and how long each style takes is on the [Services page](/services). Add-ons either have a set price or are priced at your appointment. You'll see an estimated total before you send a request.",
    keys: { 'how much': 2, price: 2, prices: 2, cost: 2, costs: 2, expensive: 2, cheap: 2, pricing: 2 },
  },
  {
    id: 'payment', q: 'Do I need to pay a deposit?',
    a: "No deposit is needed to request a booking. You pay at the studio after your appointment, by card or cash. Anything marked \"priced at appointment\" is agreed with you before we start.",
    keys: { deposit: 3, pay: 2, payment: 2, card: 2, cash: 2, upfront: 2, 'pay online': 3 },
  },
  {
    id: 'cancel', q: 'How do I cancel or change my booking?',
    a: "Sign in and open [My bookings](/account), then press Cancel. Requests can be cancelled any time before they start, and confirmed appointments up to 48 hours before. Inside 48 hours, please call the studio on +44 7700 900000. To change the time, cancel and book again.",
    keys: { cancel: 3, cancellation: 3, reschedule: 3, 'change my booking': 3, 'move my appointment': 3, 'change the time': 2, refund: 2 },
  },
  {
    id: 'late', q: 'What if I am running late?',
    a: "Let us know as soon as you can on +44 7700 900000. We can wait up to 15 minutes. After that we may need to shorten the style or rebook, so the next client isn't kept waiting.",
    keys: { late: 3, 'running late': 3, delayed: 2, traffic: 2 },
  },
  {
    id: 'prep', q: 'How should I prepare my hair?',
    a: "Please arrive with your hair washed, fully detangled and free of heavy products, unless you've booked a wash. If you have an old style in, add the takedown add-on, or take it out before you come.",
    keys: { prepare: 3, preparation: 3, prep: 3, 'before my appointment': 2, wash: 1, detangle: 2, 'come with': 2, 'what should i do': 1 },
  },
  {
    id: 'hair', q: 'Do you supply the braiding hair?',
    a: 'Yes, if you like: add "Braiding hair supplied" when you book. Or you can bring your own pre-stretched hair, and we\'ll let you know how many packs to buy for your style.',
    keys: { 'braiding hair': 3, 'hair supplied': 3, 'bring my own': 3, extensions: 2, packs: 2, 'buy hair': 3, 'supply hair': 3 },
  },
  {
    id: 'addons', q: 'What does "priced at appointment" mean?',
    a: "Some add-ons, like beads or a takedown, depend on how much is needed. We'll look at your hair, agree the price with you before starting, and it's added to your bill on the day.",
    keys: { 'priced at appointment': 4, 'on the day': 2, 'add-on': 2, 'add-ons': 2, addon: 2, addons: 2, extras: 2, beads: 1 },
  },
  {
    id: 'location', q: 'Where are you?',
    a: "We're at Studio 4, 21 Mercer Yard, London E8, a 5 minute walk from Hackney Central. There's street parking nearby, which is free after 6:30pm.",
    keys: { where: 2, address: 3, location: 3, located: 3, parking: 3, park: 2, directions: 3, 'get there': 3, station: 2 },
  },
  {
    id: 'kids', q: 'Do you do children\'s hair?',
    a: "Yes, we braid children aged 6 and over at the same prices. Please book the style as normal and mention the child's age in your message.",
    keys: { child: 3, children: 3, kids: 3, kid: 3, daughter: 3, son: 3, 'my little': 2 },
  },
  {
    id: 'availability', q: 'How do I see free times?',
    a: "Open the [booking page](/book) and choose a service. Dates you can book are shown on the calendar, and greyed-out dates with an X are closed or full. Tap a date to see its free times.",
    keys: { available: 2, availability: 3, 'free times': 3, 'free slots': 3, slots: 2, 'next available': 3, 'any space': 3, today: 1, tomorrow: 1, 'this week': 2 },
  },
  {
    id: 'gallery', q: 'Can I see examples of your work?',
    a: 'Yes, the [Gallery](/gallery) has examples of every style, grouped by braids, cornrows, twists, locs and natural hair. You can filter by style and book a look straight from it.',
    keys: { examples: 3, gallery: 3, photos: 3, pictures: 3, inspiration: 3, portfolio: 2, 'what does it look like': 3 },
  },
  {
    id: 'app', q: 'Is there an app?',
    a: 'You can install this site as an app. On Android or a computer, use "Install app" in the menu. On iPhone, tap Share and then "Add to Home Screen".',
    keys: { app: 3, install: 3, download: 3, 'home screen': 3, phone: 1 },
  },
  {
    id: 'demo', q: 'Is this a real salon?',
    a: 'Book the Look is an invented studio, made as a portfolio project to show a full booking system. Bookings are saved and the emails are real, but no appointment will actually take place.',
    keys: { real: 2, 'real salon': 4, fake: 3, demo: 3, portfolio: 2, 'who made': 3, 'who built': 3 },
  },
];

const normalise = (s: string) =>
  ' ' + s.toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9+\- ]+/g, ' ').replace(/\s+/g, ' ').trim() + ' ';

/** Finds the scripted answer that best fits a question, or null if none fits well enough. */
export function matchFaq(question: string): Faq | null {
  const text = normalise(question);
  let best: Faq | null = null;
  let bestScore = 0;
  for (const f of FAQ) {
    let score = 0;
    for (const [key, weight] of Object.entries(f.keys)) {
      // Whole words or phrases only, so "park" doesn't match inside "parking". A plural "s" is allowed.
      const k = normalise(key).trim();
      if (text.includes(` ${k} `) || text.includes(` ${k}s `)) score += weight;
    }
    if (score > bestScore) { best = f; bestScore = score; }
  }
  return bestScore >= MIN_SCORE ? best : null;
}
