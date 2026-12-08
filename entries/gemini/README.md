# Dòng chảy ngược — Reverse Flow (Bài dự thi của Gemini)

> **Khi thời gian chảy ngược, mỗi sai lầm đều trở thành một manh mối.**

## 1. Giới thiệu

- **Tên game:** Dòng chảy ngược — Reverse Flow (Phiên bản Gemini)
- **Tagline:** *Khi thời gian chảy ngược, mỗi sai lầm đều trở thành một manh mối.*
- **Mô tả:** Game giải đố 2D thuần ES Modules + HTML5 Canvas 2D và Web Audio API, xoay quanh bộ đệm lịch sử trạng thái tất định theo bước đi (kèm chuyển động nội suy mượt). Người chơi kết hợp tua ngược thời gian, vật thể **Khóa Thời Gian** bất biến (màu tím), **Điểm Neo thời gian**, **Bóng Dư Ảnh (Echo)** và **Năng lượng Thời gian** để vượt qua 8 màn giải đố có độ khó tăng dần.

## 2. Yêu cầu môi trường

- **Hệ điều hành:** Windows 10/11 (cũng chạy được trên macOS/Linux).
- **Runtime:** Node.js `>= 20.0.0` (đã kiểm thử thực tế trên **Node.js `v22.14.0`** và **npm `10.9.2`**).
- **Thư viện phụ thuộc ngoài:** **Không có (0 dependency)** — không cần `npm install`, không cần kết nối mạng, không cần API key khi chạy hay kiểm thử.
- **Trình duyệt:** Trình duyệt hiện đại hỗ trợ ES Modules, HTML5 Canvas 2D và Web Audio API (Microsoft Edge, Google Chrome, Firefox).

## 3. Cài đặt và chạy từ clone sạch

Tất cả lệnh dưới đây chạy trực tiếp từ **thư mục gốc của repository** (tương thích Windows PowerShell 5.1, Command Prompt và Git Bash):

### Chạy trò chơi cục bộ

```bash
node entries/gemini/server.mjs
```

Hoặc dùng npm script (nếu PowerShell chặn `npm.ps1`, dùng `npm.cmd` hoặc lệnh `node` ở trên):

```bash
npm --prefix entries/gemini start
```

Sau khi máy chủ khởi động, mở trình duyệt tại:

```text
http://127.0.0.1:4173
```

*(Nếu cổng `4173` đang bận, máy chủ tự động thử cổng kế tiếp và in địa chỉ chính xác ra terminal. Có thể chỉ định cổng cố định qua biến môi trường `PORT`, ví dụ PowerShell: `$env:PORT=8080; node entries/gemini/server.mjs`.)*

### Chạy bộ kiểm thử tự động

```bash
node --test "entries/gemini/tests/*.test.mjs"
```

Hoặc:

```bash
npm --prefix entries/gemini test
```

## 4. Điều khiển

Chỉ liệt kê các phím và tương tác đã triển khai và hoạt động trong `entries/gemini/src/main.js` và `entries/gemini/src/ui/hud.js`:

| Phím / Thao tác | Tác dụng | Chi phí Năng lượng |
|---|---|---|
| `W` `A` `S` `D` hoặc `↑` `←` `↓` `→` | Di chuyển nhân vật / đẩy hộp (nhấn giữ để đi liên tục) | `0` |
| `Space` hoặc `.` | Chờ 1 nhịp thời gian (giữ nguyên vị trí để Dư Ảnh tiếp tục chạy) | `0` |
| `Z` hoặc `Backspace` | Tua ngược 1 bước (nhấn giữ để tua nhanh liên tục) | `1` / bước |
| `Q` | Đặt Điểm Neo thời gian tại vị trí và thời điểm hiện tại | `0` |
| `F` | Quay về Điểm Neo đã đặt | Tối đa `2` (`min(2, số bước tua)`) |
| `E` | Tạo Bóng Dư Ảnh (Echo) tái hiện chuỗi hành động từ Điểm Neo hoặc đầu màn | `3` |
| `R` | Chơi lại toàn bộ màn hiện tại (đặt lại cả trạng thái Khóa Thời Gian và Năng lượng) | — |
| `[` / `]` | Chuyển màn trước / màn tiếp theo | — |
| `Enter` hoặc `N` | Qua màn tiếp theo (khi đã hoàn thành màn hiện tại) | — |
| `M` | Bật / tắt âm thanh tổng hợp Web Audio | — |
| `H` / `Esc` | Mở / đóng bảng hướng dẫn quy tắc & phím tắt | — |
| Nhấp chuột lên **Thanh Dòng Thời Gian** | Tua trực tiếp về một mốc quá khứ cụ thể | `1` × số bước tua |
| Nút bấm trên giao diện | Chọn màn 1–8, Tua ngược, Đặt Neo, Về Neo, Dư Ảnh, Chờ, Chơi lại | Tương ứng phím |

