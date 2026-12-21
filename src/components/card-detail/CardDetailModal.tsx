import type { CardItem, WorkspaceMember } from '../../types/card';
import { CardDetailPanel } from './CardDetailPanel';

interface CardDetailModalProps {
  card: CardItem;
  userId: string | null;
  currentUserName?: string;
  workspaceName: string;
  workspaceCards: CardItem[];
  workspaceMembers?: WorkspaceMember[];
  blockEscapeClose: boolean;
  onClose: () => void;
  onUpdate: (id: string, patch: Partial<CardItem>) => void;
  onAddChild: (parentId: string) => void;
  onDelete: (id: string, mode: 'subtree' | 'reparent') => void;
  onSelectCard: (id: string) => void;
  onToast?: (message: string) => void;
}

export function CardDetailModal({
  card,
  userId,
  currentUserName,
  workspaceName,
  workspaceCards,
  workspaceMembers,
  blockEscapeClose,
  onClose,
  onUpdate,
  onAddChild,
  onDelete,
  onSelectCard,
  onToast,
}: CardDetailModalProps) {
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 sm:p-5"
      onKeyDown={(event) => {
        if (event.key === 'Escape' && !blockEscapeClose && !event.defaultPrevented) {
          onClose();
        }
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Редагування карточки"
        className="h-full w-full overflow-hidden bg-[#0d1017] shadow-2xl sm:h-[min(90vh,900px)] sm:max-w-5xl sm:rounded-2xl sm:border sm:border-[#262d3d]"
      >
        <CardDetailPanel
          key={card.id}
          card={card}
          userId={userId}
          currentUserName={currentUserName}
          workspaceName={workspaceName}
          workspaceCards={workspaceCards}
          workspaceMembers={workspaceMembers}
          onClose={onClose}
          onUpdate={onUpdate}
          onAddChild={onAddChild}
          onDelete={onDelete}
          onSelectCard={onSelectCard}
          onToast={onToast}
        />
      </div>
    </div>
  );
}
