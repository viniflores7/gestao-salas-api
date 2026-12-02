import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { promisify } from 'node:util';
import { verifyPassword } from '../src/common/crypto/password.ts';
import { pool } from '../src/database/pool.ts';
import { createUsersRepository } from '../src/modules/users/repositories/users.repository.ts';

const run = promisify(execFile);
const email = `admin-${randomUUID()}@e2e.test`;
const password = 'admin-e2e-password';

function runSeed(env: Record<string, string>) {
  return run(process.execPath, ['scripts/db.mjs', 'seed'], {
    env: { ...process.env, ...env },
  });
}

describe('admin seed', () => {
  afterAll(async () => {
    await pool.query('DELETE FROM users WHERE email = $1', [email]);
    await pool.end();
  });

  it('creates the admin with a hashed password only once', async () => {
    const env = {
      ADMIN_NAME: 'Admin E2E',
      ADMIN_EMAIL: email,
      ADMIN_PASSWORD: password,
    };

    const first = await runSeed(env);
    const second = await runSeed(env);

    expect(first.stdout).toContain('admin user created');
    expect(second.stdout).toContain('admin user already exists, skipping');
    const admin =
      await createUsersRepository(pool).findByEmailWithPassword(email);
    expect(admin).toMatchObject({ name: 'Admin E2E', role: 'admin' });
    expect(await verifyPassword(password, admin!.passwordHash)).toBe(true);
    const { rows } = await pool.query('SELECT 1 FROM users WHERE email = $1', [
      email,
    ]);
    expect(rows).toHaveLength(1);
  });

  it('refuses to run without the admin credentials', async () => {
    await expect(
      runSeed({ ADMIN_EMAIL: '', ADMIN_PASSWORD: '' }),
    ).rejects.toMatchObject({
      stderr: expect.stringContaining(
        'ADMIN_EMAIL and ADMIN_PASSWORD must be set',
      ),
    });
  });

  it('refuses a password shorter than 8 characters', async () => {
    await expect(
      runSeed({ ADMIN_EMAIL: email, ADMIN_PASSWORD: 'short' }),
    ).rejects.toMatchObject({
      stderr: expect.stringContaining('at least 8 characters'),
    });
  });
});
