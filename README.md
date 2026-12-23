# Dheeran Cab & Travels

A responsive Next.js/TypeScript website for the Erode cab business. It includes OpenStreetMap location search, road-distance fare estimates, WhatsApp enquiries and customer reviews saved on the server.

## Run locally

Requires **Node.js 24.x** and npm. The review database uses Node's built-in SQLite support.

```powershell
cd 'D:\Work\IT\Projects\Dheeran Cabs'
npm ci
npm run dev
```

Open http://localhost:3000. Development mode uses the public Photon/OSRM demo services for occasional testing. The application stores real customer reviews in `data/reviews.sqlite`; the database and its journal files are excluded from Git and deployment uploads. Keep this folder on persistent disk and preserve it when updating the application.

For a production build, run `npm run build` and `npm start`. Production maps require the endpoints below; they deliberately do not fall back to public demo servers.

## Business and fares

Edit `src/config/business.ts` for contact numbers, service descriptions, business details and fleet information. Rates supplied by the business are centralized in `src/config/pricing.ts`:

| Car type | Distance rate |
| -------- | ------------- |
| 5 seater | Rs13/km       |
| 7 seater | Rs25/km       |

Waiting is **Rs75/hour**. The form accepts expected waiting hours, including fractions, without inventing a minimum charge or rounding to whole hours. The trip dropdown contains only **One Way** and **Round Trip**. A single validated outward road route supplies the quoted one-way distance, rounded once to two decimal kilometres. **Round Trip = the same One Way distance × 2**; changing trip type does not request a different road route. The estimate is the quoted journey kilometres multiplied by the car rate, plus entered waiting hours multiplied by Rs75. Currency amounts round to two decimals. The fare calculator never applies a second multiplier. Service categories remain separate information in the booking enquiry.

Select both locations from the map suggestions to get a road-distance estimate. Editing either address immediately clears the previous quote. Changing the car or waiting hours recalculates the total without requesting the route again. If locations or a route are unavailable, the visitor can still send a manual WhatsApp enquiry without a fabricated distance or fare. Enquiries include the selected car, applicable rates, waiting time and available estimate. WhatsApp still requires the visitor to review and send the message, and the business confirms the booking.

`business.whatsappNumber` uses the primary supplied number, **919629372947**; confirm that it is WhatsApp-enabled before launch. The approved Dheeran logo is restored unchanged from GitHub main in `public/images/dheeran-logo.webp` and enabled through `business.logoPath`. The visiting card is still unavailable. The featured Dzire is a manufacturer model illustration; no model or photograph is invented for the seven-seater category.

The footer displays the approved logo in a circular frame. Business hours (**9:00 AM–6:00 PM IST**) appear in Contact and the footer, and can be updated through `business.hours` in `src/config/business.ts`.

## OpenStreetMap location suggestions and routing

The application uses compatible **Photon** geocoding and **OSRM** driving-route servers. No map API key is required, but a live business website needs its own server endpoints or a provider that permits its commercial usage. Set these server-only environment variables:

```dotenv
MAPS_GEOCODER_URL=https://your-photon-host.example/api/
MAPS_ROUTING_URL=https://your-osrm-host.example
```

Search is biased towards Erode and restricted to Indian results, with debounce, keyboard-accessible suggestions, cancellations of stale requests and bounded caches. The server requests one outward driving route with a 500-metre snapping radius at both locations. It also checks the returned waypoint count, reported snap distance and actual snapped coordinates, rejecting distant or unverifiable road points. The verified outward distance is shared by One Way and Round Trip calculations; the latter is a quotation multiplier rather than a separately measured return-road route. A map outage or missing production endpoint shows an actionable message rather than a straight-line distance or zero-fare estimate.

