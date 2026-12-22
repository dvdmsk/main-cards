import { useState } from 'react';
import { Check, Copy, Trash2, User as UserIcon, Users, X } from 'lucide-react';
import type { Workspace } from '../../types/card';
import { Modal } from '../ui/Modal';

interface WorkspaceMembersModalProps {
  workspace: Workspace;
  currentUserId: string | null;
  onCreateInviteLink: (workspaceId: string) => Promise<string>;
  onRemoveMember: (workspaceId: string, memberUid: string) => Promise<void>;
  onClose: () => void;
  onToast: (message: string) => void;
}

export function WorkspaceMembersModal({
  workspace,
  currentUserId,
  onCreateInviteLink,
  onRemoveMember,
  onClose,
  onToast,
}: WorkspaceMembersModalProps) {
  const [inviteUrl, setInviteUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const members = Object.values(workspace.members);

  const handleGenerateAndCopy = async () => {
    setBusy(true);
    try {
      const link = await onCreateInviteLink(workspace.id);
      setInviteUrl(link);
      try {
        await navigator.clipboard.writeText(link);
        setCopied(true);
        onToast('Інвайт-посилання скопійовано');
        setTimeout(() => setCopied(false), 2200);
      } catch {
        setCopied(false);
        onToast('Посилання створено — натисни «Копіювати» нижче');
      }
    } catch (cause) {
      onToast(cause instanceof Error ? cause.message : 'Не вдалося створити посилання');
    } finally {
      setBusy(false);
    }
  };

  const handleCopyExisting = () => {
    if (!inviteUrl) return;
    void navigator.clipboard
      ?.writeText(inviteUrl)
      .then(() => {
        setCopied(true);
        onToast('Інвайт-посилання скопійовано');
        setTimeout(() => setCopied(false), 2200);
      })
      .catch(() => onToast('Виділи посилання та скопіюй вручну'));
  };

  const handleRemove = async (memberUid: string) => {
    if (members.length <= 1) return;
    try {
      await onRemoveMember(workspace.id, memberUid);
      onToast('Учасника видалено');
    } catch {
      onToast('Не вдалося видалити учасника');
    }
  };

  return (
    <Modal
      onClose={onClose}
      ariaLabel={`Учасники простору ${workspace.name}`}
      zIndexClass="z-[110]"
      panelClassName="w-full max-w-md rounded-2xl border border-[#343d50] bg-[#161b26] p-5 shadow-2xl"
    >
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Users className="h-5 w-5 text-indigo-400" />
          <h2 className="text-lg font-semibold text-white">Спільний доступ</h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Закрити"
          className="rounded-lg p-1.5 text-slate-400 hover:bg-[#262d3d] hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <p className="mb-4 text-xs text-slate-400">
        Простір <span className="font-semibold text-slate-200">«{workspace.name}»</span>:{' '}
        {members.length > 1
          ? `спільний (${members.length} учасників)`
          : 'приватний (лише ти)'}
      </p>

      <div className="mb-4 space-y-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => void handleGenerateAndCopy()}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:opacity-60"
        >
          {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
          {busy
            ? 'Створення посилання…'
            : copied
              ? 'Посилання скопійовано!'
              : 'Згенерувати і скопіювати інвайт-посилання'}
        </button>

        {inviteUrl && (
          <div className="flex gap-1.5">
            <input
              readOnly
              value={inviteUrl}
              onFocus={(e) => e.currentTarget.select()}
              aria-label="Інвайт-посилання"
              className="min-w-0 flex-1 rounded-lg border border-[#262d3d] bg-[#0f131b] px-3 py-2 text-xs text-slate-300 outline-none"
            />
            <button
              type="button"
              onClick={handleCopyExisting}
              className="shrink-0 rounded-lg border border-[#262d3d] bg-[#1f2635] px-3 py-2 text-xs font-medium text-slate-200 hover:border-indigo-500/50 hover:text-white"
            >
              Копіювати
            </button>
          </div>
        )}
      </div>

      <div className="space-y-1.5">
        <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          Учасники ({members.length})
        </h3>
        <div className="max-h-52 space-y-1.5 overflow-y-auto">
          {members.map((member) => {
            const isMe = member.uid === currentUserId;
            return (
              <div
                key={member.uid}
                className="flex items-center justify-between gap-2 rounded-xl border border-[#262d3d] bg-[#0f131b] px-3 py-2"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  {member.photoURL ? (
                    <img
                      src={member.photoURL}
                      alt={member.displayName}
                      className="h-7 w-7 shrink-0 rounded-full object-cover"
                    />
                  ) : (
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#1f2635] text-slate-300">
                      <UserIcon className="h-3.5 w-3.5" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium text-slate-100">
                      {member.displayName} {isMe && <span className="text-indigo-400">(ти)</span>}
                    </p>
                    {member.email && (
                      <p className="truncate text-[11px] text-slate-500">{member.email}</p>
                    )}
                  </div>
                </div>
                {workspace.userId === currentUserId && members.length > 1 && !isMe && (
                  <button
                    type="button"
                    onClick={() => void handleRemove(member.uid)}
                    title="Видалити учасника"
                    aria-label={`Видалити ${member.displayName}`}
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-[#1f2635] hover:text-rose-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </Modal>
  );
}
