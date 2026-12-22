import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { WorkspacePicker } from '../workspace/WorkspacePicker';

it('keeps the workspace picker open while its action menu is used', async () => {
  const user = userEvent.setup();
  const onDelete = vi.fn();
  render(<WorkspacePicker workspaces={[{
    id: 'space', userId: 'alice', name: 'Спільний простір', createdAt: '',
    memberIds: ['alice'], members: {},
  }]} selectedId="space" currentUserId="alice" onLeave={vi.fn()} onSelect={vi.fn()}
    onRename={vi.fn()} onDelete={onDelete} onManageMembers={vi.fn()} />);
  await user.click(screen.getByRole('button', { name: 'Спільний простір' }));
  await user.click(screen.getByRole('button', { name: 'Дії з розділом' }));
  await user.click(screen.getByRole('menuitem', { name: 'Видалити' }));
  expect(onDelete).toHaveBeenCalledWith('space');
});
