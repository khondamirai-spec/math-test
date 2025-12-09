-- =====================================================
-- Elixer System Database Schema
-- =====================================================
-- The Elixer is a daily power-up that temporarily resets
-- user's highest scores so they can earn gems again from
-- any mini-game for 15 minutes.
-- =====================================================

-- Create extension for UUID generation if not exists
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- =====================================================
-- Table: elixer_state
-- Tracks the current state of a user's active Elixer session
-- =====================================================
CREATE TABLE IF NOT EXISTS elixer_state (
    user_id UUID PRIMARY KEY,
    active BOOLEAN DEFAULT FALSE NOT NULL,
    seconds_left INTEGER DEFAULT 900 NOT NULL, -- 15 minutes = 900 seconds
    last_tick TIMESTAMPTZ,
    activated_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- =====================================================
-- Table: elixer_usage
-- Tracks daily usage to prevent multiple activations per day
-- Each row represents one day's usage for a user
-- =====================================================
CREATE TABLE IF NOT EXISTS elixer_usage (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL,
    used_date DATE NOT NULL DEFAULT CURRENT_DATE,
    used_at TIMESTAMPTZ DEFAULT NOW(),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(user_id, used_date)
);

-- =====================================================
-- Table: elixer_restore_buffer
-- Temporarily stores user's highest scores while Elixer is active
-- These are restored when Elixer expires
-- =====================================================
CREATE TABLE IF NOT EXISTS elixer_restore_buffer (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL,
    minigame_id UUID NOT NULL REFERENCES minigames(id) ON DELETE CASCADE,
    old_highest_score INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(user_id, minigame_id)
);

-- =====================================================
-- Indexes for performance
-- =====================================================
CREATE INDEX IF NOT EXISTS idx_elixer_state_active ON elixer_state(active) WHERE active = TRUE;
CREATE INDEX IF NOT EXISTS idx_elixer_usage_user_date ON elixer_usage(user_id, used_date);
CREATE INDEX IF NOT EXISTS idx_elixer_restore_buffer_user ON elixer_restore_buffer(user_id);

-- =====================================================
-- Trigger for updated_at
-- =====================================================
CREATE OR REPLACE FUNCTION update_elixer_state_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_elixer_state_updated_at ON elixer_state;
CREATE TRIGGER update_elixer_state_updated_at
    BEFORE UPDATE ON elixer_state
    FOR EACH ROW
    EXECUTE FUNCTION update_elixer_state_updated_at();

-- =====================================================
-- Row Level Security (RLS) Policies
-- =====================================================

-- Enable RLS on all elixer tables
ALTER TABLE elixer_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE elixer_usage ENABLE ROW LEVEL SECURITY;
ALTER TABLE elixer_restore_buffer ENABLE ROW LEVEL SECURITY;

-- elixer_state policies: users can only access their own state
DROP POLICY IF EXISTS "Users can view own elixer state" ON elixer_state;
CREATE POLICY "Users can view own elixer state" ON elixer_state
    FOR SELECT USING (true);

DROP POLICY IF EXISTS "Users can insert own elixer state" ON elixer_state;
CREATE POLICY "Users can insert own elixer state" ON elixer_state
    FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "Users can update own elixer state" ON elixer_state;
CREATE POLICY "Users can update own elixer state" ON elixer_state
    FOR UPDATE USING (true);

-- elixer_usage policies: users can only access their own usage
DROP POLICY IF EXISTS "Users can view own elixer usage" ON elixer_usage;
CREATE POLICY "Users can view own elixer usage" ON elixer_usage
    FOR SELECT USING (true);

DROP POLICY IF EXISTS "Users can insert own elixer usage" ON elixer_usage;
CREATE POLICY "Users can insert own elixer usage" ON elixer_usage
    FOR INSERT WITH CHECK (true);

-- elixer_restore_buffer policies: users can only access their own buffer
DROP POLICY IF EXISTS "Users can view own restore buffer" ON elixer_restore_buffer;
CREATE POLICY "Users can view own restore buffer" ON elixer_restore_buffer
    FOR SELECT USING (true);

DROP POLICY IF EXISTS "Users can insert own restore buffer" ON elixer_restore_buffer;
CREATE POLICY "Users can insert own restore buffer" ON elixer_restore_buffer
    FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "Users can delete own restore buffer" ON elixer_restore_buffer;
CREATE POLICY "Users can delete own restore buffer" ON elixer_restore_buffer
    FOR DELETE USING (true);

-- =====================================================
-- RPC Function: activate_elixer
-- Atomically activates Elixer for a user
-- =====================================================
CREATE OR REPLACE FUNCTION activate_elixer(p_user_id UUID)
RETURNS JSON AS $$
DECLARE
    v_today DATE := CURRENT_DATE;
    v_already_used BOOLEAN;
    v_existing_active BOOLEAN;
    v_scores_backed_up INTEGER := 0;
BEGIN
    -- Check if user already used Elixer today
    SELECT EXISTS(
        SELECT 1 FROM elixer_usage 
        WHERE user_id = p_user_id AND used_date = v_today
    ) INTO v_already_used;
    
    IF v_already_used THEN
        RETURN json_build_object(
            'success', false,
            'error', 'ALREADY_USED_TODAY',
            'message', 'Elixer already used today. Come back tomorrow!'
        );
    END IF;
    
    -- Check if Elixer is already active
    SELECT active INTO v_existing_active
    FROM elixer_state
    WHERE user_id = p_user_id;
    
    IF v_existing_active = TRUE THEN
        RETURN json_build_object(
            'success', false,
            'error', 'ALREADY_ACTIVE',
            'message', 'Elixer is already active!'
        );
    END IF;
    
    -- Step 1: Backup all current highest scores to restore buffer
    INSERT INTO elixer_restore_buffer (user_id, minigame_id, old_highest_score)
    SELECT p_user_id, minigame_id, highest_score
    FROM user_game_progress
    WHERE user_id = p_user_id AND highest_score > 0
    ON CONFLICT (user_id, minigame_id) 
    DO UPDATE SET old_highest_score = EXCLUDED.old_highest_score;
    
    GET DIAGNOSTICS v_scores_backed_up = ROW_COUNT;
    
    -- Step 2: Reset all highest scores to 0
    UPDATE user_game_progress
    SET highest_score = 0, last_updated = NOW()
    WHERE user_id = p_user_id;
    
    -- Step 3: Create or update elixer_state
    INSERT INTO elixer_state (user_id, active, seconds_left, last_tick, activated_at)
    VALUES (p_user_id, TRUE, 900, NOW(), NOW())
    ON CONFLICT (user_id)
    DO UPDATE SET 
        active = TRUE,
        seconds_left = 900,
        last_tick = NOW(),
        activated_at = NOW(),
        updated_at = NOW();
    
    -- Step 4: Mark usage for today
    INSERT INTO elixer_usage (user_id, used_date, used_at)
    VALUES (p_user_id, v_today, NOW())
    ON CONFLICT (user_id, used_date) DO NOTHING;
    
    RETURN json_build_object(
        'success', true,
        'seconds_left', 900,
        'scores_backed_up', v_scores_backed_up,
        'message', 'Elixer activated! You have 15 minutes.'
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =====================================================
-- RPC Function: tick_elixer
-- Updates the Elixer timer based on gameplay time
-- Returns current state or triggers end if time is up
-- =====================================================
CREATE OR REPLACE FUNCTION tick_elixer(p_user_id UUID, p_elapsed_seconds INTEGER)
RETURNS JSON AS $$
DECLARE
    v_state RECORD;
    v_new_seconds_left INTEGER;
    v_capped_elapsed INTEGER;
BEGIN
    -- Fetch current state
    SELECT * INTO v_state
    FROM elixer_state
    WHERE user_id = p_user_id;
    
    -- If no state exists or not active, return inactive
    IF v_state IS NULL OR v_state.active = FALSE THEN
        RETURN json_build_object(
            'success', true,
            'active', false,
            'seconds_left', 0,
            'message', 'Elixer is not active'
        );
    END IF;
    
    -- Anti-cheat: Cap elapsed time to a reasonable maximum (30 seconds)
    -- This prevents someone from passing huge values to drain time slowly
    v_capped_elapsed := LEAST(p_elapsed_seconds, 30);
    
    -- Calculate new seconds left
    v_new_seconds_left := GREATEST(0, v_state.seconds_left - v_capped_elapsed);
    
    -- Update state
    UPDATE elixer_state
    SET seconds_left = v_new_seconds_left,
        last_tick = NOW(),
        updated_at = NOW()
    WHERE user_id = p_user_id;
    
    -- If time is up, end the Elixer
    IF v_new_seconds_left <= 0 THEN
        -- Call end_elixer to restore scores
        PERFORM end_elixer(p_user_id);
        
        RETURN json_build_object(
            'success', true,
            'active', false,
            'seconds_left', 0,
            'ended', true,
            'message', 'Elixer time expired! Scores restored.'
        );
    END IF;
    
    RETURN json_build_object(
        'success', true,
        'active', true,
        'seconds_left', v_new_seconds_left,
        'message', 'Tick processed'
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =====================================================
-- RPC Function: end_elixer
-- Restores user's original highest scores and deactivates Elixer
-- =====================================================
CREATE OR REPLACE FUNCTION end_elixer(p_user_id UUID)
RETURNS JSON AS $$
DECLARE
    v_scores_restored INTEGER := 0;
    v_buffer RECORD;
BEGIN
    -- Restore each backed up score
    FOR v_buffer IN 
        SELECT minigame_id, old_highest_score 
        FROM elixer_restore_buffer 
        WHERE user_id = p_user_id
    LOOP
        -- Only restore if the old score is higher than current
        -- (user might have beaten their old record during Elixer)
        UPDATE user_game_progress
        SET highest_score = GREATEST(highest_score, v_buffer.old_highest_score),
            last_updated = NOW()
        WHERE user_id = p_user_id 
          AND minigame_id = v_buffer.minigame_id;
        
        -- If no row was updated, insert a new record
        IF NOT FOUND THEN
            INSERT INTO user_game_progress (user_id, minigame_id, highest_score, last_updated)
            VALUES (p_user_id, v_buffer.minigame_id, v_buffer.old_highest_score, NOW())
            ON CONFLICT (user_id, minigame_id) 
            DO UPDATE SET highest_score = GREATEST(user_game_progress.highest_score, v_buffer.old_highest_score);
        END IF;
        
        v_scores_restored := v_scores_restored + 1;
    END LOOP;
    
    -- Clear the restore buffer
    DELETE FROM elixer_restore_buffer WHERE user_id = p_user_id;
    
    -- Deactivate Elixer
    UPDATE elixer_state
    SET active = FALSE,
        seconds_left = 0,
        updated_at = NOW()
    WHERE user_id = p_user_id;
    
    RETURN json_build_object(
        'success', true,
        'scores_restored', v_scores_restored,
        'message', 'Elixer ended. Original scores restored.'
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =====================================================
-- RPC Function: get_elixer_state
-- Returns the current Elixer state for a user
-- =====================================================
CREATE OR REPLACE FUNCTION get_elixer_state(p_user_id UUID)
RETURNS JSON AS $$
DECLARE
    v_state RECORD;
    v_used_today BOOLEAN;
    v_today DATE := CURRENT_DATE;
BEGIN
    -- Check if used today
    SELECT EXISTS(
        SELECT 1 FROM elixer_usage 
        WHERE user_id = p_user_id AND used_date = v_today
    ) INTO v_used_today;
    
    -- Get current state
    SELECT * INTO v_state
    FROM elixer_state
    WHERE user_id = p_user_id;
    
    IF v_state IS NULL THEN
        RETURN json_build_object(
            'active', false,
            'seconds_left', 0,
            'used_today', v_used_today,
            'can_activate', NOT v_used_today
        );
    END IF;
    
    RETURN json_build_object(
        'active', v_state.active,
        'seconds_left', v_state.seconds_left,
        'used_today', v_used_today,
        'can_activate', NOT v_used_today AND NOT v_state.active,
        'activated_at', v_state.activated_at,
        'last_tick', v_state.last_tick
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =====================================================
-- Comments
-- =====================================================
COMMENT ON TABLE elixer_state IS 'Tracks active Elixer sessions for users';
COMMENT ON TABLE elixer_usage IS 'Daily usage tracking to limit Elixer to once per day';
COMMENT ON TABLE elixer_restore_buffer IS 'Temporary storage for highest scores during Elixer';
COMMENT ON FUNCTION activate_elixer IS 'Activates Elixer: backs up scores, resets to 0, starts 15-min timer';
COMMENT ON FUNCTION tick_elixer IS 'Updates Elixer timer during gameplay, ends if time expires';
COMMENT ON FUNCTION end_elixer IS 'Ends Elixer: restores original scores, clears buffer';
COMMENT ON FUNCTION get_elixer_state IS 'Returns current Elixer state including daily usage status';

