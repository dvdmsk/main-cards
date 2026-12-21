import type { CardImage, CardItem, CardLink, TodoItem } from '../types/card';

function records<T>(value: unknown): T[] {
  return Array.isArray(value) ? value.filter((item) => item !== null && typeof item === 'object') as T[] : [];
}

export function normalizeCard(data: Partial<CardItem>, id: string, defaultWorkspaceId: string): CardItem {
  const copiedAt = typeof data.copiedAt === 'string' ? data.copiedAt
    : typeof data.updatedAt === 'string' ? data.updatedAt : '1970-01-01T00:00:00.000Z';
  return {
    ...data,
    id,
    userId: typeof data.userId === 'string' ? data.userId : '',
    workspaceId: typeof data.workspaceId === 'string' && data.workspaceId ? data.workspaceId : defaultWorkspaceId,
    parentId: typeof data.parentId === 'string' && data.parentId ? data.parentId : null,
    order: typeof data.order === 'number' && Number.isFinite(data.order) ? data.order : 0,
    title: typeof data.title === 'string' ? data.title : 'Нова карточка',
    contentMarkdown: typeof data.contentMarkdown === 'string' ? data.contentMarkdown : '',
    contentHtml: typeof data.contentHtml === 'string' ? data.contentHtml : '',
    todos: records<TodoItem>(data.todos),
    strictTaskOrder: data.strictTaskOrder === true,
    taskListMode: data.taskListMode === 'list' ? 'list' : 'checklist',
    links: records<CardLink>(data.links),
    images: records<CardImage>(data.images),
    copiedAt,
    updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : copiedAt,
  };
}
