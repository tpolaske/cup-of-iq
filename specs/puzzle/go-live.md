# Cup of IQ — Puzzle Mode Go-Live Checklist

*Created 2026-10-26; statuses refreshed 2026-12-25. The shortest path from today
to "puzzle mode is live at cupofiq.com." This is a **filtered view** of
`tasks.md` (Phases 0–1) plus the decisions and risks that only matter at
launch. `tasks.md` stays the full backlog; when an item here changes status,
update both.*

**Status key:** `[x]` done and merged · `[~]` built, awaiting review/merge/manual step · `[ ]` not started

**Go-live definition:** a visitor to `cupofiq.com` sees the two-icon chooser;
`/puzzle/` serves the daily round (Mon–Sat three questions, Sunday one 1% Club
question) with banner, streak, share, and once-a-day lock; `/dino/` still works
exactly as before. All tests green, privacy/perf bar met.

**Launching with the current bank** (decided 2026-10-26): 32 easy / 32 medium /
23 hard / 10 1% Club. Growing toward 71/55/36/10 is post-launch (see §G).

**Where we are (2026-12-25):** all the code is merged — the puzzle logic, every
screen, the `/puzzle/` entry point, the chooser at `/`, the toddler game at
`/dino/`, and its updated share link. What remains is one missing asset, the
launch checks, and a little spec hygiene.

---

## A. Content & assets

