/** Move-record rules, run against the real modules: npm run test:records */
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const store = new Map();
globalThis.localStorage = {
  getItem: (k) => store.get(k) ?? null,
  setItem: (k, v) => void store.set(k, String(v)),
  removeItem: (k) => void store.delete(k),
};

const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error' });
try {
  const rec = await server.ssrLoadModule('/src/game/moveRecords.ts');
  const end = await server.ssrLoadModule('/src/game/endless.ts');
  const { createInitialState, gameReducer } = await server.ssrLoadModule('/src/game/gameReducer.ts');

  // First target, then own record
  assert.equal(end.ENDLESS_MAX_BOARD_STAGE, 17);
  assert.equal(end.getEndlessStageSettings(16).colors, 11);
  assert.equal(end.getEndlessStageSettings(17).colors, 12);
  assert.deepEqual(rec.getMoveTarget(), { moves: 263, isRecord: false });
  let r = rec.addMoveRecord(281, 'a');
  assert.deepEqual([r.isNewBest, r.previousBest, r.rank, r.coins], [true, null, 1, 50]);
  assert.deepEqual(rec.getMoveTarget(), { moves: 281, isRecord: true });

  // A tie is not a record and pays nothing
  r = rec.addMoveRecord(281, 'b');
  assert.deepEqual([r.isNewBest, r.rank, r.coins], [false, 2, 0]);
  r = rec.addMoveRecord(274, 'c');
  assert.deepEqual([r.isNewBest, r.previousBest, r.rank], [true, 281, 1]);

  // Capped at ten; an eleventh-best is not listed
  for (let i = 0; i < 7; i++) rec.addMoveRecord(300 + i, `d${i}`);
  assert.equal(rec.addMoveRecord(350, 'z').rank, null);
  assert.equal(rec.loadMoveRecords().length, 10);

  // Damaged storage falls back to empty
  for (const bad of ['{', '{}', '[null,{"moves":"x"}]']) {
    store.set('renkorbit_move_records', bad);
    assert.deepEqual(rec.loadMoveRecords(), []);
  }

  // Unlock: nothing → locked; parked, best or a finished low-score run → open
  store.clear();
  const run = { seedBase: 5, stage: 16, runScore: 10, stagesCleared: 15 };
  store.set('renkorbit_endless_run', JSON.stringify({ run, board: null }));
  assert.equal(end.hasReachedMaxBoard(), false);
  store.set('renkorbit_endless_run', JSON.stringify({ run: { ...run, stagesCleared: 16 }, board: null }));
  assert.equal(end.hasReachedMaxBoard(), true);
  store.clear();
  store.set('renkorbit_endless_best', JSON.stringify({ runScore: 99999, stagesCleared: 12, at: '' }));
  end.finishEndlessRun({ ...run, stagesCleared: 16 });
  assert.equal(end.hasReachedMaxBoard(), true);

  // Attempt: full-size board, no move limit, 3 undos, survives save and resume
  let s = gameReducer(createInitialState(), { type: 'SET_GAME', settings: rec.RECORD_SETTINGS, seed: 42, recordAttempt: true });
  assert.deepEqual([s.config.colors, s.moveLimit, s.undoLimit, s.recordAttempt], [12, null, 3, true]);
  assert.equal(rec.countsForMoveRecord(s), true);
  rec.syncRecordAttempt(s);
  assert.equal(rec.loadRecordAttempt(), null);
  s = gameReducer(s, { type: 'MOVE', from: 0, to: 12 });
  rec.syncRecordAttempt(s);
  const resumed = gameReducer(createInitialState(), {
    type: 'SET_GAME', settings: rec.RECORD_SETTINGS, seed: 7, recordAttempt: true, resume: rec.loadRecordAttempt(),
  });
  assert.deepEqual([resumed.moves, resumed.columns], [1, s.columns]);

  // New board keeps the mode; smaller endless and shared 12s don't count
  const fresh = gameReducer(s, { type: 'NEW_GAME', seed: 43 });
  assert.equal(fresh.recordAttempt, true);
  assert.notDeepEqual(fresh.columns, s.columns);
  const at = (o) => gameReducer(s, { type: 'SET_GAME', settings: rec.RECORD_SETTINGS, seed: 1, ...o });
  assert.equal(rec.countsForMoveRecord(at({ endlessStage: 16 })), false);
  assert.equal(rec.countsForMoveRecord(at({ endlessStage: 17 })), true);
  assert.equal(rec.countsForMoveRecord(at({})), false);
  console.log('move records: OK');
} finally {
  await server.close();
}
