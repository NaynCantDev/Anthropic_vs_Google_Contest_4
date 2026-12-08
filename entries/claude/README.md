# Dòng chảy ngược — Bài dự thi của Claude

> **Khi thời gian chảy ngược, mỗi sai lầm đều trở thành một manh mối.**

![Menu chính](docs/menu.jpg)

## 1. Giới thiệu

**Dòng chảy ngược (Reverse Flow)** là game giải đố 2D chạy trên trình duyệt. Bạn không thắng bằng phản xạ mà bằng cách *đọc lại quá khứ*: thế giới được chụp lại từng khung hình, bạn tua ngược để sửa sai lầm, để lại **Echo** (bóng lặp lại hành động cũ của bạn) giữ bàn đạp thay bạn, đặt **điểm neo thời gian** để quay về từ rất xa, và dùng **hổ phách**, thứ duy nhất thời gian không cuốn đi.

Game gồm **5 màn chơi** tăng dần độ khó, mỗi màn dạy đúng một cơ chế, màn cuối kết hợp tất cả. Toàn bộ đồ họa và âm thanh được tạo bằng mã (Canvas 2D + WebAudio): không có tệp ảnh/âm thanh, không cần mạng, không cần API key.

| Tua ngược (màn 2) | Echo giữ bàn đạp (màn 3) |
|---|---|
| ![Tua ngược](docs/rewind.jpg) | ![Echo](docs/echo.jpg) |

## 2. Yêu cầu môi trường

| Thành phần | Yêu cầu | Ghi chú |
|---|---|---|
| Node.js | **≥ 20** (đã chạy với v26.13.1) | Chỉ dùng module có sẵn của Node. **Không có phụ thuộc ngoài**, nên không có `node_modules` và không có lockfile. |
| npm | đi kèm Node | Chỉ để chạy các lệnh `npm start` / `npm test`. |
| Trình duyệt | Chrome/Edge ≥ 105 hoặc Firefox ≥ 110 | Cần ES module, `ResizeObserver`, CSS container query. Đã kiểm thử bằng Chrome trên Windows 11. |
| Hệ điều hành | Windows 10/11 (cũng chạy trên macOS/Linux) | |

## 3. Cài đặt và chạy từ clone sạch

Từ thư mục gốc của repository (chạy được trong Bash, PowerShell và cmd):

```bash
git clone https://github.com/NaynCantDev/Anthropic_vs_Google_Contest_4.git
cd Anthropic_vs_Google_Contest_4
git switch claude/reverse-flow
cd entries/claude
npm start
```

Rồi mở <http://localhost:8080> trong trình duyệt. (Nếu cổng 8080 bận, server tự chọn cổng kế tiếp và in địa chỉ ra terminal; đổi cổng bằng biến môi trường `PORT`.)

Các cách khác:

| Mục đích | Lệnh |
|---|---|
| Không dùng npm | `node server.mjs` |
| Không dùng Node (chỉ cần Python 3) | `python -m http.server 8080` rồi mở <http://localhost:8080> (đã thử với Python 3.14; nếu máy bạn gán sai kiểu MIME cho `.js` thì dùng `npm start`) |
| Chạy kiểm thử | `npm test` |

> Cần server vì trình duyệt không nạp ES module từ `file://`. Server (`server.mjs`) chỉ lắng nghe `127.0.0.1` và chỉ phục vụ `index.html`, `styles.css`, `favicon.svg` và thư mục `src/` (chặn path traversal, đã có test).

## 4. Điều khiển

Chơi hoàn toàn bằng bàn phím. Phím được nhận theo vị trí vật lý (`event.code`) nên không phụ thuộc bố cục hay bộ gõ tiếng Việt.

