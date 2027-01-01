# Shadow Clone – The Ultimate Hide & Seek

Game trốn tìm 3D phong cách hoạt hình, chơi ngay trên trình duyệt. **Hider** là một hình nhân trắng trơn: chọn tư thế, tự tay vẽ màu cảnh vật lên mình và bày các phân thân đứng im để đánh lừa; **Seeker** đi bộ lùng sục khắp bản đồ, bật / tắt ống ngắm tuỳ ý và chỉ có vài viên đạn để tìm ra người thật. Chơi một mình với AI ở cả hai vai. Bản yêu cầu gốc: [SHADOW_CLONE_Master_Implementation_Prompt.md](SHADOW_CLONE_Master_Implementation_Prompt.md).

Next.js 16.5 (App Router, `src/`), three.js, pnpm, Supabase (khung đăng nhập có sẵn, game không cần tới).

## Chạy game

Cần Node 26 và pnpm 12.

```bash
pnpm install
pnpm dev
```

Mở `http://localhost:3000/play`. Trang chủ `/` và `/play` chạy được ngay cả khi `.env.local` chưa có key Supabase. Các trang khác (`/login`, `/dashboard`, `/apis/*`) vẫn cần key, mẫu ở `.env.example`.

| Lệnh | Tác dụng |
| --- | --- |
| `pnpm lint` / `pnpm typecheck` / `pnpm test` / `pnpm build` | Kiểm tra trước khi push |
| `pnpm db:start` / `pnpm db:stop` | Bật/tắt Supabase local (cần Docker) |
| `pnpm supabase migration new <tên>` | Tạo migration trong `supabase/migrations` |
| `pnpm db:types` | Sinh lại `database.types.ts` từ database local |

Test viết bằng Vitest, đặt cạnh file nguồn với tên `*.test.ts`.

## Cách chơi

Luồng một trận: Menu → Nhân vật → Bản đồ → Chế độ & vai → Nhận vai → Chuẩn bị → Nguỵ trang → Triển khai phân thân → Quan sát → Săn tìm → Kết quả.

| Hider | |
| --- | --- |
| `W A S D` · chuột | Trượt đi · xoay camera (lăn chuột để kéo gần/xa). Hình nhân không bước chân: nó giữ nguyên tư thế và lướt trên mặt đất |
| `Shift` · `Space` | Trượt nhanh · nhảy |
| `Z` | Đổi tư thế (12 dáng: đứng thẳng, dang ngang, dang tay chân, gồng tay, chụm tay lên đầu, giơ một tay, cúi gập, gập đôi, quỳ gối, cuộn tròn, ngồi bệt, nằm dài). Tư thế được giữ cả khi trượt đi |
| `B` | Mở bảng màu để tự vẽ nguỵ trang lên nhân vật. Chuột trái vẽ (góc nhìn đứng yên khi cọ đang chạy). Để vẽ mặt khác: bấm **Xoay trái / Mặt kia / Xoay phải** trên bảng, chọn công cụ **Xoay** (`R`) rồi kéo chuột trái, kéo chuột phải, hoặc dùng phím mũi tên. Lăn chuột để lại gần, `Q` / `E` xoay người, `Alt` + bấm (hoặc `I`) để hút màu cảnh vật, `[` `]` đổi cỡ cọ, `Ctrl+Z` hoàn tác |
| `E` | Nguỵ trang nhanh theo vật thể gần nhất |
| `1` `2` `3` → chuột trái | Chọn phân thân rồi đặt xuống. Phân thân đứng im tại chỗ và chép y dáng, hướng mặt, màu vẽ của bạn lúc đó. Chuột phải để huỷ |
| `X` | Thu hồi phân thân đang chọn |
| `G` · `F` | Chạy Ma (một phân thân lao tới điểm đang nhìn rồi đứng im ở đó) · Hoán Đổi chỗ với phân thân |
| `Enter` | Bỏ qua pha chuẩn bị đang chạy |

| Seeker | |
| --- | --- |
| `W A S D` · chuột | Đi bộ tự do · xoay hướng nhìn |
| Chuột phải | Bật / tắt ống ngắm. Tắt: nhìn qua vai, đi nhanh, `Shift` để chạy, `Space` để nhảy. Bật: lăn chuột hoặc `E` / `Q` để thu phóng ×2 · ×4 · ×8 · ×12, đi chậm, `Shift` để nín thở |
| Chuột trái · `R` | Bắn (chỉ trong pha Săn tìm; riêng Sniper Only phải bật ống ngắm) · nạp đạn |
| `T` · `1` `2` `3` | Leo lên đài quan sát gần nhất / đài số 1–3, `T` lần nữa để xuống đất |
| `V` | Đổi góc nhìn: mắt thường / ống ngắm / từ trên cao |
| `F` · `H` | Đánh dấu mục tiêu · gợi ý (chỉ khi Luyện tập) |

