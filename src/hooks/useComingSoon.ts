import { useContext } from 'react';
import { ComingSoonContext, type ComingSoonContextValue } from './ComingSoonContext';

export function useComingSoon(): ComingSoonContextValue {
  const ctx = useContext(ComingSoonContext);
  if (!ctx) throw new Error('useComingSoon must be used within a ComingSoonProvider');
  return ctx;
}
