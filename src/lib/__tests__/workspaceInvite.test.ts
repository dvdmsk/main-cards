import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Firestore } from 'firebase/firestore';
import { createDefaultWorkspace, createWorkspaceInvite } from '../repositories/workspaceRepository';

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  set: vi.fn(),
  update: vi.fn(),
}));

vi.mock('firebase/firestore', async (original) => ({
  ...(await original<typeof import('firebase/firestore')>()),
  doc: (_db: unknown, collection: string, id: string) => ({ collection, id }),
  runTransaction: async (_db: unknown, fn: (tx: typeof mocks) => Promise<string>) => fn(mocks),
}));

const workspace = createDefaultWorkspace({ uid: 'u1', displayName: 'Alice' });
const db = {} as Firestore;
const snapshot = (data?: object) => ({
  exists: () => data !== undefined,
  data: () => data,
});

beforeEach(() => vi.resetAllMocks());

describe('workspace invite', () => {
  it('reuses an existing invite without writing to immutable invite documents', async () => {
    mocks.get.mockResolvedValueOnce(snapshot({ ...workspace, inviteCode: 'existing' }))
      .mockResolvedValueOnce(snapshot({ workspaceId: workspace.id }));
    await expect(createWorkspaceInvite(db, workspace, 'u1')).resolves.toBe('existing');
    expect(mocks.set).not.toHaveBeenCalled();
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it('creates an invite and saves its code together', async () => {
    mocks.get.mockResolvedValueOnce(snapshot(workspace)).mockResolvedValueOnce(snapshot());
    const code = await createWorkspaceInvite(db, workspace, 'u1');
    expect(mocks.set).toHaveBeenCalledWith(
      { collection: 'invites', id: code }, expect.objectContaining({ workspaceId: workspace.id }),
    );
    expect(mocks.update).toHaveBeenCalledWith(
      { collection: 'workspaces', id: workspace.id }, { inviteCode: code },
    );
  });

  it('rejects a code belonging to another workspace', async () => {
    mocks.get.mockResolvedValueOnce(snapshot({ ...workspace, inviteCode: 'other' }))
      .mockResolvedValueOnce(snapshot({ workspaceId: 'different' }));
    await expect(createWorkspaceInvite(db, workspace, 'u1')).rejects.toThrow();
    expect(mocks.set).not.toHaveBeenCalled();
  });
});