`Esc` để tạm dừng. Nếu trình duyệt không khoá được chuột (ví dụ khung trình duyệt nhúng), giữ chuột trái hoặc phải rồi kéo để xoay, hoặc dùng phím mũi tên. Khi đó kéo chỉ xoay góc nhìn; bấm rồi nhả mà không kéo mới tính là một lần bấm (bắn, bật ống ngắm, đặt phân thân). Lần bấm dùng để khoá chuột cũng không bắn.

Dấu hiệu phân biệt người thật với phân thân: phân thân đứng im như tượng nên thứ gì vừa nhúc nhích là người thật; người thật còn thở lệch nhịp, bóng đậm hơn, hay ngoái đầu theo Seeker khi bị lại gần, bồn chồn khi bị soi lâu và giật mình khi đạn nổ gần.

Điểm "độ hoà vào cảnh vật" của nét vẽ tay tính theo màu bạn thật sự vẽ lên so với màu vật thể và nền đất quanh chỗ đứng. Phủ một màu trơn chỉ đạt 80%; vẽ thêm mảng màu thứ hai cũng khớp cảnh vật (hoa văn phá dáng) mới lên được 97%, cao hơn nguỵ trang nhanh bằng `E` (88%). AI Seeker đi tuần dưới đất và càng lại gần càng dễ sinh nghi.

## Mã game

Toàn bộ nằm trong `src/features/shadow-clone/`. Logic chơi là các class TypeScript thuần, không phụ thuộc React; lớp giao diện React chỉ đọc trạng thái qua `UIManager`.

```
config/      balance.ts (mọi con số cân bằng), modes.ts (4 chế độ), characters.ts (6 nhân vật gốc),
             body.ts (kích thước hai kiểu thân: nhân vật hoạt hình và hình nhân trắng),
             poses.ts (12 tư thế trốn)
core/        Game (vòng lặp, renderer), MatchManager (các pha của trận), GameModeManager (luật),
             CameraManager, InputManager, AudioManager (âm thanh tổng hợp bằng WebAudio),
             VFXManager, UIManager
character/   CharacterModel (dựng hình), CharacterController (di chuyển, va chạm),
             rig (bộ khớp), AnimationManager, CharacterCustomization, CamoMaterial, PaintLayer (lớp sơn vẽ tay), Rifle
gameplay/    CamouflageSystem, CloneSystem, SniperSystem, HiderController, SeekerController
ai/          AIHider, AISeeker
world/       MapBuilder + kit + props (dựng bản đồ bằng InstancedMesh), Colliders (va chạm, tia ngắm),
             NavGrid (tìm đường A*), GroundPainter, Sky, MapManager
world/maps/  village, park, forest, factory, island, neon, lobby
ui/          ShadowCloneApp, Menus, Hud, Result, Modals, shadow-clone.css
```

Nhân vật, bản đồ và âm thanh đều được dựng bằng mã, không dùng file asset ngoài.

Có hai kiểu thân dùng chung một bộ khớp. Sáu nhân vật hoạt hình (chọn ở màn Nhân vật) là diện mạo khi làm Seeker. Mọi Hider và phân thân là **hình nhân trắng**: một bức tượng nhỏ liền khối, đầu tròn, tay chân ống tròn đầu tù, không mặt mũi quần áo, cả người là một tấm toan để vẽ. Hình nhân có khuỷu tay và đầu gối nên tạo được dáng quỳ, cuộn tròn, gồng tay; độ cao so với mặt đất được tính tự động từ điểm thấp nhất của thân nên dáng nào cũng vừa chạm đất. Chỗ chưa vẽ được chấm điểm theo màu trắng của nền, nên đứng trên nền sáng màu thì hình nhân trắng trơn cũng đã hoà vào một phần.

Khi chạy `pnpm dev`, `window.__shadowClone` có sẵn để kiểm thử tự động: `state()`, `press(code)`, `hold(code, on)`, `button(n, on)`, `point(x, y)`, `look(dx, dy)`, `aimAt(x, y, z)`, `seekerPlace(x, z)`, `manual(on)` và `step(frames)`.

### Giới hạn hiện tại

- Chỉ chơi một mình với AI. Chưa có chơi mạng: mọi Hider và Seeker khác đều do máy điều khiển.
- Thiết kế cho bàn phím + chuột trên máy tính. Chưa có điều khiển cảm ứng hay tay cầm.
- Tiến trình và thống kê không được lưu giữa các lần chơi (chỉ lưu cài đặt và nhân vật đã chọn).

## Cấu trúc

```
src/
  proxy.ts              Refresh session, chuyển hướng public/private
  config/routes.ts      Danh sách trang public và nhánh private
  config/site.ts        Tên, mô tả, domain dùng cho SEO
  app/(public)/         Trang chủ, /play (game), /login
  app/(private)/        Trang cần đăng nhập
  app/apis/             API, prefix /apis
  lib/api/              publicRoute, privateRoute, ok, ApiError
  lib/auth/             requireUser, signIn, signOut
  lib/supabase/         Supabase client cho browser, server, proxy
supabase/               Cấu hình Supabase local, migration đặt trong supabase/migrations
```

Mã game đặt trong `src/features/shadow-clone/` (xem mục Mã game ở trên).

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