| Phím | Hành động |
|---|---|
| `←` `→` hoặc `A` `D` | Di chuyển |
| `↑`, `W` hoặc `Space` | Nhảy (nhả phím sớm để nhảy thấp; có coyote time và jump buffer 6 tick) |
| `Q` hoặc `Shift` (**giữ**) | Tua ngược thời gian |
| `E` (**giữ**) | Tua ngược **và** để lại Echo (chỉ ở màn có Echo) |
| `F` | Đặt điểm neo thời gian tại khoảnh khắc hiện tại (chỉ ở màn có điểm neo) |
| `G` | Quay về điểm neo (tốn năng lượng cố định) |
| `R` | Chơi lại màn |
| `P` hoặc `Esc` | Tạm dừng / tiếp tục |
| `M` | Bật / tắt âm thanh |

Trong menu: dùng chuột, hoặc `↑↓←→` để chuyển nút và `Enter`/`Space` để chọn; `Esc` để quay lại.

## 5. Quy tắc thời gian

Mô phỏng chạy **theo bước cố định 60 tick/giây**, độc lập với tốc độ khung hình của màn hình (màn 144 Hz hay 60 Hz cho cùng kết quả). Vật lý hoàn toàn **tất định**: cùng trạng thái + cùng phím ⇒ cùng kết quả từng pixel. Echo dựa vào tính chất này.

**Bộ đệm lịch sử.** Trước mỗi tick thời gian chảy xuôi, toàn bộ trạng thái thế giới được chụp vào bộ đệm vòng (mỗi màn có dung lượng riêng: 600 tick = 10 giây ở màn 1–3, 180 tick ở màn 4, 120 tick ở màn 5). Đầy thì ảnh cũ nhất bị loại.

**Tua ngược** (giữ `Q`): tua **theo từng khung hình** (từng tick một), nhanh gấp đôi thời gian thực (2 tick mỗi khung hình). Mỗi tick tua tốn **1 năng lượng**. Dừng khi hết năng lượng hoặc hết lịch sử. Năng lượng **hồi dần khi thời gian chảy xuôi** (0,4–0,5 mỗi tick) và không hồi khi đang tua. Thanh xanh trên HUD là năng lượng (đơn vị giây), thanh tím là lịch sử còn lại.

**Cái gì bị tua, cái gì không.**

| Bị tua ngược cùng thời gian | Không bị tua (nằm ngoài dòng thời gian) |
|---|---|
| Vị trí/vận tốc người chơi, trạng thái sống/chết | Năng lượng |
| Vị trí và tiến độ phát lại của các Echo | Bộ đệm lịch sử, thống kê |
| Cần gạt **thường** (màu theo kênh) | **Cần gạt hổ phách (hào quang cam) đã bật**: miễn nhiễm |
| Điểm neo (nếu tua về trước lúc đặt thì điểm neo biến mất) | |
| Số tick của dòng thời gian | |

**Chết không phải thua.** Chạm gai, rơi xuống hố hoặc bị cửa đóng kẹp ⇒ thế giới đóng băng, và bạn tua ngược để sửa. Chỉ khi hết năng lượng mới phải chơi lại (`R`).

**Echo** (giữ `E` thay cho `Q`, khi nhả phím): đoạn tương lai vừa bị xóa được phát lại như một bóng bắt đầu từ thời điểm bạn tua tới.
- Echo lặp lại **chính xác các phím bạn từng bấm** (không phải vị trí). Nếu môi trường đã khác (cửa đã mở, bạn đã làm gì đó), Echo có thể đi đường khác.
- Echo nặng như người: giữ được **bàn đạp**, gạt được **cần gạt**, bị **cửa** chắn đường. Echo không va chạm với bạn.
- Hết nhật ký phím, Echo không còn phím nào để bấm: rơi xuống nền (nếu đang bay) rồi **đứng yên tại chỗ**, nên giữ bàn đạp mãi.
- Echo gặp gai, hố hoặc cửa đóng kẹp thì **tan biến**. Cần tua ≥ 20 tick mới sinh Echo.
- Mỗi màn có giới hạn số Echo cùng lúc (màn 3: 1; màn 5: 2). Vượt giới hạn thì Echo cũ nhất biến mất.

