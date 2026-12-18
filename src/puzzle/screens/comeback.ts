// puzzle/screens/comeback.ts — the "today's round is done" card (LCK-1/LCK-2,
// design.md §2/§6). It is the results screen's stored data in a trimmed layout:
// same banner, streak, per-question rows and "Show the trick" toggles, same
// share/copy plumbing (bindSummary) — plus a "new round tomorrow" card and the
// "For grown-ups" link. There is no replay affordance and nothing to play.

import type { ComebackView } from '../boot';
import { bannerText } from '../banner';
import { pennantSvg } from '../pennant';
import { escapeHtml } from './play';
import { actionsHtml, bindSummary, questionRowsHtml, scoreLine, streakCardHtml, type ShareDeps } from './results';

export interface ComebackDeps {
  openGrownups: () => void; // main.ts wires this to the panel + real storage
  share?: ShareDeps; // tests inject; the app uses the shared defaults
}

// LCK-1 — the "new round tomorrow" message. The streak line is a nudge only
// when there is a streak to keep.
export function tomorrowHtml(streak: number): string {
  const sub = streak > 0 ? 'Come back tomorrow to keep the streak going.' : 'A fresh set of questions every day.';
  return (
    `<div class="pz-card pz-tomorrow"><div class="pz-tomorrow-n">New round tomorrow \u2615</div>` +
    `<div class="pz-mute">${sub}</div></div>`
  );
}

export function renderComeback(view: ComebackView, open: ReadonlySet<number> = new Set(), status = ''): string {
  const { round } = view;
  const score = scoreLine(view);
  return (
    `<div class="pz-screen pz-comeback">` +
    `<div class="pz-hd"><span>Cup of IQ \u00b7 Day ${round.dayNumber}</span><span>Done for today</span></div>` +
    `<div class="pz-banner">${pennantSvg(view.school, 130)}<div><div class="pz-banner-line">${escapeHtml(bannerText(round.outcome, round.school))}</div>` +
    `${score ? `<div class="pz-mute">${score}</div>` : ''}</div></div>` +
    tomorrowHtml(view.streak) +
    streakCardHtml(view) +
    `<ul class="pz-qlist">${questionRowsHtml(view, open)}</ul>` +
    actionsHtml(status) +
    `<button type="button" class="pz-grown" data-act="grownups">For grown-ups</button>` +
    `</div>`
  );
}

// bindSummary owns trick toggles and Share/Copy; this wraps its handler to catch
// the one extra control. Everything else falls through untouched.
export function bindComeback(root: HTMLElement, view: ComebackView, deps: ComebackDeps): void {
  bindSummary(root, view, (open, status) => renderComeback(view, open, status), deps.share);
  const summary = root.onclick;
  root.onclick = (e) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-act]');
    if (el?.dataset.act === 'grownups') {
      deps.openGrownups();
      return;
    }
    summary?.call(root, e);
  };
}

export function showComeback(root: HTMLElement, view: ComebackView, deps: ComebackDeps): void {
  bindComeback(root, view, deps);
}
