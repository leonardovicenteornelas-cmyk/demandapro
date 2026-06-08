'use client';

import { useMemo } from 'react';
import { createClient } from '@/lib/supabase/client';

/**
 * Hook that memoizes the Supabase browser client instance.
 * Prevents re-creation on every render, which would cause
 * useCallback/useEffect dependency loops.
 */
export function useSupabase() {
  return useMemo(() => createClient(), []);
}
