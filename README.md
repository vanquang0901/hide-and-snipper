# Eternal Rift (dungeon-go)

Action RPG / Roguelite vượt dungeon 15 wave. Thiết kế game nằm ở [ETERNAL_RIFT_GDD/ETERNAL_RIFT_GDD_Master.md](ETERNAL_RIFT_GDD/ETERNAL_RIFT_GDD_Master.md).

Next.js 16.5 (App Router, `src/`), pnpm, Supabase, deploy trên Vercel. Repo hiện mới là bộ khung: đăng nhập, phân quyền trang, API mẫu và SEO. Chưa có mã game.

## Chạy local

Cần Node 26 và pnpm 12.

```bash
pnpm install
# Mở .env.local rồi điền URL và publishable key của Supabase (mẫu ở .env.example)
pnpm dev
```

Khi chưa điền key, mọi trang đều báo lỗi thiếu `NEXT_PUBLIC_SUPABASE_URL`, vì `proxy.ts` cần Supabase để đọc session.

App chưa có trang đăng ký. Tạo user trong Supabase Dashboard > Authentication > Users.

| Lệnh | Tác dụng |
| --- | --- |
| `pnpm lint` / `pnpm typecheck` / `pnpm test` / `pnpm build` | Kiểm tra trước khi push |
| `pnpm db:start` / `pnpm db:stop` | Bật/tắt Supabase local (cần Docker) |
| `pnpm supabase migration new <tên>` | Tạo migration trong `supabase/migrations` |
| `pnpm db:types` | Sinh lại `database.types.ts` từ database local |

Test viết bằng Vitest, đặt cạnh file nguồn với tên `*.test.ts`.

## Cấu trúc

```
src/
  proxy.ts              Refresh session, chuyển hướng public/private
  config/routes.ts      Danh sách trang public và nhánh private
  config/site.ts        Tên, mô tả, domain dùng cho SEO
  app/(public)/         Trang chủ, /login
  app/(private)/        Trang cần đăng nhập
  app/apis/             API, prefix /apis
  lib/api/              publicRoute, privateRoute, ok, ApiError
  lib/auth/             requireUser, signIn, signOut
  lib/supabase/         Supabase client cho browser, server, proxy
supabase/               Cấu hình Supabase local, migration đặt trong supabase/migrations
```

Mã game sẽ đặt trong `src/features/<tên>/`.

### Thêm trang

- **Private**: đặt trong `app/(private)/` và gọi `await requireUser()` trong component bọc bởi `<Suspense>`. Nếu là nhánh mới (ví dụ `/inventory`), thêm vào `PRIVATE_PREFIXES` để robots.txt chặn crawler.
- **Public**: đặt trong `app/(public)/` và thêm đường dẫn vào `PUBLIC_PAGES`. Trang sẽ tự có trong sitemap.xml. Nếu quên bước này, trang bị coi là private.
- **Server Action** private phải tự gọi `requireUser()`, vì `proxy.ts` không chặn POST.

### Thêm API

```ts
// src/app/apis/runs/[id]/route.ts  ->  GET /apis/runs/:id
import { privateRoute } from "@/lib/api/handler";
import { ApiError, ok } from "@/lib/api/response";

export const GET = privateRoute<RouteContext<"/apis/runs/[id]">>(
  async (_request, { params, supabase }) => {
    const { id } = await params;
    const { data, error } = await supabase
      .from("runs").select().eq("id", id).maybeSingle();
    if (error) throw error;
    if (!data) throw new ApiError(404, "not_found", "Không tìm thấy lượt chơi.");
    return ok(data);
  },
);
```

Thành công trả `{ data }`, lỗi trả `{ error: { code, message } }`. API có sẵn: `GET /apis/health` (public) và `GET /apis/me` (private).

Publishable key là key công khai, nên mọi bảng phải bật Row Level Security.

## Agent skills

85 skill cho làm game và Supabase nằm trong `.agents/skills`, còn `.claude/skills` là symlink trỏ sang đó. Hai thư mục này không commit. `skills-lock.json` ghi lại nguồn và phiên bản từng skill, nên trên máy khác chỉ cần chạy:

```bash
npx skills install
```

## Deploy lên Vercel

1. Push repo lên GitHub rồi import vào Vercel.
2. Thêm Environment Variables:

   | Biến | Giá trị |
   | --- | --- |
   | `NEXT_PUBLIC_SUPABASE_URL` | URL của project Supabase |
   | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Publishable key |
   | `SITE_URL` | Domain chính thức. Bỏ trống thì dùng domain production của Vercel |
   | `ENABLE_EXPERIMENTAL_COREPACK` | `1`, để Vercel dùng đúng pnpm 12 trong `packageManager` |

3. Deploy, rồi mở `/apis/health` để kiểm tra kết nối Supabase.

Biến `NEXT_PUBLIC_*` được gắn vào lúc build, nên đổi giá trị thì phải redeploy.
