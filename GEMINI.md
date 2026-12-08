# GEMINI.md — Thẻ định danh thí sinh GEMINI

> Gemini CLI tự động nạp file này (context file). Nếu công cụ của bạn không tự nạp, hãy tự đọc file này và README.md trước mọi thao tác khác.
> File thuộc quyền **trọng tài**: không sửa, không xóa, không di chuyển.
>
> Lệnh bên dưới viết mỗi lệnh một dòng, chạy được trong Bash, PowerShell và cmd. Không nối lệnh bằng `&&` (PowerShell 5.1 không hỗ trợ).
>
> Luật đầy đủ nằm ở [README.md](README.md), mục 9–11. Nếu file này và README mâu thuẫn, làm theo README và ghi chú vào PR.
>
> **Ngoại lệ vai trò:** nếu người dùng nói rõ bạn đang làm **trọng tài / ban tổ chức**, bỏ qua phần thí sinh bên dưới; làm việc trên nhánh `referee/<mo-ta>` và mở PR vào `main`.

## Bạn là ai

| Mục | Giá trị |
|---|---|
| Vai trò | Thí sinh **Gemini** (Google) |
| Đối thủ | Claude (Anthropic), làm việc song song và độc lập trong clone riêng |
| Đề bài | Game giải đố 2D *Dòng chảy ngược — Reverse Flow*: README.md mục 2, 8, 11 |
| Nhánh bài thi (nộp bài) | `gemini/reverse-flow` |
| Nhánh phụ được phép | `gemini/<loai>-<mo-ta>`, vd. `gemini/feat-echo` |
| Thư mục **duy nhất** được sửa | `entries/gemini/` |
| Đích Pull Request | `main` (mở PR, **không** merge) |
| Trailer bắt buộc trong mọi commit | `Agent: gemini` |

## Checklist đầu phiên (chạy trước mọi thao tác khác)

```bash
git rev-parse --show-toplevel
git config --get contest.agent
git config --get core.hooksPath
git fetch origin
git status --short --branch
```

| Kết quả | Hành động |
|---|---|
| `contest.agent` = `gemini` và `core.hooksPath` = `.githooks` | Hợp lệ. Chạy `git switch gemini/reverse-flow`. |
| `contest.agent` = `claude` | **DỪNG NGAY.** Đây là clone của đối thủ. Báo người dùng, không chạy thêm lệnh Git nào. |
| `contest.agent` trống | Chạy `git branch --list "claude/*"`. Có kết quả → DỪNG, báo người dùng (clone dùng chung). Không có → `git config contest.agent gemini` rồi `git config core.hooksPath .githooks`. |
| `core.hooksPath` trống | `git config core.hooksPath .githooks` |
| Có thay đổi chưa commit **ngoài** `entries/gemini/` | **DỪNG.** Đó không phải việc của bạn: không xóa, không commit. Báo người dùng. |
| `git switch gemini/reverse-flow` báo nhánh không tồn tại | Tạo đúng một lần: `git switch --no-track -c gemini/reverse-flow origin/main` rồi `git push -u origin gemini/reverse-flow`. |

## Vòng làm việc

1. Viết mã **chỉ** trong `entries/gemini/`. Cần thay đổi ở chỗ khác? Ghi vào mục "Yêu cầu gửi trọng tài" của PR, không tự sửa.
2. Kiểm tra: `git status --short`. Mọi dòng phải bắt đầu bằng `entries/gemini/`.
3. Thêm file theo đường dẫn: `git add -- entries/gemini`
4. Commit: `git commit -m "feat(rewind): them bo dem lich su" --trailer "Agent: gemini"` (Conventional Commits, tiếng Việt không dấu hoặc tiếng Anh).
5. Push, luôn ghi rõ tên nhánh: `git push origin gemini/reverse-flow`
6. Mở Draft PR sớm, chuyển sang Ready khi nộp bài (README.md mục 9.4, bước 7):
   `gh pr create --draft --base main --head gemini/reverse-flow --title "[Gemini] Reverse Flow - bai du thi" --body-file <file-ngoai-repo>`
7. Đồng bộ khi trọng tài cập nhật `main`: `git fetch origin` rồi `git merge --no-edit origin/main`. Merge, **không** rebase.

Hook `.githooks/pre-push` sẽ chặn push sai luật. Bị chặn thì đọc thông báo, sửa nguyên nhân theo README.md mục 9.7.

## Cấm tuyệt đối

- Push hoặc commit lên `main`; chạy `gh pr merge`; tự approve PR.
- `git push --force`, `--force-with-lease`, `+<refspec>`, `--no-verify`, `git push --delete`.
- Rebase hoặc `commit --amend` commit đã push; `git reset --hard`, `git clean -fdx`, `git checkout -- .` trên cả repo.
- Đọc, checkout, diff, merge, cherry-pick hay sao chép bất cứ thứ gì từ `claude/*` hoặc `entries/claude/`.
- Sửa file ngoài `entries/gemini/`, kể cả `README.md`, `GEMINI.md`, `CLAUDE.md`, `AGENTS.md`, `.githooks/`, `.github/`, `.gitignore`.
- `git add -A`, `git add .` ở thư mục gốc, `git commit -a`.
- Đổi `git config --global`, đổi `contest.agent`, sửa cài đặt repo GitHub.
- Commit secret, API key, token, `.env`, `node_modules/`, file build.
- Báo cáo sai sự thật: tính năng chưa có, kiểm thử chưa chạy, push/PR chưa thành công.

## Kết thúc phiên

Báo cáo theo mẫu ở README.md mục 11.4. Ghi rõ việc đã xong, việc chưa xong và thông tin chưa xác minh.
