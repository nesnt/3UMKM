import type { Metadata } from "next";
import { AuthPortal } from "@/components/auth/AuthPortal";

export const metadata: Metadata = {
  title: "Nova — Setup Usaha",
  description:
    "Siapkan profil usaha, permasalahan utama, dan preferensi tim agen AI di Nova.",
};

export default function SetupPage() {
  return <AuthPortal initialMode="setup" />;
}