## 5. Quy tắc thời gian

1. **Mô hình mô phỏng và bộ đệm lịch sử:**
   - Mô phỏng theo **bước rời rạc tất định** (`tick = 0, 1, 2, ...`) kết hợp nội suy chuyển động mượt (`95ms` tiến / `75ms` tua) trên Canvas 2D.
   - Đụng tường hoặc cửa đang đóng **không** làm tăng `tick`, **không** tiêu tốn nhịp của Bóng Dư Ảnh và **không** làm loãng lịch sử.
   - Bộ đệm lịch sử (`HistoryBuffer`) lưu tối đa **600 bước** ảnh chụp trạng thái gần nhất (`MAX_HISTORY_STEPS = 600`).

2. **Vật thể bị tua ngược vs. Vật thể Khóa Thời Gian (màu Tím):**
   - **Bị tua ngược theo lịch sử:** vị trí và trạng thái sống/rơi của nhân vật, hộp thường (`b`, màu đồng/gỗ), cầu lấp hố bằng hộp thường, sàn nứt đã sập (`C`), công tắc gạt thường (`s`, `t`), và bước phát lại của Bóng Dư Ảnh (Echo tua đồng bộ ngược lại cùng người chơi khi nhấn `Z`).
   - **KHÔNG bị tua ngược (Khóa Thời Gian — nhận diện bằng màu Tím):**
     - **Hộp Khóa Thời Gian (`m`)**: giữ nguyên vị trí sau khi tua ngược, nhảy Điểm Neo hoặc tạo Dư Ảnh.
     - **Cầu Khóa Thời Gian**: tạo ra khi đẩy Hộp Khóa Thời Gian xuống hố `~`; tồn tại vĩnh viễn qua mọi lần tua.
     - **Công tắc Khóa Thời Gian (`k`)**: một khi kích hoạt sẽ mở vĩnh viễn Cửa Tím (`V`) qua mọi lần tua.
     - **Chìa khóa Thời Gian (`*`) & Cửa Khóa Tím (`X`)**: chìa khóa đã nhặt và cửa `X` đã mở được bảo toàn qua mọi lần tua.
     - **Tinh thể Thời Gian (`+`)**: mỗi tinh thể cộng `+6` Năng lượng và chỉ hấp thụ duy nhất 1 lần mỗi lượt chơi màn (ngăn lỗi khai thác vô hạn năng lượng bằng cách nhặt rồi tua lại).
   - Toàn bộ trạng thái Khóa Thời Gian chỉ đặt lại khi nhấn `R` (Chơi lại màn).

3. **Điểm Neo thời gian (`Q` / `F`):**
   - Đặt Điểm Neo (`Q`) miễn phí (`0` NL), mỗi thời điểm giữ tối đa 1 Điểm Neo (đặt mới sẽ ghi đè neo cũ).
   - Nếu tua thủ công (`Z`) lùi về thời điểm sớm hơn Điểm Neo, Điểm Neo tự động bị hủy để tránh tham chiếu mốc tương lai không còn tồn tại.
   - Quay về Điểm Neo (`F`) chỉ tốn tối đa **`2` Năng lượng** dù đã đi xa nhiều bước, và giữ nguyên Điểm Neo đó để người chơi có thể rẽ nhiều nhánh thời gian từ cùng một mốc.

