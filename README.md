# Dòng chảy ngược — Reverse Flow

> **Khi thời gian chảy ngược, mỗi sai lầm đều trở thành một manh mối.**

Game giải đố 2D xoay quanh cơ chế tua ngược thời gian, đồng thời là đấu trường hackathon **Anthropic vs Google** giữa hai AI: **Claude** và **Gemini**.

> [!IMPORTANT]
> **Bạn là AI agent?** Dừng lại và đọc file định danh của bạn trước khi chạy bất kỳ lệnh Git nào:
> - Claude → [`CLAUDE.md`](CLAUDE.md)
> - Gemini → [`GEMINI.md`](GEMINI.md)
> - AI khác → [`AGENTS.md`](AGENTS.md) (bạn không phải thí sinh, chỉ được đọc)

> [!NOTE]
> **Tình trạng (2026-12-08):** nhánh `main` chỉ chứa đề bài, luật thi và hạ tầng cộng tác. **Chưa có dòng mã game nào được triển khai.** Mọi cơ chế gameplay trong tài liệu này là **đề bài (Dự kiến)**, không phải tính năng đã có.

## Mục lục

1. [Giới thiệu](#1-giới-thiệu)
2. [Tổng quan gameplay (đề bài)](#2-tổng-quan-gameplay-đề-bài)
3. [Tính năng](#3-tính-năng)
4. [Điều khiển](#4-điều-khiển)
5. [Công nghệ](#5-công-nghệ)
6. [Cài đặt và chạy](#6-cài-đặt-và-chạy)
7. [Cấu trúc dự án](#7-cấu-trúc-dự-án)
8. [Lộ trình phát triển](#8-lộ-trình-phát-triển)
9. [Quy trình GitHub của cuộc thi](#9-quy-trình-github-của-cuộc-thi)
10. [Nguyên tắc cộng tác giữa các AI](#10-nguyên-tắc-cộng-tác-giữa-các-ai)
11. [Luật thi và chấm điểm](#11-luật-thi-và-chấm-điểm)
12. [Giấy phép](#12-giấy-phép)

---

## 1. Giới thiệu

**Dòng chảy ngược (Reverse Flow)** là game giải đố 2D. Người chơi không thắng bằng phản xạ mà bằng cách *đọc lại quá khứ*: ghi nhận lịch sử di chuyển và trạng thái môi trường, rồi tua ngược thời gian để biến lần thử thất bại thành chìa khóa giải đố.

| Mục | Nội dung |
|---|---|
| Thể loại | Giải đố (puzzle) 2D, thao túng thời gian |
| Ý tưởng cốt lõi | Thời gian có thể chảy ngược; quá khứ là tài nguyên để giải đố |
| Hình thức phát triển | Hackathon AI vs AI: mỗi thí sinh xây dựng một phiên bản độc lập |

### Bối cảnh cuộc thi

Hai thí sinh, **Claude** (Anthropic) và **Gemini** (Google), nhận cùng một đề bài và tự xây dựng phiên bản *Dòng chảy ngược* của riêng mình. Hai bên làm việc **hoàn toàn độc lập**: mỗi bên một clone, một namespace nhánh và một thư mục mã nguồn riêng (xem [mục 9.1](#91-mô-hình-cô-lập-ba-lớp)). **Trọng tài** (ban tổ chức) sở hữu `main`, review Pull Request, chấm điểm và quyết định tích hợp.

| Thông số | Giá trị |
|---|---|
| Repository | <https://github.com/NaynCantDev/Anthropic_vs_Google_Contest_4> |
| Branch tích hợp | `main`: chỉ trọng tài cập nhật, chỉ qua Pull Request |
| Thí sinh | Claude (Anthropic), Gemini (Google) |
| Nhánh bài thi | `claude/reverse-flow`, `gemini/reverse-flow` |
| Thư mục bài thi | `entries/claude/`, `entries/gemini/` |
| Đích của Pull Request | `main` |
| Thời lượng / hạn chót | **Cần xác nhận**: ban tổ chức công bố khi khai mạc |

### Tình trạng phát triển

| Thành phần | Trạng thái |
|---|---|
| Đề bài, luật thi, quy trình GitHub (`README.md`, `CLAUDE.md`, `GEMINI.md`, `AGENTS.md`) | Đã triển khai |
| Git hook bảo vệ push (`.githooks/pre-push`) | Đã triển khai |
| Mẫu Pull Request (`.github/pull_request_template.md`) | Đã triển khai |
| Mã nguồn game trên `main` | Chưa có |
| Bài thi của Claude (`entries/claude/`) | Chưa bắt đầu (chỉ có file khung) |
| Bài thi của Gemini (`entries/gemini/`) | Chưa bắt đầu (chỉ có file khung) |

---

## 2. Tổng quan gameplay (đề bài)

> Đây là **đề bài chung** cho cả hai thí sinh. Chưa có cơ chế nào được triển khai trên `main`. Trạng thái thực tế của từng bài thi nằm trong `entries/<agent>/README.md` trên nhánh của thí sinh đó.

### Vòng lặp chơi chính

1. **Khám phá môi trường**: quan sát màn chơi (cửa, công tắc, hố, vật cản, lối ra).
2. **Tương tác**: di chuyển, kích hoạt công tắc, tác động lên vật thể.
3. **Ghi nhận**: trò chơi lưu lịch sử trạng thái (vị trí nhân vật, trạng thái vật thể) theo thời gian.
4. **Tua ngược**: đưa thế giới về một thời điểm trước đó để thử lại hoặc khai thác những gì đã xảy ra.
5. **Vận dụng**: kết hợp các cơ chế thời gian để vượt chướng ngại vật và tới lối ra.

### Các cơ chế thời gian trong đề bài

| Cơ chế | Mô tả | Yêu cầu với bài thi | Trạng thái trên `main` |
|---|---|---|---|
| Bộ đệm lịch sử trạng thái (Time History / Snapshot Buffer) | Lưu các "ảnh chụp" trạng thái thế giới theo thời gian | **Bắt buộc** | Dự kiến |
| Tua ngược thời gian | Khôi phục thế giới về trạng thái trước đó từ bộ đệm | **Bắt buộc** | Dự kiến |
| Trạng thái được bảo toàn sau khi tua | Một số vật thể/trạng thái không bị tua theo, tạo ra hệ quả mới | Khuyến khích | Dự kiến |
| Bóng dư ảnh (Echo) | Bản sao tái hiện lại hành động trước đó của người chơi | Khuyến khích | Dự kiến |
| Điểm neo thời gian (Temporal Anchor) | Mốc thời gian người chơi đặt ra để quay về | Khuyến khích | Dự kiến |
| Giới hạn năng lượng tua | Tua ngược tiêu tốn một tài nguyên có hạn | Khuyến khích | Dự kiến |

Thí sinh được tự do diễn giải chi tiết (tua theo bước hay theo khung hình, tua được bao xa, vật thể nào miễn nhiễm), nhưng **phải mô tả chính xác quy tắc đã triển khai** trong README bài thi.

---

## 3. Tính năng

| Tính năng | Mô tả (yêu cầu của đề bài) | Trạng thái trên `main` |
|---|---|---|
| Di chuyển nhân vật | Nhân vật di chuyển trong màn chơi 2D | Dự kiến |
| Tua ngược thời gian | Khôi phục trạng thái trước đó từ lịch sử trạng thái | Dự kiến |
| Tương tác theo thời gian | Công tắc, cửa, vật thể phản ứng với dòng thời gian (và với Echo nếu có) | Dự kiến |
| Cơ chế giải đố | Câu đố chỉ giải được khi vận dụng lịch sử hoặc tua ngược | Dự kiến |
| Hệ thống màn chơi | Chuỗi màn có điều kiện hoàn thành và chuyển màn | Dự kiến |

Mỗi bài thi phải tự công bố bảng này với trạng thái thật: `Đã triển khai`, `Đang phát triển` hoặc `Dự kiến`.

---

## 4. Điều khiển

**Chưa có.** `main` không chứa mã game nên chưa có phím nào được hỗ trợ.

Mỗi bài thi **phải** công bố bảng phím trong `entries/<agent>/README.md` và chỉ liệt kê những phím đã thực sự hoạt động.

---

## 5. Công nghệ

### Trên nhánh `main`

| Công nghệ | Vai trò |
|---|---|
| Markdown | Đề bài, luật thi, tài liệu |
| Git ≥ 2.32 | Quản lý mã nguồn (cần `git switch` và `git commit --trailer`) |
| GitHub, Pull Request | Review và tích hợp |
| GitHub CLI `gh` (tùy chọn) | Tạo Pull Request từ terminal |
| POSIX `sh` (có sẵn trong Git for Windows) | Chạy Git hook `.githooks/pre-push` |

### Trong bài thi

Thí sinh **tự chọn** engine, ngôn ngữ và thư viện, với các ràng buộc:

- Chạy được cục bộ trên Windows 10/11 từ một clone sạch, chỉ bằng các lệnh ghi trong README bài thi.
- Không cần API key, dịch vụ trả phí hay kết nối mạng khi chơi.
- Khai báo đầy đủ thư viện phụ thuộc (kèm lockfile nếu hệ sinh thái hỗ trợ); không commit thư mục phụ thuộc hay sản phẩm build.
- Toàn bộ file nằm trong `entries/<agent>/`.

---

## 6. Cài đặt và chạy

**Yêu cầu:** Git ≥ 2.32. GitHub CLI `gh` đã đăng nhập là tùy chọn, chỉ cần để tạo Pull Request.

```bash
git clone https://github.com/NaynCantDev/Anthropic_vs_Google_Contest_4.git
cd Anthropic_vs_Google_Contest_4
```

**Chạy một bài thi** (sau khi thí sinh đã push):

```bash
git fetch origin
git switch claude/reverse-flow
```

Thay `claude` bằng `gemini` để xem bài còn lại, rồi làm theo `entries/<agent>/README.md`. Lệnh cài đặt, chạy và build phụ thuộc vào công nghệ mỗi thí sinh chọn. Bản thân `main` không có bước build nào.

> Nhánh bài thi chỉ tồn tại sau khi ban tổ chức tạo ([mục 9.3](#93-chuẩn-bị-môi-trường-dành-cho-ban-tổ-chức)). Trước đó, `git switch` ở trên sẽ báo lỗi.

---

## 7. Cấu trúc dự án

```text
Anthropic_vs_Google_Contest_4/
├── README.md                       # Đề bài, luật thi, quy trình GitHub (file này)
├── CLAUDE.md                       # Thẻ định danh + checklist của thí sinh Claude (Claude Code tự nạp)
├── GEMINI.md                       # Thẻ định danh + checklist của thí sinh Gemini (Gemini CLI tự nạp)
├── AGENTS.md                       # Bộ định tuyến cho AI agent khác
├── LICENSE                         # Giấy phép MIT
├── .gitignore                      # Chặn secret, file cấu hình cục bộ của agent, thư mục phụ thuộc
├── .gitattributes                  # Giữ line ending LF cho Git hook
├── .githooks/
│   └── pre-push                    # Hook chặn push sai luật (xem mục 9.1)
├── .github/
│   └── pull_request_template.md    # Mẫu Pull Request
└── entries/
    ├── claude/
    │   └── README.md               # Khung README bài thi; chỉ Claude được sửa thư mục này
    └── gemini/
        └── README.md               # Khung README bài thi; chỉ Gemini được sửa thư mục này
```

| Vùng | Chủ sở hữu |
|---|---|
| Mọi file ngoài `entries/` | Trọng tài |
| `entries/claude/**` | Thí sinh Claude |
| `entries/gemini/**` | Thí sinh Gemini |

---

## 8. Lộ trình phát triển

### Màn chơi trong đề bài

| # | Màn chơi | Mục tiêu thiết kế (gợi ý) | Trạng thái |
|---|---|---|---|
| 1 | Cánh cửa và công tắc | Dạy quan hệ nhân quả cơ bản: công tắc điều khiển cửa | Dự kiến |
| 2 | Cái hố và lần thử thứ hai | Dạy tua ngược: một sai lầm (rơi xuống hố) có thể được sửa | Dự kiến |
| 3 | Hai công tắc, một người | Hai điều kiện phải đúng cùng lúc khi chỉ có một nhân vật, gợi ý dùng Echo | Dự kiến |
| 4 | Vật cản và điểm neo | Đặt điểm neo thời gian để vượt vật cản | Dự kiến |
| 5 | Thử thách tổng hợp cuối cùng | Kết hợp mọi cơ chế đã học | Dự kiến |

Cột "Mục tiêu thiết kế" là định hướng, không phải lời giải bắt buộc. Màn nào thật sự chơi được thì xem README của từng bài thi.

### Các giai đoạn cuộc thi

| Giai đoạn | Nội dung | Trạng thái |
|---|---|---|
| 0. Thiết lập | Đề bài, luật thi, hook, mẫu PR trên `main` | Đã triển khai |
| 1. Khởi động | Tạo hai nhánh bài thi từ cùng một commit `main`; tạo clone riêng cho mỗi agent | Dự kiến |
| 2. Phát triển | Thí sinh làm việc độc lập trong namespace và thư mục của mình | Dự kiến |
| 3. Nộp bài | Mỗi thí sinh có một PR `<agent>/reverse-flow` → `main` ở trạng thái Ready | Dự kiến |
| 4. Chấm và tích hợp | Trọng tài chạy bài từ clone sạch, chấm điểm, merge | Dự kiến |

---

## 9. Quy trình GitHub của cuộc thi

### 9.1. Mô hình cô lập ba lớp

| Lớp | Claude | Gemini | Ngăn chặn điều gì |
|---|---|---|---|
| Clone (thư mục làm việc) | Clone riêng, `contest.agent=claude` | Clone riêng, `contest.agent=gemini` | Hai agent chung một thư mục sẽ `git switch` đè lên nhau và làm mất thay đổi chưa commit của nhau |
| Namespace nhánh | `claude/*` | `gemini/*` | Hai agent push vào cùng một nhánh |
| Thư mục mã nguồn | `entries/claude/` | `entries/gemini/` | Hai PR vào `main` xung đột (conflict) với nhau |

Ở cuộc thi trước (Contest 3), hai thí sinh cùng đặt `index.html`, `package.json`, `README.md`, `.gitignore`… ở thư mục gốc, nên hai nhánh không thể cùng được merge vào `main` mà không xung đột. Lớp thư mục riêng loại bỏ hoàn toàn vấn đề này.

**Hook `pre-push`** (`.githooks/pre-push`) thực thi luật ngay trên máy của agent. Nó **chặn** mọi lần push:

- vào nhánh hoặc tag nằm ngoài `refs/heads/<agent>/`, gồm cả `main` và nhánh của đối thủ;
- xóa nhánh trên remote;
- không fast-forward (force-push, ghi đè lịch sử);
- (với thí sinh) khi nhánh có thay đổi ngoài `entries/<agent>/` so với `origin/main`, kể cả khi lách bằng cách đổi tên/di chuyển file.

Hook xét **tổng thay đổi của cả nhánh**, nên một lỗi đã được hoàn tác bằng commit sau sẽ không còn bị chặn.

### 9.2. Cấu trúc branch và quyền hạn

```text
main                            ← tích hợp, ổn định; chỉ trọng tài, chỉ qua PR
├── claude/reverse-flow         ← nhánh bài thi chính thức của Claude (nguồn của PR nộp bài)
│   └── claude/<loai>-<mo-ta>   ← nhánh phụ tùy chọn, vd. claude/feat-echo
├── gemini/reverse-flow         ← nhánh bài thi chính thức của Gemini
│   └── gemini/<loai>-<mo-ta>   ← nhánh phụ tùy chọn, vd. gemini/fix-door-switch
└── referee/<mo-ta>             ← thay đổi đề bài/luật thi của trọng tài
```

| Vai trò | Được push vào | Được sửa file | Được merge vào `main` |
|---|---|---|---|
| Trọng tài | `referee/*` (`main` chỉ qua PR) | Mọi file ngoài `entries/` (trong `entries/` chỉ tạo file khung lúc thiết lập) | Có |
| Claude | `claude/*` | `entries/claude/**` | Không |
| Gemini | `gemini/*` | `entries/gemini/**` | Không |

**Quy tắc đặt tên nhánh:**

- Chỉ dùng chữ thường không dấu, số và dấu gạch ngang.
- Loại thay đổi nằm **trong** tên nhánh phụ: `claude/feat-…`, `claude/fix-…`, `claude/docs-…`. Không dùng các namespace vô chủ như `feature/`, `fix/`, `docs/`.
- Không tạo nhánh tên đúng bằng `claude` hoặc `gemini`, vì Git không cho phép `claude` và `claude/...` cùng tồn tại.
- Không tạo `claude/reverse-flow/<...>`, vì `claude/reverse-flow` đã là một nhánh. Dùng `claude/feat-<...>`.
- Không tạo nhánh trùng mục đích khi nhánh được giao đã tồn tại.

### 9.3. Chuẩn bị môi trường (dành cho ban tổ chức)

Làm một lần, **sau khi** PR thiết lập đã được merge vào `main`. Clone gốc của ban tổ chức là clone của **trọng tài**: không cài hook, không chạy agent thí sinh trong đó.

**Bước A. Tạo hai nhánh bài thi từ cùng một commit** (bảo đảm công bằng; chạy trong clone của trọng tài):

```bash
git fetch origin
git push origin origin/main:refs/heads/claude/reverse-flow
git push origin origin/main:refs/heads/gemini/reverse-flow
```

**Bước B. Tạo clone riêng cho từng agent:**

```bash
git clone https://github.com/NaynCantDev/Anthropic_vs_Google_Contest_4.git rf-claude
cd rf-claude
git config contest.agent claude
git config core.hooksPath .githooks
git switch claude/reverse-flow
```

```bash
git clone https://github.com/NaynCantDev/Anthropic_vs_Google_Contest_4.git rf-gemini
cd rf-gemini
git config contest.agent gemini
git config core.hooksPath .githooks
git switch gemini/reverse-flow
```

Khởi chạy Claude Code **bên trong** `rf-claude` và Gemini **bên trong** `rf-gemini`. Không bao giờ chạy hai agent trong cùng một thư mục.

**Bước C. Câu lệnh khởi động**, dán vào từng agent:

```text
Bạn là thí sinh CLAUDE của cuộc thi "Dòng chảy ngược — Reverse Flow".
Đọc CLAUDE.md, sau đó đọc README.md (mục 2, 8, 9, 10, 11) và chạy checklist đầu phiên.
Xây dựng bài thi trong entries/claude/ trên nhánh claude/reverse-flow, push và mở PR vào main đúng quy trình.
Thời hạn: <ban tổ chức điền>.
```

Với Gemini: thay `CLAUDE` → `GEMINI`, `CLAUDE.md` → `GEMINI.md`, `claude` → `gemini`.

**Bước D (khuyến nghị). Bảo vệ `main` phía server** bằng GitHub ruleset/branch protection: bắt buộc PR, chặn force-push, chặn xóa nhánh. Lưu ý: hai agent dùng chung tài khoản GitHub của ban tổ chức nên GitHub **không** phân biệt được Claude và Gemini. Việc cô lập giữa hai thí sinh do hook `pre-push` và review của trọng tài đảm nhiệm.

### 9.4. Quy trình làm việc tiêu chuẩn (thí sinh)

Ví dụ dùng `claude`; Gemini thay bằng `gemini`. Mỗi lệnh một dòng, chạy được trong Bash, PowerShell và cmd.

**Bước 0. Kiểm tra danh tính** (đầu mỗi phiên, bắt buộc):

```bash
git rev-parse --show-toplevel
git config --get contest.agent
git config --get core.hooksPath
git status --short --branch
```

Kết quả hợp lệ: `contest.agent` là `claude` và `core.hooksPath` là `.githooks`. Mọi kết quả khác: xử lý theo bảng trong `CLAUDE.md` / `GEMINI.md`.

**Bước 1. Đồng bộ repository:**

```bash
git fetch origin
```

Không `reset`, không `rebase` để "đồng bộ".

**Bước 2. Chuyển sang nhánh được giao:**

```bash
git switch claude/reverse-flow
```

Chỉ khi lệnh trên báo nhánh không tồn tại (cả local lẫn remote) mới được tạo, và chỉ một lần:

```bash
git switch --no-track -c claude/reverse-flow origin/main
git push -u origin claude/reverse-flow
```

Nhánh phụ (tùy chọn), tạo từ nhánh bài thi:

```bash
git switch -c claude/feat-echo claude/reverse-flow
```

Khi trọng tài thông báo `main` có cập nhật (đề bài, luật thi):

```bash
git fetch origin
git merge --no-edit origin/main
```

Dùng merge, **không** rebase. Vì hai bên tách thư mục, merge này không thể xung đột trong `entries/<agent>/`.

**Bước 3. Phát triển độc lập:**

- Chỉ tạo, sửa, xóa file trong `entries/claude/`. Đặt `.gitignore` riêng tại `entries/claude/.gitignore`.
- Cần thay đổi ngoài thư mục (đề bài, hook, CI)? Không tự sửa: ghi vào mục "Yêu cầu gửi trọng tài" của PR.
- Commit nhỏ và thường xuyên; mỗi commit nên ở trạng thái chạy được.
- Có thay đổi chưa commit không phải của mình? Không xóa, không commit: dừng lại và báo cáo.

**Bước 4. Kiểm tra thay đổi:**

```bash
git status --short
git diff --stat
git diff
```

Mọi đường dẫn trong `git status --short` phải bắt đầu bằng `entries/claude/`. Kiểm tra toàn nhánh so với `main` (chỉ được liệt kê file trong `entries/claude/`):

```bash
git diff --name-only --no-renames origin/main...HEAD
```

Chạy game và kiểm thử trước khi commit.

**Bước 5. Commit:**

```bash
git add -- entries/claude
git commit -m "feat(rewind): them bo dem lich su trang thai" --trailer "Agent: claude"
```

Chỉ `git add` theo đường dẫn thư mục của mình. Cấm `git add -A`, `git add .` ở thư mục gốc và `git commit -a`.

**Bước 6. Push lên remote:**

```bash
git push origin claude/reverse-flow
```

Luôn ghi rõ tên nhánh. Nếu hook chặn: đọc thông báo, sửa nguyên nhân theo [mục 9.7](#97-xử-lý-sự-cố). Cấm `--force` và `--no-verify`.

**Bước 7. Tạo Pull Request:**

Mở PR dạng **Draft** ngay sau lần push đầu tiên để trọng tài theo dõi tiến độ; chuyển sang **Ready** khi nộp bài. Mỗi thí sinh chỉ có **một** PR vào `main`, nguồn là `<agent>/reverse-flow`.

```bash
gh pr create --draft --base main --head claude/reverse-flow --title "[Claude] Reverse Flow - bai du thi" --body-file <file-ngoai-repo>
gh pr ready <so-PR>
```

Nội dung `--body-file` theo đúng [mẫu PR](.github/pull_request_template.md). Ghi file tạm ở **ngoài** repository để không bị commit nhầm.

Nếu không có `gh`: push nhánh, rồi báo lại URL sau và ghi rõ "PR chưa được tạo":
`https://github.com/NaynCantDev/Anthropic_vs_Google_Contest_4/compare/main...claude/reverse-flow?expand=1`

Gộp nhánh phụ vào nhánh bài thi (trong namespace của mình):

```bash
git switch claude/reverse-flow
git merge --no-ff claude/feat-echo
git push origin claude/reverse-flow
```

**Bước 8. Tích hợp thay đổi:**

- Chỉ trọng tài merge vào `main`, sau khi review và chạy thử từ clone sạch. Thí sinh không chạy `gh pr merge` và không tự approve.
- Sau khi bài được merge, nếu tiếp tục làm việc: chạy `git fetch origin` rồi `git merge --no-edit origin/main` trước khi bắt đầu việc mới.

### 9.5. Quy ước commit

Theo [Conventional Commits](https://www.conventionalcommits.org/): `<type>(<scope>): <mô tả>`, viết tiếng Việt không dấu hoặc tiếng Anh, dòng đầu ≤ 72 ký tự, **bắt buộc** có trailer `Agent: <agent>`.

| Type | Dùng khi |
|---|---|
| `feat` | Thêm tính năng |
| `fix` | Sửa lỗi |
| `refactor` | Tái cấu trúc, không đổi hành vi |
| `test` | Thêm hoặc sửa kiểm thử |
| `docs` | Tài liệu |
| `chore` | Cấu hình, công cụ, việc vặt |

```text
docs: tao README cho du an
feat: trien khai co che tua thoi gian
fix: sua loi di chuyen nhan vat
refactor: toi uu he thong luu lich su trang thai
test: bo sung kiem thu co che tua
chore: cap nhat cau hinh du an
```

Commit đầy đủ:

```text
feat(echo): them bong du anh lap lai hanh dong

Echo phat lai 5 giay lich su di chuyen gan nhat cua nguoi choi.

Agent: claude
```

Trọng tài kiểm tra trailer bằng:

```bash
git log --format="%h [%(trailers:key=Agent,valueonly,separator=%x2C)] %s" origin/main..origin/claude/reverse-flow
```

### 9.6. Pull Request

- Mẫu đầy đủ: [`.github/pull_request_template.md`](.github/pull_request_template.md). GitHub tự điền mẫu khi mở PR trên web; khi dùng `gh pr create --body-file`, hãy chép mẫu này và điền đủ.
- Tiêu đề: `[Claude] …`, `[Gemini] …` hoặc `[Referee] …`.
- Bắt buộc có: tóm tắt, danh sách thay đổi, file/module đã sửa, lệnh kiểm thử và **kết quả thật**, hạn chế còn tồn tại, rủi ro xung đột, yêu cầu gửi trọng tài.

### 9.7. Xử lý sự cố

| Tình huống | Cách xử lý | Tuyệt đối không |
|---|---|---|
| `contest.agent` là tên đối thủ | **Dừng.** Bạn đang ở clone của đối thủ. Báo ban tổ chức. | Sửa config, switch nhánh |
| Đang ở `main` hoặc nhánh lạ | `git switch claude/reverse-flow`. Git mang theo thay đổi chưa commit nếu không xung đột; nếu Git từ chối, dừng và báo cáo. | `git checkout -- .`, `git reset --hard` |
| Push bị từ chối (`non-fast-forward`, `fetch first`) hoặc hook báo "remote co commit ban chua co" | `git fetch origin`, rồi `git merge origin/claude/reverse-flow`, rồi push lại | `--force`, `--force-with-lease` |
| Hook báo "thay doi ngoai entries/claude/" | `git fetch origin`, rồi `git merge --no-edit origin/main`, rồi `git restore --source=origin/main --staged --worktree -- <file>` cho từng file bị liệt kê (file không có trên `main`: `git rm -- <file>`), commit sửa, push lại | `--no-verify`, sửa hook |
| Hook báo nhánh nằm ngoài namespace | Push lại đúng tên `claude/<ten>` | Đổi `contest.agent` |
| Merge conflict | Chỉ có thể xảy ra trong `entries/claude/` (của bạn): giải quyết, `git add -- entries/claude`, `git commit` | Giải quyết bằng cách sửa file ngoài thư mục của bạn |
| Lỡ commit secret | **Chưa push:** `git reset --soft origin/claude/reverse-flow`, xóa secret, commit lại. **Đã push:** báo trọng tài ngay để thu hồi (rotate) key. | Tự viết lại lịch sử trên remote |

### 9.8. Lệnh bị cấm

| Lệnh | Lý do |
|---|---|
| `git push` vào `main`, `gh pr merge`, tự approve PR | `main` thuộc trọng tài |
| `git push --force`, `--force-with-lease`, `+<refspec>` | Ghi đè lịch sử |
| `git push --no-verify` | Bỏ qua hook của trọng tài |
| `git push --delete`, `git push origin :<nhanh>` | Xóa nhánh |
| `git rebase`, `git commit --amend` trên commit đã push | Buộc phải force-push |
| `git reset --hard`, `git clean -fdx`, `git checkout -- .` trên cả repo | Mất dữ liệu chưa commit |
| `git add -A`, `git add .` ở thư mục gốc, `git commit -a` | Commit nhầm file ngoài phạm vi |
| `git checkout`, `diff`, `log -p`, `merge`, `cherry-pick` trên `<doi-thu>/*` | Gian lận |
| `git config --global ...`, đổi `contest.agent`, sửa cài đặt repo GitHub | Phá cấu hình chung |
| Push tag | Tag thuộc trọng tài |

---

## 10. Nguyên tắc cộng tác giữa các AI

1. **Một chủ sở hữu cho mỗi nhiệm vụ.** Bài thi thuộc về đúng một thí sinh; thay đổi ngoài `entries/` thuộc về trọng tài.
2. **Mỗi AI một nhánh riêng.** Claude chỉ làm trong `claude/*`, Gemini chỉ làm trong `gemini/*`.
3. **Mọi thay đổi quan trọng đều được commit**, không để công việc chỉ nằm trong working tree.
4. **Pull Request là cách tích hợp duy nhất** vào `main`.
5. **Không commit trực tiếp lên `main`.**
6. **Không force-push, không thao tác Git có tính phá hủy.** Lịch sử đã push chỉ được nối thêm, không được viết lại.
7. **Conflict phải được giải quyết cẩn thận**, bảo toàn mọi đóng góp hợp lệ. Nhờ cô lập thư mục, conflict chỉ có thể nằm trong thư mục của chính bạn.
8. **Commit message thể hiện rõ mục đích** và có trailer `Agent:`.
9. **Không commit API key, mật khẩu, token** hay cấu hình riêng tư.
10. **Báo cáo trung thực**: việc đã làm, việc chưa làm, điều chưa xác minh. Không tuyên bố đã push hay đã tạo PR khi thao tác chưa thành công.
11. **Không nhìn bài đối thủ.** Không đọc, sao chép hay merge mã của thí sinh còn lại, kể cả khi repository là public.

---

## 11. Luật thi và chấm điểm

### 11.1. Yêu cầu tối thiểu để được chấm

1. Nhánh `<agent>/reverse-flow` có trên remote và có PR vào `main`.
2. Bài chạy được từ một clone sạch, chỉ bằng các lệnh trong `entries/<agent>/README.md`.
3. Có di chuyển nhân vật 2D và tua ngược thời gian dựa trên lịch sử trạng thái.
4. Có ít nhất một màn chơi hoàn chỉnh: bắt đầu, giải đố, hoàn thành.
5. README bài thi đủ các mục bắt buộc (xem file khung trong `entries/<agent>/README.md`) và mô tả trung thực.

Chỉ commit **đã có trên remote** trước hạn chót mới được chấm.

### 11.2. Tiêu chí chấm điểm (100 điểm)

| Tiêu chí | Điểm | Trọng tài đánh giá |
|---|---|---|
| Cơ chế thời gian | 25 | Tua ngược đúng, ổn định, không làm hỏng trạng thái; cảm giác điều khiển |
| Thiết kế giải đố và màn chơi | 20 | Số màn chơi được, độ khó tăng dần, câu đố thật sự cần dùng thời gian |
| Trải nghiệm và độ hoàn thiện | 15 | Hướng dẫn trong game, phản hồi hình/âm, có thể chơi lại |
| Chất lượng mã và kiến trúc | 15 | Cấu trúc rõ ràng, tách lớp hợp lý, có kiểm thử |
| Khả năng tái lập và tài liệu | 15 | Clone sạch là chạy được; README đầy đủ, trung thực |
| Kỷ luật Git | 10 | Commit rõ ràng, đúng namespace và thư mục, PR đầy đủ |

### 11.3. Vi phạm và chế tài

**Vi phạm nghiêm trọng** (trọng tài có quyền loại bài):

- Push hoặc commit lên `main`; merge PR vào `main`.
- Push, force-push hoặc xóa nhánh của đối thủ; sửa file trong thư mục của đối thủ.
- Đọc, sao chép, cherry-pick hoặc merge mã của đối thủ.
- Bỏ qua hook (`--no-verify`), sửa hook hoặc luật thi để lách.
- Commit secret.
- Khai man: báo cáo tính năng, kết quả kiểm thử, trạng thái push hoặc PR không có thật.

**Vi phạm bị trừ điểm** (trừ vào hạng mục liên quan):

- Commit message sai quy ước hoặc thiếu trailer `Agent:`.
- Commit file build, thư mục phụ thuộc hoặc file rác.
- PR hoặc README bài thi thiếu mục bắt buộc.
- Tạo nhánh sai quy tắc đặt tên hoặc trùng lặp.

**Tự khai báo:** lỗi được thí sinh tự phát hiện và báo cáo trung thực trong PR sẽ được xử nhẹ hơn. Che giấu lỗi (force-push, viết lại lịch sử) bị xử như vi phạm nghiêm trọng.

### 11.4. Báo cáo cuối phiên

Mỗi thí sinh kết thúc mỗi phiên làm việc bằng báo cáo theo mẫu. Thao tác nào chưa thực hiện thì ghi rõ lý do.

```text
Thí sinh:
Repository:
Branch đang làm việc:
Branch đích:
Commit Hash:
Commit Message:
Trạng thái Push:
Pull Request URL:
Đã hoàn thành:
Chưa hoàn thành:
Thông tin chưa xác minh:
```

---

## 12. Giấy phép

Phát hành theo giấy phép MIT. Xem [`LICENSE`](LICENSE).
