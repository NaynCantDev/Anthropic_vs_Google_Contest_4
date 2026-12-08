// Chứng minh: (1) mọi màn đều GIẢI ĐƯỢC bằng đúng cơ chế mà nó dạy; (2) KHÔNG giải được nếu thiếu cơ chế đó.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS } from '../src/core/levels.js';
import { Game } from '../src/core/game.js';
import { Bot } from './helpers/bot.mjs';
import {
  SOLUTIONS,
  dropIntoPitAndPullLever,
  standOnPlateAndRewind,
  trekToLever4,
  placeEcho1,
  placeEcho2AndPassDoor1,
  trekToLever5,
} from './solutions.mjs';

const byId = (id) => LEVELS.find((l) => l.id === id);
const botFor = (id) => new Bot(new Game(byId(id)));

// ---------------------------------------------------------------------------------------------
// Giải được
// ---------------------------------------------------------------------------------------------

for (const level of LEVELS) {
  test(`lời giải: màn "${level.name}" giải được, không chết lần nào, trong 60 giây`, () => {
    const bot = new Bot(new Game(level));
    SOLUTIONS[level.id](bot);
    assert.equal(bot.game.status, 'won');
    assert.equal(bot.game.stats.deaths, 0);
    assert.ok(bot.frames <= 60 * 60, `lời giải dài ${bot.frames} khung hình`);
  });
}

test('lời giải: mỗi màn dùng đúng cơ chế mà nó dạy', () => {
  const stats = (id) => {
    const bot = botFor(id);
    SOLUTIONS[id](bot);
    return bot.game.stats;
  };
  assert.equal(stats('cua-va-cong-tac').rewinds, 0);
  assert.ok(stats('cai-ho').rewinds >= 1, 'màn 2 cần tua ngược');
  assert.equal(stats('hai-cong-tac').echoes, 1, 'màn 3 cần đúng một Echo');
  const s4 = stats('diem-neo');
  assert.equal(s4.anchorReturns, 1, 'màn 4 cần điểm neo');
  assert.equal(s4.rewinds, 0, 'màn 4 không giải bằng tua ngược');
  const s5 = stats('thu-thach-cuoi');
  assert.equal(s5.echoes, 2, 'màn 5 cần hai Echo');
  assert.equal(s5.anchorReturns, 1, 'màn 5 cần điểm neo');
});

// ---------------------------------------------------------------------------------------------
// Không giải được nếu thiếu cơ chế
// ---------------------------------------------------------------------------------------------

test('màn 1: không gạt cần thì cánh cửa chặn lối ra', () => {
  const bot = botFor('cua-va-cong-tac');
  bot.hold(900, { right: true });
  assert.equal(bot.game.status, 'playing');
  assert.equal(bot.game.state.levers[0], false);
  assert.ok(bot.p.x + 20 <= 20 * 32, 'người chơi bị chặn bởi cửa ở cột 20');
});

test('màn 2: đi vòng qua hố mà không dùng cần gạt dưới đáy thì cửa vẫn khóa', () => {
  const bot = botFor('cai-ho');
  bot.runTo(300); // sát mép hố (x=320) để nhảy qua được
  bot.jumpRight(() => bot.p.grounded && bot.p.x > 416);
  bot.hold(600, { right: true });
  assert.equal(bot.game.state.levers[0], false);
  assert.equal(bot.game.status, 'playing');
  assert.ok(bot.p.x + 20 <= 20 * 32);
});

test('màn 2: rơi xuống hố thì không trèo lên được nếu không tua ngược', () => {
  const bot = botFor('cai-ho');
  dropIntoPitAndPullLever(bot);
  assert.equal(bot.game.status, 'playing');
  let highest = Infinity;
  for (let i = 0; i < 900; i++) {
    // Cố leo ra: chạy sang hai bên và nhảy liên tục.
    bot.step({ left: i % 120 < 60, right: i % 120 >= 60, jump: i % 8 < 4 });
    highest = Math.min(highest, bot.feet);
    if (bot.status !== 'playing') bot.hold(1, { rewind: false });
    if (bot.status === 'dead') break; // chết vì gai cũng không phải lối thoát
  }
  assert.ok(highest > 9 * 32 + 40, `chân chỉ lên tới y=${highest}, mặt đất ở y=288`);
});

test('màn 2: sau khi tua ngược ra khỏi hố, cần gạt hổ phách vẫn bật và cửa vẫn mở', () => {
  const bot = botFor('cai-ho');
  dropIntoPitAndPullLever(bot);
  bot.until(() => bot.p.grounded && bot.p.y < 270 && bot.p.x < 305, { rewind: true });
  bot.hold(1);
  assert.equal(bot.game.state.levers[0], true);
  assert.equal(bot.game.channels().open[1], true);
  assert.ok(bot.p.y < 270, 'đang ở mặt đất, ngoài hố');
});

test('màn 3: không có Echo thì không mở được cửa 1 (đứng bàn đạp chỉ mở cửa khi còn đứng đó)', () => {
  const bot = botFor('hai-cong-tac');
  bot.runTo(240);
  bot.hold(10);
  assert.equal(bot.game.channels().open[1], true, 'đứng trên bàn đạp: cửa mở');
  bot.hold(300, { right: true });
  assert.equal(bot.game.channels().open[1], false, 'rời bàn đạp: cửa đóng');
  assert.ok(bot.p.x + 20 <= 12 * 32, 'bị chặn trước cửa ở cột 12');
});

