/**
 * Endless mode — an arcade run of ever-bigger boards. Each board has a move
 * limit; running out ends the run. Score grows with a per-stage multiplier.
 */
import { getBaselineMinMoves } from './journeyBonusTargets';
import type { ColorCount, GameSettings } from './levelConfig';
import { buildConfig, MAX_COLORS } from './levelConfig';
import { getCompletedCount, hashString } from './progressionMap';
import type { Column, GameState, SavedBoard } from './types';

const BEST_KEY = 'renkorbit_endless_best';
const RUN_KEY = 'renkorbit_endless_run';
const MAX_BOARD_KEY = 'renkorbit_max_board_reached';

/** Journey steps required before endless unlocks */
export const ENDLESS_UNLOCK_STEPS = 6;
export const ENDLESS_UNDO_LIMIT = 3;
const START_COLORS = 4;
/** First stage on a full-size board; boards stop growing here */
export const ENDLESS_MAX_BOARD_STAGE = (MAX_COLORS - START_COLORS) * 2 + 1;

export interface EndlessRun {
  /** Random per run so every run is new; stage seeds derive from it */
  seedBase: number;
  /** 1-based stage currently being played */
  stage: number;
  runScore: number;
  stagesCleared: number;
}

export interface EndlessBest {
  runScore: number;
  stagesCleared: number;
  at: string;
}

export function isEndlessUnlocked(): boolean {
  return getCompletedCount() >= ENDLESS_UNLOCK_STEPS;
}

export function newEndlessRun(): EndlessRun {
  return {
    seedBase: Math.floor(Math.random() * 0x7fffffff) + 1,
    stage: 1,
    runScore: 0,
    stagesCleared: 0,
  };
}

/** 4 colors, +1 every 2 stages, capped at 12. Stage 1 is a sorted warm-up. */
export function getEndlessStageSettings(stage: number): GameSettings {
  const colors = Math.min(MAX_COLORS, START_COLORS + Math.floor((stage - 1) / 2)) as ColorCount;
  return {
    colors,
    layoutMode: stage === 1 ? 'rows' : 'mixed',
    playMode: 'relaxed',
  };
}

export function getEndlessSeed(run: EndlessRun, stage: number = run.stage): number {
  return hashString(`renkorbit-endless-v1-${run.seedBase}-${stage}`);
}

/** Score multiplier: ×1.0, ×1.1, ×1.2 … */
export function getEndlessMultiplier(stage: number): number {
  return Math.round((1 + 0.1 * (stage - 1)) * 10) / 10;
}

/** Slack over the playtest optimum shrinks from ×2.2 to ×1.5 as the run goes on */
export function getEndlessMoveLimit(stage: number): number {
  const settings = getEndlessStageSettings(stage);
  const kind = settings.layoutMode === 'rows' ? 'rows' : 'mixed';
  const baseline = getBaselineMinMoves(settings.colors, kind);
  const slack = Math.max(1.5, 2.2 - 0.05 * (stage - 1));
  return Math.round(baseline * slack);
}

export function getEndlessLabel(stage: number): string {
  return `♾️ Aşama ${stage}`;
}

