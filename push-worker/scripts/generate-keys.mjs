import { createECDH } from 'node:crypto';
import { writeFileSync, readFileSync } from 'node:fs';

const key = createECDH('prime256v1');
key.generateKeys();
const publicKey = key.getPublicKey().toString('base64url');
const raw = key.getPrivateKey();
const privateKey = Buffer.concat([Buffer.alloc(32 - raw.length), raw]).toString('base64url');
// Refuse to overwrite existing keys, since changing them invalidates subscriptions.
writeFileSync('.vapid-private', privateKey, { mode: 0o600, flag: 'wx' });
writeFileSync('.dev.vars', 'VAPID_PRIVATE_KEY="' + privateKey + '"\n', { mode: 0o600, flag: 'wx' });
const config = JSON.parse(readFileSync('wrangler.jsonc', 'utf8'));
config.vars.VAPID_PUBLIC_KEY = publicKey;
writeFileSync('wrangler.jsonc', JSON.stringify(config, null, 2) + '\n');
console.log('VITE_WEB_PUSH_PUBLIC_KEY=' + publicKey);
console.log('Private key saved locally in .vapid-private. Upload it using wrangler secret put.');
