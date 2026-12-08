import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/core/game.js';
import { createBody } from '../src/core/physics.js';
import { hazardOf } from '../src/core/simulation.js';
import { PHYSICS, TILE, PLAYER_H } from '../src/core/constants.js';
import { makeLevel } from './helpers/levels.mjs';

const R = { right: true };
const J = { jump: true };

function newGame(edits = [], rules = {}) {
  const game = new Game(makeLevel(edits, rules));
  for (let i = 0; i < 5; i++) game.update({}); // đứng yên cho chạm sàn
  return game;
}

const feet = (g) => g.state.player.y + PLAYER_H;

test('vật lý: rơi xuống và đứng yên trên sàn, chân đúng mép trên ô sàn', () => {
  const game = newGame();
  const p = game.state.player;
  assert.equal(p.grounded, true);
  assert.equal(feet(game), 13 * TILE);
  assert.equal(p.vy, 0);
});

test('vật lý: nhảy tối đa vượt được bậc 2 ô nhưng không vượt được bậc 3 ô', () => {
  const game = newGame();
  const ground = feet(game);
  let top = ground;
  game.update(J);
  for (let i = 0; i < 60 && !game.state.player.grounded; i++) {
    game.update(J);
    top = Math.min(top, feet(game));
  }
  const rise = ground - top;
  assert.ok(rise > 2 * TILE + 8, `nhảy cao ${rise}px phải > ${2 * TILE + 8}`);
  assert.ok(rise < 3 * TILE, `nhảy cao ${rise}px phải < ${3 * TILE}`);
});

test('vật lý: nhảy ngắn (nhả phím sớm) thấp hơn nhảy dài', () => {
  const rise = (holdTicks) => {
    const game = newGame();
    const ground = feet(game);
    let top = ground;
    for (let i = 0; i < 60; i++) {
      game.update(i < holdTicks ? J : {});
      top = Math.min(top, feet(game));
      if (i > 3 && game.state.player.grounded) break;
    }
    return ground - top;
  };
  assert.ok(rise(1) < rise(30) - 30);
});

test('vật lý: nhảy chạy vượt được hố rộng 3 ô', () => {
  const game = newGame();
  const p = game.state.player;
  for (let i = 0; i < 30; i++) game.update(R);
  const x0 = p.x;
  game.update({ right: true, jump: true });
  while (!game.state.player.grounded) game.update({ right: true, jump: true });
  assert.ok(p.x - x0 > 3 * TILE + 8, `quãng nhảy ${p.x - x0}px`);
});

test('vật lý: va tường thì dừng sát mép, vận tốc ngang về 0', () => {
  const game = newGame([[10, 12, '#']]);
  for (let i = 0; i < 200; i++) game.update(R);
  const p = game.state.player;
  assert.equal(p.x + 20, 10 * TILE);
  assert.equal(p.vx, 0);
});

test('vật lý: va trần thì vận tốc dọc về 0 và rơi xuống', () => {
  const game = newGame([[1, 11, '#'], [2, 11, '#'], [3, 11, '#']]); // trần thấp 1 ô phía trên đầu
  game.update(J);
  for (let i = 0; i < 5; i++) game.update(J);
  assert.ok(game.state.player.y >= 12 * TILE - 1, 'đầu không xuyên qua trần');
});

test('vật lý: coyote time cho phép nhảy trễ vài tick sau khi rời mép, nhưng không quá lâu', () => {
  const tryJumpAfter = (delay) => {
    const game = new Game(makeLevel([[8, 13, '.'], [9, 13, '.'], [10, 13, '.']])); // hố ở cột 8-10 (đáy hàng 14)
    for (let i = 0; i < 5; i++) game.update({});
    while (game.state.player.grounded) game.update(R); // chạy ra khỏi mép
    for (let i = 0; i < delay; i++) game.update({});
    game.update(J);
    return game.state.player.vy < 0;
  };
  assert.equal(tryJumpAfter(2), true, 'trong coyote time vẫn nhảy được');
  assert.equal(tryJumpAfter(PHYSICS.coyoteTicks + 4), false, 'quá coyote time thì không nhảy được');
});

test('vật lý: jump buffer ghi nhớ phím nhảy bấm sớm ngay trước khi chạm đất', () => {
  const game = newGame();
  game.update(J);
  for (let i = 0; i < 100 && game.state.player.vy < 4; i++) game.update({}); // thả phím, đang rơi
  while (feet(game) < 13 * TILE - 3 * 4) game.update({});
  game.update(J); // bấm khi sắp chạm đất
  let jumped = false;
  for (let i = 0; i < 6 && !jumped; i++) {
    game.update(J);
    jumped = game.state.player.vy < 0;
  }
  assert.equal(jumped, true);
});

test('vật lý: giữ phím nhảy liên tục không tự nhảy lại (phải bấm lại)', () => {
  const game = newGame();
  let jumps = 0;
  for (let i = 0; i < 200; i++) {
    game.update(J);
    if (game.events.some((e) => e.type === 'jump')) jumps++;
  }
  assert.equal(jumps, 1);
});

test('vật lý: tất định, cùng chuỗi phím cho cùng kết quả từng tick', () => {
  const script = Array.from({ length: 300 }, (_, i) => ({ right: i % 70 < 45, left: i % 70 >= 60, jump: i % 23 < 8 }));
  const run = () => {
    const game = newGame([[12, 12, '#']]);
    return script.map((c) => {
      game.update(c);
      const { x, y, vx, vy } = game.state.player;
      return [x, y, vx, vy].join(',');
    });
  };
  assert.deepEqual(run(), run());
});

test('vật lý: rơi khỏi bản đồ thì chết vì hố', () => {
  const game = newGame([[5, 13, '.'], [5, 14, '.']]);
  for (let i = 0; i < 200 && game.status === 'playing'; i++) game.update(R);
  assert.equal(game.status, 'dead');
  assert.equal(game.state.deathReason, 'pit');
});

test('vật lý: chạm gai thì chết khi đi vào', () => {
  const game = new Game(makeLevel([[8, 12, '^']]));
  for (let i = 0; i < 200 && game.status === 'playing'; i++) game.update(R);
  assert.equal(game.status, 'dead');
  assert.equal(game.state.deathReason, 'spikes');
});

test('vật lý: đứng sát mép ô gai (chưa vào vùng sát thương) thì an toàn', () => {
  const level = makeLevel([[8, 12, '^']]);
  const open = [];
  const body = createBody(0, 13 * TILE - PLAYER_H);
  const spikeLeft = level.spikes[0].rect.x; // 8 * 32 + 4
  body.x = spikeLeft - 20 - 0.01; // cạnh phải cách vùng sát thương 0.01 px
  assert.equal(hazardOf(level, body, open), null);
  body.x = spikeLeft - 20 + 0.01; // lấn vào 0.01 px
  assert.equal(hazardOf(level, body, open), 'spikes');
  body.y = 11 * TILE; // nhảy cao hơn gai thì không sao
  assert.equal(hazardOf(level, body, open), null);
});
