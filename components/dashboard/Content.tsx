export function Content({ children }: { children: React.ReactNode }) {
  return (
    <main id="main-workspace" className="main-content">
      {children}
    </main>
  );
}
