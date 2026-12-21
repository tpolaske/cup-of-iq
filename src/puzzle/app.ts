// puzzle/app.ts — wires the real screens, storage and visibility into boot()
// (design.md §2). Everything environmental (root element, storage, clock,
// reload, confirm, scroll) is injected, so the whole puzzle flow — first load,
// lock-in, reveal, results, come-back, next day, private mode — can be driven
// end to end in tests with a fake root. main.ts is the only file that touches
// the real page.

import { boot, type BootDeps, type BootResult, type Screens } from './boot';
import type { StorageLike } from './progress';
import type { PuzzleContent, SchoolContent } from './types';
import { showComeback } from './screens/comeback';
import { makeGrownupsDeps, openGrownups, type GrownupsDeps } from './screens/grownups';
import { escapeHtml, showPlay } from './screens/play';
import { showResults } from './screens/results';
import { showReveal } from './screens/reveal';

export const LOAD_ERROR = "Something went wrong loading today's round. Please refresh the page.";

export interface AppDeps {
  root: HTMLElement;
  now: Date; // captured once (PZL-6)
  dayNumber: number; // captured once (PZL-6)
  storage: StorageLike | null; // null = private mode → stateless (NFR-S4)
  content: PuzzleContent;
  schools: SchoolContent;
  reload(): void;
  confirm(message: string): boolean;
  watchVisibility?: BootDeps['watchVisibility'];
  openPanel?: (deps: GrownupsDeps) => void; // tests; the app opens the real panel
  scrollTop?: () => void; // tests; the app scrolls the window
  clock?: () => number;
}

function defaultScrollTop(): void {
  if (typeof window !== 'undefined') window.scrollTo(0, 0);
}

// Each screen replaces the previous one in the same root. Scrolling back to the
// top keeps a long question (or the results list) from leaving the next screen
// scrolled halfway down on a phone.
export function buildScreens(
  deps: Pick<AppDeps, 'root' | 'storage' | 'reload' | 'confirm' | 'openPanel' | 'scrollTop'>,
): Screens {
  const { root } = deps;
  const top = deps.scrollTop ?? defaultScrollTop;
  const panel = deps.openPanel ?? ((d: GrownupsDeps) => openGrownups(d));
  const grownups = makeGrownupsDeps(deps.storage, deps.reload, deps.confirm);
  return {
    showPlay(view) {
      showPlay(root, view);
      top();
    },
    showReveal(view) {
      showReveal(root, view);
      top();
    },
    showResults(view) {
      showResults(root, view);
      top();
    },
    showComeback(view) {
      showComeback(root, view, { openGrownups: () => panel(grownups) });
      top();
    },
  };
}

// Boots the puzzle page. A load failure (e.g. an empty question pool after a bad
// content edit) shows a plain message instead of a blank page.
export function startApp(deps: AppDeps): BootResult | null {
  try {
    return boot({
      now: deps.now,
      dayNumber: deps.dayNumber,
      storage: deps.storage,
      content: deps.content,
      schools: deps.schools,
      clock: deps.clock,
      watchVisibility: deps.watchVisibility,
      screens: buildScreens(deps),
    });
  } catch (err) {
    console.error(err);
    deps.root.innerHTML = `<div class="pz-screen"><p class="pz-prompt">${escapeHtml(LOAD_ERROR)}</p></div>`;
    return null;
  }
}
