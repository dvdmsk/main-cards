import type { StandaloneTask } from '../hooks/useStandaloneTasks';
import type { CardItem, NoteVisual, TodoItem, Workspace } from '../types/card';
import { createId } from './tree';

export interface WorkspaceBackup {
  format: 'mindcards-backup';
  version: 1;
  exportedAt: string;
  workspace: {
    id: string;
    name: string;
    appearance?: Workspace['appearance'];
  };
  cards: CardItem[];
  tasks: StandaloneTask[];
}

export type WorkspaceCommand =
  | {
      op: 'create_note';
      id?: string;
      title: string;
      contentMarkdown?: string;
      parentId?: string | null;
      graphColor?: string | null;
      graphVisual?: NoteVisual | null;
    }
  | {
      op: 'update_note';
      id: string;
      title?: string;
      contentMarkdown?: string;
      parentId?: string | null;
      graphColor?: string | null;
      graphVisual?: NoteVisual | null;
    }
  | { op: 'delete_note'; id: string }
  | { op: 'link_notes'; childId: string; parentId: string | null }
  | {
      op: 'create_task';
      id?: string;
      text: string;
      description?: string;
      noteId?: string | null;
      plannedDate?: string | null;
      isCompleted?: boolean;
      assigneeId?: string | null;
    }
  | {
      op: 'update_task';
      id: string;
      noteId?: string | null;
      text?: string;
      description?: string;
      plannedDate?: string | null;
      isCompleted?: boolean;
      assigneeId?: string | null;
    }
  | { op: 'complete_task'; id: string; noteId?: string | null; completed?: boolean }
  | { op: 'delete_task'; id: string; noteId?: string | null }
  | { op: 'plan_task'; id: string; noteId?: string | null; plannedDate: string | null }
  | { op: 'clear_workspace' };

export interface CommandBatch {
  format: 'mindcards-commands';
  version: 1;
  commands: WorkspaceCommand[];
}

export type ParsedWorkspaceInput =
  | { kind: 'commands'; commands: WorkspaceCommand[]; warnings: string[] }
  | { kind: 'backup'; backup: WorkspaceBackup; warnings: string[] }
  | { kind: 'error'; error: string };

export const SUPPORTED_OPS = new Set<WorkspaceCommand['op']>([
  'create_note',
  'update_note',
  'delete_note',
  'link_notes',
  'create_task',
  'update_task',
  'complete_task',
  'delete_task',
  'plan_task',
  'clear_workspace',
]);

