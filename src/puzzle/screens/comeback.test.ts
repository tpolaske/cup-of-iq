import { describe, expect, it } from 'vitest';
import type { ComebackView } from '../boot';
import type { LastPlayed } from '../progress';
import type { Puzzle } from '../types';
import { bindComeback, renderComeback, tomorrowHtml } from './comeback';
import type { ShareDeps } from './results';

const yale = { name: 'Yale', base: '#00356B', accent: '#FFFFFF' };
const pz = (id: string, correctIndex: number): Puzzle => ({
  id, category: 'logic', difficulty: 'easy', prompt: id, answerFormat: 'multipleChoice', choices: ['ten', 'five', 'one', 'zero'], correctIndex, explanation: `Because ${id}`,
});

function weekday(c: [boolean, boolean, boolean], over: Partial<ComebackView> = {}): ComebackView {
  const round: LastPlayed = {
    dayNumber: 96, isSpecialDay: false, totalSeconds: 40, outcome: 'tier2', school: 'Yale',
    questions: [
      { slot: 'q1', difficulty: 'easy', puzzleId: 'e', correct: c[0] },
      { slot: 'q2', difficulty: 'medium', puzzleId: 'm', correct: c[1] },
      { slot: 'q3', difficulty: 'hard', puzzleId: 'h', correct: c[2] },
    ],
  };
  return { round, school: yale, puzzles: [pz('e', 0), pz('m', 1), pz('h', 2)], streak: 4, bestStreak: 4, shareText: 'SHARE TEXT', ...over };
}
function sunday(ok: boolean): ComebackView {
  const round: LastPlayed = { dayNumber: 98, isSpecialDay: true, outcome: ok ? 'accepted' : 'waitlisted', school: 'Yale', questions: [{ slot: 'special', difficulty: '1percent', puzzleId: 'p', correct: ok }] };
  return { round, school: yale, puzzles: [pz('p', 3)], streak: ok ? 2 : 0, bestStreak: 5, shareText: 'S' };
}

describe('renderComeback (weekday)', () => {
  it('shows done-for-today, banner, score, tomorrow card, rows, share/copy and the grown-ups link', () => {
    const html = renderComeback(weekday([true, false, true]));
    expect(html).toContain('pz-comeback');
    expect(html).toContain('Done for today');
    expect(html).not.toContain('Round complete');
    expect(html).toContain('Day 96');
    expect(html).toContain('aria-label="Yale pennant"');
    expect(html).toContain('Yale is calling.');
    expect(html).toContain('2 of 3 correct');
    expect(html).toContain('New round tomorrow');
    expect(html).toContain('4-day streak');
    expect(html).toContain('Q1 · Easy');
    expect(html).toContain('Q3 · Hard');
    expect(html.match(/data-act="trick"/g)).toHaveLength(3);
    expect(html).toContain('data-act="share"');
    expect(html).toContain('data-act="copy"');
    expect(html).toContain('data-act="grownups"');
    expect(html).toContain('For grown-ups');
  });

  it('has no replay affordance (LCK-2)', () => {
    const html = renderComeback(weekday([true, true, true]));
    expect(html).not.toMatch(/replay|play again|try again|start (a )?round/i);
    expect(html).not.toContain('pz-choice');
    expect(html).not.toContain('data-act="lock"');
  });

  it('shows no raw time (ANS-2)', () => {
    const text = renderComeback(weekday([true, true, true])).replace(/<svg[\s\S]*?<\/svg>/g, '');
    expect(text).not.toMatch(/\b40\b|seconds|\d+:\d\d/);
  });

  it('trick panels are collapsed until opened, as on results (EXP-1)', () => {
    expect(renderComeback(weekday([true, true, true]))).not.toContain('pz-trick"');
    const html = renderComeback(weekday([true, false, true]), new Set([1]));
    expect(html).toContain('id="pz-trick-1"');
    expect(html).toContain('Because m');
  });

  it('announces a share status politely', () => {
    expect(renderComeback(weekday([true, true, true]), new Set(), 'Copied!')).toMatch(/role="status" aria-live="polite">Copied!/);
  });
});

