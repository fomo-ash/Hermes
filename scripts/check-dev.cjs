const { execFile } = require('node:child_process');
const { existsSync, readFileSync } = require('node:fs');
const { createRequire } = require('node:module');
const { dirname, resolve } = require('node:path');
const { promisify } = require('node:util');

const apiDir = resolve(__dirname, '../apps/api');
const webDir = resolve(__dirname, '../apps/web');
const requireApi = createRequire(resolve(apiDir, 'package.json'));
const exec = promisify(execFile);
const timeout = 8_000;

// Print only known error codes so connection strings and credentials stay private.
function errorCode(error) {
  const code = error.errorCode ?? error.cause?.code ?? error.code ?? error.name;
  return typeof code === 'string' && /^[A-Z][A-Z0-9_]+$/.test(code)
    ? ` (${code})` : '';
}

async function check(name, probe) {
  try {
    console.log(`PASS ${name} — ${await probe()}`);
  } catch (error) {
    console.error(`FAIL ${name} — ${error.diagnostic ?? 'probe failed'}${errorCode(error)}`);
    process.exitCode = 1;
  }
}

function fail(diagnostic) {
  throw Object.assign(new Error(diagnostic), { diagnostic });
}

async function request(base, path) {
  return fetch(new URL(path, base), { signal: AbortSignal.timeout(timeout), redirect: 'manual' });
}

async function main() {
  const dotenv = requireApi('dotenv');
  const webEnv = {};
  for (const name of ['.env', '.env.development', '.env.local', '.env.development.local']) {
    const file = resolve(webDir, name);
    if (existsSync(file)) Object.assign(webEnv, dotenv.parse(readFileSync(file)));
  }
  const publicApiUrl = process.env.NEXT_PUBLIC_API_URL || webEnv.NEXT_PUBLIC_API_URL;
  process.chdir(apiDir);
  dotenv.config({ quiet: true });
  const webUrl = process.env.CHECK_WEB_URL || 'http://localhost:3000';
  const apiUrl = publicApiUrl || 'http://localhost:8000';

  await Promise.all([
    check('Frontend HTTP', async () => {
      const response = await request(webUrl, process.env.CHECK_WEB_PATH || '/');
      if (response.status >= 400) fail(`HTTP ${response.status}`);
      return `HTTP ${response.status}`;
    }),
    check('Frontend → API health', async () => {
      const response = await request(apiUrl, '/health');
      if (!response.ok) fail(`HTTP ${response.status}`);
      const body = await response.json().catch(() => null);
      if (body?.data?.status !== 'healthy') fail('response does not match Hermes /health');
      return 'Hermes API responded';
    }),
    check('Redis', async () => {
      if (!process.env.REDIS_URL) fail('REDIS_URL is missing');
      const Redis = requireApi('ioredis');
      const redis = new Redis(process.env.REDIS_URL, {
        lazyConnect: true, connectTimeout: timeout, commandTimeout: timeout,
        retryStrategy: () => null,
      });
      let connectionError;
      redis.on('error', (error) => { connectionError = error; });
      try {
        if (await redis.ping() !== 'PONG') fail('unexpected PING response');
        return 'PING returned PONG';
      } catch (error) {
        throw connectionError ?? error;
      } finally {
        redis.disconnect();
      }
    }),
    check('PostgreSQL migration status', async () => {
      if (!process.env.DATABASE_URL && !process.env.DATABASE_URL_UNPOOLED) fail('database URL is missing');
      const manifest = requireApi.resolve('prisma/package.json');
      const cli = resolve(dirname(manifest), requireApi(manifest).bin.prisma);
      try {
        await exec(process.execPath, [cli, 'migrate', 'status'], {
          cwd: apiDir, timeout: 15_000, windowsHide: true,
        });
      } catch (error) {
        const output = `${error.stdout}\n${error.stderr}`;
        const code = output.match(/\bP\d{4}\b/)?.[0];
        if (error.killed) fail('Prisma CLI timed out');
        if (code) fail(`Prisma CLI reported ${code}`);
        if (/not yet been applied|have not yet been applied/i.test(output)) fail('pending migrations');
        fail('Prisma CLI could not verify migrations');
      }
      return 'Prisma CLI reports migrations are up to date';
    }),
    check('API Prisma runtime', async () => {
      if (!process.env.DATABASE_URL) fail('DATABASE_URL is missing');
      try {
        await exec(process.execPath, ['--require', requireApi.resolve('tsx/cjs'), '-e', `
          const prisma = require('./src/lib/prisma.ts').default;
          (async () => {
            try {
              await prisma.conversation.findFirst({ select: { id: true } });
            } catch (error) {
              console.error(error.code ?? error.errorCode ?? 'QUERY_FAILED');
              process.exitCode = 1;
            } finally {
              await prisma.$disconnect();
            }
          })();
        `], { cwd: apiDir, timeout: 15_000, windowsHide: true });
      } catch (error) {
        const code = error.stderr?.match(/^P\d{4}$/m)?.[0];
        fail(error.killed ? 'runtime query timed out' : `Conversation query failed${code ? ` (${code})` : ''}`);
      }
      return 'Conversation table is readable through the API adapter';
    }),
  ]);
}

main().catch((error) => {
  console.error(`Could not start diagnostics${errorCode(error)}. Check workspace dependencies.`);
  process.exitCode = 1;
});
