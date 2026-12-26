import { createContext } from 'react';

export const HoveredEdgeContext = createContext<{ source: string; target: string } | null>(null);