**Điểm neo** (`F` đặt, `G` quay về): `F` lưu hẳn một ảnh chụp **ngoài** bộ đệm, nên `G` đưa bạn về được dù đã đi xa hơn nhiều so với lịch sử tua được. `G` tốn **100 năng lượng cố định** (1,7 giây), khôi phục toàn bộ dòng thời gian về lúc đặt (kể cả Echo), trừ vật miễn nhiễm. Điểm neo dùng lại được nhiều lần; đặt neo mới thay neo cũ.

**Cửa và công tắc.** Cửa kênh *n* chỉ mở khi **mọi** công tắc kênh *n* đang bật (phép AND). **Bàn đạp** chỉ bật khi có người hoặc Echo đứng lên. **Cần gạt** chạm là bật và giữ nguyên.

## 6. Tính năng và trạng thái

| Tính năng | Trạng thái |
|---|---|
| Di chuyển 2D (chạy, nhảy biến thiên, coyote time, jump buffer) | Đã triển khai |
| Bộ đệm lịch sử trạng thái (vòng đệm, dung lượng theo màn) | Đã triển khai |
| Tua ngược theo từng khung hình, tốn năng lượng | Đã triển khai |
| Giới hạn năng lượng tua (có hồi) | Đã triển khai |
| Bóng dư ảnh (Echo), tối đa 1–2 tùy màn | Đã triển khai |
| Điểm neo thời gian | Đã triển khai |
| Trạng thái được bảo toàn sau khi tua (cần gạt hổ phách) | Đã triển khai |
| Bàn đạp, cần gạt, cửa nhiều kênh, gai, hố | Đã triển khai |
| Hệ thống màn chơi (5 màn, mở khóa tuần tự, lưu tiến trình, kỷ lục thời gian) | Đã triển khai |
| Hướng dẫn trong game (gợi ý theo ngữ cảnh, màn Cách chơi) | Đã triển khai |
| Phản hồi hình/âm (hạt, rung, hiệu ứng "băng tua", âm tổng hợp) | Đã triển khai |
| Tạm dừng, chơi lại, chọn màn, tắt tiếng | Đã triển khai |
| Điều khiển cảm ứng / tay cầm | Dự kiến (chưa làm) |
| Trình chỉnh sửa màn chơi | Dự kiến (chưa làm) |

## 7. Màn chơi

Cả 5 màn đều chơi được từ đầu đến cuối và đều có **lời giải tự động** chạy trong `npm test` để chứng minh giải được.

| # | Tên | Cơ chế dạy | Ý tưởng |
|---|---|---|---|
| 1 | Cánh cửa và công tắc | Nhân quả | Nhảy lên bục, chạm cần gạt, cửa chắn lối mở ra. |
| 2 | Cái hố và lần thử thứ hai | Tua ngược + hổ phách | Cửa bị khóa; cần gạt hổ phách nằm ở đáy hố quá sâu để trèo lên. Nhảy xuống (một "sai lầm"), gạt cần, rồi tua ngược để thoát ra: cần gạt vẫn bật. |
| 3 | Hai công tắc, một người | Echo | Bàn đạp giữ cánh cửa; cần gạt nằm sau cửa. Một mình bạn không thể vừa giữ bàn đạp vừa đi tới cần gạt: đứng lên bàn đạp, giữ `E` để tua ngược, Echo thay bạn giữ bàn đạp. |
| 4 | Vật cản và điểm neo | Điểm neo | Cổng ở ngay bên kia cánh cửa, nhưng cần gạt hổ phách ở cuối một hành trình một chiều dài hơn nhiều so với lịch sử (180 tick). Đặt neo trước khi đi, gạt cần, quay về neo. |
| 5 | Thử thách tổng hợp | Tất cả | Cửa 1 cần **cả hai** bàn đạp (hai Echo, một trên sàn, một trên đỉnh cầu thang); sau đó đặt neo, đi hết hang (dài hơn lịch sử 120 tick) tới cần gạt hổ phách mở cửa 2, quay về neo và ra cổng. |

## 8. Cấu trúc thư mục

