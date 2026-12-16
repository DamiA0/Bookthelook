// Sets the admin email and password.
//
//   npm run admin:password          -> saves them as secrets on the live Worker
//   npm run admin:password -- --local -> writes them to .dev.vars for local development
//
// The password is never stored, only a salted PBKDF2 hash of it.
// A random SESSION_SECRET (used to sign the login cookie) is generated too.
import { pbkdf2Sync, randomBytes } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline/promises';

const ITERATIONS = 100000; // the maximum the Workers runtime allows

function hashPassword(password) {
  const salt = randomBytes(16);
  const hash = pbkdf2Sync(password, salt, ITERATIONS, 32, 'sha256');
  return `pbkdf2$${ITERATIONS}$${salt.toString('base64')}$${hash.toString('base64')}`;
}

async function ask() {
  // Non-interactive use: ADMIN_EMAIL and ADMIN_PASSWORD environment variables.
  if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) return [process.env.ADMIN_EMAIL, process.env.ADMIN_PASSWORD];
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const email = (await rl.question('Admin email: ')).trim().toLowerCase();
  const password = await rl.question('Admin password (at least 12 characters): ');
  rl.close();
  return [email, password];
}

const [email, password] = await ask();
if (!/^\S+@\S+\.\S+$/.test(email)) throw new Error('That email does not look valid.');
if (password.length < 12) throw new Error('Use at least 12 characters.');

const secrets = {
  ADMIN_EMAIL: email.toLowerCase(),
  ADMIN_PASSWORD_HASH: hashPassword(password),
  SESSION_SECRET: randomBytes(32).toString('base64'),
};

if (process.argv.includes('--local')) {
  const body = Object.entries(secrets).map(([k, v]) => `${k}="${v}"`).join('\n');
  writeFileSync('.dev.vars', `# Local development secrets (not committed).\n${body}\n`);
  console.log('Wrote .dev.vars. Restart `npm run dev` to use the new login.');
} else {
  for (const [name, value] of Object.entries(secrets)) {
    const r = spawnSync('npx', ['wrangler', 'secret', 'put', name], { input: value, stdio: ['pipe', 'inherit', 'inherit'], shell: true });
    if (r.status !== 0) process.exit(r.status ?? 1);
  }
  console.log('Admin login saved on the live site.');
}
