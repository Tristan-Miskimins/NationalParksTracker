# Park Passport

A phone-first app for checking off all 63 U.S. national parks. It installs to your home screen, works offline and syncs through Firebase.

## What's in it

| Area | Features |
|---|---|
| **Map** | Vintage-styled US map with Alaska, Hawaii, American Samoa and Virgin Islands insets. Gold stars for visited parks, outlines for the rest. Pinch/double-tap to zoom. Tap a star for a quick preview card. **My route** draws your visits in order (all-time or by year). **Wishlist** view highlights this year's goals. |
| **Reviews** | ½-star ratings (1–5) for Hikes, Views, Wildlife, Crowds, Camping, Lodging, Accessibility, Uniqueness, Night Sky, plus your own custom categories. Any category can be skipped (N/A). Overall = average of what you rated. Written review, "Would you return?", companions (tags), season, weather, wildlife sighted. |
| **Multiple visits** | Log a park as many times as you like. Each visit has its own ratings and photos. Park scores average across visits. |
| **Photos** | Add photos per visit and pick a cover. They're compressed on-device and synced. Gallery view across all parks. |
| **Passport** | A unique ink stamp for every park (shape, colour and tilt are unique to each park). Checking off a new park triggers **fireworks** and a stamp-slam animation. |
| **Badges** | 36 badges (Mighty 5, Last Frontier, Ring of Fire, Park Hopper, Bear Country, Stargazer, …) with progress bars and the date each was earned. |
| **Parks** | Search/filter/sort all 63, plus a **Rankings** view by overall score or any single category. |
| **Forests** | A separate checklist for the U.S. national forests: map, progress bar, search, state filter, and a page per forest with the same check-off, ratings, photos and share cards as parks. 130 entries cover all 154 official names, because paired forests (e.g. Apache–Sitgreaves) count once. Park counts, badges and year in review stay parks-only. |
| **Park pages** | Your ratings breakdown, visit history, about/facts, best months to visit, top hikes, nearby parks, and **live NPS data**: alerts and closures, fees, hours, weather, campgrounds and things to do (cached for offline). |
| **Plan** | **Wishlist per year** (ranked, with progress). **Trip planner**: pick a park and get nearby suggestions, an optimized route order, rough road miles and the months that suit every park on the trip. Also 11 classic combos. |
| **Year in review** | Parks, new stamps, park days, states, species, average rating, favorite park, top companion, badges earned, plus a route map. |
| **Share cards** | Park card, progress map and year-in-review, rendered as PNGs and sent through your phone's share sheet. |
| **Park pass reminder** | Set your annual pass expiry. A banner appears 30 days out, and you can add a calendar reminder (.ics). |
| **Your data** | Full JSON backup (with photos), CSV export, restore from backup. |

## Run it locally

```bash
npm install
npm run dev        # http://localhost:5173 (also on your LAN so you can open it on your phone)
npm run build      # production build in dist/
```

With no configuration, everything is saved on the device (IndexedDB). That's handy for trying it out.

## Set up Firebase (sync + a few users)

1. Go to <https://console.firebase.google.com> and **create a project**. The free Spark plan is enough.
2. **Build → Firestore Database → Create database** (production mode, pick a region near you).
3. **Build → Authentication → Get started**, then enable **Email/Password** and, optionally, **Google**.
4. **Project settings → Your apps → Web (`</>`)**: register an app and copy the `firebaseConfig` values.
5. Put them in `.env` (copy `.env.example`):
   ```
   VITE_FIREBASE_API_KEY=...
   VITE_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
   VITE_FIREBASE_PROJECT_ID=your-project
   VITE_FIREBASE_APP_ID=...
   VITE_FIREBASE_MESSAGING_SENDER_ID=...
   ```
   (Alternatively, paste the config in **You → Settings → Connect Firebase** in the running app.)
6. Deploy the security rules so each person can only see their own passport:
   ```bash
   npm i -g firebase-tools
   firebase login
   firebase use --add            # pick your project
   firebase deploy --only firestore:rules
   ```

Each person signs up with their own account, so their data is separate. If you logged parks before connecting Firebase, use **Settings → Copy on-device data to account**.

**Why photos live in Firestore, not Cloud Storage:** new projects need the paid Blaze plan for Storage. Instead, photos are resized (max 1600px, under about 650 KB) and stored as Firestore documents, with a separate tiny thumbnail. This keeps you on the free tier and means photos queue and sync offline like everything else. The free tier gives 1 GiB of storage, enough for roughly 1,500 photos.

## Live park data (NPS API)

Get a free key at <https://www.nps.gov/subjects/developer/get-started.htm>, then set `VITE_NPS_API_KEY` in `.env` or paste it in **Settings → Live park data**. Responses are cached on the device for offline use and refreshed every 6 hours.

## Put it on your phone

Deploy to Firebase Hosting (free, HTTPS):

```bash
npm run build
firebase deploy --only hosting
```

Open the URL on your phone:
- **iPhone (Safari):** Share → **Add to Home Screen**
- **Android (Chrome):** ⋮ → **Install app**

It launches full-screen like a native app and works offline after the first load.

## Project layout

```
src/
  data/parks.ts         all 63 parks: coords, est. year, acres, best season, top hikes, NPS code
  data/forests.ts       the national forests: coords, est. year, acres, what they're known for
  data/constants.ts     review categories, weather, wildlife, "would return" options
  lib/store.tsx         app state + actions (local or cloud backend)
  lib/backend.ts        on-device IndexedDB backend
  lib/firebase.ts       Firestore backend (offline persistence) + config
  lib/stats.ts          badges and year-in-review calculations
  lib/nps.ts            NPS API client with offline cache
  lib/share.ts          share-card rendering (canvas → PNG → share sheet)
  lib/poster.ts         generated WPA-style landscape for each park
  lib/geo.ts            map projection, insets, distances, route ordering
  components/           UsMap, Stamp, StarRating, Celebration (fireworks), …
  pages/                Map, Parks, ParkDetail, VisitEditor, Passport, Plan, You/Year/Gallery/Settings
```

Firestore layout: `users/{uid}/visits/{id}`, `users/{uid}/photos/{id}` (meta + thumbnail), `users/{uid}/photoData/{id}` (full image), `users/{uid}/forestVisits/{id}` and `users/{uid}/forestPhotos/{id}` (same shapes, for forests), `users/{uid}/meta/settings`, `users/{uid}/meta/wishlist`.
