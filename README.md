# AiqynAI — MVP

A pocket AI mentor for UNT (ЕНТ) and grant admission in Kazakhstan. Built with Expo SDK 54, Expo Router, Reanimated 4, Zustand and AsyncStorage.

## Run it

```bash
npm install
npx expo install --fix      # aligns native package versions with your installed Expo SDK
npx expo start              # scan the QR code with Expo Go (iOS / Android)
```

The app works right away in **offline demo mode**. In that mode the tutor solves equations and answers admission questions from the local dataset.

## Connect the live AI (Google Gemini: chat + voice)

The app never holds API keys. It talks to two Supabase Edge Functions in `supabase/functions`:

| Function        | Upstream                          | Secret             |
|-----------------|-----------------------------------|--------------------|
| `ai-chat`       | Gemini `gemini-3.8-flash` (OpenAI-compatible endpoint), streamed as SSE | `GEMINI_API_KEY` |
| `ai-transcribe` | Gemini audio understanding (Kazakh, Russian, English) | `GEMINI_API_KEY` |

```bash
supabase link --project-ref <ref>
supabase secrets set GEMINI_API_KEY=...   # optional: GEMINI_MODEL=gemini-3.8-flash
supabase functions deploy ai-chat
supabase functions deploy ai-transcribe
cp .env.example .env        # fill in EXPO_PUBLIC_AI_ENDPOINT and EXPO_PUBLIC_AI_ANON_KEY
```

`ai-chat` adds a system prompt (tone, step-by-step format, no LaTeX, no invented cutoffs), the student's profile, and the matching facts from `_shared/knowledge.ts`. This is the RAG layer. If the endpoint can't be reached before any tokens arrive, the app falls back to the offline tutor.

## Leaderboard and two-player duels

The Arena uses the same Supabase endpoint and anon key as the mentor. Apply the leaderboard and duel migrations to the linked project before deploying the function. Run these commands from the repository root so the deployment includes the shared question bank.

```bash
supabase db push --dry-run
supabase db push
supabase functions deploy leaderboard
```

Both players opt into the leaderboard. Tap **Duel** on another player's row. The recipient has 45 seconds to accept in the Arena. Invitations are checked while that tab is visible, with no push notifications. The server chooses five questions, keeps the solutions private until the reveal and awards each point to the first correct answer. A device that reconnects can resume the current match. Leaving the leaderboard deletes that player's matches.

Run `tests/duels.sql` in a test database after applying all migrations. The test uses a transaction and rolls it back. Run `node --experimental-strip-types --test tests/game.test.mjs` for the offline tests.

In [two-player duels](docs/izyumchik-duel.png), each player sees the weapon their opponent chose when inviting or accepting. Apply the duel weapons migration before updating the `leaderboard` function. Clients that receive no opponent weapon display the free sugar sword.

## Izyumchik’s wardrobe and stars

Open Profile and select **Dress up** for owned items or **Shop** to preview 20 clothing items and [seven Arena weapons](docs/izyumchik-armory.png). The starter sugar sword is always available. Six more weapons can be bought for stars, including directly from **Arena → Weapons**. Weapons are cosmetic. Tap the star balance to see the earning rules and currency packs. Each student starts with 50 stars and earns 2 per correct daily quiz answer and 15 per Arena win. Previewing never charges the player. Buying an item adds it to the wardrobe and equips it immediately.