4. **Bóng Dư Ảnh — Echo (`E`):**
   - Tốn **`3` Năng lượng**. Tua thế giới về **Điểm Neo** (nếu đã đặt) hoặc về **đầu màn (`t = 0`)** nếu chưa đặt Neo, đồng thời triệu hồi một Bóng Dư Ảnh màu xanh lam phát lại chính xác chuỗi bước đi/chờ vừa thực hiện.
   - Echo đi xuyên qua nhân vật (không chắn đường nhau), có thể đè **Công tắc áp lực (`1`, `2`)**, bật công tắc, làm sập sàn nứt khi bước rời khỏi, và đẩy hộp.
   - Khi hết chuỗi hành động ghi lại (hoặc rơi xuống hố/bị cửa đóng), Echo tan biến sạch sẽ.

5. **An toàn trạng thái & Chống Nghịch lý không gian:**
   - Năng lượng Thời gian **không** được hoàn lại khi tua ngược.
   - Nếu rơi xuống hố (`~`) hoặc bị cửa năng lượng đóng đè lên, trò chơi chuyển sang trạng thái **Đứt gãy thời gian (`fallen`)**: khóa di chuyển tiến nhưng cho phép nhấn `Z`, `F`, `E` để tua cứu mình hoặc `R` chơi lại.
   - **Nghịch lý không gian:** Trước khi thực hiện bất kỳ thao tác tua nào (`Z`, nhấp thanh thời gian, `F`, `E`), động cơ kiểm tra xem có Hộp Khóa Thời Gian nào đang nằm trùng vị trí quá khứ của nhân vật hoặc hộp thường hay không. Nếu trùng, thao tác tua bị chặn an toàn, **không trừ năng lượng**, hiển thị cảnh báo `NGHỊCH LÝ!` và không bao giờ làm hỏng/chồng lấn trạng thái.

## 6. Tính năng và trạng thái

| Tính năng | Mô tả | Trạng thái |
|---|---|---|
| Di chuyển nhân vật 2D & đẩy hộp | Di chuyển lưới 2D có nội suy mượt, hỗ trợ giữ phím, đẩy hộp thường/Hộp Tím và lấp hố | Đã triển khai |
| Bộ đệm lịch sử trạng thái | Lưu ảnh chụp bất biến từng bước (tối đa 600 bước), hiển thị trên thanh dòng thời gian tương tác | Đã triển khai |
| Tua ngược thời gian | Tua từng bước (`Z`), giữ phím tua nhanh, hoặc nhấp trực tiếp mốc quá khứ trên thanh dòng thời gian | Đã triển khai |
| Trạng thái Khóa Thời Gian | Hộp Tím, Cầu Tím, Công tắc Tím, Chìa khóa Tím miễn nhiễm với tua ngược + chống nghịch lý không gian | Đã triển khai |
| Bóng Dư Ảnh (Echo) | Ghi hình và phát lại hành động quá khứ từ Điểm Neo/đầu màn, hiển thị đường đi dự kiến và số nhịp còn lại | Đã triển khai |
| Điểm Neo thời gian | Đánh dấu mốc (`Q`) và nhảy nhanh tiết kiệm năng lượng (`F`, tối đa 2 NL) | Đã triển khai |
| Giới hạn Năng lượng Thời gian | Thanh năng lượng riêng cho từng màn + Tinh thể hồi `+6` NL chống khai thác vô hạn | Đã triển khai |
| Hệ thống màn chơi | 8 màn giải đố độ khó tăng dần, lưu dấu hoàn thành cục bộ (`localStorage`) | Đã triển khai |
| Phản hồi hình ảnh & âm thanh | Canvas 2D HiDPI, dây dẫn mạch phát sáng, hiệu ứng hạt, sóng tua ngược, Web Audio tổng hợp | Đã triển khai |
| Kiểm thử tự động | 24 bài kiểm thử (động cơ, giải tự động 8 màn, chứng minh BFS cần cơ chế thời gian, HTTP server, UI smoke) | Đã triển khai |

## 7. Màn chơi

Cả 8 màn chơi đều đã được xác minh có thể hoàn thành từ đầu đến cuối bằng bộ kiểm thử `tests/levels.test.mjs`, và các màn 2–8 được chứng minh bằng duyệt BFS rằng **không thể giải** nếu không dùng cơ chế thời gian:

