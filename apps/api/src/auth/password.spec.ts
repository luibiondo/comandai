import { hashPassword, verifyPassword } from './password.js';

describe('password', () => {
  it('gera um hash que confere com a senha original', async () => {
    const hash = await hashPassword('senha-segura-123');
    expect(hash).toMatch(/^scrypt\$/);
    expect(hash).not.toContain('senha-segura-123');
    await expect(verifyPassword('senha-segura-123', hash)).resolves.toBe(true);
  });

  it('rejeita senha errada', async () => {
    const hash = await hashPassword('senha-segura-123');
    await expect(verifyPassword('outra-senha', hash)).resolves.toBe(false);
  });

  it('usa salt aleatório (mesma senha gera hashes diferentes)', async () => {
    const [a, b] = await Promise.all([
      hashPassword('igual'),
      hashPassword('igual'),
    ]);
    expect(a).not.toBe(b);
  });

  it('retorna false para hash malformado em vez de lançar erro', async () => {
    await expect(verifyPassword('x', 'nao-e-um-hash')).resolves.toBe(false);
    await expect(verifyPassword('x', 'scrypt$abc$8$1$salt$hash')).resolves.toBe(
      false,
    );
  });
});
