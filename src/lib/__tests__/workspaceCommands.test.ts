import { describe, expect, it } from 'vitest';
import {
  describeCommand,
  exportWorkspaceSnapshot,
  parseWorkspaceInput,
} from '../workspaceCommands';
import type { CardItem } from '../../types/card';
import type { StandaloneTask } from '../../hooks/useStandaloneTasks';

const sampleCard: CardItem = {
  id: 'c1',
  userId: 'u1',
  workspaceId: 'w1',
  parentId: null,
  order: 0,
  title: 'Project Plan',
  contentMarkdown: 'Hello',
  contentHtml: '',
  todos: [{ id: 't1', text: 'Ship v1', isCompleted: false }],
  links: [],
  images: [{ id: 'img1', dataUrl: 'data:image/png;base64,AAAA', name: 'pic.png' }],
  copiedAt: '2026-01-01',
  updatedAt: '2026-01-01',
};

const sampleTask: StandaloneTask = {
  id: 's1',
  workspaceId: 'w1',
  text: 'Buy milk',
  isCompleted: false,
};

describe('workspaceCommands', () => {
  it('exports snapshot stripping base64 image data by default', () => {
    const light = exportWorkspaceSnapshot({ id: 'w1', name: 'Work' }, [sampleCard], [sampleTask]);
    expect(light.format).toBe('mindcards-backup');
    expect(light.cards[0].images[0].dataUrl).toBe('');

    const full = exportWorkspaceSnapshot({ id: 'w1', name: 'Work' }, [sampleCard], [sampleTask], { includeImages: true });
    expect(full.cards[0].images[0].dataUrl).toBe('data:image/png;base64,AAAA');
  });

  it('parses fenced JSON command batches and describes them', () => {
    const raw = '```json\n' + JSON.stringify({
      format: 'mindcards-commands',
      version: 1,
      commands: [
        { op: 'create_note', title: 'New note' },
        { op: 'complete_task', id: 't1', noteId: 'c1', completed: true },
        { op: 'clear_workspace' },
      ],
    }) + '\n```';

    const parsed = parseWorkspaceInput(raw);
    expect(parsed.kind).toBe('commands');
    if (parsed.kind !== 'commands') return;
    expect(parsed.commands).toHaveLength(3);
    expect(parsed.warnings).toHaveLength(1);
    expect(describeCommand(parsed.commands[1], [sampleCard], [sampleTask]).label).toContain('Ship v1');
  });

  it('rejects unknown operations and malformed JSON', () => {
    expect(parseWorkspaceInput('{bad json').kind).toBe('error');
    expect(parseWorkspaceInput(JSON.stringify([{ op: 'drop_database' }])).kind).toBe('error');
  });
});