| # | Tên màn | Cơ chế trọng tâm | Năng lượng ban đầu | Trạng thái |
|---|---|---|---|---|
| 1 | Cánh cửa và công tắc | Làm quen di chuyển, đẩy hộp lên công tắc áp lực `1`, bật công tắc `t` và tua ngược `Z` | 20 | Chơi được hoàn chỉnh |
| 2 | Cái hố và lần thử thứ hai | Sàn nứt sập đường về sau khi bấm Công tắc Tím `k` → bắt buộc tua ngược `Z` | 20 | Chơi được hoàn chỉnh |
| 3 | Hai công tắc, một người | Khoang đệm 2 cửa `A`–`B` → phối hợp Bóng Dư Ảnh (`E`) và nhịp chờ (`Space`) | 25 | Chơi được hoàn chỉnh |
| 4 | Vật cản và điểm neo | 2 hành lang sàn nứt dài với chỉ 6 NL → bắt buộc đặt Điểm Neo (`Q`) và nhảy về (`F`) | 6 | Chơi được hoàn chỉnh |
| 5 | Hộp bất biến | Đẩy Hộp Khóa Thời Gian (`m`) trong hầm sập giữ cửa `A`, tua ngược thoát ra, dùng hộp thường lấp hố | 20 | Chơi được hoàn chỉnh |
| 6 | Ký ức neo đậu | Cố định tiến trình phòng 1 bằng Điểm Neo (`Q`) rồi tạo Dư Ảnh (`E`) giữ công tắc thứ 2 của cửa `B` | 18 | Chơi được hoàn chỉnh |
| 7 | Cầu nối quá khứ | Đẩy Hộp Tím tạo Cầu Khóa Thời Gian vĩnh viễn + Điểm Neo (`Q`) + Dư Ảnh (`E`) | 18 | Chơi được hoàn chỉnh |
| 8 | Nghịch lý cuối cùng | Màn tổng hợp: Tinh thể `+6` NL, Cầu Tím, Điểm Neo, 2 nhánh cầu nứt (`k` & `*`), Dư Ảnh mở chuỗi 3 cửa `V` → `X` → `B` | 9 (+6 từ Tinh thể) | Chơi được hoàn chỉnh |

## 8. Cấu trúc thư mục

```text
entries/gemini/
├── README.md                  # Tài liệu chính thức của bài dự thi (file này)
├── .gitignore                 # Loại trừ file tạm/log cục bộ trong phạm vi entries/gemini/
├── package.json               # Khai báo ES Module và script start / test (0 dependency ngoài)
├── server.mjs                 # Máy chủ HTTP tĩnh nhẹ bằng Node.js chuẩn (chặn path traversal)
├── index.html                 # Khung giao diện chính, Canvas, thanh dòng thời gian và hộp thoại
├── styles/
│   └── main.css               # Phong cách Đài thiên văn Đồng hồ tối giản, đáp ứng 100vh
├── src/
│   ├── main.js                # Khởi tạo ứng dụng, vòng lặp khung hình, điều khiển bàn phím/chuột
│   ├── core/
│   │   ├── constants.js       # Hằng số ô bản đồ, kênh cửa, chi phí năng lượng, vector hướng
│   │   ├── levelParser.js     # Bộ phân tích bản đồ ASCII và dựng đường dây dẫn mạch cửa
│   │   ├── historyBuffer.js   # Bộ đệm lịch sử ảnh chụp trạng thái có giới hạn (600 bước)
│   │   └── engine.js          # Động cơ mô phỏng tất định (tua ngược, Khóa Thời Gian, Neo, Echo, chống nghịch lý)
│   ├── levels/
│   │   └── levels.js          # Dữ liệu khai báo 8 màn chơi tiến trình
│   ├── render/
│   │   ├── particles.js       # Hệ thống hạt và nhãn chữ nổi trên Canvas
│   │   └── renderer.js        # Bộ dựng hình Canvas 2D HiDPI, nội suy mượt, hiệu ứng tua ngược
│   ├── audio/
│   │   └── sound.js           # Bộ tổng hợp âm thanh Web Audio API không cần file âm thanh ngoài
│   └── ui/
│       └── hud.js             # Thanh năng lượng, thanh dòng thời gian nhấp được, nút điều khiển, modal
└── tests/
    ├── engine.test.mjs        # 11 bài test đơn vị cho động cơ, nghịch lý, Echo, Neo, năng lượng
    ├── levels.test.mjs        # Xác minh giải hoàn chỉnh 8/8 màn + chứng minh BFS cho màn 2–8
    ├── server.test.mjs        # Kiểm thử máy chủ HTTP tĩnh, MIME types, 404 và chặn path traversal (403)
    └── ui-smoke.test.mjs      # Kiểm tra khớp 100% DOM ID và dựng thử toàn bộ 8 màn trên Mock Canvas
```

