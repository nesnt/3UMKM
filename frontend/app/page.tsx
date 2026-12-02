import type { Metadata } from "next";
import { LandingPage } from "@/components/landing/LandingPage";

export const metadata: Metadata = {
  title: "Nova — Kelola Bisnis UMKM dalam Kantor 3D",
  description:
    "Pantau keuangan, produk, stok, dan tim agent AI dalam satu ruang kerja 3D interaktif untuk UMKM.",
};

export default function Home() {
  return <LandingPage />;
}
