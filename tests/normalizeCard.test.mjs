import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

const source = await readFile(new URL('../src/lib/normalizeCard.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } }).outputText;
const { normalizeCard } = await import('data:text/javascript;base64,' + Buffer.from(compiled).toString('base64'));

test('legacy cards without lists load safely', () => {
  const card = normalizeCard({ title: 'Old card', contentMarkdown: 'Notes' }, 'old', 'default-workspace');
  assert.equal(card.title, 'Old card');
  assert.equal(card.contentMarkdown, 'Notes');
  assert.equal(card.workspaceId, 'default-workspace');
  assert.deepEqual(card.todos, []);
  assert.deepEqual(card.links, []);
  assert.deepEqual(card.images, []);
  assert.equal(card.parentId, null);
});

test('existing card data is preserved and null lists are repaired', () => {
  const todos = [{ id: 'task', text: 'Do it', isCompleted: true }];
  const card = normalizeCard({ todos, links: null, images: null, workspaceId: 'space', order: 2 }, 'id', 'default');
  assert.deepEqual(card.todos, todos);
  assert.deepEqual(card.links, []);
  assert.deepEqual(card.images, []);
  assert.equal(card.workspaceId, 'space');
  assert.equal(card.order, 2);
});
