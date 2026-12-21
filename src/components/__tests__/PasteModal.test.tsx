import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { PasteModal } from '../paste/PasteModal';

describe('PasteModal', () => {
  const workspaces = [
    { id: 'w1', userId: 'u1', name: 'Main', createdAt: '2026-01-01T00:00:00.000Z', memberIds: ['u1'], members: {} },
    { id: 'w2', userId: 'u1', name: 'Work', createdAt: '2026-01-02T00:00:00.000Z', memberIds: ['u1'], members: {} },
  ];

  it('does not render when closed', () => {
    render(
      <PasteModal
        open={false}
        defaultParentId={null}
        cards={[]}
        workspaces={workspaces}
        defaultWorkspaceId="w1"
        clipboardMode={false}
        readingClipboard={false}
        onManualPaste={vi.fn()}
        clipboardPayload={null}
        onClose={vi.fn()}
        onSave={vi.fn()}
      />,
    );

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('submits title and markdown and closes on save', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();

    render(
      <PasteModal
        open
        defaultParentId={null}
        cards={[]}
        workspaces={workspaces}
        defaultWorkspaceId="w1"
        clipboardMode={false}
        readingClipboard={false}
        onManualPaste={vi.fn()}
        clipboardPayload={null}
        onClose={onClose}
        onSave={onSave}
      />,
    );

    await user.type(screen.getByPlaceholderText('Назва карточки'), 'New Idea');
    await user.type(screen.getByLabelText('Текст'), 'Some notes');
    await user.click(screen.getByRole('button', { name: 'Зберегти карточку' }));

    expect(onSave).toHaveBeenCalledWith({
      workspaceId: 'w1',
      parentId: null,
      title: 'New Idea',
      contentMarkdown: 'Some notes',
      contentHtml: '',
      images: [],
    });
    expect(onClose).toHaveBeenCalled();
  });
});
