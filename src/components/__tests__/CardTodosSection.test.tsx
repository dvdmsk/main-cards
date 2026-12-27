import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { CardTodosSection } from '../card-detail/CardTodosSection';

describe('CardTodosSection', () => {
  it('renders todos, adds a new todo via modal, toggles, and deletes', async () => {
    const user = userEvent.setup();
    const onAddTodo = vi.fn();
    const onToggleTodo = vi.fn();
    const onDeleteTodo = vi.fn();
    const onOpenReminder = vi.fn();

    render(
      <CardTodosSection
        todos={[
          { id: 't1', text: 'Write tests', isCompleted: false },
          { id: 't2', text: 'Refactor App', isCompleted: true },
        ]}
        stats={{ total: 2, completed: 1, remaining: 1, percent: 50 }}
        reminders={{}}
        reminderError=""
        onAddTodo={onAddTodo}
        onToggleTodo={onToggleTodo}
        onDeleteTodo={onDeleteTodo}
        onOpenReminder={onOpenReminder}
      />,
    );

    expect(screen.getByText('Чекліст (1/2)')).toBeInTheDocument();
    expect(screen.getByText('50%')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Додати задачу' }));
    const dialog = screen.getByRole('dialog', { name: 'Нова задача' });
    expect(dialog).toBeInTheDocument();
    const input = screen.getByPlaceholderText('Назва задачі...');
    expect(input).toHaveFocus();
    await user.paste('Deploy app');
    expect(input).toHaveValue('Deploy app');
    await user.click(screen.getByRole('button', { name: 'Додати' }));
    expect(onAddTodo).toHaveBeenCalledWith('Deploy app');

    await user.click(screen.getByText('Write tests'));
    expect(screen.getByRole('dialog', { name: 'Деталі задачі' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Закрити' }));
    await user.click(screen.getAllByRole('button', { name: 'Позначити виконаною' })[0]);
    expect(onToggleTodo).toHaveBeenCalledWith('t1');
    await user.click(screen.getAllByRole('button', { name: 'Видалити задачу' })[0]);
    expect(onDeleteTodo).toHaveBeenCalledWith('t1');
  });

  it('opens the new task modal when pasting on a checklist control', async () => {
    const user = userEvent.setup();
    render(<CardTodosSection todos={[{ id: 't1', text: 'Existing', isCompleted: false }]}
      stats={{ total: 1, completed: 0, remaining: 1, percent: 0 }} reminders={{}} reminderError=""
      onAddTodo={vi.fn()} onToggleTodo={vi.fn()} onDeleteTodo={vi.fn()} onOpenReminder={vi.fn()} />);
    screen.getByRole('button', { name: 'Додати задачу' }).focus();
    await user.paste('Clipboard text');
    expect(screen.getByRole('dialog', { name: 'Нова задача' })).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Назва задачі...')).toHaveValue('Clipboard text');
  });

  it('keeps a single formatted list item in the task modal input', async () => {
    const user = userEvent.setup();
    const addMany = vi.fn();
    render(<CardTodosSection todos={[]} stats={{ total: 0, completed: 0, remaining: 0, percent: 0 }}
      reminders={{}} reminderError="" onAddMany={addMany} onAddTodo={vi.fn()}
      onToggleTodo={vi.fn()} onDeleteTodo={vi.fn()} onOpenReminder={vi.fn()} />);
    await user.click(screen.getByRole('button', { name: 'Додати задачу' }));
    const input = screen.getByPlaceholderText('Назва задачі...');
    await user.click(input);
    fireEvent.paste(input, { clipboardData: { getData: (type: string) =>
      type === 'text/plain' ? 'Read document' : '<ul><li>Read document</li></ul>' } });
    expect(addMany).not.toHaveBeenCalled();
  });

  it('renders direct links in checklist rows without opening task details', () => {
    render(<CardTodosSection todos={[{ id: 't1', text: 'Read https://example.org/a_b_c', isCompleted: false }]}
      stats={{ total: 1, completed: 0, remaining: 1, percent: 0 }} reminders={{}} reminderError=""
      onAddTodo={vi.fn()} onToggleTodo={vi.fn()} onDeleteTodo={vi.fn()} onOpenReminder={vi.fn()} />);
    const link = screen.getByRole('link', { name: 'https://example.org/a_b_c' });
    expect(link).toHaveAttribute('href', 'https://example.org/a_b_c');
    expect(link).toHaveAttribute('target', '_blank');
    fireEvent.click(link);
    expect(screen.queryByRole('dialog', { name: 'Деталі задачі' })).not.toBeInTheDocument();
  });

  it('supports assigning a member and triggering instant nudge in shared workspaces', async () => {
    const user = userEvent.setup();
    const onAssignTodo = vi.fn();
    const onNudgeTodo = vi.fn();

    render(
      <CardTodosSection
        todos={[{ id: 't1', text: 'Review PR', isCompleted: false, assigneeId: 'u2' }]}
        stats={{ total: 1, completed: 0, remaining: 1, percent: 0 }}
        reminders={{}}
        reminderError=""
        members={[
          { uid: 'u1', displayName: 'Alice' },
          { uid: 'u2', displayName: 'Bob' },
        ]}
        onAddTodo={vi.fn()}
        onToggleTodo={vi.fn()}
        onDeleteTodo={vi.fn()}
        onOpenReminder={vi.fn()}
        onAssignTodo={onAssignTodo}
        onNudgeTodo={onNudgeTodo}
      />,
    );

    await user.click(screen.getByText('Review PR'));
    const select = screen.getByLabelText('Виконавець');
    await user.click(select);
    await user.click(screen.getByRole('option', { name: 'Alice' }));
    await user.click(screen.getByRole('button', { name: 'Зберегти' }));
    expect(onAssignTodo).toHaveBeenCalledWith('t1', 'u1');

    await user.click(screen.getByRole('button', { name: 'Дії з задачею' }));
    await user.click(screen.getByRole('menuitem', { name: 'Надіслати push' }));
    expect(onNudgeTodo).toHaveBeenCalledWith({
      id: 't1',
      text: 'Review PR',
      isCompleted: false,
      assigneeId: 'u2',
    });
  });
});
