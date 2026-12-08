const {
  moveByRoll,
  applyBoardRedirect,
  applyQuestionOutcome,
  rankByFinishOrder,
} = require('../../src/utils/gameplay-rules');

test('roll movement bounces back from tile 100 and only direct event landings trigger events', () => {
  expect(moveByRoll(98, 5)).toEqual({ position: 97, eventTile: false });
  expect(moveByRoll(9, 1)).toEqual({ position: 10, eventTile: true });
  expect(moveByRoll(9, 2)).toEqual({ position: 11, eventTile: false });
});

test('snakes and ladders apply to the resolved tile', () => {
  expect(applyBoardRedirect(16)).toBe(6);
  expect(applyBoardRedirect(4)).toBe(14);
  expect(applyBoardRedirect(17)).toBe(17);
});

test('question event outcomes move the roller and never move below tile 1', () => {
  expect(applyQuestionOutcome(10, 'CORRECT')).toBe(12);
  expect(applyQuestionOutcome(10, 'WRONG')).toBe(8);
  expect(applyQuestionOutcome(2, 'TIMEOUT')).toBe(1);
});

test('finish-order ranking is deterministic and ignores unfinished players', () => {
  expect(rankByFinishOrder([
    { nickname: 'Late', finish_order: null, position: 90 },
    { nickname: 'Second', finish_order: 2, position: 100 },
    { nickname: 'First', finish_order: 1, position: 100 },
  ])).toEqual([
    { nickname: 'First', finish_order: 1, position: 100, rank: 1 },
    { nickname: 'Second', finish_order: 2, position: 100, rank: 2 },
    { nickname: 'Late', finish_order: null, position: 90, rank: null },
  ]);
});
