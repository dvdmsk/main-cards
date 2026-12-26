import { createContext } from 'react';
import type { Node } from '@xyflow/react';

export const EdgeNodesContext = createContext<ReadonlyMap<string, Node>>(new Map());

export const EdgeSidesContext = createContext<ReadonlyMap<string, import('../lib/graphConnection').Side>>(new Map());
