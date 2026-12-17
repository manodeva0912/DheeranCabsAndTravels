# Dheeran Cab & Travels

A responsive Next.js website for the Erode travel business, built with the App Router, TypeScript, Tailwind CSS, Lucide, React Hook Form and Zod. No database, login or paid services are required.

## Run locally

Requires Node.js 20.9 or newer and npm.

```powershell
cd 'D:\Work\IT\Projects\Dheeran Cabs'
npm ci
npm run dev
```

Open http://localhost:3000. For a production preview, run `npm run build` then `npm start`.

## What is included

- Responsive sticky navigation, mobile menu, floating WhatsApp enquiry button and mobile call/booking bar.
- Booking form with all requested fields, accessible inline errors, Indian mobile validation and future pickup validation in India Standard Time.
- All seven services preselect the relevant booking type. Destination enquiries also prefill the drop location.
- Six real destination photographs, working destination filters, configurable fleet card and a testimonial carousel that renders only when authentic reviews are supplied.
- Contact form, click-to-call links, WhatsApp enquiries and an Erode city map. The map does not claim an office address.
- Local optimized WebP images and locally hosted WOFF2 fonts, SEO metadata, social image, keyboard focus styles and reduced-motion support.

Submitting a form prepares a message and opens WhatsApp. The visitor still reviews and sends it. The site never claims a confirmed booking. If the browser blocks the new tab, a continuation link remains available. Enquiries are not stored by the website.

## Business configuration and supplied assets

Edit `src/config/business.ts` for contact numbers, service descriptions, fleet data and genuine customer reviews. `business.whatsappNumber` currently uses the primary supplied number **919629372947**; confirm that this is the business's WhatsApp account before launch.

The supplied files included a website reference image and the written brief. The finalized circular logo and visiting card were not present. The site uses the business name as text. To add the supplied logo unchanged, save it in `public/images/` and set `business.logoPath` to its public path. Do not replace it with a recreated logo.

Only the requested Suzuki Dzire is shown. Seating and AC remain unspecified until confirmed. The car image is a manufacturer model illustration, with a visible fleet caption; replace it with the owner's real vehicle photo if available. Rates, reviews, business age and customer counts have not been invented. Full image sources are in `asset-sources.md` and at `/image-credits`.

Copy `.env.example` to `.env.local` and set `NEXT_PUBLIC_SITE_URL` to the real domain before a production build so social image links use the correct origin. Add the business's approved privacy/legal content if required for its production use.

## Project structure

```text
src/app/                 Pages, metadata, global styles and social image
src/components/          Header, forms, trip links, destination gallery, reviews
src/config/business.ts   Reusable public business data
src/lib/validation.ts    Zod schemas and India-time/mobile helpers
src/lib/enquiry.ts       Message formatters and WhatsApp handoff
public/images/           Optimized local vehicle and destination imagery
public/fonts/            Locally hosted font subsets and licenses
tests/                   Validation, message and browser interaction checks
```

The validation and formatting modules are separate from the UI. A future FastAPI endpoint can accept the validated enquiry DTO; persistence can be added in PostgreSQL without coupling the current forms to a database. No fake API or unused backend is included.

## Checks

```powershell
npm run lint
npm run typecheck
npm test
npm run build
npm run test:e2e
```

For browser tests, install Chromium with `npx playwright install chromium` if needed. `PLAYWRIGHT_CHROMIUM_EXECUTABLE` can point to an existing Chromium executable. The tests intercept WhatsApp handoffs locally; they do not send messages or place bookings. Screenshots and reports are generated in ignored test output directories.

The existing `Sample/` folder is preserved and is not served by the site.

To test an already running preview, set `PLAYWRIGHT_BASE_URL` (for example, `http://127.0.0.1:3001`) before `npm run test:e2e`. This skips starting and stopping an extra development server.
