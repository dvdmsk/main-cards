import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { CardTodosSection } from '../card-detail/CardTodosSection';

describe('CardTodosSection', () => {
  it('renders todos, adds a new todo, toggles, and deletes', async () => {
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
    const input = screen.getByPlaceholderText('Додати задачу...');
    await user.type(input, 'Deploy app{enter}');
    expect(onAddTodo).toHaveBeenCalledWith('Deploy app');

    await user.click(screen.getByText('Write tests'));
    expect(screen.getByRole('dialog', { name: 'Деталі задачі' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Закрити' }));
    await user.click(screen.getAllByRole('button', { name: 'Позначити виконаною' })[0]);
    expect(onToggleTodo).toHaveBeenCalledWith('t1');
    await user.click(screen.getAllByRole('button', { name: 'Видалити задачу' })[0]);
    expect(onDeleteTodo).toHaveBeenCalledWith('t1');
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
    const select = screen.getByLabelText('Виконавець задачі');
    await user.click(select);
    await user.click(screen.getByRole('option', { name: 'Alice' }));
    expect(onAssignTodo).toHaveBeenCalledWith('t1', 'u1');

    await user.click(screen.getByRole('button', { name: 'Закрити' }));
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
