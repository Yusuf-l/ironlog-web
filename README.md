# IronLog — Offline-First Fitness Tracker (iPhone & Web PWA)

A fast, dark-mode, 100% offline-first personal gym workout tracker built as a Progressive Web App (PWA) for iPhone Safari and desktop browsers.

- **Zero accounts, zero cloud, zero tracking** — all workout data is stored locally in IndexedDB on your phone.
- **Clean start** — comes preloaded with 35 exercises and 23 anatomical primary/secondary muscle mappings, ready for your own workouts.
- **Push → Pull → Leg & Abs** cycle detection based on your last completed session.
- **Previous Workout Comparison** right above your current set inputs (weight, reps, volume deltas, and live PR alerts).
- **One-handed Gym Logging** with large `+/-` weight & rep steppers, 1-tap `+ Add Set`, multi-stage **Drop Sets**, Bodyweight (`+kg`), and Single vs. Combined Dumbbell tracking.
- **Sculpted Front & Back Muscle Map** using fractional effective working sets (`Primary = +1.0`, `Secondary = +0.5`), `Week / 30D / Untrained` views, and automatic Monday weekly reset.
- **Full Portability** — Android IronLog-compatible JSON Backup & Restore (with conflict preview), plus CSV, 4-sheet Excel (`.xlsx`), and printable PDF reports.

## Install on iPhone (Full-Screen App)

1. Open the live app URL in **Safari** on your iPhone:
   **`https://yusuf-l.github.io/ironlog-web/`**
2. Tap the **Share** button (square with up-arrow at the bottom of Safari).
3. Scroll down and tap **Add to Home Screen** → **Add**.
4. Open **IronLog** from your Home Screen — it launches full-screen and works completely offline in the gym!

## Development

```bash
npm install
npm test
npm run dev
npm run build
```
