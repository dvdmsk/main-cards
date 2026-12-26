import { createContext } from 'react';

export interface GraphHighlight {
  nodes: ReadonlySet<string>;
  edges: ReadonlySet<string>;
  color?: string;
}

export const HoveredEdgeContext = createContext<GraphHighlight | null>(null);
