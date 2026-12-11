// Usage: npm run firebase:setup -- "path/to/downloaded-key.json"
import crypto from 'node:crypto';
import fs from 'node:fs';
import dotenv from 'dotenv';

const file = process.argv[2];
if (!file) {
  console.error('Key file ka path dijiye:\n  npm run firebase:setup -- "C:/Downloads/your-key.json"');
  process.exit(1);
}
let key: { project_id?: string; client_email?: string; private_key?: string };
try {
  key = JSON.parse(fs.readFileSync(file, 'utf8'));
} catch {
  console.error('Ye file padhi nahi ja saki. Path check kijiye.');
  process.exit(1);
}
if (!key.project_id || !key.client_email || !key.private_key) {
  console.error('Ye Firebase service account key file nahi hai.');
  process.exit(1);
}

const target = '.env.local';
const env: Record<string, string> = fs.existsSync(target) ? dotenv.parse(fs.readFileSync(target)) : {};
env.FIREBASE_SERVICE_ACCOUNT = Buffer.from(JSON.stringify(key)).toString('base64');
if (!env.SESSION_SECRET || env.SESSION_SECRET.length < 32) {
  env.SESSION_SECRET = crypto.randomBytes(32).toString('hex');
}
fs.writeFileSync(target, Object.entries(env).map(([k, v]) => `${k}="${v}"`).join('\n') + '\n', { mode: 0o600 });

console.log(`Ho gaya. Project "${key.project_id}" ki settings .env.local mein likh di gayi hain.`);
console.log('Ab chalaiye: npm run firebase:check');
console.log('Downloaded key file ko ab delete kar dijiye aur kisi ko mat bhejiye.');
