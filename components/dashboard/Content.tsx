"use client";

import { usePathname } from "next/navigation";

export function Content({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const normalized = pathname.replace(/\/+$/, "") || "/dashboard";
  const isOfficeHome = normalized === "/dashboard";

  return (
    <main
      id="main-workspace"
      className={
        isOfficeHome ? "main-content main-content--office" : "main-content"
      }
    >
      {children}
    </main>
  );
}
