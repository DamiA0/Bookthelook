# Book the Look: salon booking demo

A clickable demo of a booking website for a braids, cornrows and natural hair studio, covering both the customer side and the owner side.

## Run it

```
node server.js
```

Open http://localhost:5173. No install or build step is needed.

## Demo accounts

| Role | Email | Password |
| --- | --- | --- |
| Client | amara@example.com | demo1234 |
| Studio owner | studio@bookthelook.demo | demo1234 |

You can also sign up as a new client. The login page has one-click buttons for both demo accounts.

## What's included

**Customer side**
- Services and prices by category, with add-ons that have either a set price or "priced at appointment", plus the time each one adds.
- A "See examples" button on each service that opens example looks for that style.
- A gallery with one column per category (braids, cornrows, twists, locs, natural). You can filter by category and then by service, and open a lightbox with previous/next and "Book this look".
- Sign-up and login. You have to be signed in to book.
- Booking in 4 steps: service and add-ons, a calendar, time slots, then a message box. Dates that are past, closed, blocked or too full for the length of the appointment are greyed out with an X. Only free times are shown.
- My bookings: upcoming and past appointments with their status, and a Cancel button.
- Installable as a phone app (PWA): use the "Get the app" button for install instructions. It works offline once installed.

**Owner side (Studio)**
- Requests: confirm, decline or message the client. Each sends a professional email and a text. Requests that clash with an appointment you've already confirmed are flagged, and Confirm is disabled for them.
- Confirming a booking removes that time from the client calendar automatically.
- Schedule: upcoming appointments by day, with Message, Send reminder and Cancel.
- All bookings: search and filter by status.
- Availability: opening hours, and block or reopen dates on a calendar.
- Gallery: upload photos to any service's column.
- Reset demo data.

**Notifications**
- When a booking is made: an "under review" email and text go to the client, and a new-request email goes to the studio.
- When the owner confirms or declines: an email and a text, including the owner's personal message if they wrote one.
- The day before the appointment: an automatic reminder text and email.
- Custom messages from the owner go to both the client's email and phone.
- Cancellations notify the client, and the studio too if the client cancelled.
- In this demo, nothing is actually sent. Every email and text appears in the **Demo inbox** (bottom-right button) so you can show them to the client.

## Going live: what would change

This is a front-end prototype. All data is kept in the browser's localStorage, so each visitor sees their own copy. To make it a real product:

1. **Backend and database.** Replace the functions in `js/store.js` with API calls to a real backend (for example Supabase, Firebase, or Node with Postgres). That gives shared bookings across devices, real accounts with proper password hashing, and server-side checks that stop two people booking the same slot.
2. **Email.** Send the HTML from `js/notify.js` through a provider such as Resend, Postmark or SendGrid.
3. **SMS.** Send the text messages through Twilio or MessageBird.
4. **Reminders.** Run the day-before reminder as a scheduled server job (cron) rather than in the browser.
5. **Photos.** Replace the built-in illustrations with real photos of the stylist's work, either through the Studio > Gallery uploader or in `js/data.js`.
6. **Hosting.** Any static host with HTTPS (Netlify, Vercel, Cloudflare Pages) makes the site installable on phones.

## Files

- `index.html`: the page shell
- `css/styles.css`: all styling, with light and dark themes
- `js/data.js`: services, prices, add-ons, opening hours
- `js/store.js`: the mock backend (accounts, availability, bookings, outbox, reminders)
- `js/notify.js`: email and SMS templates
- `js/art.js`: the generated hairstyle illustrations
- `js/app.js`: pages and interactions
- `manifest.webmanifest`, `sw.js`, `icons/`: the installable-app files
- `server.js`: a small local web server
- `tools/make-icons.mjs`: regenerates the PNG icons
