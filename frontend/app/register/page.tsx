import type { Metadata } from "next";
import { AuthPortal } from "@/components/auth/AuthPortal";

export const metadata: Metadata = {
  title: "Nova — Daftar Akun",
  description:
    "Daftar akun Nova untuk menyiapkan ruang kerja usahamu bersama tim agen AI.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function RegisterPage() {
  return <AuthPortal initialMode="register" />;
}
