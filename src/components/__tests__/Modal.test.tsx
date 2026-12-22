import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { CreateWorkspaceModal } from '../workspace/CreateWorkspaceModal';

it('renders the create dialog at the document root even from a sidebar', async () => {
  const onCancel = vi.fn();
  const onCreate = vi.fn();
  const user = userEvent.setup();
  const { container } = render(<aside className="w-60 overflow-hidden">
    <CreateWorkspaceModal onCancel={onCancel} onCreate={onCreate} />
  </aside>);
  const dialog = screen.getByRole('dialog', { name: 'Створити розділ' });
  expect(container.contains(dialog)).toBe(false);
  expect(document.body.contains(dialog)).toBe(true);
  await user.type(screen.getByLabelText('Назва розділу'), 'Спільний');
  await user.click(screen.getByRole('button', { name: 'Створити' }));
  expect(onCreate).toHaveBeenCalledWith('Спільний');
});
