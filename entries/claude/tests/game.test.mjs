import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/core/game.js';
import { LEVELS } from '../src/core/levels.js';
import { cloneState } from '../src/core/state.js';
import { TIME } from '../src/core/constants.js';
import { makeLevel } from './helpers/levels.mjs';

const R = { right: true };
const run = (game, n, controls = {}) => {
  for (let i = 0; i < n; i++) game.update(controls);
};
const hasEvent = (game, type) => game.events.some((e) => e.type === type);
const pos = (b) => [b.x, b.y];

// ---------------------------------------------------------------------------------------------
// Tua ngược
// ---------------------------------------------------------------------------------------------

test('tua ngược: lùi về đúng trạng thái cũ (bộ đệm lịch sử khôi phục chính xác)', () => {
  const game = new Game(makeLevel());
  const initial = cloneState(game.state);
  for (let i = 0; i < 60; i++) game.update({ right: true, jump: i % 25 < 5 });
  assert.equal(game.state.tick, 60);
  for (let i = 0; i < 100 && game.state.tick > 0; i++) game.update({ rewind: true });
  assert.deepEqual(game.state, initial);
  assert.equal(game.energy, 300 - 60, 'mỗi tick tua tốn 1 năng lượng');
});

test('tua ngược: mỗi khung hình lùi 2 tick, tốn 1 năng lượng mỗi tick', () => {
  const game = new Game(makeLevel());
  run(game, 40, R);
  game.update({ rewind: true });
  assert.equal(game.state.tick, 40 - TIME.rewindTicksPerFrame);
  assert.equal(game.energy, 300 - TIME.rewindTicksPerFrame);
  assert.equal(game.rewoundThisFrame, TIME.rewindTicksPerFrame);
  assert.equal(game.rewinding, true);
  assert.equal(hasEvent(game, 'rewindStart'), true);
});

test('tua ngược: hết năng lượng thì dừng giữa chừng và báo từ chối', () => {
  const game = new Game(makeLevel());
  run(game, 60, R);
  game.energy = 5;
  const events = [];
  for (let i = 0; i < 6; i++) {
    game.update({ rewind: true });
    events.push(...game.events.map((e) => e.type));
  }
  assert.equal(game.state.tick, 60 - 5);
  assert.ok(game.energy < 1);
  assert.equal(events.filter((t) => t === 'rewindDenied').length, 1, 'chỉ báo một lần cho mỗi lần tua');
  assert.equal(game.canRewind, false);
});

test('tua ngược: bị giới hạn bởi dung lượng bộ đệm lịch sử', () => {
  const game = new Game(makeLevel([], { historyTicks: 10 }));
  run(game, 30, R);
  for (let i = 0; i < 50; i++) game.update({ rewind: true });
  assert.equal(game.state.tick, 30 - 10, 'chỉ lùi được tối đa 10 tick');
  assert.equal(game.history.length, 0);
});

test('năng lượng: hồi khi thời gian chảy xuôi, không quá mức tối đa, không hồi khi đang tua', () => {
  const game = new Game(makeLevel([], { energyMax: 100, regen: 0.5 }));
  run(game, 100, R);
  for (let i = 0; i < 20; i++) game.update({ rewind: true }); // lùi 40 tick: -40
  assert.equal(game.energy, 60);
  run(game, 40, R);
  assert.equal(game.energy, 80);
  run(game, 1000, R);
  assert.equal(game.energy, 100);
});

test('tua ngược: chết rồi vẫn tua để sửa sai, và đồng hồ chết không chạy tiếp', () => {
  const game = new Game(makeLevel([[8, 12, '^']]));
  for (let i = 0; i < 200 && game.status === 'playing'; i++) game.update(R);
  assert.equal(game.status, 'dead');
  const deathTick = game.state.tick;
  assert.equal(game.stats.deaths, 1);
  run(game, 30, R); // chết: thế giới đóng băng
  assert.equal(game.state.tick, deathTick);
  game.update({ rewind: true });
  assert.equal(game.status, 'playing');
  assert.equal(game.state.deathReason, null);
  assert.equal(game.state.tick, deathTick - 2);
});