In production, endpoint URLs must use HTTPS and must not name the public demo hosts. In development, occasional demo searches are spaced at least 1.1 seconds apart per upstream host. The [Photon public instance](https://github.com/komoot/photon#demo-server) is for occasional searches, and the [OSRM demo](https://github.com/Project-OSRM/osrm-backend/wiki/Demo-server) is restricted to reasonable non-commercial testing. Map requests are server-proxied; search text and selected coordinates are sent to the configured map provider. OpenStreetMap credit is visible beside suggestions and fare estimates.

## Customer reviews

The page's final section lets visitors enter a name, one-to-five-star rating and a review. A required checkbox explains that those details will be public. After a successful durable save, the review appears immediately in the carousel and is visible to other visitors and after reload. There are no sample reviews or invented ratings. New submissions are publicly displayed without moderation, as requested.

- A persistent local Node server uses `data/reviews.sqlite`, or an absolute `REVIEWS_DB_PATH` override.
- A hosted PostgreSQL database is selected by the server-only `DATABASE_URL` environment variable. Set credentials directly in your hosting environment, never in source code or chat. The database account needs permission to create the initial table/index and subsequently read/write reviews.
- **Vercel requires `DATABASE_URL`.** Its function filesystem is not durable/shared review storage. If the connection is missing, the review API reports unavailable and never claims to have saved a submission. The first successful database connection initializes the schema.
- API validation, parameterized SQL, a honeypot, same-origin checks, an 8 KB request limit and a bounded per-instance submission limiter are included. Direct local servers have a shared limiter of three accepted attempts/hour. Behind a trusted reverse proxy, set `REVIEWS_TRUST_PROXY=1` so it can use the real forwarded client address; Vercel is recognized automatically. For larger public deployments use shared rate limiting at the hosting layer.

The public API lists the latest 30 saved reviews. It does not publish phone numbers, private booking details or internal connection errors. No edit/delete admin screen is included; database administration is separate from public customer submissions.

## Deployment

The project is on GitHub at https://github.com/manodeva0912/DheeranCabsAndTravels. Set the runtime to Node.js 24.x, configure production Photon/OSRM endpoints and connect hosted PostgreSQL before enabling these features publicly. `NEXT_PUBLIC_SITE_URL` can override social-share links; otherwise the application uses Vercel's production/deployment origin when present. `.env.example` contains only placeholders. `.env.local`, `.vercel/`, local databases, test output and the original `Sample/` reference folder are ignored.

Image sources and licenses are in `asset-sources.md` and `/image-credits`; fonts are locally hosted under the included SIL Open Font Licenses.

## Checks

```powershell
npm run lint
npm run typecheck
npm test
npm run build
npm run test:e2e
```

For browser tests install Chromium with `npx playwright install chromium` when needed, or set `PLAYWRIGHT_CHROMIUM_EXECUTABLE` to an existing Chromium executable. The normal test launcher uses a fresh SQLite database under ignored `.test-data/`. For an external test server, set its `REVIEWS_DB_PATH` to a scratch database and set `PLAYWRIGHT_BASE_URL` to its origin. Set `PLAYWRIGHT_ISOLATED_REVIEWS=1` only when that external server is known to use an isolated test database. Browser tests intercept map responses and WhatsApp handoffs; review-persistence tests use only isolated test records.

## Main modules

- `src/components/BookingForm.tsx`, `LocationAutocomplete.tsx`: location selection and booking UI.
- `src/config/pricing.ts`, `src/lib/fare.ts`: supplied rates and fare math.
- `src/lib/maps.ts`, `map-providers.ts`, `src/app/api/places/`, `src/app/api/route/`: browser DTOs and server-side providers.
- `src/components/CustomerReviews.tsx`, `src/lib/reviews.ts`, `review-validation.ts`, `src/app/api/reviews/`: immediate review publishing and storage.
- `src/lib/enquiry.ts`, `validation.ts`: WhatsApp messages and booking validation.

The original `Sample/` reference folder is preserved. This project has no login, payment or booking-confirmation backend.
