// Lời giải tự động cho từng màn: dùng Bot chơi như người thật (chỉ qua Game.update).
// Mỗi lời giải dùng đúng cơ chế mà màn đó dạy, nên đồng thời là chứng minh cơ chế hoạt động.
//
// Số liệu hình học (px) lấy từ bản đồ: ô = 32 px; cột c bắt đầu ở x = 32*c, hàng r ở y = 32*r.

/** Màn 2: nhảy xuống hố, chạm cần gạt hổ phách ở đáy (chưa tua ngược). */
export function dropIntoPitAndPullLever(bot) {
  bot.until(() => bot.p.y > 275, { right: true }, { label: 'rơi xuống hố' });
  bot.until((g) => g.state.levers[0], {}, { label: 'chạm cần gạt hổ phách' });
}

/** Màn 3: đứng lên bàn đạp rồi tua ngược bằng `rewindKey` ('echo' để lại Echo, 'rewind' thì không). */
export function standOnPlateAndRewind(bot, rewindKey) {
  bot.runTo(240);
  bot.hold(10);
  bot.hold(30, { [rewindKey]: true }); // tua ngược ~60 tick
  bot.hold(1);
}

/** Màn 4: hành trình một chiều từ đầu màn tới cần gạt hổ phách ở cuối hầm (không dùng điểm neo). */
export function trekToLever4(bot) {
  bot.until(() => bot.p.grounded && bot.p.y > 280, { right: true }, { label: 'rơi xuống hành lang' });
  bot.runTo(275);
  bot.jumpRight(() => bot.p.grounded && bot.p.x > 352); // qua gai tầng giữa
  bot.until(() => bot.p.grounded && bot.p.y > 400, { right: true }, { label: 'rơi xuống hầm' });
  bot.runTo(580);
  bot.jumpRight(() => bot.p.grounded && bot.p.x > 690); // qua gai hầm
  bot.until((g) => g.state.levers[0], { right: true }, { label: 'chạm cần gạt hổ phách' });
}

/** Màn 5, giai đoạn A: Echo thứ nhất đứng trên bàn đạp A (sàn, cột 4). */
export function placeEcho1(bot) {
  bot.runTo(144);
  bot.hold(10);
  bot.hold(24, { echo: true });
  bot.hold(1);
}

/** Màn 5, giai đoạn B: leo hai bậc tới bàn đạp B và để lại Echo thứ hai (rồi leo lại, qua cửa 1). */
export function placeEcho2AndPassDoor1(bot) {
  // Bậc 1: cột 6-7, mặt y=224. Bậc 2: cột 8-10, mặt y=160. Bàn đạp B ở cột 9.
  bot.runTo(168);
  bot.jumpRight(() => bot.p.grounded && bot.feet <= 224.5);
  bot.runTo(235);
  bot.jumpRight(() => bot.p.grounded && bot.feet <= 160.5);
  bot.walkTo(304);
  bot.hold(10);
  // Tua ngược tới lúc còn đứng trên bậc 1 rồi thả: Echo lặp lại cú leo và đứng lên bàn đạp B.
  bot.until(() => bot.p.grounded && bot.feet > 200 && bot.feet < 230 && bot.p.x < 240, { echo: true }, { label: 'tua về bậc 1' });
  bot.hold(1);
  bot.jumpRight(() => bot.p.grounded && bot.feet <= 160.5);
  bot.until(() => bot.cx > 500, { right: true }, { max: 800, label: 'qua cửa 1' });
}

/** Màn 5, giai đoạn C: hành trình một chiều trong hang tới cần gạt hổ phách. Giả định đã đặt điểm neo. */
export function trekToLever5(bot) {
  bot.until(() => bot.p.grounded && bot.p.y > 400, { right: true }, { label: 'rơi xuống hang' });
  bot.runTo(645);
  bot.jumpRight(() => bot.p.grounded && bot.p.x > 735); // qua gai trong hang
  bot.hold(1, { right: true });
  bot.jumpRight(() => bot.p.grounded && bot.feet <= 384.5); // lên bậc
  bot.until((g) => g.state.levers[0], { right: true }, { label: 'chạm cần gạt hổ phách' });
}

export const SOLUTIONS = {
  // 1. Lên bục, chạm cần gạt, đi qua cửa vừa mở.
  'cua-va-cong-tac'(bot) {
    bot.runTo(215);
    bot.jumpRight(() => bot.p.grounded && bot.feet <= 352.5); // mặt bục ở y = 352
    bot.until((g) => g.state.levers[0], { right: true }, { label: 'chạm cần gạt' });
    bot.until((g) => g.status === 'won', { right: true }, { label: 'tới cổng thoát' });
  },

  // 2. Nhảy xuống hố, chạm cần gạt hổ phách, tua ngược để thoát ra (cần gạt vẫn bật), qua hố, tới cổng.
  'cai-ho'(bot) {
    dropIntoPitAndPullLever(bot);
    // Tua ngược về mép hố (mặt đất, trước cú nhảy).
    bot.until(() => bot.p.grounded && bot.p.y < 270 && bot.p.x < 305, { rewind: true }, { label: 'tua về mép hố' });
    bot.jumpRight(() => bot.p.grounded && bot.p.x > 416); // nhảy qua hố (3 ô)
    bot.until((g) => g.status === 'won', { right: true }, { label: 'tới cổng thoát' });
  },

  // 3. Echo giữ bàn đạp (cửa 1) thay ta; qua cửa, nhảy qua gai, lên bục gạt cần, rồi ra cổng.
  'hai-cong-tac'(bot) {
    standOnPlateAndRewind(bot, 'echo');
    bot.until(() => bot.cx > 430, { right: true }, { label: 'qua cửa 1' });
    bot.runTo(470);
    bot.jumpRight(() => bot.p.grounded && bot.p.x > 545); // qua gai
    bot.hold(1, { right: true });
    bot.runTo(575);
    bot.jumpRight(() => bot.p.grounded && bot.feet <= 352.5); // lên bục
    bot.until((g) => g.state.levers[0], { right: true }, { label: 'chạm cần gạt' });
    bot.until((g) => g.status === 'won', { right: true }, { label: 'tới cổng thoát' });
  },

  // 4. Đặt điểm neo, đi hết hành trình một chiều tới cần gạt hổ phách, quay về điểm neo (G),
  //    rồi nhảy qua hố ra cổng.
  'diem-neo'(bot) {
    bot.step({ setAnchor: true });
    trekToLever4(bot);
    bot.step({ returnAnchor: true });
    bot.runTo(150);
    bot.jumpRight(() => bot.p.grounded && bot.p.x > 205); // qua hố đầu màn
    bot.until((g) => g.status === 'won', { right: true }, { label: 'tới cổng thoát' });
  },

  // 5. Hai Echo giữ hai bàn đạp (cửa 1) -> đặt neo -> hành trình một chiều tới cần gạt hổ phách
  //    -> quay về neo -> nhảy qua hố -> cửa 2 đã mở -> cổng.
  'thu-thach-cuoi'(bot) {
    placeEcho1(bot);
    placeEcho2AndPassDoor1(bot);
    bot.step({ setAnchor: true, right: true });
    trekToLever5(bot);
    bot.step({ returnAnchor: true });
    bot.runTo(530);
    bot.jumpRight(() => bot.p.grounded && bot.p.x > 612); // qua hố
    bot.until((g) => g.status === 'won', { right: true }, { label: 'tới cổng thoát' });
  },
};
