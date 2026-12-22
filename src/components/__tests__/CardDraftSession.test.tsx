import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { CardItem } from '../../types/card';
import { CardDetailModal } from '../card-detail/CardDetailModal';

vi.mock('../card-detail/CardDetailPanel', () => ({
  CardDetailPanel: ({ card, onUpdate, onClose, saveAction }: {
    card: CardItem;
    onUpdate: (id: string, patch: Partial<CardItem>) => void;
    onClose: () => void;
    saveAction: { dirty: boolean; onSave: () => void };
  }) => (
    <>
      <input aria-label="Назва" value={card.title} onChange={event => onUpdate(card.id, { title: event.target.value })} />
      <button onClick={() => onUpdate(card.id, { contentMarkdown: 'Notes' })}>Текст</button>
      <button onClick={onClose}>Закрити</button>
      <button disabled={!saveAction.dirty} onClick={saveAction.onSave}>Зберегти</button>
    </>
  ),
}));

const card: CardItem = {
  id: 'card', userId: 'user', workspaceId: 'space', parentId: null, order: 0,
  title: 'Title', contentMarkdown: '', contentHtml: '', todos: [], links: [], images: [],
  copiedAt: '2026-01-01', updatedAt: '2026-01-01',
};

function setup() {
  const onUpdate = vi.fn().mockResolvedValue(undefined);
  const onClose = vi.fn();
  render(<CardDetailModal card={card} userId={null} workspaceName="Space" workspaceCards={[card]}
    blockEscapeClose={false} onClose={onClose} onUpdate={onUpdate} onAddChild={vi.fn()}
    onDelete={vi.fn()} onSelectCard={vi.fn()} />);
  return { onUpdate, onClose, user: userEvent.setup() };
}

describe('card draft', () => {
  it('writes the combined patch only when saved', async () => {
    const { onUpdate, user } = setup();
    await user.type(screen.getByLabelText('Назва'), ' 2');
    await user.click(screen.getByText('Текст'));
    expect(onUpdate).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Зберегти' }));
    expect(onUpdate).toHaveBeenCalledOnce();
    expect(onUpdate).toHaveBeenCalledWith('card', { title: 'Title 2', contentMarkdown: 'Notes' });
  });

  it('auto-saves dirty changes on close without confirmation modal', async () => {
    const { onUpdate, onClose, user } = setup();
    await user.click(screen.getByText('Текст'));
    await user.click(screen.getByText('Закрити'));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(onUpdate).toHaveBeenCalledOnce();
    expect(onUpdate).toHaveBeenCalledWith('card', { contentMarkdown: 'Notes' });
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('closes immediately without saving when clean', async () => {
    const { onUpdate, onClose, user } = setup();
    await user.click(screen.getByText('Закрити'));
    expect(onUpdate).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledOnce();
  });
});
