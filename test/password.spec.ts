import { hashPassword, verifyPassword } from '../src/common/crypto/password.ts';

describe('password hashing', () => {
  it('never stores the password in plain text', async () => {
    const hash = await hashPassword('correct-horse-battery');

    expect(hash).toMatch(/^scrypt\$[^$]+\$[^$]+$/);
    expect(hash).not.toContain('correct-horse-battery');
  });

  it('uses a random salt, so the same password gives different hashes', async () => {
    const first = await hashPassword('same-password');
    const second = await hashPassword('same-password');

    expect(first).not.toBe(second);
  });

  it('verifies only the original password', async () => {
    const hash = await hashPassword('correct-horse-battery');

    expect(await verifyPassword('correct-horse-battery', hash)).toBe(true);
    expect(await verifyPassword('wrong-password', hash)).toBe(false);
  });

  it('rejects hashes in an unknown format', async () => {
    expect(await verifyPassword('anything', 'plain-text')).toBe(false);
  });
});
