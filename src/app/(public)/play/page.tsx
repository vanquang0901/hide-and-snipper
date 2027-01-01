import type { Metadata, Viewport } from "next";
import { Baloo_2 } from "next/font/google";
import { ROUTES } from "@/config/routes";
import { PlayClient } from "./play-client";

const baloo = Baloo_2({
  variable: "--font-sc",
  subsets: ["latin", "vietnamese"],
  weight: ["500", "600", "700", "800"],
});

export const metadata: Metadata = {
  title: "Chơi ngay",
  description:
    "Shadow Clone – trốn tìm bắn tỉa 3D: nguỵ trang, bày phân thân, hoặc cầm ống ngắm săn người thật. Chơi ngay trên trình duyệt.",
  alternates: { canonical: ROUTES.play },
};

export const viewport: Viewport = {
  themeColor: "#12152b",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

export default function PlayPage() {
  return (
    <main className={baloo.variable}>
      <PlayClient />
    </main>
  );
}