export const COMMAND_SCHEMA_DOCS = `# MindCards — Схема API-команд (v1)

Ти можеш повертати пакет команд у форматі JSON, який користувач вставить у вікно «Імпорт» в MindCards.

## Формат обгортки
\`\`\`json
{
  "format": "mindcards-commands",
  "version": 1,
  "commands": [
    ...
  ]
}
\`\`\`

## Доступні команди

### Нотатки
- \`create_note\`: створити нотатку
  \`{ "op": "create_note", "title": "Назва", "contentMarkdown": "Текст...", "parentId": null, "graphColor": "#5ddbc3" }\`
- \`update_note\`: оновити поля існуючої нотатки за \`id\`
  \`{ "op": "update_note", "id": "<noteId>", "title": "Нова назва", "contentMarkdown": "..." }\`
- \`delete_note\`: видалити нотатку за \`id\`
  \`{ "op": "delete_note", "id": "<noteId>" }\`
- \`link_notes\`: зв'язати дочірню нотатку з батьківською (\`parentId: null\` відв'язує)
  \`{ "op": "link_notes", "childId": "<childId>", "parentId": "<parentId>" }\`

### Задачі (самостійні або всередині нотатки через \`noteId\`)
- \`create_task\`: створити задачу (\`noteId: null\` або без поля — самостійна задача)
  \`{ "op": "create_task", "text": "Назва задачі", "description": "Markdown або HTML+CSS", "noteId": null, "plannedDate": "2026-12-28", "isCompleted": false }\`
- \`update_task\`: оновити задачу за \`id\` (вкажи \`noteId\`, якщо вона в чеклісті нотатки)
  \`{ "op": "update_task", "id": "<taskId>", "noteId": "<noteId|null>", "text": "...", "description": "...", "plannedDate": "2026-12-29", "isCompleted": true }\`
- \`complete_task\`: позначити задачу виконаною або активною
  \`{ "op": "complete_task", "id": "<taskId>", "noteId": "<noteId|null>", "completed": true }\`
- \`plan_task\`: призначити або очистити дату (\`YYYY-MM-DD\` або \`null\`)
  \`{ "op": "plan_task", "id": "<taskId>", "noteId": "<noteId|null>", "plannedDate": "2026-12-28" }\`
- \`delete_task\`: видалити задачу
  \`{ "op": "delete_task", "id": "<taskId>", "noteId": "<noteId|null>" }\`

### Масові дії
- \`clear_workspace\`: очистити всі нотатки й самостійні задачі в поточному просторі (використовуй лише на явне прохання!)
  \`{ "op": "clear_workspace" }\`

## Універсальні правила (контракт даних)
1. **Призначення полів**:
   - \`text\` задачі — завжди 1 короткий рядок (назва + за потреби 1 посилання), без склеєних абзаців через \`\\n\\n\`.
   - \`description\` задачі — усі деталі, контекст, примітки, додаткові посилання (підтримуються Markdown та HTML+CSS).
   - \`plannedDate\` — лише \`YYYY-MM-DD\` або \`null\`.
2. **Мінімальні зміни (патч-принцип)**: змінюй **лише** ті записи й поля, які явно попросив користувач. Незгадані поля (\`isCompleted\`, \`plannedDate\`, \`assigneeId\`, \`pinned\`, \`sortOrder\`, \`parentId\`) не чіпай і не обнуляй.
3. **Цілісність даних**:
   - не вигадуй і не змінюй існуючі \`id\` та \`noteId\` (\`kind: "note_todo"\` → \`noteId\` = \`cardId\` нотатки; самостійна задача → \`noteId: null\`);
   - нічого не видаляй (\`delete_note\`, \`delete_task\`, \`clear_workspace\`) без прямої вимоги користувача;
   - при об’єднанні записів не склеюй кілька варіантів у \`text\` — залишай один чистий рядок, а унікальні деталі перенось у \`description\`.
4. **Формат виводу**: повертай **лише валідний JSON** у блоці коду \`\`\`json ... \`\`\`, без коментарів, використовуючи точні \`op\` зі схеми.
`;

export function exportWorkspaceSnapshot(
  workspace: { id: string; name: string; appearance?: Workspace['appearance'] },
  cards: CardItem[],
  tasks: StandaloneTask[],
  options: { includeImages?: boolean } = {},
): WorkspaceBackup {
  const includeImages = options.includeImages ?? false;
  const cleanCards = cards.map((card) =>
    includeImages
      ? card
      : {
          ...card,
          images: card.images.map(({ id, name }) => ({ id, name, dataUrl: '' })),
          todos: card.todos.map((todo) =>
            todo.descriptionImages?.length
              ? {
                  ...todo,
                  descriptionImages: todo.descriptionImages.map(({ id, name }) => ({ id, name, dataUrl: '' })),
                }
              : todo,
          ),
        },
  );
  const cleanTasks = tasks.map((task) =>
    includeImages || !task.descriptionImages?.length
      ? task
      : {
          ...task,
          descriptionImages: task.descriptionImages.map(({ id, name }) => ({ id, name, dataUrl: '' })),
        },
  );
  return {
    format: 'mindcards-backup',
    version: 1,
    exportedAt: new Date().toISOString(),
    workspace: {
      id: workspace.id,
      name: workspace.name,
      ...(workspace.appearance ? { appearance: workspace.appearance } : {}),
    },
    cards: cleanCards,
    tasks: cleanTasks,
  };
}

function extractJsonText(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  return fenced ? fenced[1].trim() : trimmed;
}

