import { supabase } from './supabase';

/**
 * =====================================================
 * ELIXER SYSTEM - Core Functions
 * =====================================================
 * 
 * The Elixer is a daily power-up that allows users to earn
 * gems from any mini-game by temporarily resetting their
 * highest scores. The timer only counts down during active
 * gameplay.
 * 
 * Key Functions:
 * - activateElixer: Start a new Elixer session
 * - tickElixer: Update timer during gameplay
 * - endElixer: End session and restore scores
 * - getElixerState: Fetch current state
 * - hasUsedElixerToday: Check daily usage
 * =====================================================
 */

// Type definitions for Elixer state
export interface ElixerState {
  active: boolean;
  seconds_left: number;
  used_today: boolean;
  can_activate: boolean;
  activated_at?: string;
  last_tick?: string;
}

export interface ActivateElixerResult {
  success: boolean;
  error?: string;
  message: string;
  seconds_left?: number;
  scores_backed_up?: number;
}

export interface TickElixerResult {
  success: boolean;
  active: boolean;
  seconds_left: number;
  ended?: boolean;
  message: string;
}

export interface EndElixerResult {
  success: boolean;
  scores_restored: number;
  message: string;
}

/**
 * Activates the Elixer for a user.
 * 
 * This function:
 * 1. Checks if user has already used Elixer today (prevents double activation)
 * 2. Backs up all current highest scores to the restore buffer
 * 3. Resets all highest scores to 0 (enabling gem earning)
 * 4. Starts the 15-minute Elixer timer
 * 5. Marks that the user has used Elixer for today
 * 
 * @param userId - The UUID of the user activating Elixer
 * @returns ActivateElixerResult with success status and details
 */
export async function activateElixer(userId: string): Promise<ActivateElixerResult> {
  try {
    // Call the database function that handles all the logic atomically
    const { data, error } = await supabase.rpc('activate_elixer', {
      p_user_id: userId,
    });

    if (error) {
      console.error('Error activating Elixer:', error);
      return {
        success: false,
        error: 'DATABASE_ERROR',
        message: 'Failed to activate Elixer. Please try again.',
      };
    }

    // The RPC function returns a JSON object
    return data as ActivateElixerResult;
  } catch (error) {
    console.error('Failed to activate Elixer:', error);
    return {
      success: false,
      error: 'UNEXPECTED_ERROR',
      message: 'An unexpected error occurred.',
    };
  }
}

/**
 * Updates the Elixer timer based on actual gameplay time.
 * 
 * This function should be called periodically (every few seconds)
 * ONLY while the user is actively playing a mini-game.
 * 
 * Anti-cheat measures:
 * - The elapsed time is capped at 30 seconds per tick (server-side)
 * - If app is closed or user leaves game, this function isn't called
 * - Server validates and caps the elapsed time
 * 
 * @param userId - The UUID of the user
 * @param elapsedSeconds - Seconds elapsed since last tick (will be capped server-side)
 * @returns TickElixerResult with current state
 */
export async function tickElixer(
  userId: string,
  elapsedSeconds: number
): Promise<TickElixerResult> {
  try {
    // Validate input - don't send negative or unreasonably large values
    const sanitizedElapsed = Math.max(0, Math.min(elapsedSeconds, 30));

    const { data, error } = await supabase.rpc('tick_elixer', {
      p_user_id: userId,
      p_elapsed_seconds: sanitizedElapsed,
    });

    if (error) {
      console.error('Error ticking Elixer:', error);
      return {
        success: false,
        active: false,
        seconds_left: 0,
        message: 'Failed to update Elixer timer.',
      };
    }

    return data as TickElixerResult;
  } catch (error) {
    console.error('Failed to tick Elixer:', error);
    return {
      success: false,
      active: false,
      seconds_left: 0,
      message: 'An unexpected error occurred.',
    };
  }
}

/**
 * Ends the Elixer session and restores original highest scores.
 * 
 * This function:
 * 1. Restores all backed up scores from the restore buffer
 * 2. If user beat their old record during Elixer, keeps the higher score
 * 3. Clears the restore buffer
 * 4. Deactivates the Elixer
 * 
 * This is called automatically when the timer reaches 0,
 * but can also be called manually if needed.
 * 
 * @param userId - The UUID of the user
 * @returns EndElixerResult with success status
 */
export async function endElixer(userId: string): Promise<EndElixerResult> {
  try {
    const { data, error } = await supabase.rpc('end_elixer', {
      p_user_id: userId,
    });

    if (error) {
      console.error('Error ending Elixer:', error);
      return {
        success: false,
        scores_restored: 0,
        message: 'Failed to end Elixer. Please try again.',
      };
    }

    return data as EndElixerResult;
  } catch (error) {
    console.error('Failed to end Elixer:', error);
    return {
      success: false,
      scores_restored: 0,
      message: 'An unexpected error occurred.',
    };
  }
}

/**
 * Fetches the current Elixer state for a user.
 * 
 * Returns:
 * - active: Whether Elixer is currently active
 * - seconds_left: Remaining time in seconds
 * - used_today: Whether user has used Elixer today
 * - can_activate: Whether user can activate Elixer now
 * 
 * @param userId - The UUID of the user
 * @returns ElixerState object
 */
export async function getElixerState(userId: string): Promise<ElixerState> {
  try {
    const { data, error } = await supabase.rpc('get_elixer_state', {
      p_user_id: userId,
    });

    if (error) {
      console.error('Error fetching Elixer state:', error);
      // Return default state on error
      return {
        active: false,
        seconds_left: 0,
        used_today: false,
        can_activate: true,
      };
    }

    return data as ElixerState;
  } catch (error) {
    console.error('Failed to fetch Elixer state:', error);
    return {
      active: false,
      seconds_left: 0,
      used_today: false,
      can_activate: true,
    };
  }
}

/**
 * Checks if the user has already used Elixer today.
 * 
 * This is a convenience function that extracts just the
 * used_today boolean from the full state.
 * 
 * @param userId - The UUID of the user
 * @returns True if Elixer was used today
 */
export async function hasUsedElixerToday(userId: string): Promise<boolean> {
  const state = await getElixerState(userId);
  return state.used_today;
}

/**
 * Checks if Elixer is currently active for the user.
 * 
 * This is a convenience function for quick active checks.
 * 
 * @param userId - The UUID of the user
 * @returns True if Elixer is active
 */
export async function isElixerActive(userId: string): Promise<boolean> {
  const state = await getElixerState(userId);
  return state.active;
}

/**
 * Formats seconds into a MM:SS display string.
 * 
 * @param seconds - Total seconds remaining
 * @returns Formatted string like "14:32"
 */
export function formatElixerTime(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

/**
 * Constants for Elixer configuration
 */
export const ELIXER_CONSTANTS = {
  TOTAL_DURATION_SECONDS: 900, // 15 minutes
  TICK_INTERVAL_MS: 1000, // How often to tick (1 second)
  MAX_TICK_SECONDS: 30, // Maximum seconds per tick (anti-cheat)
} as const;

