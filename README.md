<p align="center"><img src="assets/nudge-banner.png" alt="Nüdge" width="560"></p>

# Nüdge

Health, food, activity and money in one daily routine, built for students and young people in Bangladesh.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # type-check + production build into dist/
```

Without a backend, accounts and data are stored in the browser through `LocalApi`.
To use a real server, copy `.env.example` to `.env` and set `VITE_API_URL`. See [docs/API.md](docs/API.md).

## Phone app (Android and iOS)

The same code ships as a real app through [Capacitor](https://capacitorjs.com). The `android/` and `ios/` folders are the native projects.

**Android** (works on Windows, macOS and Linux)

1. Install [Android Studio](https://developer.android.com/studio). It includes the Android SDK and the right Java version (JDK 21).
2. Run `npm run android`. This builds the web app, copies it into `android/` and opens Android Studio.
3. Plug in a phone with USB debugging on, or start an emulator, and press **Run**.
4. For the Play Store: **Build → Generate Signed App Bundle** (`.aab`).

**iOS** (needs a Mac with Xcode)

1. On the Mac: `npm install`, then `npm run ios`. The first sync finishes setting up `ios/` (it can't on Windows).
2. In Xcode, choose your team under *Signing & Capabilities* and press **Run**.

**After changing code:** `npm run app:sync` (build + copy into both apps).
**After changing the logo or splash:** edit the files in `assets/`, then `npm run app:assets`.

What's different in the app:
- Reminders are scheduled with the phone's own notification system for the next 24 hours, so they arrive even when the app is closed. They're re-planned whenever you log something (logging lunch cancels the lunch reminder).
- The Android back button closes an open sheet first, then goes back.
- The status bar follows the light or dark theme. The launch screen shows the Nüdge banner.
- Before publishing, change `appId` in `capacitor.config.ts` (now `com.nudge.app`) to an ID you own. It can't be changed after the first release.
- With a real backend, `VITE_API_URL` must be a full `https://` URL, and the server must allow the origins `https://localhost` (Android) and `capacitor://localhost` (iOS).

## What's inside

| Area | Where | What it does |
|---|---|---|
| Accounts | `src/features/auth`, `src/api` | Sign up, log in, session restore, log out, delete account. Behind one `Api` interface (local now, HTTP later). |
| Onboarding | `src/features/onboarding` | 6 steps: about you → body → activity → health → goal → personal plan with reasons. |
| Health recognition | `src/domain/recognize.ts`, `src/data/conditions.ts` | Reads free text in English, Banglish or Bangla ("sugar", "high bp", "komor betha", "প্রেশার"). Tolerates typos, ignores negations ("no gastric"), separates family history ("abba has heart disease") and detects body areas. 23 conditions. |
| Food database | `src/data/foods.ts` | 107 Bangladeshi and everyday foods with kcal, protein, carbs, fat, fiber, sugar and sodium per 100 g, local portions (plate, piece, bowl) and Bangla/Banglish search. Sources: USDA FoodData Central, Bangladesh FCT (INFS 2013), recipe calculations. |
| Goals | `src/domain/goals.ts` | Mifflin-St Jeor BMR × activity, weight goal (lose/maintain/gain at a chosen pace), macros, fiber, WHO sugar/sodium limits and water, each adjusted for conditions and each with a written reason. Every goal can be overridden. |
| Adaptive plan | `src/domain/plan.ts` | Energy balance (budget − eaten + extra activity), a burn plan that adds walking minutes when you eat over budget, food warnings for your conditions, and next-meal suggestions sized to what's left. |
| Activity | `src/data/activities.ts` | MET values (2011 Compendium) give net calories burned for your weight. |
| Reminders | `src/domain/reminders.ts`, `src/features/reminders` | Meals, water (interval, only-if-behind), activity, walk-after-meal, snacks, bedtime, weigh-in, payments (days before), quiet hours and custom reminders. |
| Money | `src/domain/finance.ts`, `src/features/money` | Bills (one-off or monthly), loans with instalments, monthly summary. |
| Insights | `src/features/insights` | 7/30-day charts, goal hit rates, macro split, weight trend. |

## Notes

- Reminders run while the app is open or in a background tab. Fully closed-app push needs the backend (`/push/subscribe`).
- System notifications need HTTPS or `localhost`.
- Nudge gives general wellness guidance, not medical advice. Conditions with doctor-set limits (kidney, heart, pregnancy) never get pushed past safe defaults.
