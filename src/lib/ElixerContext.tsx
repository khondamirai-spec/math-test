"use client";

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
} from 'react';
import {
  ElixerState,
  getElixerState,
  activateElixer,
  tickElixer,
  endElixer,
  formatElixerTime,
  ELIXER_CONSTANTS,
} from './elixer';

/**
 * =====================================================
 * ELIXER CONTEXT
 * =====================================================
 * 
 * Provides global Elixer state management across the app.
 * Handles:
 * - Fetching and caching Elixer state
 * - Activating Elixer
 * - Auto-ticking while user is in the app
 * - Auto-ending when time expires
 * - Pausing when tab is hidden
 * =====================================================
 */

interface ElixerContextValue {
  // State
  state: ElixerState | null;
  isLoading: boolean;
  isActivating: boolean;
  error: string | null;
  
  // Computed
  timeRemaining: string;
  canActivate: boolean;
  isActive: boolean;
  
  // Actions
  activate: () => Promise<boolean>;
  refreshState: () => Promise<void>;
  forceEnd: () => Promise<void>;
}

const ElixerContext = createContext<ElixerContextValue | null>(null);

interface ElixerProviderProps {
  children: React.ReactNode;
  userId: string | null;
}

export function ElixerProvider({ children, userId }: ElixerProviderProps) {
  // State management
  const [state, setState] = useState<ElixerState | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isActivating, setIsActivating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [localSecondsLeft, setLocalSecondsLeft] = useState(0);
  
  // Refs for tick management
  const tickIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const lastTickTimeRef = useRef<number>(0);
  const isVisibleRef = useRef(true);

  /**
   * Fetches the current Elixer state from the database.
   * Called on mount and after actions.
   */
  const refreshState = useCallback(async () => {
    if (!userId) {
      setState(null);
      setIsLoading(false);
      return;
    }

    try {
      const elixerState = await getElixerState(userId);
      setState(elixerState);
      setLocalSecondsLeft(elixerState.seconds_left);
      setError(null);
      
      // Start auto-tick if Elixer is active
      if (elixerState.active && !tickIntervalRef.current) {
        startAutoTick();
      }
    } catch (err) {
      console.error('Failed to fetch Elixer state:', err);
      setError('Failed to load Elixer status');
    } finally {
      setIsLoading(false);
    }
  }, [userId]);

  /**
   * Performs a single tick - updates the timer while in app.
   */
  const performTick = useCallback(async () => {
    if (!userId || !isVisibleRef.current) {
      return;
    }

    const now = Date.now();
    const elapsedMs = now - lastTickTimeRef.current;
    const elapsedSeconds = Math.floor(elapsedMs / 1000);
    
    // Only tick if at least 1 second has passed
    if (elapsedSeconds < 1) {
      return;
    }

    lastTickTimeRef.current = now;

    // Update local state immediately for smooth UI
    setLocalSecondsLeft(prev => {
      const newValue = Math.max(0, prev - elapsedSeconds);
      return newValue;
    });

    // Send tick to server
    const result = await tickElixer(userId, elapsedSeconds);
    
    if (result.ended) {
      // Elixer has ended - stop ticking and refresh state
      stopAutoTick();
      setState(prev => prev ? { ...prev, active: false, seconds_left: 0 } : prev);
    } else if (result.success && result.active) {
      // Update with server's authoritative value
      setLocalSecondsLeft(result.seconds_left);
      setState(prev => prev ? { ...prev, seconds_left: result.seconds_left } : prev);
    }
  }, [userId]);

  /**
   * Starts auto-tick interval when Elixer is active.
   * Timer decreases while user is in the app.
   */
  const startAutoTick = useCallback(() => {
    if (tickIntervalRef.current) {
      return;
    }

    lastTickTimeRef.current = Date.now();

    // Tick every second
    tickIntervalRef.current = setInterval(() => {
      performTick();
    }, ELIXER_CONSTANTS.TICK_INTERVAL_MS);
  }, [performTick]);

  /**
   * Stops the auto-tick interval.
   */
  const stopAutoTick = useCallback(() => {
    if (tickIntervalRef.current) {
      clearInterval(tickIntervalRef.current);
      tickIntervalRef.current = null;
    }
  }, []);

  /**
   * Initial state fetch on mount and userId change
   */
  useEffect(() => {
    setIsLoading(true);
    refreshState();
    
    return () => {
      stopAutoTick();
    };
  }, [refreshState, stopAutoTick]);

  /**
   * Visibility change handler - pauses ticking when tab is hidden
   */
  useEffect(() => {
    const handleVisibilityChange = () => {
      isVisibleRef.current = document.visibilityState === 'visible';
      
      // If becoming visible and Elixer is active, resume ticking
      if (isVisibleRef.current && state?.active) {
        lastTickTimeRef.current = Date.now();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [state?.active]);

  /**
   * Start/stop auto-tick based on Elixer active state
   */
  useEffect(() => {
    if (state?.active && !tickIntervalRef.current) {
      startAutoTick();
    } else if (!state?.active && tickIntervalRef.current) {
      stopAutoTick();
    }
  }, [state?.active, startAutoTick, stopAutoTick]);

  /**
   * Activates the Elixer for the current user.
   * Returns true if activation was successful.
   */
  const activate = useCallback(async (): Promise<boolean> => {
    if (!userId) {
      setError('User not logged in');
      return false;
    }

    if (state?.active) {
      setError('Elixer is already active');
      return false;
    }

    if (state?.used_today) {
      setError('Already used today');
      return false;
    }

    setIsActivating(true);
    setError(null);

    try {
      const result = await activateElixer(userId);
      
      if (result.success) {
        // Refresh state to get updated values and start ticking
        await refreshState();
        return true;
      } else {
        setError(result.message || 'Failed to activate Elixer');
        return false;
      }
    } catch (err) {
      console.error('Error activating Elixer:', err);
      setError('Failed to activate Elixer');
      return false;
    } finally {
      setIsActivating(false);
    }
  }, [userId, state, refreshState]);

  /**
   * Forces the Elixer to end immediately.
   * Use with caution - mainly for debugging/admin purposes.
   */
  const forceEnd = useCallback(async () => {
    if (!userId || !state?.active) {
      return;
    }

    stopAutoTick();
    
    try {
      await endElixer(userId);
      await refreshState();
    } catch (err) {
      console.error('Error force-ending Elixer:', err);
      setError('Failed to end Elixer');
    }
  }, [userId, state?.active, stopAutoTick, refreshState]);

  /**
   * Cleanup on unmount
   */
  useEffect(() => {
    return () => {
      if (tickIntervalRef.current) {
        clearInterval(tickIntervalRef.current);
      }
    };
  }, []);

  // Computed values
  const timeRemaining = formatElixerTime(localSecondsLeft);
  const canActivate = !isLoading && !state?.active && !state?.used_today;
  const isActive = state?.active ?? false;

  const value: ElixerContextValue = {
    state,
    isLoading,
    isActivating,
    error,
    timeRemaining,
    canActivate,
    isActive,
    activate,
    refreshState,
    forceEnd,
  };

  return (
    <ElixerContext.Provider value={value}>
      {children}
    </ElixerContext.Provider>
  );
}

/**
 * Hook to access Elixer context.
 * Must be used within an ElixerProvider.
 */
export function useElixer(): ElixerContextValue {
  const context = useContext(ElixerContext);
  
  if (!context) {
    throw new Error('useElixer must be used within an ElixerProvider');
  }
  
  return context;
}

