import { createClient, SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

// Mock Elixer state for development
let mockElixerState = {
  active: false,
  seconds_left: 900,
  used_today: false,
  can_activate: true,
  activated_at: null as string | null,
};

// Mock minigames data
const mockMinigames = [
  { id: 'calc-001', code: 'calculator', name: 'Kalkulyator' },
  { id: 'sign-001', code: 'find_operator', name: 'Belgini top' },
  { id: 'miss-001', code: 'missing_number', name: "To'g'ri javob" },
  { id: 'fast-001', code: 'fast_calc', name: 'Tez hisoblash' },
  { id: 'ment-001', code: 'mental_sequence', name: "Og'zaki hisob" },
  { id: 'pair-001', code: 'matching_cards', name: 'Juftlikni top' },
  { id: 'grid-001', code: 'math_grid', name: 'Tez plitalar' },
  { id: 'sqrt-001', code: 'square_root', name: 'Kvadrat ildiz' },
  { id: 'pict-001', code: 'picture_equation', name: 'Kunlik vazifa' },
  { id: 'tria-001', code: 'magic_triangle', name: "Mantiqiy to'r" },
  { id: 'pyra-001', code: 'number_pyramid', name: 'Tez fikrlash' },
];

// Mock levels for each minigame
const mockLevels = [
  { id: 'lvl-1', level: 1, number_range_min: 1, number_range_max: 10, question_count: 10 },
  { id: 'lvl-2', level: 2, number_range_min: 1, number_range_max: 100, question_count: 20 },
  { id: 'lvl-3', level: 3, number_range_min: 1, number_range_max: 500, question_count: 30 },
];

// Create a mock client for development when env vars are not set
const createMockClient = () => {
  // Create a chainable query builder that returns promises
  const createChainable = (
    tableName: string,
    operationType: 'select' | 'insert' | 'update' | 'delete' = 'select'
  ) => {
    let filters: Record<string, any> = {};
    let selectFields: string = '*';

    const chainable: any = {
      select: (fields?: string) => {
        if (fields) selectFields = fields;
        return createChainable(tableName, operationType);
      },
      insert: () => createChainable(tableName, 'insert'),
      update: () => createChainable(tableName, 'update'),
      delete: () => createChainable(tableName, 'delete'),
      eq: (field: string, value: any) => {
        filters[field] = value;
        return chainable;
      },
      is: () => chainable,
      order: () => chainable,
      limit: () => chainable,
      single: () => {
        // Handle specific table queries
        if (tableName === 'minigames' && filters.code) {
          const minigame = mockMinigames.find(m => m.code === filters.code);
          if (minigame) {
            return Promise.resolve({ data: minigame, error: null });
          }
        }
        
        if (operationType === 'insert' || operationType === 'update') {
          return Promise.resolve({ data: { id: 'mock-session-id' }, error: null });
        }
        
        // Return null data without error for not found
        return Promise.resolve({ data: null, error: null });
      },
      maybeSingle: () => {
        return Promise.resolve({ data: null, error: null });
      },
    };
    
    // Make it thenable (promise-like) for direct promise access
    chainable.then = (onResolve: any, onReject?: any) => {
      // Handle specific table queries
      if (tableName === 'user_game_progress') {
        // Return empty array for game records (no scores yet)
        return Promise.resolve({ data: [], error: null }).then(onResolve, onReject);
      }
      
      if (tableName === 'minigame_levels') {
        // Return mock levels
        return Promise.resolve({ data: mockLevels, error: null }).then(onResolve, onReject);
      }
      
      if (tableName === 'minigames') {
        return Promise.resolve({ data: mockMinigames, error: null }).then(onResolve, onReject);
      }
      
      if (operationType === 'insert' || operationType === 'update') {
        return Promise.resolve({ data: { id: 'mock-session-id' }, error: null }).then(onResolve, onReject);
      }
      
      return Promise.resolve({ data: [], error: null }).then(onResolve, onReject);
    };
    
    return chainable;
  };
  
  // Mock RPC handler for Elixer functions and others
  const mockRpc = (functionName: string, params?: any) => {
    switch (functionName) {
      case 'get_elixer_state':
        return Promise.resolve({
          data: {
            active: mockElixerState.active,
            seconds_left: mockElixerState.seconds_left,
            used_today: mockElixerState.used_today,
            can_activate: !mockElixerState.used_today && !mockElixerState.active,
            activated_at: mockElixerState.activated_at,
          },
          error: null,
        });
      
      case 'activate_elixer':
        if (mockElixerState.used_today) {
          return Promise.resolve({
            data: {
              success: false,
              error: 'ALREADY_USED_TODAY',
              message: 'Elixer already used today. Come back tomorrow!',
            },
            error: null,
          });
        }
        if (mockElixerState.active) {
          return Promise.resolve({
            data: {
              success: false,
              error: 'ALREADY_ACTIVE',
              message: 'Elixer is already active!',
            },
            error: null,
          });
        }
        // Activate Elixer
        mockElixerState = {
          active: true,
          seconds_left: 900,
          used_today: true,
          can_activate: false,
          activated_at: new Date().toISOString(),
        };
        return Promise.resolve({
          data: {
            success: true,
            seconds_left: 900,
            scores_backed_up: 0,
            message: 'Elixer activated! You have 15 minutes.',
          },
          error: null,
        });
      
      case 'tick_elixer':
        if (!mockElixerState.active) {
          return Promise.resolve({
            data: {
              success: true,
              active: false,
              seconds_left: 0,
              message: 'Elixer is not active',
            },
            error: null,
          });
        }
        const elapsed = Math.min(params?.p_elapsed_seconds || 1, 30);
        mockElixerState.seconds_left = Math.max(0, mockElixerState.seconds_left - elapsed);
        
        if (mockElixerState.seconds_left <= 0) {
          mockElixerState.active = false;
          return Promise.resolve({
            data: {
              success: true,
              active: false,
              seconds_left: 0,
              ended: true,
              message: 'Elixer time expired! Scores restored.',
            },
            error: null,
          });
        }
        
        return Promise.resolve({
          data: {
            success: true,
            active: true,
            seconds_left: mockElixerState.seconds_left,
            message: 'Tick processed',
          },
          error: null,
        });
      
      case 'end_elixer':
        mockElixerState.active = false;
        mockElixerState.seconds_left = 0;
        return Promise.resolve({
          data: {
            success: true,
            scores_restored: 0,
            message: 'Elixer ended. Original scores restored.',
          },
          error: null,
        });
      
      case 'update_score_and_gems':
        // Return the score as gems earned (mock behavior)
        return Promise.resolve({ data: params?.p_new_score || 0, error: null });
      
      default:
        // Return 0 for other RPC calls
        return Promise.resolve({ data: 0, error: null });
    }
  };
  
  return {
    from: (tableName: string) => createChainable(tableName, 'select'),
    rpc: mockRpc,
  } as unknown as SupabaseClient;
};

let supabase: SupabaseClient;

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn(
    '⚠️ Missing Supabase environment variables. Running in offline mode. ' +
    'Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local for full functionality.'
  );
  supabase = createMockClient();
} else {
  supabase = createClient(supabaseUrl, supabaseAnonKey);
}

export { supabase };
