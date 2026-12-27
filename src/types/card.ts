export interface WorkspaceMember {
  uid: string;
  displayName: string;
  email?: string;
  photoURL?: string;
}

export interface WorkspaceAppearance {
  color: string;
  icon: string;
  customColors?: string[];
}

export interface Workspace {
  id: string;
  userId: string;
  name: string;
  createdAt: string;
  memberIds: string[];
  members: Record<string, WorkspaceMember>;
  inviteCode?: string;
  appearance?: WorkspaceAppearance;
}

export interface TaskStatusEvent {
  status: 'completed' | 'active';
  at: string | null;
  by: string | null;
}

export interface TodoItem {
  graphPosition?: CardPosition;
  plannedDate?: string | null;
  createdAt?: string;
  sortOrder?: number;
  pinned?: boolean;
  id: string;
  text: string;
  description?: string;
  descriptionImages?: CardImage[];
  isCompleted: boolean;
  statusHistory?: TaskStatusEvent[];
  completedAt?: string | null;
  completedBy?: string | null;
  assigneeId?: string | null;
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

export type NoteVisualType = 'idea' | 'document' | 'project' | 'reference' | 'meeting' | 'research' | 'task' | 'resource' | 'decision' | 'person' | 'plan' | 'archive';
export type NoteVisual = { kind: 'emoji'; value: string } | { kind: 'type'; value: NoteVisualType } | { kind: 'image'; value: string };

export interface CardItem {
  graphVisual?: NoteVisual | null;
  graphColor?: string | null;
  id: string;
  userId: string;
  workspaceId: string;
  parentId: string | null;
  order: number;
  pinned?: boolean;
  position?: CardPosition;
  title: string;
  contentMarkdown: string;
  contentHtml: string;
  todos: TodoItem[];
  strictTaskOrder?: boolean;
  taskListMode?: 'checklist' | 'list';
  links: CardLink[];
  images: CardImage[];
  createdAt?: string;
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
