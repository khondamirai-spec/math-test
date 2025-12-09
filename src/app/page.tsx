"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import { initializeUserSession } from "@/lib/userSession";
import { getUserGems } from "@/lib/gamification";
import { ElixerProvider, useElixer } from "@/lib/ElixerContext";

// Elixer Button Component
function ElixerButton() {
  const {
    isActive,
    canActivate,
    isLoading,
    isActivating,
    timeRemaining,
    state,
    activate,
  } = useElixer();

  const handleClick = async () => {
    if (canActivate && !isActivating) {
      await activate();
    }
  };

  // Loading state
  if (isLoading) {
    return (
      <div className="elixer-button elixer-loading">
        <div className="elixer-icon">🧪</div>
      </div>
    );
  }

  // Active state - show timer
  if (isActive) {
    return (
      <div className="elixer-button elixer-active">
        <div className="elixer-timer">{timeRemaining}</div>
      </div>
    );
  }

  // Used today - disabled state
  if (state?.used_today) {
    return (
      <div className="elixer-button elixer-used" title="Elixer already used today. Come back tomorrow!">
        <div className="elixer-icon elixer-icon-disabled">🧪</div>
        <div className="elixer-cooldown">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="10" />
            <path d="M12 6v6l4 2" />
          </svg>
        </div>
      </div>
    );
  }

  // Available - can activate
  return (
    <button
      onClick={handleClick}
      disabled={isActivating}
      className="elixer-button elixer-available"
      title="Activate Elixer - Earn gems from any game for 15 minutes!"
    >
      <div className="elixer-pulse"></div>
      <div className="elixer-icon">🧪</div>
      {isActivating && <div className="elixer-spinner"></div>}
    </button>
  );
}