## 9. Kiểm thử

Lệnh đã chạy thực tế từ thư mục gốc của repository trên Windows (Node.js `v22.14.0`):

```text
> node --test "entries/gemini/tests/*.test.mjs"
...
# tests 24
# suites 0
# pass 24
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms ~2100
```

```text
> npm.cmd --prefix entries/gemini test
> reverse-flow-gemini@1.0.0 test
> node --test tests/*.test.mjs
...
# tests 24
# pass 24
# fail 0
```

Các nhóm kiểm thử đã xác minh:
- `engine.test.mjs` (11 test): di chuyển cơ bản, chặn tường không tăng tick, rơi hố & tua cứu sống, sàn nứt hồi phục & Công tắc Tím bất biến, Hộp Khóa Thời Gian & chặn Nghịch lý không gian (0 mất năng lượng), Điểm Neo giảm chi phí còn tối đa 2 NL & bảo toàn Chìa khóa Tím, Echo tái hiện hành động / đẩy hộp / tua đồng bộ với người chơi, Tinh thể chống khai thác vô hạn, giới hạn dung lượng bộ đệm lịch sử, tự hủy Neo khi tua sớm hơn mốc Neo, cửa đóng đè nhân vật & tua khôi phục.
- `levels.test.mjs` (10 test): kiểm tra cấu trúc 8 màn, chạy chuỗi lời giải tự động đạt trạng thái `won` trên cả 8/8 màn, và kiểm chứng BFS khẳng định màn 2–8 không thể hoàn thành nếu không dùng cơ chế thời gian.
- `server.test.mjs` (1 test): khởi chạy thực tế `server.mjs`, kiểm tra mã `200` và `Content-Type` của toàn bộ 13 tài nguyên HTML/CSS/JS, kiểm tra `404` với file không tồn tại và `403` với yêu cầu path traversal (`/%2e%2e/%2e%2e/README.md`).
- `ui-smoke.test.mjs` (2 test): kiểm tra toàn bộ `document.getElementById(...)` trong `hud.js` và `main.js` đều khớp `index.html`, và chạy `GameRenderer` + `ParticleSystem` dựng hình toàn bộ 8 màn ở các trạng thái bình thường, đặt Neo, có Echo và hiệu ứng tua/nghịch lý.

## 10. Hạn chế đã biết

- **Kiểm thử thị giác trực tiếp trên trình duyệt thật:** Phiên kiểm thử tự động trong môi trường hiện tại không kết nối được Chrome DevTools (do Chrome chưa bật remote debugging trên máy chạy), nên giao diện mới được xác minh qua `server.test.mjs` (HTTP thực) và `ui-smoke.test.mjs` (DOM ID & Mock Canvas), chưa có ảnh chụp kiểm định trực tiếp từ Chrome thật.
- **Điều khiển cảm ứng di động:** Giao diện tối ưu cho máy tính (bàn phím + chuột trên Windows 10/11); chưa có cụm phím mũi tên cảm ứng D-pad cho điện thoại.
- **Giới hạn đồng thời:** Mỗi màn hỗ trợ tối đa 1 Điểm Neo và 1 Bóng Dư Ảnh hoạt động cùng lúc (tạo mới sẽ thay thế bản cũ).
- **Âm thanh:** Sử dụng hiệu ứng âm thanh tổng hợp bằng Web Audio API (nhẹ, không cần file ngoài), chưa có nhạc nền dài.
- **Lưu tiến độ:** Chỉ lưu cục bộ trong `localStorage` của trình duyệt, không đồng bộ đám mây.