export function parseWorkspaceInput(raw: string): ParsedWorkspaceInput {
  const cleaned = extractJsonText(raw);
  if (!cleaned) return { kind: 'error', error: 'Вставте JSON-файл бекапу або пакет команд.' };
  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch (err) {
    return { kind: 'error', error: 'Невалідний JSON: ' + (err instanceof Error ? err.message : 'помилка синтаксису') };
  }

  if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
    const obj = parsed as Record<string, unknown>;
    if (obj.format === 'mindcards-backup' && Array.isArray(obj.cards) && Array.isArray(obj.tasks)) {
      const backup = obj as unknown as WorkspaceBackup;
      const warnings: string[] = [];
      if (!backup.workspace?.name) warnings.push('У бекапі не вказано назву простору.');
      return { kind: 'backup', backup, warnings };
    }
    if (obj.format === 'mindcards-commands' && Array.isArray(obj.commands)) {
      return validateCommands(obj.commands);
    }
  }

  if (Array.isArray(parsed)) {
    return validateCommands(parsed);
  }

  return {
    kind: 'error',
    error: 'Невідомий формат. Очікується "mindcards-commands", "mindcards-backup" або масив команд.',
  };
}

function validateCommands(items: unknown[]): ParsedWorkspaceInput {
  const commands: WorkspaceCommand[] = [];
  const warnings: string[] = [];
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      return { kind: 'error', error: `Команда #${i + 1} має бути об'єктом.` };
    }
    const cmd = item as Record<string, unknown>;
    const op = cmd.op;
    if (typeof op !== 'string' || !SUPPORTED_OPS.has(op as WorkspaceCommand['op'])) {
      return { kind: 'error', error: `Команда #${i + 1}: невідома операція «${String(op)}».` };
    }
    if (op === 'create_note' && typeof cmd.title !== 'string') {
      return { kind: 'error', error: `Команда #${i + 1} (create_note): потрібне текстове поле "title".` };
    }
    if (op === 'create_task' && typeof cmd.text !== 'string') {
      return { kind: 'error', error: `Команда #${i + 1} (create_task): потрібне текстове поле "text".` };
    }
    if ((op === 'update_note' || op === 'delete_note' || op === 'update_task' || op === 'complete_task' || op === 'delete_task' || op === 'plan_task') && typeof cmd.id !== 'string') {
      return { kind: 'error', error: `Команда #${i + 1} (${op}): потрібне текстове поле "id".` };
    }
    if (op === 'link_notes' && typeof cmd.childId !== 'string') {
      return { kind: 'error', error: `Команда #${i + 1} (link_notes): потрібне поле "childId".` };
    }
    if (op === 'clear_workspace') {
      warnings.push('Увага: команда clear_workspace видалить усі нотатки й задачі цього простору.');
    }
    commands.push(cmd as unknown as WorkspaceCommand);
  }
  if (!commands.length) return { kind: 'error', error: 'Список команд порожній.' };
  return { kind: 'commands', commands, warnings };
}

