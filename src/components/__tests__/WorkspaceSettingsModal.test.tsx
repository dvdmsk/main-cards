import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { WorkspaceSettingsModal } from '../workspace/WorkspaceSettingsModal';

it('creates a workspace with its chosen appearance', async () => {
  const onCreate = vi.fn().mockResolvedValue(undefined);
  const user = userEvent.setup();
  render(<WorkspaceSettingsModal workspaces={[]} selectedId="" userId={null}
    onClose={vi.fn()} onSelect={vi.fn()} onCreate={onCreate} onSave={vi.fn()}
    onShare={vi.fn()} onDelete={vi.fn()} onLeave={vi.fn()} />);
  await user.click(screen.getByRole('button', { name: 'Новий простір' }));
  await user.type(screen.getByLabelText('Назва'), 'Робота');
  await user.click(screen.getByRole('button', { name: 'Колір #60a5fa' }));
  await user.click(screen.getByRole('button', { name: 'Іконка 💼' }));
  await user.click(screen.getByRole('button', { name: 'Зберегти' }));
  expect(onCreate).toHaveBeenCalledWith('Робота', expect.objectContaining({ color: '#60a5fa', icon: '💼' }));
});
