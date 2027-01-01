function resolveSiteUrl() {
  if (process.env.SITE_URL) return new URL(process.env.SITE_URL).origin;
  // Vercel tự cung cấp domain production, kể cả lúc build bản preview.
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  }
  return "http://localhost:3000";
}

/** Thông tin dùng cho SEO. Chỉ import ở server vì SITE_URL không có trên client. */
export const siteConfig = {
  name: "Eternal Rift",
  title: "Eternal Rift – Action RPG Roguelite vượt dungeon",
  description:
    "Vượt dungeon 15 wave, chọn một nâng cấp sau mỗi wave, săn trang bị và chơi lại để mạnh hơn.",
  locale: "vi_VN",
  url: resolveSiteUrl(),
};