export function describeCommand(cmd: WorkspaceCommand, cards: CardItem[], tasks: StandaloneTask[]): {
  label: string;
  tone: 'add' | 'edit' | 'delete';
} {
  const noteName = (id?: string | null) => (id ? cards.find((c) => c.id === id)?.title ?? id.slice(0, 8) : '');
  const taskName = (id: string, noteId?: string | null) => {
    if (noteId) {
      const card = cards.find((c) => c.id === noteId);
      return card?.todos.find((t) => t.id === id)?.text ?? id.slice(0, 8);
    }
    return (
      tasks.find((t) => t.id === id)?.text ??
      cards.flatMap((c) => c.todos).find((t) => t.id === id)?.text ??
      id.slice(0, 8)
    );
  };

  switch (cmd.op) {
    case 'create_note':
      return { tone: 'add', label: `Створити нотатку «${cmd.title}»` };
    case 'update_note':
      return { tone: 'edit', label: `Оновити нотатку «${noteName(cmd.id)}»` };
    case 'delete_note':
      return { tone: 'delete', label: `Видалити нотатку «${noteName(cmd.id)}»` };
    case 'link_notes':
      return {
        tone: 'edit',
        label: cmd.parentId
          ? `Зв'язати «${noteName(cmd.childId)}» → «${noteName(cmd.parentId)}»`
          : `Відв'язати «${noteName(cmd.childId)}» у корінь`,
      };
    case 'create_task':
      return {
        tone: 'add',
        label: cmd.noteId
          ? `Створити задачу «${cmd.text}» у «${noteName(cmd.noteId)}»`
          : `Створити задачу «${cmd.text}»`,
      };
    case 'update_task':
      return { tone: 'edit', label: `Оновити задачу «${taskName(cmd.id, cmd.noteId)}»` };
    case 'complete_task':
      return {
        tone: 'edit',
        label: `${cmd.completed === false ? 'Відновити' : 'Виконати'} задачу «${taskName(cmd.id, cmd.noteId)}»`,
      };
    case 'plan_task':
      return {
        tone: 'edit',
        label: cmd.plannedDate
          ? `Запланувати «${taskName(cmd.id, cmd.noteId)}» на ${cmd.plannedDate}`
          : `Прибрати дату у «${taskName(cmd.id, cmd.noteId)}»`,
      };
    case 'delete_task':
      return { tone: 'delete', label: `Видалити задачу «${taskName(cmd.id, cmd.noteId)}»` };
    case 'clear_workspace':
      return { tone: 'delete', label: 'Очистити весь робочий простір' };
  }
}

export interface CommandExecutorDeps {
  workspaceId: string;
  cards: CardItem[];
  tasks: StandaloneTask[];
  addCard: (partial: {
    workspaceId: string;
    parentId: string | null;
    title: string;
    contentMarkdown?: string;
    contentHtml?: string;
  }) => Promise<CardItem>;
  updateCard: (id: string, patch: Partial<CardItem>, workspaceId?: string) => Promise<void>;
  deleteCard: (id: string) => Promise<void>;
  deleteWorkspaceCards: (workspaceId: string) => Promise<unknown>;
  saveTask: (task: StandaloneTask) => Promise<void>;
  deleteTask: (id: string) => Promise<void>;
}