test('tua ngược: cần gạt thường bị tua theo thời gian, cần gạt hổ phách thì không (miễn nhiễm)', () => {
  const trial = (glyph) => {
    const game = new Game(makeLevel([[8, 12, glyph], [20, 12, '1']]));
    for (let i = 0; i < 200 && !game.state.levers[0]; i++) game.update(R);
    assert.equal(game.state.levers[0], true, 'chạm là bật');
    for (let i = 0; i < 100 && game.state.tick > 0; i++) game.update({ rewind: true });
    assert.equal(game.state.tick, 0);
    return game.state.levers[0];
  };
  assert.equal(trial('l'), false, 'cần gạt thường trở về trạng thái tắt');
  assert.equal(trial('A'), true, 'cần gạt hổ phách giữ nguyên trạng thái bật');
});

test('cửa: mở khi mọi công tắc cùng kênh đều bật; bàn đạp chỉ bật khi có người đứng', () => {
  const game = new Game(makeLevel([[6, 12, 'a'], [20, 12, '1']]));
  assert.equal(game.channels().open[1], false);
  for (let i = 0; i < 200 && !game.channels().open[1]; i++) game.update(R);
  assert.equal(game.channels().open[1], true, 'đứng trên bàn đạp thì cửa mở');
  run(game, 40, R); // đi qua bàn đạp
  assert.equal(game.channels().open[1], false, 'rời bàn đạp thì cửa đóng lại');
});

test('cửa: cần gạt và bàn đạp cùng kênh phải cùng bật (AND)', () => {
  const game = new Game(makeLevel([[4, 12, 'l'], [8, 12, 'a'], [20, 12, '1']]));
  for (let i = 0; i < 200 && !game.state.levers[0]; i++) game.update(R);
  assert.equal(game.channels().open[1], false, 'mới bật cần gạt, chưa đứng trên bàn đạp');
  for (let i = 0; i < 200 && !game.channels().open[1]; i++) game.update(R);
  assert.equal(game.channels().open[1], true);
});

test('cửa: đóng lại khi người chơi đang ở trong cửa thì bị kẹt (chết vì nghiền)', () => {
  // Bàn đạp ngay trước cửa: bước từ bàn đạp vào ô cửa rồi cửa đóng lại phía sau lưng.
  const game = new Game(makeLevel([[8, 12, 'a'], [9, 12, '1']]));
  for (let i = 0; i < 300 && game.status === 'playing'; i++) game.update(R);
  assert.equal(game.status, 'dead');
  assert.equal(game.state.deathReason, 'crushed');
  game.update({ rewind: true });
  assert.equal(game.status, 'playing', 'vẫn tua ngược để sửa được');
});

// ---------------------------------------------------------------------------------------------
// Echo
// ---------------------------------------------------------------------------------------------

test('Echo: lặp lại chính xác quỹ đạo của tương lai bị xóa', () => {
  const game = new Game(makeLevel([[14, 12, '#']], { echo: true }));
  const traj = [pos(game.state.player)];
  const script = (i) => ({ right: i % 90 < 60, jump: i % 37 < 6 });
  for (let i = 0; i < 90; i++) {
    game.update(script(i));
    traj[game.state.tick] = pos(game.state.player);
  }
  for (let i = 0; i < 30; i++) game.update({ echo: true }); // lùi 60 tick, về tick 30
  assert.equal(game.state.tick, 30);
  assert.equal(game.echoCount, 0, 'Echo chỉ ra đời khi nhả phím');

  game.update({}); // nhả E: sinh Echo rồi chạy xuôi 1 tick
  assert.equal(game.echoCount, 1);
  assert.equal(hasEvent(game, 'echoCreated'), true);
  assert.equal(game.state.tick, 31);

  for (let t = 31; t <= 90; t++) {
    assert.deepEqual(pos(game.state.echoes[0].body), traj[t], `Echo lệch quỹ đạo ở tick ${t}`);
    game.update({});
  }
  // Hết nhật ký: Echo không còn phím nào để bấm; sau khi rơi xuống nền nó đứng yên tại chỗ.
  run(game, 60);
  assert.equal(game.state.echoes[0].body.grounded, true);
  const rest = pos(game.state.echoes[0].body);
  run(game, 50);
  assert.deepEqual(pos(game.state.echoes[0].body), rest);
});

test('Echo: giữ Q (không phải E) thì không tạo Echo; E ở màn không có Echo thì bị khóa và không tua', () => {
  const withEcho = new Game(makeLevel([], { echo: true }));
  run(withEcho, 60, R);
  run(withEcho, 20, { rewind: true });
  run(withEcho, 1, {});
  assert.equal(withEcho.echoCount, 0);

  const locked = new Game(makeLevel());
  run(locked, 60, R);
  locked.update({ echo: true });
  assert.equal(hasEvent(locked, 'locked'), true);
  assert.equal(locked.state.tick, 61, 'bị khóa: không tua, thời gian vẫn chảy xuôi');
  assert.equal(locked.rewinding, false);
});

