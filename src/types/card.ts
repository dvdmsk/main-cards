export interface Workspace {
  id: string;
  userId: string;
  name: string;
  createdAt: string;
}

export interface TodoItem {
  id: string;
  text: string;
  isCompleted: boolean;
}

export interface CardLink {
  id: string;
  url: string;
  label?: string;
}

export interface CardImage {
  id: string;
  dataUrl: string;
  name?: string;
}

export interface CardPosition {
  x: number;
  y: number;
}

export interface CardItem {
  id: string;
  userId: string;
  workspaceId: string;
  parentId: string | null;
  order: number;
  position?: CardPosition;
  title: string;
  contentMarkdown: string;
  contentHtml: string;
  todos: TodoItem[];
  links: CardLink[];
  images: CardImage[];
  copiedAt: string; // ISO timestamp
  updatedAt: string; // ISO timestamp
}

export interface TaskStats {
  total: number;
  completed: number;
  remaining: number;
  percent: number;
}

export type StatsScope = 'all' | 'branch';
export type MobileViewMode = 'list' | 'graph';
