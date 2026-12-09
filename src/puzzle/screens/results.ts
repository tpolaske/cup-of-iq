// puzzle/screens/results.ts — the results screen (TMR-4/5, SHR-1..4, STK-4).
// Pieces are exported for the come-back screen, which shows the same stored data
// in a trimmed layout. Pure renderers + a thin binder; sharing is injected.

import type { ResultsView } from '../boot';
import { bannerText } from '../banner';
import { pennantSvg } from '../pennant';
import { copyToClipboard, shareOrCopy, type ShareOutcome } from '../../shared/share';
import { escapeHtml } from './play';

const DIFFICULTY_WORD: Record<string, string> = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };

const CHECK = '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
const CROSS = '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';

export function questionLabel(view: ResultsView, i: number): string {
  if (view.round.isSpecialDay) return 'The 1% question';
  const q = view.round.questions[i];
  return `Q${i + 1} · ${DIFFICULTY_WORD[q.difficulty] ?? ''}`.replace(/ · $/, '');
}

export function scoreLine(view: ResultsView): string | null {
  if (view.round.isSpecialDay) return null; // the single row says it
  const n = view.round.questions.filter((q) => q.correct).length;
  return `${n} of ${view.round.questions.length} correct`;
}

export function streakCardHtml(view: ResultsView): string {
  const { streak, bestStreak } = view;
  if (streak === 0 && bestStreak === 0) return '';
  const best = bestStreak > 0 ? `Best: ${bestStreak} ${bestStreak === 1 ? 'day' : 'days'}` : '';
  const main = streak > 0 ? `${streak}-day streak` : 'Perfect rounds build a streak';
  return (
    `<div class="pz-card pz-streak"><div><div class="pz-streak-n">${main}</div>${best ? `<div class="pz-mute">${best}</div>` : ''}</div>` +
    `<div class="pz-mute pz-streak-note">Only perfect rounds extend it</div></div>`
  );
}

export function questionRowsHtml(view: ResultsView, open: ReadonlySet<number>): string {
  return view.round.questions
    .map((q, i) => {
      const p = view.puzzles[i];
      const status = q.correct ? 'Correct' : 'Not this time';
      const trick = p
        ? `<button type="button" class="pz-btn pz-small" data-act="trick" data-val="${i}" aria-expanded="${open.has(i)}" aria-controls="pz-trick-${i}">${open.has(i) ? 'Hide the trick' : 'Show the trick'}</button>`
        : '';
      const panel =
        p && open.has(i)
          ? `<div class="pz-card pz-trick" id="pz-trick-${i}"><p><strong>Answer:</strong> ${escapeHtml(p.choices[p.correctIndex] ?? '')}</p><p>${escapeHtml(p.explanation)}</p></div>`
          : '';
      return (
        `<li class="pz-qrow"><div class="pz-card pz-qrow-main"><span class="pz-qlabel">${escapeHtml(questionLabel(view, i))}</span>` +
        `<span class="pz-status ${q.correct ? 'is-right' : 'is-wrong'}">${q.correct ? CHECK : CROSS}<span>${status}</span></span>${trick}</div>${panel}</li>`
      );
    })
    .join('');
}

export function actionsHtml(status: string, shareLabel = 'Share'): string {
  return (
    `<div class="pz-actions"><button type="button" class="pz-btn pz-primary" data-act="share">${shareLabel}</button>` +
    `<button type="button" class="pz-btn pz-grow" data-act="copy">Copy</button></div>` +
    `<p class="pz-hint" role="status" aria-live="polite">${escapeHtml(status)}</p>`
  );
}

export function renderResults(view: ResultsView, open: ReadonlySet<number> = new Set(), status = ''): string {
  const { round } = view;
  const score = scoreLine(view);
  return (
    `<div class="pz-screen pz-results">` +
    `<div class="pz-hd"><span>Cup of IQ · Day ${round.dayNumber}</span><span>Round complete</span></div>` +
    `<div class="pz-banner">${pennantSvg(view.school, 130)}<div><div class="pz-banner-line">${escapeHtml(bannerText(round.outcome, round.school))}</div>` +
    `${score ? `<div class="pz-mute">${score}</div>` : ''}</div></div>` +
    streakCardHtml(view) +
    `<ul class="pz-qlist">${questionRowsHtml(view, open)}</ul>` +
    actionsHtml(status) +
    `</div>`
  );
}

export function statusFor(outcome: ShareOutcome): string {
  return outcome === 'shared' ? 'Shared!' : outcome === 'copied' ? 'Copied!' : "Couldn't copy — select the text and copy it manually.";
}

export interface ShareDeps {
  share: (text: string) => Promise<ShareOutcome>;
  copy: (text: string) => Promise<boolean>;
}

export const defaultShareDeps: ShareDeps = { share: (t) => shareOrCopy(t), copy: (t) => copyToClipboard(t) };

// Wires trick toggles and Share/Copy onto a root already holding rendered HTML.
// `draw` re-renders; focus returns to the control that was used.
export function bindSummary(
  root: HTMLElement,
  view: ResultsView,
  render: (open: ReadonlySet<number>, status: string) => string,
  deps: ShareDeps = defaultShareDeps,
): void {
  const open = new Set<number>();
  let status = '';
  const draw = (focus?: string) => {
    root.innerHTML = render(open, status);
    if (focus) root.querySelector?.<HTMLElement>(focus)?.focus();
  };
  root.onclick = (e) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-act]');
    if (!el) return;
    const act = el.dataset.act;
    if (act === 'trick') {
      const i = Number(el.dataset.val);
      if (!Number.isInteger(i)) return;
      if (open.has(i)) open.delete(i);
      else open.add(i);
      draw(`[data-act="trick"][data-val="${i}"]`);
    } else if (act === 'share') {
      void deps.share(view.shareText).then((o) => {
        status = statusFor(o);
        draw('[data-act="share"]');
      });
    } else if (act === 'copy') {
      void deps.copy(view.shareText).then((ok) => {
        status = ok ? 'Copied!' : statusFor('failed');
        draw('[data-act="copy"]');
      });
    }
  };
  draw();
}

export function showResults(root: HTMLElement, view: ResultsView, deps?: ShareDeps): void {
  bindSummary(root, view, (open, status) => renderResults(view, open, status), deps);
}
