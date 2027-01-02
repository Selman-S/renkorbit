/**
 * Fewest-moves records on full-size (12 color) boards — the goal once endless
 * mode stops growing. Fed by endless stages and by direct record attempts.
 */
import {
  ENDLESS_MAX_BOARD_STAGE,
  getEndlessStageSettings,
  isValidBoard,
  toSavedBoard,
} from './endless';
import { getBaselineMinMoves } from './journeyBonusTargets';
import { MAX_COLORS } from './levelConfig';
import type { GameState, SavedBoard } from './types';

const RECORDS_KEY = 'renkorbit_move_records';
const ATTEMPT_KEY = 'renkorbit_record_attempt';

export const MOVE_RECORDS_KEEP = 10;
export const MOVE_RECORD_COINS = 50;
export const RECORD_GAME_KEY = 'record12';
export const RECORD_LABEL = '🎯 12’lik Rekor';
/** Attempts use the same settings as the first full-size endless stage */
export const RECORD_SETTINGS = getEndlessStageSettings(ENDLESS_MAX_BOARD_STAGE);

export interface MoveRecord {
  moves: number;
  /** ISO date */
  at: string;
}

export interface MoveRecordResult {
  moves: number;
  at: string;
  previousBest: number | null;
  isNewBest: boolean;
  /** 1-based place in the list, null when it didn't make the cut */
  rank: number | null;
  coins: number;
}

const isMoveCount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value > 0;

/** Best first; on a tie the older one stays ahead */
export function loadMoveRecords(): MoveRecord[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(RECORDS_KEY) ?? '[]');
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((r): r is MoveRecord => !!r && isMoveCount(r.moves) && typeof r.at === 'string')
      .sort((a, b) => a.moves - b.moves)
      .slice(0, MOVE_RECORDS_KEEP);
  } catch {
    return [];
  }
}

/** Number to chase: own record, or the estimated good score before the first finish */
export function getMoveTarget(): { moves: number; isRecord: boolean } {
  const best = loadMoveRecords()[0];
  return best
    ? { moves: best.moves, isRecord: true }
    : { moves: getBaselineMinMoves(MAX_COLORS, 'mixed'), isRecord: false };
}

/** Boards whose move count goes on the list */
export function countsForMoveRecord({
  config,
  endlessStage,
  recordAttempt,
}: Pick<GameState, 'config' | 'endlessStage' | 'recordAttempt'>): boolean {
  return config.colors === MAX_COLORS && (recordAttempt || endlessStage !== null);
}

/** Store a finished board. The caller pays out `coins`. */
export function addMoveRecord(moves: number, at = new Date().toISOString()): MoveRecordResult {
  const records = loadMoveRecords();
  const previousBest = records[0]?.moves ?? null;
  const isNewBest = previousBest === null || moves < previousBest;

  const index = records.filter((r) => r.moves <= moves).length;
  const rank = index < MOVE_RECORDS_KEEP ? index + 1 : null;
  if (rank !== null) {
    records.splice(index, 0, { moves, at });
    try {
      localStorage.setItem(RECORDS_KEY, JSON.stringify(records.slice(0, MOVE_RECORDS_KEEP)));
    } catch {
      /* ignore */
    }
  }

  return { moves, at, previousBest, isNewBest, rank, coins: isNewBest ? MOVE_RECORD_COINS : 0 };
}

/** Keep an unfinished attempt; an untouched or finished board leaves nothing to resume */
export function syncRecordAttempt(state: GameState): void {
  try {
    if (state.status === 'playing' && state.moves > 0) {
      localStorage.setItem(ATTEMPT_KEY, JSON.stringify(toSavedBoard(state)));
    } else {
      localStorage.removeItem(ATTEMPT_KEY);
    }
  } catch {
    /* ignore */
  }
}

export function loadRecordAttempt(): SavedBoard | null {
  try {
    const board = JSON.parse(localStorage.getItem(ATTEMPT_KEY) ?? 'null') as SavedBoard | null;
    return isValidBoard(board, ENDLESS_MAX_BOARD_STAGE) ? board : null;
  } catch {
    return null;
  }
}
