"use client";

import { usePathname } from "next/navigation";

export function Content({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const normalized = pathname.replace(/\/+$/, "") || "/dashboard";
  const isOfficeHome = normalized === "/dashboard";
  const isChatWorkspace = normalized === "/dashboard/command-center";

  const mainClassName = isOfficeHome
    ? "main-content main-content--office"
    : isChatWorkspace
      ? "main-content main-content--chat"
      : "main-content";

  return (
    <main id="main-workspace" className={mainClassName}>
      {children}
    </main>
  );
}
