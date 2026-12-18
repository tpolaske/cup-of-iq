import { describe, expect, it } from 'vitest';
import { LEGACY_KEY, STORAGE_KEY, type StorageLike } from '../progress';
import { PRIVACY_NOTE, RESET_CONFIRM, bindGrownups, makeGrownupsDeps, renderGrownups, type GrownupsDeps } from './grownups';

function memoryStorage(seed: Record<string, string> = {}): StorageLike & { data: Record<string, string> } {
  const data = { ...seed };
  return {
    data,
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => void (data[k] = v),
    removeItem: (k) => void delete data[k],
  };
}

type FakeOverlay = HTMLElement & { onclick: (e: unknown) => void };
const fakeOverlay = () => ({ innerHTML: '', onclick: null as null | ((e: unknown) => void) }) as unknown as FakeOverlay;
const click = (act: string) => ({ target: { closest: () => ({ dataset: { act } }) } });

describe('renderGrownups', () => {
  it('is an accessible dialog with Reset, the privacy note and Close', () => {
    const html = renderGrownups();
    expect(html).toContain('role="dialog"');
    expect(html).toContain('aria-modal="true"');
    expect(html).toContain('For grown-ups');
    expect(html).toContain('data-act="reset"');
    expect(html).toContain('data-act="close"');
    expect(html).toContain(PRIVACY_NOTE);
  });

  it('offers nothing but reset and close (no level or sound controls in puzzle mode)', () => {
    const html = renderGrownups();
    expect(html.match(/data-act="/g)).toHaveLength(2);
    expect(html).not.toMatch(/level|sound|checkbox/i);
  });
});

describe('bindGrownups', () => {
  function setup(confirmAnswer: boolean) {
    const calls = { confirm: 0, reset: 0, close: 0 };
    const deps: GrownupsDeps = {
      confirmReset: () => (calls.confirm++, confirmAnswer),
      onReset: () => void calls.reset++,
    };
    const overlay = fakeOverlay();
    bindGrownups(overlay, deps, () => void calls.close++);
    return { overlay, calls };
  }

  it('paints the panel immediately', () => {
    expect(setup(true).overlay.innerHTML).toContain('pz-panel');
  });

  it('Reset asks first and only resets on a yes', () => {
    const yes = setup(true);
    yes.overlay.onclick(click('reset'));
    expect(yes.calls).toEqual({ confirm: 1, reset: 1, close: 0 });

    const no = setup(false);
    no.overlay.onclick(click('reset'));
    expect(no.calls).toEqual({ confirm: 1, reset: 0, close: 0 });
  });

  it('Close closes without touching reset', () => {
    const { overlay, calls } = setup(true);
    overlay.onclick(click('close'));
    expect(calls).toEqual({ confirm: 0, reset: 0, close: 1 });
  });

  it('a tap on the dimmed backdrop closes', () => {
    const { overlay, calls } = setup(true);
    overlay.onclick({ target: overlay });
    expect(calls.close).toBe(1);
  });

  it('a tap inside the panel but not on a control does nothing', () => {
    const { overlay, calls } = setup(true);
    overlay.onclick({ target: { closest: () => null } });
    expect(calls).toEqual({ confirm: 0, reset: 0, close: 0 });
  });
});

describe('makeGrownupsDeps', () => {
  it('confirm passes the reset warning to the asker and returns its answer', () => {
    const asked: string[] = [];
    const deps = makeGrownupsDeps(null, () => {}, (m) => (asked.push(m), true));
    expect(deps.confirmReset()).toBe(true);
    expect(asked).toEqual([RESET_CONFIRM]);
    expect(makeGrownupsDeps(null, () => {}, () => false).confirmReset()).toBe(false);
  });

  it('reset clears this mode\'s keys (and only those), then reloads once', () => {
    const storage = memoryStorage({ [STORAGE_KEY]: '{}', [LEGACY_KEY]: '{}', 'cupofiq.v1': 'dino-progress' });
    let reloads = 0;
    makeGrownupsDeps(storage, () => void reloads++, () => true).onReset();
    expect(storage.data[STORAGE_KEY]).toBeUndefined();
    expect(storage.data[LEGACY_KEY]).toBeUndefined();
    expect(storage.data['cupofiq.v1']).toBe('dino-progress'); // the toddler game is untouched
    expect(reloads).toBe(1);
  });

  it('private mode (no storage) still reloads without throwing', () => {
    let reloads = 0;
    expect(() => makeGrownupsDeps(null, () => void reloads++, () => true).onReset()).not.toThrow();
    expect(reloads).toBe(1);
  });

  it('end to end: a declined confirm keeps progress, an accepted one wipes it', () => {
    const storage = memoryStorage({ [STORAGE_KEY]: '{"schemaVersion":2}' });
    let reloads = 0;
    const declined = fakeOverlay();
    bindGrownups(declined, makeGrownupsDeps(storage, () => void reloads++, () => false), () => {});
    declined.onclick(click('reset'));
    expect(storage.data[STORAGE_KEY]).toBeDefined();
    expect(reloads).toBe(0);

    const accepted = fakeOverlay();
    bindGrownups(accepted, makeGrownupsDeps(storage, () => void reloads++, () => true), () => {});
    accepted.onclick(click('reset'));
    expect(storage.data[STORAGE_KEY]).toBeUndefined();
    expect(reloads).toBe(1);
  });
});
