"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export default function BottomNavBar() {
  const pathname = usePathname();

  const isActive = (path: string) => {
    return pathname === path ? "text-blue-500" : "text-[var(--foreground-muted)]";
  };

  return (
    <nav className="fixed bottom-0 left-0 w-full bg-[var(--background)]/80 backdrop-blur-md border-t border-[var(--foreground-muted)]/10 z-50 px-6 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
      <div className="flex justify-between items-center max-w-md mx-auto">
        
        {/* Tutorial Button (Left) */}
        <Link 
          href="/tutorial"
          className={`flex flex-col items-center gap-1 transition-colors ${isActive('/tutorial')}`}
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
            <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
          </svg>
          <span className="text-xs font-medium">Qo'llanma</span>
        </Link>

        {/* Games Button (Center) */}
        <Link 
          href="/"
          className={`flex flex-col items-center gap-1 transition-colors ${isActive('/')}`}
        >
          <div className={`p-3 rounded-full -mt-8 border-4 border-[var(--background)] ${pathname === '/' ? 'bg-blue-500 text-white shadow-lg shadow-blue-500/30' : 'bg-[var(--surface)] text-[var(--foreground)] shadow-md'}`}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="2" y="6" width="20" height="12" rx="2" />
              <path d="M6 12h4" />
              <path d="M8 10v4" />
              <circle cx="17" cy="12" r="1" fill="currentColor" />
            </svg>
          </div>
          <span className={`text-xs font-medium ${isActive('/')}`}>O'yinlar</span>
        </Link>

        {/* Gems Button (Right) */}
        <Link 
          href="/ustoz-coin"
          className={`flex flex-col items-center gap-1 transition-colors ${isActive('/ustoz-coin')}`}
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M6 3h12l4 6-10 13L2 9Z" />
            <path d="M11 3 8 9l4 13 4-13-3-6" />
            <path d="M2 9h20" />
          </svg>
          <span className="text-xs font-medium">Ustoz Coin</span>
        </Link>

      </div>
    </nav>
  );
}