export function loadEndlessBest(): EndlessBest | null {
  try {
    const raw = localStorage.getItem(BEST_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as EndlessBest;
    return typeof parsed.runScore === 'number' ? parsed : null;
  } catch {
    return null;
  }
}

export function calculateEndlessCoins(stagesCleared: number, isNewBest: boolean): number {
  if (stagesCleared <= 0) return 0;
  return stagesCleared * 5 + (isNewBest ? 50 : 0);
}

/** An unfinished run; board is null when the next stage starts fresh */
export interface SavedEndlessRun {
  run: EndlessRun;
  board: SavedBoard | null;
}

/** Undos are capped per board, so older snapshots can never be reached */
export function toSavedBoard(state: GameState): SavedBoard {
  return {
    columns: state.columns,
    moves: state.moves,
    combo: state.combo,
    comboWindow: state.comboWindow,
    comboScore: state.comboScore,
    maxCombo: state.maxCombo,
    tubeScores: state.tubeScores,
    undosUsed: state.undosUsed,
    elapsedSec: state.elapsedSec,
    history: state.history.slice(-ENDLESS_UNDO_LIMIT),
  };
}

export function saveEndlessRun(run: EndlessRun, state: GameState): void {
  try {
    const board = state.status === 'playing' ? toSavedBoard(state) : null;
    localStorage.setItem(RUN_KEY, JSON.stringify({ run, board }));
  } catch {
    /* ignore */
  }
}

export function clearEndlessRun(): void {
  try {
    localStorage.removeItem(RUN_KEY);
  } catch {
    /* ignore */
  }
}

const isCount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0;

/** Right tube count, nothing over capacity, every color fully present */
function isValidColumns(columns: unknown, stage: number): columns is Column[] {
  const config = buildConfig(getEndlessStageSettings(stage));
  if (!Array.isArray(columns) || columns.length !== config.columns) return false;
  if (!columns.every((c) => Array.isArray(c) && c.length <= config.capacity)) return false;
  const counts = new Map<unknown, number>();
  for (const ball of columns.flat()) counts.set(ball, (counts.get(ball) ?? 0) + 1);
  return (
    counts.size === config.colors && [...counts.values()].every((n) => n === config.capacity)
  );
}

export function isValidBoard(board: SavedBoard | null, stage: number): board is SavedBoard {
  return (
    !!board &&
    [
      board.moves,
      board.combo,
      board.comboWindow,
      board.comboScore,
      board.maxCombo,
      board.undosUsed,
      board.elapsedSec,
    ].every(isCount) &&
    !!board.tubeScores &&
    typeof board.tubeScores === 'object' &&
    isValidColumns(board.columns, stage) &&
    Array.isArray(board.history) &&
    board.history.every((h) => !!h && !!h.tubeScores && isValidColumns(h.columns, stage))
  );
}

/** The run to continue, or null. A cleared stage resumes at the next one. */
export function loadEndlessRun(): SavedEndlessRun | null {
  try {
    const raw = localStorage.getItem(RUN_KEY);
    if (!raw) return null;
    const { run, board } = JSON.parse(raw) as SavedEndlessRun;
    if (![run.seedBase, run.stage, run.runScore, run.stagesCleared].every(isCount)) return null;
    if (run.stage < 1) return null;
    if (run.stagesCleared >= run.stage) {
      return { run: { ...run, stage: run.stage + 1 }, board: null };
    }
    // A damaged board restarts its stage; the run itself is still good
    return { run, board: isValidBoard(board, run.stage) ? board : null };
  } catch {
    return null;
  }
}

const reachedMaxBoard = (stagesCleared: number): boolean =>
  stagesCleared >= ENDLESS_MAX_BOARD_STAGE - 1;

/** Has any run — best, parked or finished — got to a full-size board? */
export function hasReachedMaxBoard(): boolean {
  try {
    if (localStorage.getItem(MAX_BOARD_KEY) === '1') return true;
  } catch {
    /* ignore */
  }
  return (
    reachedMaxBoard(loadEndlessBest()?.stagesCleared ?? 0) ||
    reachedMaxBoard(loadEndlessRun()?.run.stagesCleared ?? 0)
  );
}

export interface EndlessRunResult {
  runScore: number;
  stagesCleared: number;
  isNewBest: boolean;
  previousBest: EndlessBest | null;
  coins: number;
}

/** Close out a run: drop its save, store a new best if beaten, report coins to award */
export function finishEndlessRun(run: EndlessRun): EndlessRunResult {
  clearEndlessRun();
  // The best run is picked by score, so remember this separately
  if (reachedMaxBoard(run.stagesCleared)) {
    try {
      localStorage.setItem(MAX_BOARD_KEY, '1');
    } catch {
      /* ignore */
    }
  }
  const previousBest = loadEndlessBest();
  const isNewBest =
    run.stagesCleared > 0 && (previousBest === null || run.runScore > previousBest.runScore);

  if (isNewBest) {
    try {
      const best: EndlessBest = {
        runScore: run.runScore,
        stagesCleared: run.stagesCleared,
        at: new Date().toISOString(),
      };
      localStorage.setItem(BEST_KEY, JSON.stringify(best));
    } catch {
      /* ignore */
    }
  }

  return {
    runScore: run.runScore,
    stagesCleared: run.stagesCleared,
    isNewBest,
    previousBest,
    coins: calculateEndlessCoins(run.stagesCleared, isNewBest),
  };
}

export function getEndlessShareText(result: EndlessRunResult): string {
  return [
    'RenkOrbit Sonsuz Mod ♾️',
    `${result.stagesCleared} aşama · ${result.runScore} puan`,
    'Sen kaç aşama gidebilirsin?',
  ].join('\n');
}
