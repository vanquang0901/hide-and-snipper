export const ROUTES = {
  home: "/",
  play: "/play",
  login: "/login",
  dashboard: "/dashboard",
} as const;

export const API_PREFIX = "/apis";

/**
 * Các trang xem được khi chưa đăng nhập, đồng thời là nội dung của sitemap.xml.
 * Mọi trang không có trong danh sách này mặc định là private (xem src/proxy.ts).
 */
export const PUBLIC_PAGES: readonly string[] = [ROUTES.home, ROUTES.play, ROUTES.login];

/**
 * Trang không đụng tới phiên đăng nhập (trang chủ và game chơi offline với AI).
 * Proxy bỏ qua Supabase cho các trang này, nên game chạy được cả khi chưa điền .env.local.
 */
export const SESSIONLESS_PAGES: readonly string[] = [ROUTES.home, ROUTES.play];

/** Các nhánh private, khai báo để robots.txt chặn crawler. */
export const PRIVATE_PREFIXES: readonly string[] = [ROUTES.dashboard];

export function isApiPath(pathname: string) {
  return pathname === API_PREFIX || pathname.startsWith(`${API_PREFIX}/`);
}

export function isPublicPage(pathname: string) {
  return PUBLIC_PAGES.includes(pathname);
}

export function isSessionlessPage(pathname: string) {
  return SESSIONLESS_PAGES.includes(pathname);
}
