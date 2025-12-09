"use client";

import React, { useEffect, useState } from "react";
import { initializeUserSession } from "@/lib/userSession";
import { ElixerProvider } from "@/lib/ElixerContext";

/**
 * =====================================================
 * ELIXER GAME WRAPPER
 * =====================================================
 * 
 * Wraps game components with Elixer context.
 * The timer is shown only on the main page, not in games.
 * Timer automatically decreases while in the app.
 * =====================================================
 */

interface ElixerGameWrapperProps {
  children: React.ReactNode;
}

// Main wrapper with provider - no in-game indicator
export function ElixerGameWrapper({ children }: ElixerGameWrapperProps) {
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
      {children}
    </ElixerProvider>
  );
}

export default ElixerGameWrapper;