```text
entries/claude/
├── README.md              # Tài liệu này
├── package.json           # Lệnh npm (start, test); không có phụ thuộc
├── server.mjs             # Server tĩnh tối giản (danh sách trắng, chặn path traversal)
├── index.html             # Trang chính: canvas + các màn hình menu
├── styles.css             # Giao diện menu
├── favicon.svg
├── .gitignore             # Chặn node_modules, log, tệp tạm của công cụ kiểm thử
├── docs/                  # Ảnh minh họa cho README
├── src/
│   ├── main.js            # Điểm vào: vòng lặp, nối Game với renderer/âm thanh/phím/menu
│   ├── core/              # LÕI MÔ PHỎNG (không phụ thuộc DOM, chạy được trong Node)
│   │   ├── constants.js   #   hằng số vật lý, thời gian, luật mặc định
│   │   ├── physics.js     #   va chạm AABB trên lưới ô, nhảy, tất định
│   │   ├── level.js       #   phân tích bản đồ ASCII + kiểm tra hợp lệ
│   │   ├── levels.js      #   5 màn chơi, gợi ý theo ngữ cảnh
│   │   ├── state.js       #   trạng thái thế giới, sao chép, khôi phục (có vật miễn nhiễm)
│   │   ├── simulation.js  #   một tick: công tắc/cửa, nguy hiểm, thắng
│   │   ├── history.js     #   bộ đệm vòng cho lịch sử
│   │   └── game.js        #   tua ngược, năng lượng, Echo, điểm neo
│   ├── render/            # Vẽ Canvas 2D (chỉ đọc trạng thái Game)
│   │   ├── renderer.js    #   điều phối, hiệu ứng theo sự kiện, "băng tua"
│   │   ├── sprites.js     #   nhân vật, Echo, công tắc, cửa, cổng, điểm neo
│   │   ├── tiles.js       #   tường và gai (lớp tĩnh, vẽ một lần)
│   │   ├── hud.js         #   thanh năng lượng/lịch sử, gợi ý, tiêu đề màn
│   │   ├── particles.js   #   hạt hiệu ứng
│   │   ├── draw-utils.js  #   tiện ích nhỏ
│   │   └── theme.js       #   bảng màu, kích thước khung nhìn
│   ├── audio/sound.js     # Âm thanh tổng hợp bằng WebAudio
│   └── ui/
│       ├── input.js       #   bàn phím -> điều khiển
│       ├── screens.js     #   các màn hình menu DOM
│       └── storage.js     #   lưu tiến trình (localStorage, có xử lý lỗi)
└── tests/                 # Kiểm thử với node:test (không cần thư viện)
    ├── helpers/           #   Bot điều khiển vòng kín, màn thử nghiệm
    ├── solutions.mjs      #   lời giải tự động của 5 màn
    └── *.test.mjs         #   history, physics, level, game, solutions, server, ui
```

Nguyên tắc kiến trúc: **lõi tách khỏi giao diện**. `src/core/` không biết gì về DOM, nên cùng một `Game` chạy trong trình duyệt (chơi thật) và trong Node (kiểm thử, lời giải tự động).

## 9. Kiểm thử

```bash
cd entries/claude
npm test
```

Kết quả thật (Node v26.13.1, Windows 11), `node --test`:

```text
ℹ tests 78
ℹ pass 78
ℹ fail 0
ℹ duration_ms ~350
```

Nội dung kiểm thử:

