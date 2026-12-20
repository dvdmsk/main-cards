import { DEFAULT_WORKSPACE_ID } from '../hooks/useWorkspaces';
import type { CardItem } from '../types/card';

export function createSeedCards(userId = 'local-demo'): CardItem[] {
  const now = new Date().toISOString();
  const earlier = new Date(Date.now() - 1000 * 60 * 55).toISOString();
  const yesterday = new Date(Date.now() - 1000 * 60 * 60 * 22).toISOString();

  return [
    {
      id: 'card-root-1',
      userId,
      workspaceId: DEFAULT_WORKSPACE_ID,
      parentId: null,
      order: 0,
      title: 'Запуск продукту',
      contentMarkdown:
        'Коренева карточка проєкту **MindCards**.\n\nТут зберігаємо відповіді з AI-чатів зі збереженням розмітки, зв’язуємо їх у дерево та відстежуємо виконання задач.',
      contentHtml: '',
      todos: [
        { id: 't1', text: 'Затвердити бізнес-вимоги', isCompleted: true },
        { id: 't2', text: 'Погодити дизайн-макети', isCompleted: true },
        { id: 't3', text: 'Підключити власний Firebase', isCompleted: false },
      ],
      links: [
        { id: 'l1', url: 'https://firebase.google.com/docs', label: 'Firebase Docs' },
      ],
      images: [],
      copiedAt: yesterday,
      updatedAt: now,
    },
    {
      id: 'card-arch-1',
      userId,
      workspaceId: DEFAULT_WORKSPACE_ID,
      parentId: 'card-root-1',
      order: 0,
      title: 'Архітектура MVP',
      contentMarkdown:
        'Обраний стек для швидкого старту та подальшого масштабування:\n\n- **React + TypeScript + Vite + Tailwind**\n- **Firebase Auth** (Google-вхід)\n- **Firestore** з офлайн-кешем\n- **Tauri v2** для десктопу\n\n```ts\nconst sync = await onSnapshot(cardsRef, updateTree);\n```',
      contentHtml: '',
      todos: [
        { id: 't4', text: 'Підключити Google Auth', isCompleted: true },
        { id: 't5', text: 'Налаштувати схему Firestore', isCompleted: true },
        { id: 't6', text: 'Додати офлайн-кеш', isCompleted: false },
      ],
      links: [
        { id: 'l2', url: 'https://reactflow.dev', label: 'React Flow' },
        { id: 'l3', url: 'https://v2.tauri.app', label: 'Tauri v2' },
      ],
      images: [],
      copiedAt: earlier,
      updatedAt: now,
    },
    {
      id: 'card-research-1',
      userId,
      workspaceId: DEFAULT_WORKSPACE_ID,
      parentId: 'card-root-1',
      order: 1,
      title: 'Дослідження ринку',
      contentMarkdown:
        'Порівняння з існуючими інструментами:\n\n- **Obsidian** — потужний, але перевантажений налаштуваннями.\n- **Notion** — повільніший для миттєвого `Ctrl+V`.\n- **MindCards** — тільки дерево, розмітка, чеклисти і статистика.',
      contentHtml: '',
      todos: [
        { id: 't7', text: 'Описати 3 основні сценарії', isCompleted: true },
        { id: 't8', text: 'Протестувати на телефоні (PWA)', isCompleted: false },
      ],
      links: [],
      images: [],
      copiedAt: earlier,
      updatedAt: earlier,
    },
    {
      id: 'card-design-1',
      userId,
      workspaceId: DEFAULT_WORKSPACE_ID,
      parentId: 'card-root-1',
      order: 2,
      title: 'План дизайну',
      contentMarkdown:
        'Темна тема в стилі Linear / Obsidian:\n- Лівий сайдбар із деревом\n- Центр: **Canvas Graph**\n- Права панель: деталі й **To-Do**\n- Мобільна версія: перемикач `Список | Граф`',
      contentHtml: '',
      todos: [],
      links: [],
      images: [],
      copiedAt: yesterday,
      updatedAt: yesterday,
    },
    {
      id: 'card-sync-1',
      userId,
      workspaceId: DEFAULT_WORKSPACE_ID,
      parentId: 'card-arch-1',
      order: 0,
      title: 'Firebase Sync',
      contentMarkdown:
        'Кожен документ зберігається у `users/{userId}/cards/{cardId}` — це дає повну ізоляцію даних при рості до **1000+ користувачів**.',
      contentHtml: '',
      todos: [{ id: 't9', text: 'Перевірити firestore.rules', isCompleted: true }],
      links: [],
      images: [],
      copiedAt: now,
      updatedAt: now,
    },
    {
      id: 'card-offline-1',
      userId,
      workspaceId: DEFAULT_WORKSPACE_ID,
      parentId: 'card-arch-1',
      order: 1,
      title: 'Офлайн-кеш',
      contentMarkdown:
        'Використовується `persistentLocalCache` у Firestore SDK, тому карточки відкриваються миттєво навіть без мережі.',
      contentHtml: '',
      todos: [
        { id: 't10', text: 'Протестувати без інтернету', isCompleted: false },
        { id: 't11', text: 'Перевірити конфлікти редагування', isCompleted: false },
      ],
      links: [],
      images: [],
      copiedAt: now,
      updatedAt: now,
    },
  ];
}