The product IDs below are separate from the Premium subscription. Create each as a consumable in [App Store Connect](https://developer.apple.com/help/app-store-connect/manage-in-app-purchases/create-consumable-or-non-consumable-in-app-purchases/) and as a one-time product in [Google Play](https://developer.android.com/google/play/billing/integrate). Choose the live prices in each store. The app displays the localized price supplied by the store.

| Product ID | Stars |
| --- | ---: |
| `kz.aiqyn.app.stars.100` | 100 |
| `kz.aiqyn.app.stars.550` | 550 |
| `kz.aiqyn.app.stars.1200` | 1,200 |
| `kz.aiqyn.app.stars.2600` | 2,600 |
| `kz.aiqyn.app.stars.7000` | 7,000 |
| `kz.aiqyn.app.stars.18000` | 18,000 |

For local Xcode tests, select [Stars.storekit](tests/Stars.storekit) in the Run scheme’s StoreKit configuration. Its USD prices are test fixtures. Run `node --experimental-strip-types --test tests/shop.test.mjs` for the catalog, spending and transaction replay tests.

Balances, inventory and credited purchase IDs are saved together in the device’s existing AsyncStorage profile. Unfinished orders are retried at startup. The app checks purchases on device. There is no account-based recovery for consumed packs after deletion or across devices, and no server-side purchase verification.

## World universities (UniPage)

`unipage_universities.csv` (≈36k universities: country, city, QS/THE/ARWU ranks, tuition in USD/year) is compiled into `src/data/worldUniversities.data.ts`:

```bash
node scripts/build-universities.mjs            # re-run after replacing the CSV
```

- **Profile → Target university** opens a search screen (`app/university.tsx`). Kazakh universities with UNT grant data stay on top; any world university can be picked (stored as `w:<unipage id>`).
- **AI**: `src/lib/uniKnowledge.ts` finds the universities / country a message mentions (names, acronyms like MIT/UCL, Russian nicknames like «Гарвард») and sends them as `context.universityFacts` to `ai-chat`; the offline tutor answers from the same data. Redeploy `ai-chat` after updating.
- Interface languages: Russian, Kazakh, English.
- **Smart Matcher** has 4 modes — UNT, SAT, IELTS, TOEFL (`src/lib/intlMatcher.ts`). The mode follows the target university (Kazakhstan → UNT, NU → IELTS, USA → SAT, Korea/Japan/Taiwan → TOEFL, elsewhere → IELTS) and can be switched by hand. Required scores abroad are estimated from QS/THE/ARWU rank bands — orientative only.

## Release

Step-by-step App Store guide with store texts, privacy answers and review notes: [`docs/APP_STORE.md`](docs/APP_STORE.md). Privacy policy template: `docs/privacy-policy.html`. Icons are generated by `node scripts/make-icons.mjs`.

## Structure

```
app/
  _layout.tsx        Stack + store hydration gate
  index.tsx          HUD + PagerView (Home ↔ Matcher ↔ Arena) + page indicator
  daily-quiz.tsx     5 micro-tests that "feed" the mascot; hardcore revival mode
  profile.tsx        Name, target uni, grade or applicant, language, radar, reminders
src/
  screens/           HomeScreen (mascot ↔ chat transition), MatcherScreen, ArenaScreen
  components/        izyumchik, HUD, PagerIndicator, ChatThread, ChatInput, RichText, RadarChart, ui
  store/userStore.ts Zustand + AsyncStorage persistence (XP, coins, streak, satiety, language…)
  lib/               mascot rules, matcher algorithm, AI client, offline tutor, question generator
  data/              universities & programs, question bank
  i18n/              RU / KZ strings
supabase/functions/  edge functions
```

## Mechanics

- **[Streak and stars](docs/streaks.png).** The flame stays gray at zero. It starts orange and changes color on days 5, 10, 15, 20 and 25. The cycle repeats from day 30. Gold stars show the balance earned in quizzes and duels.
- **[Izyumchik](docs/izyumchik.gif)** waves at 60% satiety or more, lowers his paws when hungry, and folds his ears after two full days without a feeding. Each correct daily answer adds 20% satiety, which resets daily. After five skipped days the streak burns. Answer at least four out of five questions on the hardcore test to bring him back.
- **Demo shortcut.** In development, long-press the mascot on the home screen to cycle through moods. Repeat until "preview" disappears to return to the real state.
- **[Mentor chat](docs/izyumchik-chat.png).** Messages scroll behind the mascot and close button, fading at the top and bottom of the conversation.
- **[Home screen gestures](docs/izyumchik-grip.mp4).** Lift Izyumchik by either ear, hand or foot. Lower him to the bottom of the screen to lay him on his side. Hold the bottom menu, slide the glass bubble to another tab and release to switch. The white circle in the recording marks the touch point.
- **[Toss and catch](docs/izyumchik-flips.mp4).** Tap the gamepad or drag Izyumchik on the home screen. Flick him upward and catch him anywhere, even over the bottom navigation. Each catch adds one point. Flick off centre to spin him in either direction. Each full flip adds a bonus on catch, starting at 1 point and increasing by 0.2 per flip across the run. A side wall or the floor ends the run and discards any unclaimed bonus. Grab him again to retry or tap × to return to the clearing. The best score stays on the device.
- **[Journey map](docs/izyumchik-glass.png).** Apple Valley, Amber Bay and Sky City start at levels 1, 50 and 100. Each scene starts empty and reveals ten details as you earn XP. The full pictures appear at levels 49, 99 and 150. Tap the location at the top left to see how much XP you need for the next detail.
- **Smart Matcher.** Grant probability is a logistic curve around each program's cutoff (σ ≈ 5 points). The rural quota uses the rural cutoff, and the social quota takes 4 points off the cutoff. The final plan is 1 Reach, 2 Target and 1 Safety, most ambitious first. You can copy or share it.
- **Arena.** Five questions in 60 seconds. The first correct answer lands a strike and earns one point. Each fighter gets one attempt per question. Two misses score nothing. The robot has 68% accuracy and takes longer to read longer questions. Winning gives +50 XP and +15 coins.
- **Questions.** Hand-written RU/KZ questions plus generators that create new numeric versions of math, physics and informatics tasks.

## Before production

- The cutoff scores in `src/data/universities.ts` and `_shared/knowledge.ts` are **orientative**. Replace them with official МНВО РК / НЦТ data.