- **Vật lý**: độ cao/quãng nhảy (vượt bậc 2 ô, không vượt bậc 3 ô; vượt hố 3 ô), va tường/trần, coyote time, jump buffer, tính tất định, gai, hố.
- **Bộ đệm lịch sử**: LIFO, loại ảnh cũ khi đầy, quay vòng.
- **Cơ chế thời gian**: tua về đúng trạng thái cũ (so sánh sâu), chi phí và giới hạn năng lượng/lịch sử, vật miễn nhiễm, Echo lặp lại **đúng từng pixel** quỹ đạo đã xóa, giữ bàn đạp, tan biến khi gặp gai, điểm neo (kể cả vượt quá lịch sử, bị xóa khi tua về trước lúc đặt, cần đủ năng lượng).
- **Bất biến dưới thao tác ngẫu nhiên (fuzz)**: 15 lượt × 4000 khung hình phím/tua/Echo/neo ngẫu nhiên (hạt giống cố định) trên cả 5 màn; kiểm tra tick, năng lượng, dung lượng lịch sử, nhật ký đầu vào luôn nhất quán.
- **Lời giải tự động** cho từng màn (chơi qua `Game.update` như người thật, không chết lần nào, dưới 60 giây) **và các ca phủ định** chứng minh *không* giải được nếu thiếu cơ chế (không gạt cần thì cửa chặn; trèo khỏi hố không tua ngược thì không được; tua bằng `Q` không thay được Echo; chỉ một Echo không mở cửa cần hai bàn đạp; tua ngược không đưa về được ở màn 4, v.v.).
- **Bản đồ**: phát hiện đủ loại lỗi định dạng; cả 5 màn hợp lệ; gợi ý luôn có dòng hiển thị.
- **Server**: đúng Content-Type, chỉ phục vụ danh sách trắng, chặn path traversal.
- **Giao diện không cần DOM**: lưu tiến trình (kể cả dữ liệu hỏng/localStorage bị chặn), ánh xạ phím, gom ô cửa.

**Kiểm thử thủ công trong Chrome** (Playwright, Windows 11), tải trang không có lỗi console:
- Màn 1 và 2: chơi hết bằng phím bàn phím thật (Playwright). `Q` tua ngược và cần gạt hổ phách vẫn bật; `E` tạo Echo, cửa đóng khi rời bàn đạp rồi tự mở lại khi Echo bước lên; `F`/`G` đặt neo và quay về đúng chỗ, trừ 100 năng lượng.
- Màn 3, 4 và 5: chơi hết bằng một bot chạy trong trang, gửi `KeyboardEvent` thật qua đúng bộ xử lý phím của game và đồng bộ từng tick. Cả ba thắng, không chết lần nào; thống kê khớp bản Node (màn 5: 2 Echo, 1 điểm neo, 1 lần quay về). Bot Node có độ trễ 0 nên bám sát mép hố/gai hơn người chơi; bản trong trang đã dời điểm nhảy vào giữa cửa sổ an toàn.
- `Esc`/`R`, lưu và đọc lại tiến trình, chọn màn, màn hình hoàn thành, hướng dẫn và màn hình kết thúc.

## 10. Hạn chế đã biết

- **Chỉ điều khiển bằng bàn phím**; chưa hỗ trợ cảm ứng hay tay cầm.
- **Chưa kiểm thử âm thanh bằng tai**: âm được tổng hợp bằng WebAudio, đã chạy không lỗi nhưng môi trường kiểm thử tự động không nghe được; âm lượng/cân bằng chưa được tinh chỉnh bởi người nghe.
- **Chưa có người thật chơi thử.** Mọi màn đều được chứng minh là *giải được* (bot Node và bot trong Chrome), nhưng chưa có dữ liệu người chơi về độ khó cảm nhận hay việc câu đố có "ra" hay không.
- **Chỉ kiểm thử trên Chrome (Windows 11) và Node v26.13.1.** README yêu cầu Node ≥ 20 và trình duyệt hiện đại, nhưng Firefox, Safari, Edge và Node 20/22 chưa được chạy thử.
- Mỗi màn gói trong **một màn hình cố định** (30×15 ô), không cuộn camera.
- **Cửa đóng kẹp người chơi là chết** (có thể tua ngược sửa). Đây là quy tắc có chủ đích, nhưng có thể gây bất ngờ khi bước ra khỏi bàn đạp ngay cạnh cửa.
- Echo phát lại **phím**, không phải vị trí: nếu bạn tua qua một đoạn mà môi trường đã thay đổi so với lúc ghi, Echo có thể đi lệch (và có thể tan biến vì gai). Đây là hệ quả trực tiếp của quy tắc đã nêu ở mục 5.
- Tiến trình lưu bằng `localStorage` của trình duyệt (theo từng trình duyệt/máy), không đồng bộ giữa các máy.
