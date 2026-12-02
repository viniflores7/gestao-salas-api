import { hashPassword } from '../../src/common/crypto/password.ts';
import { createUsersRepository } from '../../src/modules/users/repositories/users.repository.ts';

const MIN_PASSWORD_LENGTH = 8;

export default async function seedAdmin(client) {
  const name = process.env.ADMIN_NAME || 'Administrador';
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;

  if (!email || !password) {
    throw new Error('ADMIN_EMAIL and ADMIN_PASSWORD must be set');
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new Error(
      `ADMIN_PASSWORD must have at least ${MIN_PASSWORD_LENGTH} characters`,
    );
  }

  const users = createUsersRepository(client);
  if (await users.findByEmailWithPassword(email)) {
    console.log('admin user already exists, skipping');
    return;
  }

  await users.create({
    name,
    email,
    passwordHash: await hashPassword(password),
    role: 'admin',
  });
  console.log('admin user created');
}
