import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { createServer } from 'node:net';
import { arch, platform, tmpdir } from 'node:os';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const repository = fileURLToPath(new URL('../../', import.meta.url));

function run(binary, args) {
  return new Promise((resolveRun, reject) => {
    const process = spawn(binary, args, { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
    let output = '';
    process.stdout.on('data', (value) => { output += value; });
    process.stderr.on('data', (value) => { output += value; });
    process.once('error', reject);
    // On Windows, PostgreSQL may inherit pg_ctl's pipes. Waiting for "close"
    // then waits for the database itself to stop instead of pg_ctl to finish.
    process.once('exit', (code) => {
      process.stdout.destroy();
      process.stderr.destroy();
      if (code === 0) resolveRun();
      else reject(new Error(output));
    });
  });
}

async function unusedPort() {
  const server = createServer();
  await new Promise((resolveListen, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolveListen);
  });
  const port = server.address().port;
  await new Promise((resolveClose) => server.close(resolveClose));
  return port;
}

// Only starts its own disposable localhost cluster. Never accepts a database URL.
export async function startLocalPostgres() {
  const runtime = process.env.INVENTORY_TEST_RUNTIME;
  if (!runtime) throw new Error('Set INVENTORY_TEST_RUNTIME to a directory containing embedded-postgres and pg. See README.md.');
  const requireRuntime = createRequire(join(resolve(runtime), 'package.json'));
  const { Client } = requireRuntime('pg');
  const packageName = `@embedded-postgres/${platform() === 'win32' ? 'windows' : platform()}-${arch()}`;
  const binaries = await import(pathToFileURL(requireRuntime.resolve(packageName)).href);
  const directory = await mkdtemp(join(tmpdir(), 'dumpling-inventory-test-'));
  const data = join(directory, 'data');
  const passwordFile = join(directory, 'password');
  const password = randomUUID();
  const port = await unusedPort();
  const clients = new Set();
  let running = false;
  const connect = async () => {
    const client = new Client({ host: '127.0.0.1', port, database: 'postgres', user: 'inventory_test', password });
    await client.connect();
    await client.query("set statement_timeout = '15s'");
    clients.add(client);
    return client;
  };
  const stop = async () => {
    await Promise.allSettled([...clients].map((client) => client.end()));
    if (running) {
      await run(binaries.pg_ctl, ['-D', data, '-m', 'fast', '-w', 'stop']);
      running = false;
    }
    const withinTemporaryDirectory = relative(resolve(tmpdir()), resolve(directory));
    if (!withinTemporaryDirectory.startsWith('dumpling-inventory-test-') || withinTemporaryDirectory.includes('..')) {
      throw new Error('Refusing to remove an unexpected temporary path');
    }
    await rm(directory, { recursive: true, force: true });
  };
  try {
    await writeFile(passwordFile, password + '\n', { mode: 0o600 });
    await run(binaries.initdb, ['-D', data, '-U', 'inventory_test', '--auth=scram-sha-256', `--pwfile=${passwordFile}`, '--locale=C', '--encoding=UTF8']);
    await rm(passwordFile);
    await run(binaries.pg_ctl, ['-D', data, '-l', join(directory, 'postgres.log'), '-o', `-h 127.0.0.1 -p ${port} -c wal_level=logical`, '-w', 'start']);
    running = true;
    const client = await connect();
    await client.query(`
      create role anon nologin;
      create role authenticated nologin;
      create role service_role nologin bypassrls;
      create schema auth;
      create function auth.role() returns text language sql stable as $$ select current_user::text $$;
      create publication supabase_realtime;
    `);
    const migrationDirectory = join(repository, 'supabase', 'migrations');
    const migrations = (await readdir(migrationDirectory)).filter((name) => name.endsWith('.sql')).sort();
    for (const migration of migrations) {
      if (process.env.INVENTORY_TEST_BASELINE === '1' && migration.startsWith('0011_')) continue;
      await client.query(await readFile(join(migrationDirectory, migration), 'utf8'));
    }
    await client.query('grant usage on schema public, auth to service_role; grant all on all tables in schema public to service_role');
    return { client, connect, stop };
  } catch (error) {
    await stop();
    throw error;
  }
}
