import type { Metadata } from "next";
import { LandingPage } from "@/components/landing/LandingPage";

export const metadata: Metadata = {
  title: "Nova: Turn Ideas Into Real Products",
  description:
    "Nova: A modern platform to design, build and grow your ideas faster.",
};

export default function Home() {
  return <LandingPage />;
}
