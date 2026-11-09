// Sets Sonora's profile picture.  Usage:  node scripts/set-avatar.js [path-to-image]
// (defaults to assets/avatar.png). Discord only allows a couple of avatar changes per hour.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
process.loadEnvFile(path.join(ROOT, '.env'));
const file = path.resolve(process.argv[2] ?? path.join(ROOT, 'assets', 'avatar.png'));
const type = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif' }[path.extname(file).toLowerCase()];
if (!type) throw new Error('Use a .png, .jpg or .gif image.');

const res = await fetch('https://discord.com/api/v10/users/@me', {
  method: 'PATCH',
  headers: { authorization: `Bot ${process.env.DISCORD_TOKEN.trim()}`, 'content-type': 'application/json' },
  body: JSON.stringify({ avatar: `data:${type};base64,${fs.readFileSync(file).toString('base64')}` }),
});
const body = await res.json().catch(() => ({}));
if (!res.ok) {
  console.error(`Discord said no (HTTP ${res.status}):`, JSON.stringify(body));
  process.exit(1);
}
console.log(`Profile picture updated for ${body.username} (avatar id ${body.avatar}).`);
