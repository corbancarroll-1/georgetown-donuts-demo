# Georgetown Donuts: demo website

A concept site for **Georgetown Donuts**, 4106 Williams Dr, Ste 101, Georgetown, TX 78628 ((512) 863-4882).
Plain HTML/CSS/JS, no build step. Preview with `python3 -m http.server` and open http://localhost:8000.

## The pitch
Reviews keep saying the shop was closed or sold out when people showed up. This site fixes that:
- **Live hours**: header pill and "Are we open?" board work out open/closed in Central Time for every visitor.
- **One file to update**: the owner edits `data/hours.json` for holidays, early closes or a banner notice. No CMS.
- **Pre-order form**: dozens, kolaches and office trays with a pickup time, so the box is waiting.
- Drive-thru, directions, tap-to-call.

## What's real vs. guessed
| Item | Source |
|---|---|
| Address, phone, 4.5★ / 215 reviews, daily 5 AM–1 PM, drive-thru, Wi-Fi, accessible | Google Maps listing (Dec 2026) |
| Formerly Daylight Donuts, renamed under new owners in 2016 | Community Impact, Oct 2016 |
| Menu items | Google/Yelp review mentions. **No prices**: confirm with shop |
| Holiday closures in `hours.json` (Dec 25, Jan 1) | **Guess**: confirm with shop |
| "Order by 1 PM the day before" pre-order rule | **Guess**: confirm with shop |
| Review quotes | Short excerpts from Google reviews |
| Photos | Google Maps contributor photos. **Replace with the shop's own before launch** |

## Stack & standards
- Fonts: Fraunces (display, SOFT/WONK axes) + Familjen Grotesk (text), self-hosted, OFL.
- Security: strict CSP (no inline JS/CSS, no third-party hosts), HSTS, nosniff, frame-deny, referrer and permissions policy in `_headers` (Netlify/Cloudflare) and `vercel.json`. `hours.json` is validated before use. Form has a honeypot and client-side checks.
- Accessibility: semantic landmarks, skip link, visible focus, keyboard menu (Escape closes), labelled form with inline errors, pausable marquee, count-ups announce only the final number, everything static under `prefers-reduced-motion`.

## Before going live
- Wire the form to a real endpoint (Formspree, Netlify Forms, or SMS) and validate on the server. Add its host to `connect-src`/`form-action`.
- Swap photos for the shop's own; add prices if they want them.