export async function executeWorkspaceCommands(
  commands: WorkspaceCommand[],
  deps: CommandExecutorDeps,
): Promise<{ applied: number; errors: string[] }> {
  let localCards = [...deps.cards];
  let localTasks = [...deps.tasks];
  const errors: string[] = [];
  let applied = 0;

  const findNoteContainingTodo = (todoId: string, hintNoteId?: string | null) => {
    if (hintNoteId) {
      const card = localCards.find((c) => c.id === hintNoteId);
      if (card && card.todos.some((t) => t.id === todoId)) return card;
    }
    return localCards.find((c) => c.todos.some((t) => t.id === todoId));
  };

  for (const cmd of commands) {
    try {
      switch (cmd.op) {
        case 'clear_workspace': {
          await deps.deleteWorkspaceCards(deps.workspaceId);
          for (const task of localTasks) await deps.deleteTask(task.id);
          localCards = [];
          localTasks = [];
          break;
        }
        case 'create_note': {
          const created = await deps.addCard({
            workspaceId: deps.workspaceId,
            parentId: cmd.parentId ?? null,
            title: cmd.title.trim() || 'Нова нотатка',
            contentMarkdown: cmd.contentMarkdown ?? '',
          });
          const extra: Partial<CardItem> = {};
          if (cmd.graphColor !== undefined) extra.graphColor = cmd.graphColor;
          if (cmd.graphVisual !== undefined) extra.graphVisual = cmd.graphVisual;
          if (Object.keys(extra).length > 0) await deps.updateCard(created.id, extra, deps.workspaceId);
          localCards.push({ ...created, ...extra });
          break;
        }
        case 'update_note': {
          const card = localCards.find((c) => c.id === cmd.id);
          if (!card) throw new Error(`Нотатку «${cmd.id}» не знайдено.`);
          const patch: Partial<CardItem> = {};
          if (cmd.title !== undefined) patch.title = cmd.title;
          if (cmd.contentMarkdown !== undefined) patch.contentMarkdown = cmd.contentMarkdown;
          if (cmd.parentId !== undefined) patch.parentId = cmd.parentId;
          if (cmd.graphColor !== undefined) patch.graphColor = cmd.graphColor;
          if (cmd.graphVisual !== undefined) patch.graphVisual = cmd.graphVisual;
          await deps.updateCard(card.id, patch, deps.workspaceId);
          localCards = localCards.map((c) => (c.id === card.id ? { ...c, ...patch } : c));
          break;
        }
        case 'delete_note': {
          await deps.deleteCard(cmd.id);
          localCards = localCards.filter((c) => c.id !== cmd.id);
          break;
        }
        case 'link_notes': {
          const card = localCards.find((c) => c.id === cmd.childId);
          if (!card) throw new Error(`Нотатку «${cmd.childId}» не знайдено.`);
          await deps.updateCard(card.id, { parentId: cmd.parentId }, deps.workspaceId);
          localCards = localCards.map((c) => (c.id === card.id ? { ...c, parentId: cmd.parentId } : c));
          break;
        }
        case 'create_task': {
          const now = new Date().toISOString();
          const newId = cmd.id || createId();
          if (cmd.noteId) {
            const card = localCards.find((c) => c.id === cmd.noteId);
            if (!card) throw new Error(`Нотатку «${cmd.noteId}» не знайдено.`);
            const todo: TodoItem = {
              id: newId,
              text: cmd.text.trim(),
              isCompleted: Boolean(cmd.isCompleted),
              createdAt: now,
              ...(cmd.description !== undefined ? { description: cmd.description } : {}),
              ...(cmd.plannedDate !== undefined ? { plannedDate: cmd.plannedDate } : {}),
              ...(cmd.assigneeId !== undefined ? { assigneeId: cmd.assigneeId } : {}),
            };
            const todos = [...card.todos, todo];
            await deps.updateCard(card.id, { todos }, deps.workspaceId);
            localCards = localCards.map((c) => (c.id === card.id ? { ...c, todos } : c));
          } else {
            const task: StandaloneTask = {
              id: newId,
              workspaceId: deps.workspaceId,
              text: cmd.text.trim(),
              isCompleted: Boolean(cmd.isCompleted),
              createdAt: now,
              ...(cmd.description !== undefined ? { description: cmd.description } : {}),
              ...(cmd.plannedDate !== undefined ? { plannedDate: cmd.plannedDate } : {}),
              ...(cmd.assigneeId !== undefined ? { assigneeId: cmd.assigneeId } : {}),
            };
            await deps.saveTask(task);
            localTasks.push(task);
          }
          break;
        }
        case 'update_task':
        case 'complete_task':
        case 'plan_task': {
          const ownerCard = findNoteContainingTodo(cmd.id, cmd.noteId);
          if (ownerCard) {
            const todos = ownerCard.todos.map((t) => {
              if (t.id !== cmd.id) return t;
              const next: TodoItem = { ...t };
              if (cmd.op === 'update_task') {
                if (cmd.text !== undefined) next.text = cmd.text;
                if (cmd.description !== undefined) next.description = cmd.description;
                if (cmd.plannedDate !== undefined) next.plannedDate = cmd.plannedDate;
                if (cmd.isCompleted !== undefined) next.isCompleted = cmd.isCompleted;
                if (cmd.assigneeId !== undefined) next.assigneeId = cmd.assigneeId;
              } else if (cmd.op === 'complete_task') {
                next.isCompleted = cmd.completed ?? true;
              } else {
                next.plannedDate = cmd.plannedDate;
              }
              return next;
            });
            await deps.updateCard(ownerCard.id, { todos }, deps.workspaceId);
            localCards = localCards.map((c) => (c.id === ownerCard.id ? { ...c, todos } : c));
          } else {
            const task = localTasks.find((t) => t.id === cmd.id);
            if (!task) throw new Error(`Задачу «${cmd.id}» не знайдено.`);
            const next: StandaloneTask = { ...task };
            if (cmd.op === 'update_task') {
              if (cmd.text !== undefined) next.text = cmd.text;
              if (cmd.description !== undefined) next.description = cmd.description;
              if (cmd.plannedDate !== undefined) next.plannedDate = cmd.plannedDate;
              if (cmd.isCompleted !== undefined) next.isCompleted = cmd.isCompleted;
              if (cmd.assigneeId !== undefined) next.assigneeId = cmd.assigneeId;
            } else if (cmd.op === 'complete_task') {
              next.isCompleted = cmd.completed ?? true;
            } else {
              next.plannedDate = cmd.plannedDate;
            }
            await deps.saveTask(next);
            localTasks = localTasks.map((t) => (t.id === task.id ? next : t));
          }
          break;
        }
        case 'delete_task': {
          const ownerCard = findNoteContainingTodo(cmd.id, cmd.noteId);
          if (ownerCard) {
            const todos = ownerCard.todos.filter((t) => t.id !== cmd.id);
            await deps.updateCard(ownerCard.id, { todos }, deps.workspaceId);
            localCards = localCards.map((c) => (c.id === ownerCard.id ? { ...c, todos } : c));
          } else {
            await deps.deleteTask(cmd.id);
            localTasks = localTasks.filter((t) => t.id !== cmd.id);
          }
          break;
        }
      }
      applied++;
    } catch (err) {
      errors.push(`${cmd.op}: ${err instanceof Error ? err.message : 'помилка виконання'}`);
    }
  }

  return { applied, errors };
}

