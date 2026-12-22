// share.ts — pure share-text builder (SHR-1..4). No DOM here; ui.ts owns the
// share sheet and clipboard.

export interface TitleDef {
  id: string;
  label: string;
  emoji: string;
  maxWrong: number | null; // null = catch-all last rung
}

// The toddler game lives at /dino/ since the bare domain became the mode
// chooser; shared results must land on the game, not the chooser.
export const SHARE_URL = 'https://cupofiq.com/dino/';

// SHR-1 — first rung whose ceiling covers the wrong-tap count; ladder is
// ordered ascending in content/titles.json (enforced by content.test.ts).
export function titleFor(wrongTaps: number, titles: readonly TitleDef[]): TitleDef {
  return titles.find((t) => t.maxWrong === null || wrongTaps <= t.maxWrong) ?? titles[titles.length - 1];
}

export interface ShareInput {
  dayNumber: number;
  level: number;
  dinoName: string;
  wrongTaps: number;
  title: TitleDef;
}

// SHR-3 — plain-text result. L1 and L2 carry the story line (sign-off #24:
// L2 "Tracks (more)" is a tracks level too); L3+ omits it.
export function buildShareText(o: ShareInput): string {
  const hatched = o.level === 1 || o.level === 2
    ? `We followed the tracks — ${o.dinoName} hatched!`
    : `${o.dinoName} hatched!`;
  const taps = `${o.wrongTaps} wrong tap${o.wrongTaps === 1 ? '' : 's'}`;
  const star = o.wrongTaps === 0 ? ' ⭐' : '';
  return `Cup of IQ 🥚 Day ${o.dayNumber}\n${hatched}\n${o.title.emoji} ${o.title.label} — ${taps}${star}\n${SHARE_URL}`;
}
