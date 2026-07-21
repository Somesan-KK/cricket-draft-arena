import { createContext, useState } from 'react';
import type { ReactNode } from 'react';
import { ComingSoonModal } from '../components/ui/ComingSoonModal';

export interface ComingSoonContextValue {
  showComingSoon: () => void;
}

export const ComingSoonContext = createContext<ComingSoonContextValue | undefined>(undefined);

export function ComingSoonProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);

  return (
    <ComingSoonContext.Provider value={{ showComingSoon: () => setOpen(true) }}>
      {children}
      <ComingSoonModal open={open} onClose={() => setOpen(false)} />
    </ComingSoonContext.Provider>
  );
}
