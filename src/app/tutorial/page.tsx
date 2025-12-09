"use client";

import BottomNavBar from "@/components/BottomNavBar";

export default function TutorialPage() {
  return (
    <div className="flex min-h-screen flex-col bg-[var(--background)] text-[var(--foreground)] pb-24">
      <header className="flex w-full items-center justify-center px-6 py-5 border-b border-[var(--foreground-muted)]/10">
        <h1 className="text-xl font-bold">Qo'llanma</h1>
      </header>

      <main className="flex flex-1 flex-col items-center justify-center px-6">
        <div className="flex flex-col items-center gap-4 text-center opacity-50">
          <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" className="text-[var(--foreground-muted)]">
            <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
            <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
          </svg>
          <p>Tez kunda...</p>
        </div>
      </main>

      <BottomNavBar />
    </div>
  );
}