test('Echo: đoạn tua quá ngắn (< minEchoTicks) thì không sinh Echo', () => {
  const game = new Game(makeLevel([], { echo: true }));
  run(game, 60, R);
  run(game, (TIME.minEchoTicks - 2) / TIME.rewindTicksPerFrame, { echo: true });
  game.update({});
  assert.equal(game.echoCount, 0);
  run(game, 60, R);
  run(game, TIME.minEchoTicks / TIME.rewindTicksPerFrame, { echo: true });
  game.update({});
  assert.equal(game.echoCount, 1);
});

test('Echo: vượt maxEchoes thì Echo cũ nhất biến mất', () => {
  const make = (maxEchoes) => {
    const game = new Game(makeLevel([], { echo: true, maxEchoes }));
    for (let k = 0; k < 3; k++) {
      run(game, 50, R);
      run(game, 15, { echo: true });
      game.update({});
    }
    return game;
  };
  assert.equal(make(1).echoCount, 1);
  assert.equal(make(2).echoCount, 2);
  assert.equal(make(3).echoCount, 3);
});

test('Echo: giữ bàn đạp thay người chơi, cửa mở dù người chơi đã đi chỗ khác', () => {
  const game = new Game(makeLevel([[6, 12, 'a'], [24, 12, '1']], { echo: true }));
  for (let i = 0; i < 300 && !game.channels().open[1]; i++) game.update(R); // đứng lên bàn đạp
  run(game, 3);
  assert.equal(game.channels().open[1], true);
  for (let i = 0; i < 25; i++) game.update({ echo: true }); // lùi 50 tick
  game.update({});
  assert.equal(game.echoCount, 1);
  const before = game.state.tick;
  for (let i = 0; i < 200; i++) game.update({}); // người chơi đứng yên, Echo bước lên bàn đạp
  assert.ok(game.state.tick > before);
  assert.ok(game.state.player.x < 6 * 32 - 30, 'người chơi vẫn ở xa bàn đạp');
  assert.equal(game.channels().open[1], true, 'Echo đang giữ bàn đạp');
});

test('Echo: gặp gai thì tan biến (ký ức không có thân xác)', () => {
  const game = new Game(makeLevel([[9, 12, '^']], { echo: true }));
  for (let i = 0; i < 200 && game.status === 'playing'; i++) game.update(R);
  assert.equal(game.status, 'dead');
  for (let i = 0; i < 40; i++) game.update({ echo: true }); // lùi 80 tick từ lúc chết
  game.update({});
  assert.equal(game.echoCount, 1);
  let lost = false;
  for (let i = 0; i < 200 && !lost; i++) {
    game.update({});
    lost = hasEvent(game, 'echoLost');
  }
  assert.equal(lost, true);
  assert.equal(game.echoCount, 0);
  assert.equal(game.status, 'playing', 'chỉ Echo chết, người chơi vẫn sống');
});

// ---------------------------------------------------------------------------------------------
// Điểm neo
// ---------------------------------------------------------------------------------------------

test('điểm neo: đặt rồi quay về khôi phục đúng trạng thái, tốn năng lượng cố định', () => {
  const game = new Game(makeLevel([], { anchor: true, anchorCost: 100 }));
  run(game, 20, R);
  game.update({ setAnchor: true, right: true });
  assert.equal(game.hasAnchor, true);
  const anchored = cloneState(game.state.anchor.snap);
  run(game, 80, R);
  game.update({ returnAnchor: true });
  assert.equal(hasEvent(game, 'anchorReturn'), true);
  assert.equal(game.energy, 300 - 100);
  const { anchor, ...rest } = game.state;
  const { anchor: _a, ...expected } = anchored;
  assert.deepEqual(rest, expected);
  assert.equal(anchor !== null, true, 'điểm neo vẫn còn để dùng lại');
  assert.equal(game.inputLog.length, game.state.tick);
});

test('điểm neo: quay về được dù đã vượt xa bộ đệm lịch sử (khác với tua ngược)', () => {
  const game = new Game(makeLevel([], { anchor: true, historyTicks: 20 }));
  game.update({ setAnchor: true });
  const start = pos(game.state.player);
  run(game, 150, R);
  assert.ok(game.state.player.x > start[0] + 100);
  for (let i = 0; i < 50; i++) game.update({ rewind: true });
  assert.ok(game.state.player.x > start[0] + 100, 'tua ngược chỉ lùi được 20 tick');
  game.update({});
  game.update({ returnAnchor: true });
  assert.deepEqual(pos(game.state.player), start);
  assert.equal(game.state.tick, 0);
});

