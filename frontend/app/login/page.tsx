import type { Metadata } from "next";
import { AuthPortal } from "@/components/auth/AuthPortal";

export const metadata: Metadata = {
  title: "Nova — Masuk & Daftar",
  description:
    "Masuk atau daftar akun Nova untuk menyiapkan ruang kerja usahamu bersama tim agen AI.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function LoginPage() {
  return <AuthPortal initialMode="login" />;
}
