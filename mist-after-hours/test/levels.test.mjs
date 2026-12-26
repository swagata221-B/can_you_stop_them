import assert from 'node:assert/strict';
import test from 'node:test';
import {parseLevel, play, setShape, move} from '../engine.js';
import {LEVELS} from '../levels.js';

for (const level of LEVELS) {
  test(`level ${level.id} reference solution reaches the exit`, () => {
    const {state, events} = play(level, level.solution);
    assert.equal(state.won, true, `events: ${events.join(' ')}`);
    assert.ok(!events.includes('wall'), `solution walks into a wall: ${events.join(' ')}`);
  });

  test(`level ${level.id} exit is locked at the start`, () => {
    const s = parseLevel(level);
    assert.equal(s.won, false);
    assert.equal(s.open.size, 0, 'no door should start open');
  });
}

test('only a circle fits a vent, and cannot change shape inside it', () => {
  const l = LEVELS[0];
  let s = parseLevel(l);
  for (const d of ['down', 'right', 'right']) s = move(s, d).state;
  assert.equal(move(s, 'right').event, 'vent-too-small');
  s = setShape(s, 'circle').state;
  s = move(s, 'right').state;
  assert.equal(setShape(s, 'square').event, 'vent-no-room');
});

test('a circle on a plate does not open the door', () => {
  const l = LEVELS[0];
  const {state, events} = play(l, 'D R R 1 R R D D R R');
  assert.equal(events.at(-1), 'plate-too-light');
  assert.equal(state.open.size, 0);
});

test('standing in the beam keeps the library door shut', () => {
  const l = LEVELS[1];
  const ready = play(l, 'DD3LURR2DUUUURR3RDDDDDRU').state;
  assert.ok(ready.open.has('8,7'), 'beam reaches the sensor once the mirrors are set');
  const blocking = play(l, 'DD3LURR2DUUUURR3RDDDDDRU L U').state;
  assert.deepEqual([blocking.robot.x, blocking.robot.y], [7, 5]);
  assert.ok(!blocking.open.has('8,7'), 'the robot in the beam shuts the door');
});

test('level 3 needs all three shapes', () => {
  const sol = LEVELS[2].solution;
  for (const c of '123') assert.ok(sol.includes(c));
});
