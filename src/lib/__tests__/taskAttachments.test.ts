import { describe, expect, it } from 'vitest';
import { attachmentBlob, ATTACHMENT_CHUNK_SIZE, splitAttachmentContent, MAX_ATTACHMENT_BYTES, readAttachmentFile, taskAttachmentKey } from '../taskAttachments';

describe('task attachments', () => {
  it('distinguishes standalone tasks from card todos', () => {
    expect(taskAttachmentKey('a')).toBe('task:a');
    expect(taskAttachmentKey('a', 'b')).toBe('card:b:a');
  });
  it('rejects oversized files before reading', async () => {
    const file = new File([new Uint8Array(MAX_ATTACHMENT_BYTES + 1)], 'large.bin');
    await expect(readAttachmentFile(file)).rejects.toThrow('3 МБ');
  });
  it('splits large content without losing data', () => {
    const content = 'a'.repeat(ATTACHMENT_CHUNK_SIZE + 12);
    const chunks = splitAttachmentContent(content);
    expect(chunks).toHaveLength(2);
    expect(chunks.join('')).toBe(content);
  });
  it('decodes files and rejects malformed data URLs', () => {
    expect(attachmentBlob('data:text/plain;base64,SGk=').size).toBe(2);
    expect(() => attachmentBlob('https://example.org')).toThrow();
  });
});
