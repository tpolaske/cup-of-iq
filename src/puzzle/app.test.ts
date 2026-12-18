import { describe, expect, it } from 'vitest';
import onePercentJson from '../../content/puzzles-1percent.json';
import puzzlesJson from '../../content/puzzles.json';
import schoolsJson from '../../content/schools.json';
import { dayNumber } from '../shared/daily';
import { LOAD_ERROR, startApp, type AppDeps } from './app';
import { STORAGE_KEY, load, playedToday, type StorageLike } from './progress';
import { buildContent } from './puzzle-daily';
import type { GrownupsDeps } from './screens/grownups';
import type { Puzzle, PuzzleContent, SchoolContent } from './types';

// The real shipped content, so this also proves the bank and schools boot.
const content = buildContent(
  puzzlesJson as unknown as { easy: Puzzle[]; medium: Puzzle[]; hard: Puzzle[] },
  onePercentJson as unknown as { onePercent: Puzzle[] },
);
const schools = schoolsJson as unknown as SchoolContent;

const WEDNESDAY = new Date(2026, 11, 16, 9, 0, 0);
const THURSDAY = new Date(2026, 11, 17, 9, 0, 0);
const SUNDAY = new Date(2026, 11, 20, 9, 0, 0);

function memoryStorage(): StorageLike & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}

type FakeRoot = HTMLElement & { onclick: (e: unknown) => void };
const fakeRoot = () => ({ innerHTML: '', onclick: null as null | ((e: unknown) => void) }) as unknown as FakeRoot;
const click = (act: string, val?: string) => ({
  target: { closest: () => ({ dataset: { act, val }, hasAttribute: () => false }) },
});

function setup(over: Partial<AppDeps> & { now?: Date } = {}) {
  const now = over.now ?? WEDNESDAY;
  const root = fakeRoot();
  const calls = { reload: 0, scroll: 0, panels: [] as GrownupsDeps[], visibility: 0, asked: [] as string[] };
  const deps: AppDeps = {
    root,
    now,
    dayNumber: dayNumber(now),
    storage: memoryStorage(),
    content,
    schools,
    reload: () => void calls.reload++,
    confirm: (m) => (calls.asked.push(m), true),
    watchVisibility: () => void calls.visibility++,
    openPanel: (d) => void calls.panels.push(d),
    scrollTop: () => void calls.scroll++,
    ...over,
  };
  return { root, calls, deps };
}

function playWeekdayRound(root: FakeRoot): void {
  root.onclick(click('choose', '0'));
  root.onclick(click('goto', '1'));
  root.onclick(click('choose', '1'));
  root.onclick(click('goto', '2'));
  root.onclick(click('choose', '2'));
  root.onclick(click('lock'));
}

describe('startApp — weekday round, end to end', () => {
  it('first load shows question 1 of 3 and starts watching visibility', () => {
    const { root, deps, calls } = setup();
    const result = startApp(deps);
    expect(result?.route).toBe('play');
    expect(root.innerHTML).toContain('Question 1 of 3');
    expect(root.innerHTML).toContain(`Day ${dayNumber(WEDNESDAY)}`);
    expect(calls.visibility).toBe(1);
    expect(calls.scroll).toBe(1);
  });

  it('lock-in persists first, then reveal → results', () => {
    const storage = memoryStorage();
    const { root, deps } = setup({ storage });
    startApp(deps);
    playWeekdayRound(root);

    // Reveal is up and the day is already locked on disk (reload-safe).
    expect(root.innerHTML).toContain('Locked in');
    expect(playedToday(load(storage), dayNumber(WEDNESDAY))).toBe(true);

    root.onclick(click('continue'));
    expect(root.innerHTML).toContain('is calling.');
    expect(root.innerHTML).toContain('data-act="share"');
    expect(root.innerHTML).toContain('Show the trick');
  });

  it('reopening the same day shows the come-back card, not the board (LCK-1)', () => {
    const storage = memoryStorage();
    const first = setup({ storage });
    startApp(first.deps);
    playWeekdayRound(first.root);
    first.root.onclick(click('continue'));

    const again = setup({ storage });
    const result = startApp(again.deps);
    expect(result?.route).toBe('comeback');
    expect(again.root.innerHTML).toContain('Done for today');
    expect(again.root.innerHTML).toContain('New round tomorrow');
    expect(again.root.innerHTML).not.toContain('pz-choice');
    expect(again.calls.visibility).toBe(0); // no timer on the come-back card
  });

  it('the next day opens a fresh round with no residual lock (LCK-3)', () => {
    const storage = memoryStorage();
    const first = setup({ storage });
    startApp(first.deps);
    playWeekdayRound(first.root);
    first.root.onclick(click('continue'));

    const next = setup({ storage, now: THURSDAY });
    expect(startApp(next.deps)?.route).toBe('play');
    expect(next.root.innerHTML).toContain('Question 1 of 3');
  });

  it('the come-back grown-ups link opens the panel wired to this storage; reset wipes it and reloads', () => {
    const storage = memoryStorage();
    const first = setup({ storage });
    startApp(first.deps);
    playWeekdayRound(first.root);
    first.root.onclick(click('continue'));
    expect(storage.data.has(STORAGE_KEY)).toBe(true);

    const again = setup({ storage });
    startApp(again.deps);
    again.root.onclick(click('grownups'));
    expect(again.calls.panels).toHaveLength(1);

    const panel = again.calls.panels[0];
    expect(panel.confirmReset()).toBe(true);
    expect(again.calls.asked).toHaveLength(1);
    panel.onReset();
    expect(storage.data.has(STORAGE_KEY)).toBe(false);
    expect(again.calls.reload).toBe(1);
  });

  it('every screen change scrolls back to the top', () => {
    const { root, deps, calls } = setup();
    startApp(deps);
    playWeekdayRound(root);
    root.onclick(click('continue'));
    expect(calls.scroll).toBe(3); // play, reveal, results
  });
});

describe('startApp — Sunday', () => {
  it('is a single untimed question that goes straight to the reveal', () => {
    const { root, deps } = setup({ now: SUNDAY });
    expect(startApp(deps)?.route).toBe('play');
    expect(root.innerHTML).toContain('Sunday special');
    expect(root.innerHTML).not.toContain('Question 1 of');
    root.onclick(click('choose', '0'));
    root.onclick(click('lock'));
    expect(root.innerHTML).toContain('Locked in');
    root.onclick(click('continue'));
    expect(root.innerHTML).toMatch(/is calling\.|always next time/);
  });
});

describe('startApp — private mode (no storage)', () => {
  it('plays a full round and never locks the day (NFR-S4)', () => {
    const first = setup({ storage: null });
    startApp(first.deps);
    playWeekdayRound(first.root);
    first.root.onclick(click('continue'));
    expect(first.root.innerHTML).toContain('is calling.');

    const again = setup({ storage: null });
    expect(startApp(again.deps)?.route).toBe('play');
  });
});

describe('startApp — load failure', () => {
  it('shows a plain message instead of a blank page', () => {
    const empty: PuzzleContent = { byDifficulty: { easy: [], medium: [], hard: [] }, onePercent: [] };
    const { root, deps } = setup({ content: empty });
    const quiet = console.error;
    console.error = () => {};
    try {
      expect(startApp(deps)).toBeNull();
    } finally {
      console.error = quiet;
    }
    expect(root.innerHTML).toContain('Something went wrong');
    expect(LOAD_ERROR).toContain('refresh');
  });
});
