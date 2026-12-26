import { useState } from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { UnifiedTasksView } from '../list-view/UnifiedTasksView';
import { localDateKey, relativeDateKey } from '../../lib/taskPlanning';
import type { CardItem } from '../../types/card';
import type { StandaloneTask } from '../../hooks/useStandaloneTasks';

const note: CardItem = {
  id: 'n1', userId: 'u', workspaceId: 'w', parentId: null, order: 0, title: 'Робота',
  contentMarkdown: '', contentHtml: '', links: [], images: [],
  copiedAt: '2026-01-01T12:00:00Z', updatedAt: '2026-01-01T12:00:00Z',
  todos: [{ id: 't1', text: 'Задача нотатки', isCompleted: false, plannedDate: relativeDateKey(1) }],
};
const tasks: StandaloneTask[] = [
  { id: 's1', workspaceId: 'w', text: 'На сьогодні', isCompleted: false, plannedDate: localDateKey() },
  { id: 's2', workspaceId: 'w', text: 'Без дати', isCompleted: false, noteId: 'n1' },
];
function setup(extraTasks: StandaloneTask[] = []) {
  const addMany = vi.fn().mockResolvedValue(undefined);
  const stats = vi.fn();
  function View() {
    const [paste, setPaste] = useState<string | null>(null);
    return <UnifiedTasksView cards={[note]} tasks={[...tasks, ...extraTasks]} members={[]} userId="u" error=""
      onAdd={vi.fn()} onAddMany={addMany} onSave={vi.fn()} onDelete={vi.fn()} onUpdateCard={vi.fn()}
      onOpenCard={vi.fn()} onPing={vi.fn()} onPingStandalone={vi.fn()} onError={vi.fn()}
      pasteText={paste} onPasteTasks={setPaste} onClosePaste={() => setPaste(null)} onScopeStats={stats} />;
  }
  render(<View />);
  return { addMany, stats };
}
describe('task views', () => {
  it('separates days and note tasks and counts only the selected scope', async () => {
    const user = userEvent.setup();
    const { stats } = setup();
    expect(screen.getByText('На сьогодні')).toBeInTheDocument();
    expect(screen.queryByText('Задача нотатки')).not.toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Сьогодні' })).toHaveAttribute('aria-selected', 'true');
    await user.click(screen.getByRole('tab', { name: 'Завтра' }));
    expect(screen.getByText('Задача нотатки')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Вигляд і фільтри задач' }));
    await user.click(screen.getByRole('menuitemradio', { name: 'За нотатками' }));
    expect(screen.queryByText('Задача нотатки')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Робота.*2/ }));
    expect(screen.getByText('Задача нотатки')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Робота' })).toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'Нотатка' })).not.toBeInTheDocument();
    await waitFor(() => expect(stats).toHaveBeenLastCalledWith({ total: 2, completed: 0, remaining: 2, percent: 0 }));
  });
  it('opens note tasks and shows history independently of the selected note and day', async () => {
    const user = userEvent.setup();
    setup([{ id: 'done', workspaceId: 'w', text: 'Виконана задача', isCompleted: true, completedAt: '2026-01-01T12:00:00Z' }]);
    await user.click(screen.getByRole('button', { name: 'Вигляд і фільтри задач' }));
    await user.click(screen.getByRole('menuitemradio', { name: 'За нотатками' }));
    await user.click(screen.getByRole('button', { name: /Робота.*2/ }));
    await user.click(screen.getByRole('group', { name: 'Задача: Задача нотатки' }));
    expect(screen.getByRole('dialog', { name: 'Деталі задачі' })).toBeInTheDocument();
    await user.click(within(screen.getByRole('dialog', { name: 'Деталі задачі' })).getByRole('button', { name: 'Закрити' }));
    await user.click(screen.getByRole('button', { name: 'Вигляд і фільтри задач' }));
    await user.click(screen.getByRole('menuitem', { name: 'Історія виконання' }));
    expect(screen.getByText('Виконана задача')).toBeInTheDocument();
    expect(screen.queryByLabelText('Нотатки')).not.toBeInTheDocument();
    expect(screen.queryByText('Задача нотатки')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Вигляд і фільтри задач' }));
    await user.click(screen.getByRole('menuitem', { name: 'До активних задач' }));
    expect(screen.getByRole('button', { name: /Робота.*2/ })).toBeInTheDocument();
    expect(screen.queryByText('Задача нотатки')).not.toBeInTheDocument();
  });
  it('switches to date view when the active notes option is selected again', async () => {
    const user = userEvent.setup();
    setup();
    await user.click(screen.getByRole('button', { name: 'Вигляд і фільтри задач' }));
    await user.click(screen.getByRole('menuitemradio', { name: 'За нотатками' }));
    await user.click(screen.getByRole('button', { name: 'Вигляд і фільтри задач' }));
    const active = screen.getByRole('menuitemradio', { name: 'За нотатками' });
    expect(active).toHaveAttribute('aria-checked', 'true');
    await user.click(active);
    expect(screen.getByRole('tab', { name: 'Сьогодні' })).toHaveAttribute('aria-selected', 'true');
  });
  it('imports a pasted rich bullet list even when plain text has no markers', async () => {
    const user = userEvent.setup();
    const { addMany } = setup();
    fireEvent.paste(document.body, { clipboardData: { getData: (type: string) =>
      type === 'text/html' ? '<ul><li>Перша</li><li>Друга</li></ul>' : 'Перша Друга' } });
    expect(screen.getByText('Окремих задач · 2')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Додати задачі' }));
    await waitFor(() => expect(addMany).toHaveBeenCalledWith(['Перша', 'Друга'], localDateKey()));
  });
  it('lets users edit and remove individual imported tasks', async () => {
    const user = userEvent.setup();
    const { addMany } = setup();
    fireEvent.paste(document.body, { clipboardData: { getData: (type: string) =>
      type === 'text/plain' ? 'Вступ\n1. Перша\n2. Друга\n3. Третя' : '' } });
    const dialog = screen.getByRole('dialog', { name: 'Вставити задачі' });
    expect(within(dialog).getByRole('textbox', { name: 'Текст задачі 1' })).toHaveValue('Перша');
    await user.click(within(dialog).getByRole('button', { name: 'Прибрати задачу 2' }));
    const field = within(dialog).getByRole('textbox', { name: 'Текст задачі 2' });
    await user.clear(field);
    await user.type(field, 'Змінена');
    await user.click(within(dialog).getByRole('button', { name: 'Додати задачі' }));
    await waitFor(() => expect(addMany).toHaveBeenCalledWith(['Перша', 'Змінена'], localDateKey()));
  });
  it('imports a pasted numbered list as standalone tasks', async () => {
    const user = userEvent.setup();
    const { addMany } = setup();
    fireEvent.paste(document.body, { clipboardData: { getData: (type: string) => type === 'text/plain' ? '1. Перша\n2. Друга' : '' } });
    expect(screen.getByRole('dialog', { name: 'Вставити задачі' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Додати задачі' }));
    await waitFor(() => expect(addMany).toHaveBeenCalledWith(['Перша', 'Друга'], localDateKey()));
  });
});
