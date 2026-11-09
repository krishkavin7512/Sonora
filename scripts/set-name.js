// Changes the bot account's username.  Usage:  node scripts/set-name.js "New Name"
// Discord allows about 2 username changes per hour. The application name (shown next to slash commands)
// is separate: change it in the Developer Portal under General Information.
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
process.loadEnvFile(path.join(ROOT, '.env'));
const username = process.argv[2]?.trim();
if (!username) throw new Error('Usage: node scripts/set-name.js "New Name"');

const res = await fetch('https://discord.com/api/v10/users/@me', {
  method: 'PATCH',
  headers: { authorization: `Bot ${process.env.DISCORD_TOKEN.trim()}`, 'content-type': 'application/json' },
  body: JSON.stringify({ username }),
});
const body = await res.json().catch(() => ({}));
if (!res.ok) {
  console.error(`Discord said no (HTTP ${res.status}):`, JSON.stringify(body));
  process.exit(1);
}
console.log(`The bot is now called ${body.username}${body.discriminator && body.discriminator !== '0' ? `#${body.discriminator}` : ''}.`);