- [x] Shared-module extraction — `src/shared/{daily,share,storage}.ts`, toddler suite green before/after (PR #2, merged)
- [x] Question bank → JSON (`content/puzzles.json`, `content/puzzles-1percent.json`) + content-validation test. Merged. The Dinner Party and Movie Theater fixes went in with it.
- [x] `content/schools.json` first pass — 24 schools from the signed-off table (requirements TMR table) with felt/stitch color pairs, validated for legibility. Colors are best-effort real school colors; Cape Cod CC's are a placeholder. Full ranked list stays Phase 2.
- [x] `icon-badge.webp` uploaded to `mockups/puzzle/`
- [ ] **Production copy: upload `public/icon-badge.webp`** (copy of `mockups/puzzle/icon-badge.webp`; binary — GitHub web UI, Add file → Upload files). **Blocking:** the chooser's corner mark, the chooser/puzzle favicons, and both link-preview images point at `/icon-badge.webp`, which is missing from `public/` as of this refresh.

## B. Puzzle logic — pure, fully unit-tested (`src/puzzle/`)

- [x] `types.ts`, `puzzle-daily.ts` (todaysRound, isSpecialDay, buildContent), `banner.ts` (weekday tier, Sunday outcome, pickSchool, findSchool, banner wording), `timer.ts` (+ pause-while-hidden)
- [x] `progress.ts` — schema v2 (`cupofiq.puzzle.v2`), lock check, perfect-day streak rules (STK-1..5), best streak, v1 drop-migration, private-mode fallback, `resetAll` (PR #7)
- [x] `share.ts` — `buildShareText` for weekday, Sunday accepted, Sunday waitlisted; copy rules in *Decisions* below (PRs #8, #9)
- [x] `puzzle.ts` — state machine `idle → answering_round → locked_in → reveal → results` (PR #10)
- [x] `boot.ts` — boot controller: capture once (PZL-6), lock check, lock-in → persist → reveal → results, screens injected (PR #11)

## C. Screens & app shell

- [x] `app.ts` + `main.ts` + `puzzle/index.html` — the DOM entry: real screens, storage, content, clock and visibility wiring into `boot()`; end-to-end tested with the shipped question bank (PR #18)
- [x] `screens/play.ts` — Q1→Q3 with free navigation, editable answers, "Lock it in"; Sunday single question, no timer (PRs #12, #15)
- [x] `screens/reveal.ts` — full pennant + per-question ✓/✗, auto-advance with a Continue button (PR #14)
- [x] `screens/results.ts` — per-question breakdown, "Show the trick" explanations, banner, streak, share/copy (PR #16)
- [x] `screens/comeback.ts` + `screens/grownups.ts` — today's recap, "new round tomorrow", share, and the "For grown-ups" reset panel
- [x] Pennant renderer (`pennant.ts`, felt look from `content/schools.json` colors) and puzzle styles. The distinct muted Waitlisted treatment is Phase 2 (design §9).
- [x] `entry.css` — `white-space: pre-line` so the bank's `\n` line breaks and bullet lists render (79 of 87 prompts have one)

## D. Routing & the toddler move

- [x] Chooser at `/` — two plain links, no script, no storage (LND-1..3); static HTML, so no `landing.ts`
- [x] Vite three-page build (`/`, `/dino/`, `/puzzle/`); `dino/index.html` is the old root page with its link-preview URL updated. **Deliberate deviation from design.md:** the toddler sources stay under `src/` instead of moving to `src/dino/` — the URL moved, the code did not.
- [x] Dino share text links `https://cupofiq.com/dino/` (`src/share.ts` + test)
- [x] Toddler suite green after the move (CI on PR #19)
- [ ] Confirm on the live site: the Pages deploy serves `/`, `/dino/` and `/puzzle/` (part of the E on-device pass)

## E. Launch gates

- [ ] Privacy/perf pass (no analytics, no third-party requests, static only; budgets from NFR-S1/S2) — check the built `dist/` and the network tab on all three pages
- [ ] On-device checklist (30 s Tier 1 cutoff feel, "Show the trick" discoverability, reveal timing, pennant legibility at phone width, Waitlisted reads as "so close", grown-ups panel reachable one-handed, multi-line prompts and bullet explanations read well)
- [ ] Full regression on both modes (toddler: a full round, level-up, comeback, share link; puzzle: weekday round, Sunday round, reload-after-lock, next-day, private mode)
- [ ] All content/schools/validation tests green on CI

## F. Spec hygiene

- [x] `requirements.md` synced to sign-offs #22/#23 and the built code (2026-12-25). Added LCK-3 (grown-ups panel) and LND-4 (`/dino/`, `/puzzle/`).
- [ ] Check off completed Phase 0 and Phase 1 items in `tasks.md`
- [ ] Open question: RES-2 ("New round tomorrow — keep the streak going") is specced for the **results** screen, but the built results screen doesn't show it (only the come-back card does). Either add the line to results or relax RES-2.

## G. Post-launch (not blocking)

- Grow the bank: easy 32→71, medium 32→55, hard 23→36 (keep every pool non-multiple-of-7). 1% Club is at target (10); one entry ("Three Ball Boxes") repeats the hard "Three Boxes" trick — consider swapping.
- Phase 2 polish: diagram renderer, confetti for Tier 1 / Sunday accepted, pennant fringe detail, muted Waitlisted pennant, full ranked school list.
- Phase 3: automated arithmetic self-check for math questions (CNT-3) — it would have caught both conversion defects.
- Tidy: move the toddler sources into `src/dino/` if the flat `src/` layout ever bothers you (pure rename; the entry page path in `dino/index.html` and the tests' relative imports are the only things to touch).

---

## Decisions

**Made (2026-10-27):**

1. **Dino share link → `/dino/`.** The bare `https://cupofiq.com` becomes the chooser, so the dino share text points at `/dino/` (done, §D).
2. **Share copy.**
   - Streak line appears only when the current streak is **2 or more** (e.g. "🔥 3-day streak"); omitted at 0 or 1 so a missing streak never reads as a scolding.
   - Sunday **Waitlisted** keeps the light "so close" tone and carries no streak line.

**Made (2026-12-17):**

3. **Day counter — leave `LAUNCH_DATE` (Aug 3) alone.** Both modes share it; puzzle mode simply starts at whatever day it ships (its first share will read around Day 140). A reset would restart the dino cycle and renumber its boards, and CLAUDE.md already treats the date as immutable once a real result has been shared.
4. **Grown-ups entry on the come-back screen is a plain tap**, matching the dino game's sign-off #17 (its 2 s press-and-hold was found unusable one-handed; the panel's only destructive action keeps its own confirm).

## Known launch risks

- **Bookmarks / home-screen icon:** anyone who saved `cupofiq.com` for the dino game now lands on the chooser. Re-save at `/dino/`.
- **Growing a pool changes future days' questions** (index = day mod pool length). Safe for completed days — `lastPlayed` stores puzzle ids — but expect a one-time reshuffle of upcoming rounds each time a pool grows. Add questions in batches, not daily.
- **Small pools repeat sooner:** hard repeats every 23 days, easy/medium every ~32.
- **Reset is also a replay:** the grown-ups panel's reset clears today's lock and the streak, so anyone who finds it can replay the day. Accepted; it is confirm-gated and nothing is shared or ranked.
- **Any change to `src/shared/` touches both modes** — review with extra care (design §12).