export async function restoreWorkspaceBackup(
  backup: WorkspaceBackup,
  deps: CommandExecutorDeps,
): Promise<{ notes: number; tasks: number }> {
  await deps.deleteWorkspaceCards(deps.workspaceId);
  for (const task of deps.tasks) {
    await deps.deleteTask(task.id);
  }
  const idMap = new Map<string, string>();
  const createdPairs: { oldCard: CardItem; newCard: CardItem }[] = [];

  for (const oldCard of backup.cards) {
    const newCard = await deps.addCard({
      workspaceId: deps.workspaceId,
      parentId: null,
      title: oldCard.title || 'Нотатка',
      contentMarkdown: oldCard.contentMarkdown ?? '',
      contentHtml: oldCard.contentHtml ?? '',
    });
    idMap.set(oldCard.id, newCard.id);
    createdPairs.push({ oldCard, newCard });
  }

  for (const { oldCard, newCard } of createdPairs) {
    await deps.updateCard(
      newCard.id,
      {
        parentId: oldCard.parentId ? idMap.get(oldCard.parentId) ?? null : null,
        todos: (oldCard.todos ?? []).map((todo) => ({ ...todo })),
        links: (oldCard.links ?? []).map((link) => ({ ...link })),
        ...(oldCard.images?.length ? { images: oldCard.images } : {}),
        ...(oldCard.strictTaskOrder !== undefined ? { strictTaskOrder: oldCard.strictTaskOrder } : {}),
        ...(oldCard.taskListMode ? { taskListMode: oldCard.taskListMode } : {}),
        ...(oldCard.graphColor ? { graphColor: oldCard.graphColor } : {}),
        ...(oldCard.graphVisual ? { graphVisual: oldCard.graphVisual } : {}),
        ...(oldCard.position ? { position: oldCard.position } : {}),
      },
      deps.workspaceId,
    );
  }

  for (const oldTask of backup.tasks) {
    await deps.saveTask({
      ...oldTask,
      id: createId(),
      workspaceId: deps.workspaceId,
      noteId: oldTask.noteId ? idMap.get(oldTask.noteId) ?? null : null,
    });
  }

  return { notes: backup.cards.length, tasks: backup.tasks.length };
}
