// Năm màn chơi của "Dòng chảy ngược". Bảng ký hiệu bản đồ nằm ở đầu level.js.
// Mỗi màn rộng 30 ô, cao 15 ô. Lời giải tự động của từng màn nằm ở tests/solutions.mjs
// và được chạy trong `npm test` để chứng minh mọi màn đều giải được.
//
// `hints[].show(game)` trả về true thì dòng gợi ý đó được hiển thị (lấy dòng đầu tiên thỏa).

import { parseLevel } from './level.js';

const isDead = (g) => g.status === 'dead';
const leverOn = (g, i = 0) => g.state.levers[i];

const RAW_LEVELS = [
  // ---------------------------------------------------------------------------------------
  // 1. Cánh cửa và công tắc: dạy quan hệ nhân quả. Cần gạt (xanh) mở cánh cửa chắn lối ra.
  // ---------------------------------------------------------------------------------------
  {
    id: 'cua-va-cong-tac',
    name: 'Cánh cửa và công tắc',
    subtitle: 'Mọi hành động đều có hệ quả.',
    map: [
      '##############################',
      '#...................#........#',
      '#...................#........#',
      '#...................#........#',
      '#...................#........#',
      '#...................#........#',
      '#...................#........#',
      '#...................#........#',
      '#...................#........#',
      '#...................#........#',
      '#........l..........1........#',
      '#.......####........1........#',
      '#.S.....####........1......X.#',
      '##############################',
      '##############################',
    ],
    hints: [
      { show: isDead, text: 'Giữ Q để tua ngược thời gian và sửa sai lầm.' },
      { show: (g) => !leverOn(g), text: 'A/D hoặc ←/→ để chạy · W, ↑ hoặc Space để nhảy. Chạm vào cần gạt để mở cánh cửa.' },
      { show: () => true, text: 'Cửa đã mở! Đi tới cổng thoát (vòng sáng bên phải).' },
    ],
  },

  // ---------------------------------------------------------------------------------------
  // 2. Cái hố và lần thử thứ hai: dạy tua ngược + vật miễn nhiễm. Cần gạt hổ phách nằm ở đáy hố
  //    quá sâu để trèo lên. Nhảy xuống (một "sai lầm"), gạt cần, rồi tua ngược để thoát ra:
  //    cần gạt hổ phách không bị tua nên cửa vẫn mở.
  // ---------------------------------------------------------------------------------------
  {
    id: 'cai-ho',
    name: 'Cái hố và lần thử thứ hai',
    subtitle: 'Một sai lầm cũng là một manh mối.',
    map: [
      '##############################',
      '#...................#........#',
      '#...................#........#',
      '#...................#........#',
      '#...................#........#',
      '#...................1........#',
      '#...................1........#',
      '#...................1........#',
      '#.S.................1......X.#',
      '##########...#################',
      '##########...#################',
      '##########...#################',
      '##########...#################',
      '##########.A^#################',
      '##############################',
    ],
    hints: [
      { show: isDead, text: 'Bạn đã gục ngã. Giữ Q để tua ngược thời gian — mọi sai lầm đều sửa được.' },
      {
        show: (g) => leverOn(g) && g.state.player.y > 9 * 32,
        text: 'Hổ phách không bị cuốn theo dòng thời gian. Giữ Q để tua ngược và thoát khỏi hố!',
      },
      { show: (g) => !leverOn(g), text: 'Cửa bị khóa. Cần gạt hổ phách (màu cam) nằm dưới đáy hố — bạn phải nhảy xuống.' },
      { show: () => true, text: 'Cửa đã mở. Đi tới cổng thoát!' },
    ],
  },

  // ---------------------------------------------------------------------------------------
  // 3. Hai công tắc, một người: bàn đạp (phải được giữ) + cần gạt (ở phía bên kia cửa).
  //    Một mình bạn không thể vừa giữ bàn đạp vừa đi tới cần gạt. Dùng Echo giữ bàn đạp.
  // ---------------------------------------------------------------------------------------
  {
    id: 'hai-cong-tac',
    name: 'Hai công tắc, một người',
    subtitle: 'Bạn không thể ở hai nơi cùng lúc... trừ khi quá khứ giúp bạn.',
    rules: { echo: true, maxEchoes: 1 },
    map: [
      '##############################',
      '#...........#...........#....#',
      '#...........#...........#....#',
      '#...........#...........#....#',
      '#...........#...........#....#',
      '#...........#...........#....#',
      '#...........#...........#....#',
      '#...........#...........#....#',
      '#...........1...........2....#',
      '#...........1...........2....#',
      '#...........1.......m...2....#',
      '#...........1......####.2....#',
      '#.S....a....1..^^..####.2..X.#',
      '##############################',
      '##############################',
    ],
    hints: [
      { show: isDead, text: 'Giữ Q để tua ngược và thử lại.' },
      {
        show: (g) => g.echoCount === 0 && !leverOn(g),
        text: 'Cửa bị chặn. Đứng lên bàn đạp rồi GIỮ E để tua ngược: quá khứ của bạn thành Echo, thay bạn giữ bàn đạp.',
      },
      { show: (g) => !leverOn(g), text: 'Echo đang giữ cửa. Hãy qua cửa và gạt cần ở phía bên kia.' },
      { show: () => true, text: 'Cửa thoát đã mở!' },
    ],
  },

  // ---------------------------------------------------------------------------------------
  // 4. Vật cản và điểm neo: cần gạt hổ phách nằm cuối một hành trình một chiều, dài hơn nhiều so
  //    với bộ đệm lịch sử (180 tick) nên tua ngược không đưa bạn về được. Đặt điểm neo trước khi đi.
  // ---------------------------------------------------------------------------------------
  {
    id: 'diem-neo',
    name: 'Vật cản và điểm neo',
    subtitle: 'Có những nơi tua ngược không với tới.',
    rules: { anchor: true, anchorCost: 100, historyTicks: 180, energyMax: 240, regen: 0.4 },
    map: [
      '##############################',
      '#......1..####################',
      '#......1..####################',
      '#......1..####################',
      '#.S....1X.####################',
      '#####..#######################',
      '#..............###############',
      '#..............###############',
      '#..............###############',
      '#........^^....###############',
      '#############................#',
      '#############................#',
      '#############................#',
      '#############......^^......A.#',
      '##############################',
    ],
    hints: [
      { show: isDead, text: 'Giữ Q để tua ngược; nếu đã đi quá xa, hãy dùng điểm neo (G) hoặc chơi lại (R).' },
      {
        show: (g) => g.stats.anchorReturns > 0,
        text: 'Cửa đã mở nhờ hổ phách. Đi tới cổng thoát!',
      },
      { show: (g) => leverOn(g) && g.hasAnchor, text: 'Nhấn G để quay về điểm neo. Cần gạt hổ phách vẫn nhớ!' },
      { show: (g) => !g.hasAnchor && !leverOn(g), text: 'Cổng ở ngay bên kia cửa, nhưng chìa khóa ở rất xa. Nhấn F để đặt điểm neo thời gian TRƯỚC khi đi.' },
      { show: (g) => !leverOn(g), text: 'Đi tới cần gạt hổ phách ở cuối hành lang bên phải. Quá xa để tua ngược về!' },
      { show: () => true, text: 'Đã bật cần gạt. Nhấn G để quay về điểm neo.' },
    ],
  },

  // ---------------------------------------------------------------------------------------
  // 5. Thử thách tổng hợp: cửa 1 cần CẢ HAI bàn đạp (hai Echo), cửa 2 do cần gạt hổ phách ở cuối
  //    hành trình một chiều (điểm neo). Năng lượng có hạn, bộ đệm lịch sử rất ngắn (120 tick).
  // ---------------------------------------------------------------------------------------
  {
    id: 'thu-thach-cuoi',
    name: 'Thử thách tổng hợp',
    subtitle: 'Mọi thứ bạn đã học, cùng một lúc.',
    rules: { echo: true, maxEchoes: 2, anchor: true, anchorCost: 100, historyTicks: 120, energyMax: 260, regen: 0.4 },
    map: [
      '##############################',
      '#.............#..........#...#',
      '#.............#..........#...#',
      '#.............#..........#...#',
      '#........a....#..........#...#',
      '#.......###...1..........2...#',
      '#.......###...1..........2...#',
      '#.....#####...1..........2...#',
      '#.S.a.#####...1..........2.X.#',
      '#################..###########',
      '#################............#',
      '#################............#',
      '#################........##..#',
      '#################....^^..##.B#',
      '##############################',
    ],
    hints: [
      { show: isDead, text: 'Giữ Q để tua ngược. Nhớ rằng năng lượng và lịch sử đều có hạn!' },
      {
        show: (g) => !g.channels().open[1] && g.echoCount < 2,
        text: 'Cửa 1 cần CẢ HAI bàn đạp. Đứng lên một bàn đạp, giữ E để tua ngược: Echo sẽ giữ nó thay bạn. Cần hai Echo.',
      },
      { show: (g) => !g.channels().open[1], text: 'Hai Echo đã vào vị trí. Chờ chúng đặt chân lên bàn đạp, cửa 1 sẽ mở.' },
      { show: (g) => g.stats.anchorReturns > 0, text: 'Cửa 2 đã mở nhờ hổ phách. Nhảy qua hố, tới cổng thoát!' },
      { show: (g) => leverOn(g), text: 'Nhấn G để quay về điểm neo, hổ phách vẫn nhớ.' },
      {
        show: (g) => !g.hasAnchor,
        text: 'Qua cửa 1. Đặt điểm neo (F), rồi nhảy xuống hố tìm cần gạt hổ phách — nơi này tua ngược không thoát được.',
      },
      { show: () => true, text: 'Tìm cần gạt hổ phách ở cuối hang, rồi nhấn G để quay về điểm neo.' },
    ],
  },
];

export const LEVELS = RAW_LEVELS.map(parseLevel);