test('điểm neo: không đủ năng lượng thì không quay về, trạng thái giữ nguyên', () => {
  const game = new Game(makeLevel([], { anchor: true, anchorCost: 100 }));
  game.update({ setAnchor: true });
  run(game, 50, R);
  game.energy = 99;
  const before = cloneState(game.state);
  game.update({ returnAnchor: true });
  assert.equal(hasEvent(game, 'rewindDenied'), true);
  assert.equal(game.stats.anchorReturns, 0);
  assert.equal(game.state.tick, before.tick + 1, 'không quay về nên thời gian vẫn chảy xuôi');
});

test('điểm neo: tua ngược về trước lúc đặt thì điểm neo biến mất cùng dòng thời gian cũ', () => {
  const game = new Game(makeLevel([], { anchor: true }));
  run(game, 40, R);
  game.update({ setAnchor: true });
  run(game, 40, R);
  assert.equal(game.hasAnchor, true);
  for (let i = 0; i < 25; i++) game.update({ rewind: true }); // lùi 50 tick, về tick 30 < 40
  assert.equal(game.hasAnchor, false);
  game.update({ returnAnchor: true });
  assert.equal(hasEvent(game, 'anchorNone'), true);
});

test('điểm neo: bị khóa ở màn không cho phép', () => {
  const game = new Game(makeLevel());
  game.update({ setAnchor: true });
  assert.equal(game.hasAnchor, false);
  assert.equal(hasEvent(game, 'locked'), true);
  game.update({ returnAnchor: true });
  assert.equal(hasEvent(game, 'locked'), true);
});

test('điểm neo: cần gạt hổ phách đã bật vẫn bật sau khi quay về điểm neo', () => {
  const game = new Game(makeLevel([[10, 12, 'A'], [20, 12, '1']], { anchor: true }));
  game.update({ setAnchor: true });
  for (let i = 0; i < 300 && !game.state.levers[0]; i++) game.update(R);
  assert.equal(game.state.levers[0], true);
  game.update({ returnAnchor: true });
  assert.equal(game.state.tick, 0);
  assert.equal(game.state.levers[0], true, 'hổ phách miễn nhiễm với quay về điểm neo');
  assert.equal(game.channels().open[1], true);
});

// ---------------------------------------------------------------------------------------------
// Bất biến dưới thao tác ngẫu nhiên (fuzz, có hạt giống cố định nên tái lập được)
// ---------------------------------------------------------------------------------------------

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

test('bất biến: thao tác ngẫu nhiên không phá vỡ dòng thời gian (mọi màn, nhiều hạt giống)', () => {
  for (const level of LEVELS) {
    for (const seed of [1, 2, 3]) {
      const rnd = mulberry32(seed * 7919 + level.id.length);
      const game = new Game(level);
      let held = {};
      for (let frame = 0; frame < 4000; frame++) {
        if (frame % 15 === 0) {
          held = {
            left: rnd() < 0.3,
            right: rnd() < 0.5,
            jump: rnd() < 0.4,
            rewind: rnd() < 0.15,
            echo: rnd() < 0.06,
          };
        }
        const c = { ...held, setAnchor: rnd() < 0.01, returnAnchor: rnd() < 0.01 };
        game.update(c);

        const where = `${level.id} seed ${seed} frame ${frame}`;
        const { rules } = level;
        assert.ok(game.state.tick >= 0, `${where}: tick âm`);
        assert.ok(game.energy >= 0 && game.energy <= rules.energyMax, `${where}: năng lượng ${game.energy}`);
        assert.ok(game.history.length <= rules.historyTicks, `${where}: lịch sử vượt dung lượng`);
        assert.ok(game.state.echoes.length <= rules.maxEchoes, `${where}: quá nhiều Echo`);
        assert.ok(Number.isFinite(game.state.player.x) && Number.isFinite(game.state.player.y), `${where}: tọa độ không hữu hạn`);
        if (!game.rewinding) {
          assert.equal(game.inputLog.length, game.state.tick, `${where}: nhật ký đầu vào lệch tick`);
        }
        if (game.state.anchor) assert.ok(game.state.anchor.tick <= game.state.tick, `${where}: điểm neo ở tương lai`);
        if (game.status === 'won') break;
        if (game.status === 'dead' && frame % 200 === 199) game.reset(); // tránh kẹt ở trạng thái chết
      }
    }
  }
});