describe('renderComeback (Sunday)', () => {
  it('accepted: one row, no score line', () => {
    const html = renderComeback(sunday(true));
    expect(html).toContain('Yale is calling.');
    expect(html).toContain('The 1% question');
    expect(html).not.toMatch(/of \d correct/);
    expect(html.match(/<li class="pz-qrow"/g)).toHaveLength(1);
  });

  it('waitlisted keeps the "always next time" line and no streak number', () => {
    const html = renderComeback(sunday(false));
    expect(html).toContain('Yale says there&#39;s always next time.');
    expect(html).not.toMatch(/\d-day streak/);
    expect(html).toContain('New round tomorrow');
  });
});

describe('tomorrowHtml', () => {
  it('nudges to keep a streak only when there is one', () => {
    expect(tomorrowHtml(3)).toContain('keep the streak going');
    expect(tomorrowHtml(0)).not.toContain('streak');
    expect(tomorrowHtml(0)).toContain('New round tomorrow');
  });
});

describe('bindComeback', () => {
  function fakeRoot() {
    return { innerHTML: '', onclick: null as null | ((e: unknown) => void) } as unknown as HTMLElement & { onclick: (e: unknown) => void };
  }
  // Like the real DOM, closest() only answers for the control actually clicked.
  const click = (act: string, val?: string) => ({ target: { closest: () => ({ dataset: { act, val } }) } });
  const flush = () => new Promise((r) => setTimeout(r, 0));
  function setup(over: Partial<ShareDeps> = {}) {
    const calls = { share: [] as string[], copy: [] as string[], grownups: 0 };
    const share: ShareDeps = {
      share: async (t) => (calls.share.push(t), 'shared'),
      copy: async (t) => (calls.copy.push(t), true),
      ...over,
    };
    const root = fakeRoot();
    bindComeback(root, weekday([true, false, true]), { share, openGrownups: () => void calls.grownups++ });
    return { root, calls };
  }

  it('renders immediately', () => {
    expect(setup().root.innerHTML).toContain('pz-comeback');
  });

  it('the grown-ups link opens the panel and nothing else', () => {
    const { root, calls } = setup();
    const before = root.innerHTML;
    root.onclick(click('grownups'));
    expect(calls.grownups).toBe(1);
    expect(calls.share).toEqual([]);
    expect(root.innerHTML).toBe(before);
  });

  it('Show the trick still toggles through the wrapped handler', () => {
    const { root, calls } = setup();
    root.onclick(click('trick', '1'));
    expect(root.innerHTML).toContain('id="pz-trick-1"');
    root.onclick(click('trick', '1'));
    expect(root.innerHTML).not.toContain('id="pz-trick-1"');
    expect(calls.grownups).toBe(0);
  });

  it('Share and Copy send the stored share text', async () => {
    const { root, calls } = setup();
    root.onclick(click('share'));
    await flush();
    expect(calls.share).toEqual(['SHARE TEXT']);
    expect(root.innerHTML).toContain('Shared!');
    root.onclick(click('copy'));
    await flush();
    expect(calls.copy).toEqual(['SHARE TEXT']);
    expect(root.innerHTML).toContain('Copied!');
  });

  it('the grown-ups link survives a re-render (it is part of the drawn HTML)', async () => {
    const { root, calls } = setup();
    root.onclick(click('copy'));
    await flush();
    expect(root.innerHTML).toContain('data-act="grownups"');
    root.onclick(click('grownups'));
    expect(calls.grownups).toBe(1);
  });

  it('ignores clicks that are not on a control', () => {
    const { root, calls } = setup();
    const before = root.innerHTML;
    root.onclick({ target: { closest: () => null } });
    expect(root.innerHTML).toBe(before);
    expect(calls.grownups).toBe(0);
  });
});
