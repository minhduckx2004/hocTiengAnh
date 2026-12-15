# MDUC04 — sổ từ vựng tiếng Anh & tiếng Trung

Dán bảng từ vựng → AI (Claude Haiku) điền loại từ, phiên âm UK/US, nghĩa Việt + định nghĩa Anh, ví dụ, họ từ,
đồng/trái nghĩa, collocation → ôn bằng flashcard (lặp lại ngắt quãng FSRS) và quiz 3 dạng. Dùng tốt trên điện thoại
(cài lên màn hình chính như app).

**Tiếng Trung:** bấm nút **EN / 中** ở góc trên để đổi sổ. Từ tiếng Trung có pinyin, âm Hán Việt, phồn thể, cấp HSK,
lượng từ, ví dụ kèm pinyin, từ liên quan và cụm từ thường gặp. Quiz "nghĩa → từ" nhận cả chữ Hán lẫn pinyin (không
cần dấu thanh). Folder và từ của hai ngôn ngữ tách riêng; chuỗi ngày học tính chung.

**Công nghệ:** Next.js 16 · React 19 · Tailwind v4 · shadcn/ui · Magic UI · motion · Supabase (Postgres + Auth) ·
Claude API (`claude-haiku-5-5`) · ts-fsrs.

---

## Chạy trên máy

Cần: Node.js 20+, Docker Desktop (đang chạy).

```bash
npm install
npx supabase start          # dựng Postgres + Auth cục bộ bằng Docker, tự chạy migration + seed
npx supabase status         # lấy "API URL" và "Publishable key"
cp .env.example .env.local  # rồi điền các giá trị bên dưới
npm run dev                 # http://localhost:3000
```

`.env.local` khi chạy local:

| Biến | Giá trị |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | `http://127.0.0.1:54321` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | "Publishable key" từ `npx supabase status` |
| `NEXT_PUBLIC_SITE_URL` | `http://localhost:3000` |
| `ANTHROPIC_API_KEY` | key Claude của bạn (để trống thì vẫn dùng được, chỉ không tra từ mới bằng AI) |
| `AI_DAILY_WORD_LIMIT` | để trống (không giới hạn) |

Seed local cho phép đăng ký bằng `test@lexi.local` và có sẵn 6 từ mẫu trong kho chung, nên nút
**"Dùng thử ví dụ" → "Phân tích"** chạy được mà không cần API key.

---

## Deploy miễn phí (Vercel + Supabase)

### Bạn cần chuẩn bị

