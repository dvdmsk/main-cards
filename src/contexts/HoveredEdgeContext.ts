import { createContext } from 'react';

export const HoveredEdgeContext = createContext<{ source: string; target: string; color?: string } | null>(null);