// Main Home Content
function HomeContent() {
  const [points, setPoints] = useState(0);
  const [isInitialized, setIsInitialized] = useState(false);
  const [isLoadingPoints, setIsLoadingPoints] = useState(true);
  const [debugUserId, setDebugUserId] = useState<string | null>(null);
  const { isActive, refreshState } = useElixer();

  useEffect(() => {
    // Initialize user session on mount
    const initSession = async () => {
      try {
        const userId = await initializeUserSession('math');
        if (userId) {
          setIsInitialized(true);
          setDebugUserId(userId);
          const gems = await getUserGems(userId);
          setPoints(gems);
        }
      } catch (error) {
        console.error("Error initializing session:", error);
      } finally {
        setIsLoadingPoints(false);
      }
    };

    initSession();
  }, []);

  // Refresh gems when elixer state changes
  useEffect(() => {
    const refreshGems = async () => {
      if (debugUserId) {
        const gems = await getUserGems(debugUserId);
        setPoints(gems);
      }
    };

    if (isInitialized) {
      refreshGems();
    }
  }, [isActive, isInitialized, debugUserId]);

  return (
    <div
      className="flex min-h-screen flex-col"
      style={{ backgroundColor: "var(--background)", color: "var(--foreground)" }}
    >
      {/* Header */}
      <header className="flex w-full items-center justify-between px-6 py-5">
        {/* Trophy Badge */}
        <Link href="/ustoz-coin" title="Transfer Gems to Ustoz Coin">
          <div className="trophy-badge group flex items-center gap-2 rounded-full px-4 py-2 cursor-pointer transition-all active:scale-95 relative overflow-hidden ring-1 ring-white/10 hover:ring-purple-500/50">
            {/* Shimmer effect - Only visible when loading */}
            {isLoadingPoints && (
              <div className="absolute inset-0 -translate-x-full animate-[shimmer_2s_infinite] bg-gradient-to-r from-transparent via-white/5 to-transparent z-0"></div>
            )}
            
            <span className="text-xl relative z-10">💎</span>
            <span className="text-lg font-semibold text-[color:var(--foreground)] relative z-10">
              {isLoadingPoints ? (
                <span className="animate-pulse">...</span>
              ) : (
                points
              )}
            </span>
            
            {/* Vertical Divider */}
            <div className="h-5 w-[1px] bg-white/10 mx-1 relative z-10"></div>

            {/* Transfer Text - Always Visible */}
            <div className="relative z-10 flex items-center gap-1">
              <span className="text-xs font-bold text-purple-400 uppercase tracking-wider">
                Transfer
              </span>
              <svg 
                xmlns="http://www.w3.org/2000/svg" 
                width="14" 
                height="14" 
                viewBox="0 0 24 24" 
                fill="none" 
                stroke="currentColor" 
                strokeWidth="2" 
                strokeLinecap="round" 
                strokeLinejoin="round"
                className="text-purple-400"
              >
                <path d="M5 12h14" />
                <path d="m12 5 7 7-7 7" />
              </svg>
            </div>
          </div>
        </Link>

        {/* Elixer Button */}
        <ElixerButton />
      </header>

      {/* Main Content */}
      <main className="flex flex-1 flex-col items-center px-6 pt-8 pb-4 overflow-y-auto">
        {/* Title Section */}
        <div className="mb-12 text-center">
          <h1 className="mb-3 text-4xl font-bold tracking-tight text-[color:var(--foreground)] md:text-5xl">
            Matematika
          </h1>
          <p className="text-base text-[color:var(--foreground-muted)] md:text-lg">
            Miyangni charxla va Logikangni oshir !
          </p>
        </div>

        {/* Game Buttons */}
        <div className="flex w-full max-w-md flex-col gap-5 flex-shrink-0">
          {/* Math Puzzle Button */}
          <Link
            href="/math-puzzle"
            className="game-btn btn-math-puzzle relative flex h-28 w-full items-center justify-center gap-3 rounded-3xl px-6 text-[color:var(--foreground)]"
          >
            {/* Decorative calculator icon in background */}
            <div className="btn-decoration left-2 top-1/2 -translate-y-1/2 text-8xl opacity-50">
              <svg
                width="120"
                height="120"
                viewBox="0 0 24 24"
                fill="currentColor"
                className="opacity-80"
              >
                <path d="M4 4h16v16H4V4zm2 2v12h12V6H6zm2 2h3v3H8V8zm5 0h3v3h-3V8zm-5 5h3v3H8v-3zm5 0h3v3h-3v-3z" />
              </svg>
            </div>
            
            {/* Icon */}
            <div className="z-10 flex h-10 w-10 items-center justify-center rounded-lg border-2 border-white/30">
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <rect x="3" y="3" width="7" height="7" rx="1" />
                <rect x="14" y="3" width="7" height="7" rx="1" />
                <rect x="3" y="14" width="7" height="7" rx="1" />
                <rect x="14" y="14" width="7" height="7" rx="1" />
              </svg>
            </div>
            
            <span className="z-10 text-2xl font-semibold md:text-3xl">
              Matematik Boshqotirma
            </span>
            
            {/* Progress bar */}
            <div className="progress-bar"></div>
          </Link>

          {/* Memory Puzzle Button */}
          <Link
            href="/memory-puzzle"
            className="game-btn btn-memory-puzzle relative flex h-28 w-full items-center justify-center gap-3 rounded-3xl px-6 text-[color:var(--foreground)]"
          >
            {/* Decorative clock icon in background */}
            <div className="btn-decoration left-2 top-1/2 -translate-y-1/2 text-8xl opacity-50">
              <svg
                width="120"
                height="120"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1"
                className="opacity-80"
              >
                <circle cx="12" cy="12" r="10" />
                <path d="M12 6v6l4 2" />
              </svg>
            </div>
            
            {/* Icon */}
            <div className="z-10">
              <svg
                width="28"
                height="28"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="12" cy="12" r="10" />
                <polyline points="12 6 12 12 16 14" />
              </svg>
            </div>
            
            <span className="z-10 text-2xl font-semibold md:text-3xl">
              Xotira Boshqotirmasi
            </span>
            
            {/* Progress bar */}
            <div className="progress-bar"></div>
          </Link>

          {/* Train Your Brain Button */}
          <Link
            href="/train-your-brain"
            className="game-btn btn-train-brain relative flex h-28 w-full items-center justify-center gap-3 rounded-3xl px-6 text-[color:var(--foreground)]"
          >
            {/* Decorative brain icon in background */}
            <div className="btn-decoration left-2 top-1/2 -translate-y-1/2 text-8xl opacity-50">
              <svg
                width="120"
                height="120"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1"
                className="opacity-80"
              >
                <path d="M12 2a4 4 0 0 0-4 4v1a4 4 0 0 0-4 4v2a4 4 0 0 0 4 4h8a4 4 0 0 0 4-4v-2a4 4 0 0 0-4-4V6a4 4 0 0 0-4-4z" />
              </svg>
            </div>
            
            {/* Icon */}
            <div className="z-10">
              <svg
                width="28"
                height="28"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="12" cy="5" r="3" />
                <path d="M12 8v4" />
                <circle cx="12" cy="15" r="3" />
                <path d="M8 12h8" />
                <path d="M12 18v3" />
                <path d="M9 21h6" />
              </svg>
            </div>
            
            <span className="z-10 text-2xl font-semibold md:text-3xl">
              Miyangni Mashq qil
            </span>
            
            {/* Progress bar */}
            <div className="progress-bar"></div>
          </Link>
        </div>

        {/* Debug Info */}
        <div className="mt-8 text-xs text-[color:var(--foreground-muted)] opacity-50">
          User ID: <span className="font-mono select-all">{debugUserId || "Loading..."}</span>
        </div>

      </main>
    </div>
  );
}

// Main Page with Provider
export default function Home() {
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    const init = async () => {
      const id = await initializeUserSession('math');
      setUserId(id);
    };
    init();
  }, []);

  return (
    <ElixerProvider userId={userId}>
      <HomeContent />
    </ElixerProvider>
  );
}
