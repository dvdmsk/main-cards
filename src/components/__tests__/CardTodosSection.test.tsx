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

    expect(screen.getByText('To-Do задачі (1/2)')).toBeInTheDocument();
    expect(screen.getByText('50%')).toBeInTheDocument();

    const input = screen.getByPlaceholderText('Додати задачу...');
    await user.type(input, 'Deploy app{enter}');
    expect(onAddTodo).toHaveBeenCalledWith('Deploy app');

    await user.click(screen.getByText('Write tests'));
    expect(onToggleTodo).toHaveBeenCalledWith('t1');

    await user.click(screen.getAllByRole('button', { name: 'Видалити задачу' })[0]);
    expect(onDeleteTodo).toHaveBeenCalledWith('t1');
  });
});
