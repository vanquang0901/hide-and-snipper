import type { Metadata } from "next";
import Link from "next/link";
import { ROUTES } from "@/config/routes";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = {
  alternates: { canonical: ROUTES.home },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "VideoGame",
  name: siteConfig.name,
  description: siteConfig.description,
  url: siteConfig.url,
  inLanguage: "vi",
  genre: ["Party", "Hide and seek", "Shooter"],
  gamePlatform: "Web browser",
};

const FEATURES = [
  { icon: "🥷", title: "Hider", text: "Hoà màu theo vật thể, bày ba phân thân và sống sót tới phút chót." },
  { icon: "🎯", title: "Seeker", text: "Soi ống ngắm ×2 tới ×12, đọc từng dấu hiệu nhỏ. Đạn rất ít." },
  { icon: "🗺️", title: "6 bản đồ", text: "Làng nhỏ, công viên, rừng huyền bí, xưởng đồ chơi, đảo nhiệt đới, phố neon." },
];

export default function HomePage() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-10 bg-[#12152b] px-6 py-16 text-white">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <div className="flex max-w-2xl flex-col items-center gap-4 text-center">
        <p className="text-sm font-semibold tracking-[0.25em] text-[#2fd6c3]">TRỐN TÌM · BẮN TỈA · ĐÁNH LỪA</p>
        <h1 className="text-6xl font-extrabold leading-[0.9] tracking-tight sm:text-7xl">
          <span className="text-[#ffd23f]">SHADOW</span> CLONE
        </h1>
        <p className="text-lg text-[#aeb6d9]">{siteConfig.description}</p>
        <Link
          href={ROUTES.play}
          className="mt-2 rounded-2xl bg-[#ffd23f] px-10 py-4 text-2xl font-extrabold text-[#2a1c00] shadow-[0_6px_0_#c68d10] transition hover:brightness-110 active:translate-y-1 active:shadow-[0_2px_0_#c68d10]"
        >
          ▶ Chơi ngay
        </Link>
        <p className="text-sm text-[#aeb6d9]">Chơi một mình với AI · không cần tài khoản · nên dùng chuột và bàn phím</p>
      </div>
      <ul className="grid w-full max-w-3xl gap-4 sm:grid-cols-3">
        {FEATURES.map((f) => (
          <li key={f.title} className="rounded-2xl border border-white/10 bg-white/5 p-5">
            <div className="text-3xl">{f.icon}</div>
            <h2 className="mt-2 text-lg font-bold">{f.title}</h2>
            <p className="mt-1 text-sm text-[#aeb6d9]">{f.text}</p>
          </li>
        ))}
      </ul>
    </main>
  );
}
