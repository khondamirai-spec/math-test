"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import { initializeUserSession } from "@/lib/userSession";
import { supabase } from "@/lib/supabase";
import BottomNavBar from "@/components/BottomNavBar";

interface LeaderboardEntry {
  rank: number;
  user_id: string;
  total_gems: number;
}

export default function LeaderboardPage() {
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);

  useEffect(() => {
    const fetchLeaderboard = async () => {
      try {
        const userId = await initializeUserSession('math');
        setCurrentUserId(userId);

        // Fetch leaderboard using the function
        const { data, error } = await supabase.rpc('get_global_gems_leaderboard', {
          limit_count: 20
        });

        if (error) {
          console.error('Error fetching leaderboard:', error);
        } else {
          setLeaderboard(data || []);
        }
      } catch (error) {
        console.error('Error:', error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchLeaderboard();
  }, []);

  return (
    <div
      className="flex min-h-screen flex-col"
      style={{ backgroundColor: "var(--background)", color: "var(--foreground)" }}
    >
      {/* Header */}
      <header className="flex w-full items-center justify-between px-6 py-5">
        <Link href="/" className="flex items-center gap-3">
          <button className="w-10 h-10 rounded-full flex items-center justify-center bg-[var(--surface)] text-foreground border border-[var(--foreground-muted)]/20 hover:scale-105 transition-all">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M15 18l-6-6 6-6" />
            </svg>
          </button>
          <h1 className="text-2xl font-bold">Leaderboard</h1>
        </Link>
      </header>

      {/* Main Content */}
      <main className="flex flex-1 flex-col px-6 py-4 overflow-y-auto">
        {isLoading ? (
          <div className="flex items-center justify-center py-20">
            <div className="animate-pulse text-[var(--foreground-muted)]">Loading leaderboard...</div>
          </div>
        ) : leaderboard.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20">
            <div className="text-6xl mb-4">🏆</div>
            <p className="text-[var(--foreground-muted)] text-center">No leaderboard data yet. Be the first to play!</p>
          </div>
        ) : (
          <div className="flex flex-col gap-3 max-w-md mx-auto w-full">
            {leaderboard.map((entry, index) => {
              const isCurrentUser = entry.user_id === currentUserId;
              const medal = index === 0 ? '🥇' : index === 1 ? '🥈' : index === 2 ? '🥉' : null;
              
              return (
                <div
                  key={entry.user_id}
                  className={`flex items-center gap-4 p-4 rounded-2xl border transition-all ${
                    isCurrentUser
                      ? 'bg-gradient-to-r from-purple-500/20 to-pink-500/20 border-purple-500/50 shadow-lg shadow-purple-500/20'
                      : 'bg-[var(--surface)] border-[var(--foreground-muted)]/20'
                  }`}
                >
                  {/* Rank */}
                  <div className="flex items-center justify-center w-12 h-12 rounded-full bg-[var(--background)] border border-[var(--foreground-muted)]/20">
                    {medal ? (
                      <span className="text-2xl">{medal}</span>
                    ) : (
                      <span className="text-lg font-bold text-[var(--foreground-muted)]">
                        #{entry.rank}
                      </span>
                    )}
                  </div>

                  {/* User Info */}
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold">
                        {isCurrentUser ? 'You' : `Player ${entry.rank}`}
                      </span>
                      {isCurrentUser && (
                        <span className="text-xs px-2 py-0.5 rounded-full bg-purple-500/30 text-purple-300">
                          You
                        </span>
                      )}
                    </div>
                    <div className="text-sm text-[var(--foreground-muted)]">
                      {entry.total_gems.toLocaleString()} 💎
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      <BottomNavBar />
    </div>
  );
}