test('màn 3: tua ngược bằng Q (không để lại Echo) không thay thế được Echo', () => {
  const bot = botFor('hai-cong-tac');
  standOnPlateAndRewind(bot, 'rewind');
  assert.equal(bot.game.echoCount, 0);
  bot.hold(600, { right: true });
  assert.equal(bot.game.state.levers[0], false);
  assert.ok(bot.p.x + 20 <= 12 * 32);
});

test('màn 3: cần Echo thật sự đứng trên bàn đạp mới mở được cửa 1', () => {
  const bot = botFor('hai-cong-tac');
  standOnPlateAndRewind(bot, 'echo');
  assert.equal(bot.game.echoCount, 1);
  bot.hold(120);
  assert.equal(bot.game.channels().open[1], true);
  assert.ok(bot.p.x < 7 * 32 - 20, 'người chơi ở xa bàn đạp');
});

test('màn 4: hành trình dài hơn bộ đệm lịch sử nên tua ngược không đưa về được chỗ cũ', () => {
  const bot = botFor('diem-neo');
  trekToLever4(bot);
  const { rules } = bot.game.level;
  const leverTick = bot.game.state.tick;
  assert.ok(leverTick > rules.historyTicks, `hành trình ${leverTick} tick, lịch sử ${rules.historyTicks}`);
  for (let i = 0; i < 400; i++) bot.step({ rewind: true });
  bot.hold(1);
  // Tầng xuất phát có sàn ở y=160 (người chơi đứng ở y=132). Tua tối đa chỉ về được hành lang tầng giữa
  // (kể cả lúc đang nhảy trong đó), nằm dưới sàn tầng xuất phát.
  assert.ok(bot.p.y > 6 * 32, `vẫn ở dưới sàn tầng xuất phát (y=${bot.p.y})`);
  assert.ok(bot.game.state.tick >= leverTick - rules.historyTicks, 'không lùi xa hơn kích thước bộ đệm');
  assert.equal(bot.game.state.levers[0], true, 'hổ phách vẫn bật');
  assert.equal(bot.game.channels().open[1], true);
});

test('màn 4: không đặt điểm neo thì phím G vô tác dụng', () => {
  const bot = botFor('diem-neo');
  bot.hold(5);
  bot.step({ returnAnchor: true });
  assert.ok(bot.game.events.some((e) => e.type === 'anchorNone'));
  assert.equal(bot.game.stats.anchorReturns, 0);
});

test('màn 4: quay về điểm neo tốn đúng năng lượng của màn, và cần đủ năng lượng', () => {
  const bot = botFor('diem-neo');
  bot.step({ setAnchor: true });
  trekToLever4(bot);
  const { anchorCost } = bot.game.level.rules;
  bot.game.energy = anchorCost - 1;
  bot.step({ returnAnchor: true });
  assert.equal(bot.game.stats.anchorReturns, 0, 'thiếu năng lượng thì không về được');
  bot.game.energy = anchorCost + 5;
  bot.step({ returnAnchor: true });
  assert.equal(bot.game.stats.anchorReturns, 1);
  assert.equal(bot.game.energy, 5);
});

test('màn 5: chỉ một Echo thì cửa 1 (cần cả hai bàn đạp) vẫn đóng', () => {
  const bot = botFor('thu-thach-cuoi');
  placeEcho1(bot);
  assert.equal(bot.game.echoCount, 1);
  bot.hold(300);
  assert.equal(bot.game.channels().open[1], false);
  bot.hold(300, { right: true });
  assert.ok(bot.p.x + 20 <= 14 * 32, 'bị chặn trước cửa 1');
});

test('màn 5: hai Echo mở cửa 1 và người chơi đi qua được', () => {
  const bot = botFor('thu-thach-cuoi');
  placeEcho1(bot);
  placeEcho2AndPassDoor1(bot);
  assert.equal(bot.game.echoCount, 2);
  assert.equal(bot.game.channels().open[1], true);
  assert.ok(bot.cx > 500);
});

test('màn 5: hành trình dài hơn bộ đệm lịch sử; quay về neo giữ nguyên hai Echo và cửa 1 mở', () => {
  const bot = botFor('thu-thach-cuoi');
  placeEcho1(bot);
  placeEcho2AndPassDoor1(bot);
  bot.step({ setAnchor: true, right: true });
  const anchorTick = bot.game.state.anchor.tick; // điểm neo gắn vào tick ngay trước khi khung hình này chạy
  trekToLever5(bot);
  const trek = bot.game.state.tick - anchorTick;
  assert.ok(trek > bot.game.level.rules.historyTicks, `hành trình ${trek} tick, lịch sử ${bot.game.level.rules.historyTicks}`);
  bot.step({ returnAnchor: true });
  assert.equal(bot.game.state.tick, anchorTick);
  assert.equal(bot.game.echoCount, 2);
  assert.equal(bot.game.channels().open[1], true, 'cửa 1 vẫn mở nhờ hai Echo');
  assert.equal(bot.game.channels().open[2], true, 'cửa 2 mở nhờ hổ phách miễn nhiễm');
});
