// puzzle/main.ts — the thin DOM entry for /puzzle/. Reads the real page, storage
// and clock and hands them to startApp(); all behavior lives in app.ts / boot.ts
// where it is tested. No analytics, no network: the question bank and schools
// are bundled JSON (NFR-S1).

import './puzzle.css';
import './results.css';
import './entry.css';
import puzzlesJson from '../../content/puzzles.json';
import onePercentJson from '../../content/puzzles-1percent.json';
import schoolsJson from '../../content/schools.json';
import { dayNumber } from '../shared/daily';
import { startApp } from './app';
import { safeStorage } from './progress';
import { buildContent } from './puzzle-daily';
import { pauseWhileHidden } from './timer';
import type { Puzzle, SchoolContent } from './types';

const root = document.getElementById('pz-root');

if (root) {
  const now = new Date(); // captured once (PZL-6)
  startApp({
    root,
    now,
    dayNumber: dayNumber(now), // DPS-1: device-local days since LAUNCH_DATE
    storage: safeStorage(), // null in private mode → stateless round
    content: buildContent(
      puzzlesJson as unknown as { easy: Puzzle[]; medium: Puzzle[]; hard: Puzzle[] },
      onePercentJson as unknown as { onePercent: Puzzle[] },
    ),
    schools: schoolsJson as unknown as SchoolContent,
    reload: () => location.reload(),
    confirm: (message) => window.confirm(message),
    watchVisibility: (timer) => void pauseWhileHidden(timer, document), // ANS-4
  });
}