1. **Tài khoản GitHub**: Vercel lấy code từ repo GitHub (để repo ở chế độ private cũng được).
2. **Tài khoản Supabase** (supabase.com, gói Free): làm database và đăng nhập.
3. **Tài khoản Vercel** (vercel.com, gói Hobby): đăng nhập bằng GitHub.
4. **API key Claude**: vào [Claude Console](https://console.anthropic.com) → *API Keys* → *Create Key*, rồi nạp
   credit ở *Billing*. Haiku rất rẻ ($0.10 / $0.50 cho mỗi triệu token vào/ra): 1.000 từ tốn khoảng vài chục cent.
   Từ nào đã có người tra thì lấy luôn từ kho chung, không tốn thêm.
5. **Danh sách email** được phép đăng ký (bạn và vài người bạn).

> Chỉ dán các key bí mật (`ANTHROPIC_API_KEY`, mật khẩu database) vào Vercel hoặc `.env.local`. Không gửi chúng
> qua chat và không commit lên GitHub. `.env.local` đã nằm trong `.gitignore`.

### Bước 1: Tạo database trên Supabase

1. supabase.com → **New project**. Region nên chọn **Southeast Asia (Singapore)** để nhanh nhất từ Việt Nam. Lưu lại
   mật khẩu database.
2. Mở **SQL Editor** → *New query* → dán toàn bộ nội dung file
   [supabase/migrations/20261215000000_init.sql](supabase/migrations/20261215000000_init.sql) → **Run**. Làm tiếp
   như vậy, theo thứ tự, với các file còn lại trong [supabase/migrations/](supabase/migrations/) (thêm tiếng Trung,
   mở đăng ký cho mọi người). Hoặc chạy `npx supabase db push` nếu đã `supabase link`.
3. **Authentication → Sign In / Providers → Email**: tắt **Confirm email** để đăng ký xong dùng được ngay. Email xác
   nhận mặc định của Supabase bị giới hạn vài thư mỗi giờ nên dễ kẹt. Nếu muốn giữ xác nhận email, hãy cấu hình SMTP
   riêng ở *Authentication → Emails*.
4. **Project Settings → API Keys** (hoặc nút **Connect**): chép **Project URL** và **Publishable key**.

### Bước 2: Đưa code lên GitHub

```bash
git init
git add .
git commit -m "MDUC04"
# tạo repo trống trên github.com, rồi:
git remote add origin https://github.com/<tên-bạn>/<tên-repo>.git
git push -u origin main
```

### Bước 3: Deploy trên Vercel

1. vercel.com → **Add New… → Project** → chọn repo vừa push. Framework sẽ tự nhận là Next.js.
2. Mục **Environment Variables**, thêm:

   | Biến | Giá trị |
   | --- | --- |
   | `NEXT_PUBLIC_SUPABASE_URL` | Project URL ở bước 1 |
   | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Publishable key ở bước 1 |
   | `NEXT_PUBLIC_SITE_URL` | địa chỉ Vercel, ví dụ `https://lexi-abc.vercel.app` (chưa biết thì điền tạm, deploy xong sửa lại rồi Redeploy) |
   | `ANTHROPIC_API_KEY` | key Claude |
   | `AI_DAILY_WORD_LIMIT` | không bắt buộc: số từ mỗi người được tra bằng AI mỗi ngày (bỏ trống = không giới hạn) |

3. Bấm **Deploy**.

### Bước 4: Nối Supabase với địa chỉ web

Supabase → **Authentication → URL Configuration**:

- **Site URL**: `https://lexi-abc.vercel.app` (địa chỉ thật của bạn)
- **Redirect URLs**: thêm `https://lexi-abc.vercel.app/**`

Xong. Mở web, chọn tab **Đăng ký** và dùng một email trong danh sách.

### Cài lên điện thoại

Mở web trên điện thoại:

- **iPhone (Safari):** nút Chia sẻ → *Thêm vào MH chính*.
- **Android (Chrome):** menu ⋮ → *Cài đặt ứng dụng*.

App sẽ mở toàn màn hình như ứng dụng thường.

---

## Lưu ý khi dùng gói miễn phí

- **Supabase Free tạm dừng project nếu 7 ngày không có truy cập.** Vào dashboard bấm *Restore* là chạy lại, dữ liệu
  không mất. Nếu dùng hằng ngày thì không gặp.
- Supabase Free cho 500 MB database, đủ cho hàng trăm nghìn từ.
- Vercel Hobby chỉ dành cho mục đích phi thương mại, phù hợp với việc tự học.
- **Ai cũng đăng ký được** và mặc định không giới hạn số từ tra bằng AI; mọi lượt tra tính vào API key của bạn
  (khoảng **$0,34 / 1000 từ tiếng Anh**, **$0,44 / 1000 từ tiếng Trung** với Claude Haiku 5.5; từ đã có trong kho chung
  thì miễn phí). Nên đặt giới hạn chi tiêu hằng tháng trong Claude Console (*Settings → Limits*). Muốn giới hạn lại thì
  đặt `AI_DAILY_WORD_LIMIT` trên Vercel rồi Redeploy. Xem số từ đã tra mỗi ngày trong SQL Editor:
  `select day, sum(words) from ai_usage group by day order by day desc;`
- Sao lưu: menu tài khoản (góc dưới thanh bên) → **Xuất CSV (Excel / Anki)**.

## Gỡ lỗi nhanh

| Hiện tượng | Cách xử lý |
| --- | --- |
| Đăng ký xong không vào được, bị đòi xác nhận email | Tắt **Confirm email** (bước 1.3). |
| "Phân tích với AI" báo lỗi API key / hết credit | Kiểm tra `ANTHROPIC_API_KEY` trên Vercel và credit ở Claude Console, rồi **Redeploy**. Trong lúc chờ có thể bấm "Lưu nhanh, không dùng AI". |
| Báo "đã dùng hết hạn mức … từ tra bằng AI" | Tăng hoặc xoá `AI_DAILY_WORD_LIMIT` trên Vercel rồi Redeploy. |
| Web báo lỗi kết nối database | Project Supabase đang bị tạm dừng. Vào dashboard bấm *Restore*. |
