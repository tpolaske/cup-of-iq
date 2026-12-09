import { describe, expect, it } from 'vitest';
import type { ResultsView } from '../boot';
import type { LastPlayed } from '../progress';
import type { Puzzle } from '../types';
import { bannerLine, bannerText } from '../banner';
import { actionsHtml, bindSummary, questionLabel, renderResults, scoreLine, statusFor, streakCardHtml, type ShareDeps } from './results';

const yale = { name: 'Yale', base: '#00356B', accent: '#FFFFFF' };
const pz = (id: string, correctIndex: number, explanation = `Because ${id}`): Puzzle => ({
  id, category: 'logic', difficulty: 'easy', prompt: id, answerFormat: 'multipleChoice', choices: ['ten', 'five', 'one', 'zero'], correctIndex, explanation,
});

function weekday(c: [boolean, boolean, boolean], over: Partial<ResultsView> = {}): ResultsView {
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
function sunday(ok: boolean): ResultsView {
  const round: LastPlayed = { dayNumber: 98, isSpecialDay: true, outcome: ok ? 'accepted' : 'waitlisted', school: 'Yale', questions: [{ slot: 'special', difficulty: '1percent', puzzleId: 'p', correct: ok }] };
  return { round, school: yale, puzzles: [pz('p', 3)], streak: ok ? 2 : 0, bestStreak: 5, shareText: 'S' };
}

describe('banner wording', () => {
  it('bannerText is plain; bannerLine adds the share emoji', () => {
    expect(bannerText('tier3', 'Yale')).toBe('Yale is calling.');
    expect(bannerText('waitlisted', 'Yale')).toBe("Yale says there's always next time.");
    expect(bannerLine('fail', 'Yale')).toBe('Yale is calling. 🎓');
    expect(bannerLine('waitlisted', 'Yale')).toBe("Yale says there's always next time. 😄");
  });
});

describe('renderResults (weekday)', () => {
  it('shows pennant, school line, score, streak, three rows with difficulty words, share and copy', () => {
    const html = renderResults(weekday([true, false, true]));
    expect(html).toContain('aria-label="Yale pennant"');
    expect(html).toContain('Yale is calling.');
    expect(html).not.toContain('🎓');
    expect(html).toContain('2 of 3 correct');
    expect(html).toContain('4-day streak');
    expect(html).toContain('Best: 4 days');
    expect(html).toContain('Q1 · Easy');
    expect(html).toContain('Q2 · Medium');
    expect(html).toContain('Q3 · Hard');
    expect(html).toContain('Not this time');
    expect(html).toContain('data-act="share"');
    expect(html).toContain('data-act="copy"');
  });

  it('shows no raw time (ANS-2/TMR-5)', () => {
    const text = renderResults(weekday([true, true, true])).replace(/<svg[\s\S]*?<\/svg>/g, '');
    expect(text).not.toMatch(/\b40\b|seconds|\d+:\d\d/);
  });

  it('trick panels are closed by default and open per question', () => {
    expect(renderResults(weekday([true, true, true]))).not.toContain('pz-trick"');
    const html = renderResults(weekday([true, false, true]), new Set([1]));
    expect(html).toContain('id="pz-trick-1"');
    expect(html).toContain('<strong>Answer:</strong> five');
    expect(html).toContain('Because m');
    expect(html).toMatch(/aria-expanded="true"[^>]*aria-controls="pz-trick-1"/);
    expect(html).toContain('Hide the trick');
  });

  it('escapes explanations and choices', () => {
    const v = weekday([true, true, true]);
    v.puzzles[0] = pz('e', 0, '<script>x</script> & more');
    const html = renderResults(v, new Set([0]));
    expect(html).toContain('&lt;script&gt;x&lt;/script&gt; &amp; more');
    expect(html).not.toContain('<script>');
  });

  it('a puzzle that has left the bank simply has no trick button', () => {
    const v = weekday([true, true, true]);
    v.puzzles[1] = null;
    const html = renderResults(v);
    expect(html.match(/data-act="trick"/g)).toHaveLength(2);
  });

  it('a status message is announced politely', () => {
    expect(renderResults(weekday([true, true, true]), new Set(), 'Copied!')).toMatch(/role="status" aria-live="polite">Copied!/);
  });
});

describe('renderResults (Sunday)', () => {
  it('accepted: one row, no score line, no difficulty word', () => {
    const html = renderResults(sunday(true));
    expect(html).toContain('Yale is calling.');
    expect(html).toContain('The 1% question');
    expect(html).not.toMatch(/of \d correct|Q1|Easy/);
    expect(html.match(/<li class="pz-qrow"/g)).toHaveLength(1);
  });

  it('waitlisted uses the "always next time" line and no streak number', () => {
    const html = renderResults(sunday(false));
    expect(html).toContain('Yale says there&#39;s always next time.');
    expect(html).toContain('Perfect rounds build a streak');
    expect(html).toContain('Best: 5 days');
    expect(html).not.toMatch(/\d-day streak/);
  });
});

describe('helpers', () => {
  it('streak card: hidden with no streak history; singular day', () => {
    expect(streakCardHtml(weekday([true, true, true], { streak: 0, bestStreak: 0 }))).toBe('');
    expect(streakCardHtml(weekday([true, true, true], { streak: 1, bestStreak: 1 }))).toContain('Best: 1 day<');
  });

  it('labels and score', () => {
    expect(questionLabel(weekday([true, true, true]), 2)).toBe('Q3 · Hard');
    expect(scoreLine(weekday([false, false, false]))).toBe('0 of 3 correct');
    expect(scoreLine(sunday(true))).toBeNull();
    expect(statusFor('shared')).toBe('Shared!');
    expect(statusFor('copied')).toBe('Copied!');
    expect(statusFor('failed')).toMatch(/Couldn't copy/);
    expect(actionsHtml('')).toContain('Share');
  });
});

describe('bindSummary', () => {
  function fakeRoot() {
    return { innerHTML: '', onclick: null as null | ((e: unknown) => void) } as unknown as HTMLElement & { onclick: (e: unknown) => void };
  }
  const click = (act: string, val?: string) => ({ target: { closest: () => ({ dataset: { act, val } }) } });
  const flush = () => new Promise((r) => setTimeout(r, 0));
  function setup(over: Partial<ShareDeps> = {}) {
    const calls = { share: [] as string[], copy: [] as string[] };
    const deps: ShareDeps = {
      share: async (t) => (calls.share.push(t), 'shared'),
      copy: async (t) => (calls.copy.push(t), true),
      ...over,
    };
    const root = fakeRoot();
    const view = weekday([true, false, true]);
    bindSummary(root, view, (open, status) => renderResults(view, open, status), deps);
    return { root, calls };
  }

  it('renders immediately', () => {
    expect(setup().root.innerHTML).toContain('pz-results');
  });

  it('Show the trick toggles open and closed', () => {
    const { root } = setup();
    root.onclick(click('trick', '1'));
    expect(root.innerHTML).toContain('id="pz-trick-1"');
    root.onclick(click('trick', '1'));
    expect(root.innerHTML).not.toContain('id="pz-trick-1"');
  });

  it('several tricks can be open at once and survive a status change', async () => {
    const { root } = setup();
    root.onclick(click('trick', '0'));
    root.onclick(click('trick', '2'));
    root.onclick(click('copy'));
    await flush();
    expect(root.innerHTML).toContain('id="pz-trick-0"');
    expect(root.innerHTML).toContain('id="pz-trick-2"');
    expect(root.innerHTML).toContain('Copied!');
  });

  it('Share sends the share text and reports the outcome', async () => {
    const { root, calls } = setup();
    root.onclick(click('share'));
    await flush();
    expect(calls.share).toEqual(['SHARE TEXT']);
    expect(root.innerHTML).toContain('Shared!');
  });

  it('Share that falls back to the clipboard says Copied!', async () => {
    const { root } = setup({ share: async () => 'copied' });
    root.onclick(click('share'));
    await flush();
    expect(root.innerHTML).toContain('Copied!');
  });

  it('Copy sends the share text; failure is reported, never thrown', async () => {
    const ok = setup();
    ok.root.onclick(click('copy'));
    await flush();
    expect(ok.calls.copy).toEqual(['SHARE TEXT']);
    const bad = setup({ copy: async () => false });
    bad.root.onclick(click('copy'));
    await flush();
    expect(bad.root.innerHTML).toMatch(/Couldn(&#39;|')t copy/);
  });

  it('ignores clicks that are not on a control, and junk trick values', () => {
    const { root } = setup();
    const before = root.innerHTML;
    root.onclick({ target: { closest: () => null } });
    root.onclick(click('trick', 'x'));
    root.onclick(click('nope'));
    expect(root.innerHTML).toBe(before);
  });
});
