import { describe, expect, it } from 'vitest';
import {
  createDefaultWorkspace,
  defaultWorkspaceIdForUser,
  normalizeWorkspace,
} from '../repositories/workspaceRepository';

describe('workspaceRepository helpers', () => {
  it('generates user-scoped default workspace ids', () => {
    expect(defaultWorkspaceIdForUser('uid-123')).toBe('default-uid-123');
    expect(defaultWorkspaceIdForUser(null)).toBe('default-workspace');
  });

  it('creates default workspace with member metadata', () => {
    const ws = createDefaultWorkspace({ uid: 'u1', displayName: 'Alice', email: 'a@test.com' });
    expect(ws.id).toBe('default-u1');
    expect(ws.memberIds).toEqual(['u1']);
    expect(ws.members.u1.displayName).toBe('Alice');
  });

  it('normalizes legacy workspace without memberIds', () => {
    const ws = normalizeWorkspace({ name: 'Legacy', userId: 'u1' }, 'ws-1', 'u1');
    expect(ws.memberIds).toEqual(['u1']);
    expect(ws.members.u1).toEqual({ uid: 'u1', displayName: 'Користувач' });
  });
});
