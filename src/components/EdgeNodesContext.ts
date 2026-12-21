import { createContext } from 'react';
import type { Node } from '@xyflow/react';

export const EdgeNodesContext = createContext<Node[]>([]);
