import test from 'node:test';
import assert from 'node:assert/strict';
import { canNotifyMember } from '../src/index.js';

const request = new Request('https://example.org', { headers: { Authorization: 'Bearer token' } });
const env = { FIREBASE_PROJECT_ID: 'project' };
function documents(members, cardExists = true) {
  return async (url, options) => {
    assert.equal(options.headers.Authorization, 'Bearer token');
    assert.equal(options.redirect, 'manual');
    if (url.endsWith('/cards/card')) return { ok: cardExists };
    return { ok: true, json: async () => ({ fields: { memberIds: { arrayValue: {
      values: members.map(stringValue => ({ stringValue }))
    } } } }) };
  };
}
test('only shared workspace members can notify about an existing card', async () => {
  assert.equal(await canNotifyMember(request, env, 'alice', 'bob', 'space', 'card', documents(['alice', 'bob'])), true);
  assert.equal(await canNotifyMember(request, env, 'alice', 'bob', 'space', 'card', documents(['alice'])), false);
  assert.equal(await canNotifyMember(request, env, 'alice', 'bob', 'space', 'card', documents(['bob'])), false);
  assert.equal(await canNotifyMember(request, env, 'alice', 'bob', 'space', 'card', documents(['alice', 'bob'], false)), false);
});
