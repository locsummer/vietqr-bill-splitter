# Chia Tiền Đi Ăn • VietQR Tự Động

Ứng dụng web chia tiền hóa đơn đi ăn nhanh tại bàn (Mobile-first, Guest Mode — không cần đăng nhập) kèm tự động tạo mã **VietQR chuẩn EMVCo NAPAS247** ngay trên trình duyệt.

## Tính năng chính (MVP)

- **Tạo hóa đơn nhanh không cần đăng nhập:** Nhập món theo thẻ dọc tối ưu cho điện thoại, bàn phím số tự động ngăn cách hàng nghìn, nút `+000` tiện lợi.
- **Chia món linh hoạt theo tỷ trọng (`share_weight`):** Hỗ trợ cả số nguyên và số thập phân (`0.5×`, `1×`, `1.5×`, `2×`).
- **Tính toán minh bạch & chính xác:**
  - Thứ tự tính chuẩn: `Tạm tính → Giảm giá → Phí dịch vụ → Thuế VAT`.
  - Phân bổ giảm giá, phí dịch vụ và VAT theo đúng **tỷ trọng tiền ăn** của từng người.
  - Hỗ trợ 2 chế độ làm tròn: **Chính xác (Largest Remainder Method)** và **Làm tròn lên bội số 1,000đ**.
- **Sinh mã VietQR động hoàn toàn ở client:** Tự điền ngân hàng, số tài khoản, số tiền và nội dung chuyển khoản tiếng Việt không dấu; hỗ trợ **Tải ảnh VietQR (`.PNG`)**.
- **Chia sẻ link ngắn (`/b/[slug]`) & Dynamic OpenGraph:** Ảnh xem trước `1200×630` tự động khi gửi qua Zalo/Messenger.
- **Chế độ Chủ xị bảo mật bằng `edit_secret`:** Lưu trong `localStorage` của trình duyệt tạo bill, đối chiếu hằng số thời gian (`timingSafeEqual`) trên server để đánh dấu đã trả và chỉnh sửa hóa đơn (`/b/[slug]/edit`) mà vẫn giữ nguyên trạng thái đã trả của thành viên cũ.

## Tech Stack

- **Framework:** Next.js 15 (App Router) + React 19 + TypeScript (Strict)
- **UI:** Tailwind CSS + `shadcn/ui` + Lucide Icons + Sonner
- **Database & ORM:** PostgreSQL (Supabase) + Drizzle ORM (`postgres` với `{ prepare: false }` cho Transaction Pooler)
- **Validation & Testing:** Zod + Vitest

## Chạy thử ở máy local

1. **Cài đặt dependencies:**
   ```bash
   npm install
   ```

2. **Tạo file `.env.local` từ mẫu `.env.example`:**
   ```bash
   cp .env.example .env.local
   ```
   Điền `DATABASE_URL` (Supabase Transaction Pooler port `6543`) và `NEXT_PUBLIC_APP_URL="http://localhost:3000"`.

3. **Đẩy schema / chạy migration lên PostgreSQL (Supabase):**
   ```bash
   npm run db:migrate
   # hoặc đồng bộ trực tiếp schema:
   npm run db:push
   ```

4. **Chạy dev server:**
   ```bash
   npm run dev
   ```

## Kiểm thử & Build

```bash
npm run typecheck   # Kiểm tra TypeScript
npm run lint        # Kiểm tra ESLint
npm test            # Chạy toàn bộ unit tests (Vitest)
npm run build       # Kiểm tra production build
```

## Hướng dẫn Deploy lên Vercel + Supabase

1. **Supabase:**
   - Tạo project trên [Supabase](https://supabase.com).
   - Vào **Project Settings → Database → Connection string → Transaction pooler (Port 6543)** và copy chuỗi kết nối (dạng `postgresql://postgres.[PROJECT-REF]:[PASSWORD]@aws-0-...pooler.supabase.com:6543/postgres`).
   - Chạy `npm run db:migrate` một lần từ máy local với `DATABASE_URL` trỏ tới Supabase để tạo 4 bảng (`bills`, `participants`, `items`, `item_assignments`) cùng các index & foreign key.
2. **Vercel:**
   - Import repository lên [Vercel](https://vercel.com).
   - Cấu hình 2 biến môi trường trong **Settings → Environment Variables**:
     - `DATABASE_URL`: chuỗi kết nối Supabase Transaction Pooler (Port `6543`).
     - `NEXT_PUBLIC_APP_URL`: domain production của ứng dụng (ví dụ `https://chiatien.vercel.app`) để OpenGraph (`og:image`) hiển thị đúng khi chia sẻ qua Zalo/Messenger.
   - Bấm **Deploy**.
