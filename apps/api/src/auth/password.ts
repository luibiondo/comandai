import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

// scrypt do node:crypto, com um dos conjuntos de parâmetros recomendados pela OWASP
// (N=2^15, r=8, p=3, ~32 MiB por hash). Os parâmetros ficam gravados no próprio hash,
// então dá para endurecê-los no futuro sem invalidar as senhas existentes.
const N = 2 ** 15;
const R = 8;
const P = 3;
const KEY_LENGTH = 64;
const SALT_LENGTH = 16;

function derive(
  password: string,
  salt: Buffer,
  n: number,
  r: number,
  p: number,
  keyLength: number,
) {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(
      password,
      salt,
      keyLength,
      { N: n, r, p, maxmem: 256 * n * r },
      (error, key) => (error ? reject(error) : resolve(key)),
    );
  });
}

/** Formato: scrypt$N$r$p$salt$hash (salt e hash em base64url). */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(SALT_LENGTH);
  const key = await derive(password, salt, N, R, P, KEY_LENGTH);
  return [
    'scrypt',
    N,
    R,
    P,
    salt.toString('base64url'),
    key.toString('base64url'),
  ].join('$');
}

export async function verifyPassword(
  password: string,
  stored: string,
): Promise<boolean> {
  const [algorithm, n, r, p, salt, hash] = stored.split('$');
  const params = [n, r, p].map(Number);
  if (
    algorithm !== 'scrypt' ||
    !salt ||
    !hash ||
    params.some((v) => !Number.isInteger(v) || v < 1)
  ) {
    return false;
  }
  const expected = Buffer.from(hash, 'base64url');
  try {
    const actual = await derive(
      password,
      Buffer.from(salt, 'base64url'),
      params[0],
      params[1],
      params[2],
      expected.length,
    );
    return timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

let dummyHash: Promise<string> | undefined;

/**
 * Hash de uma senha qualquer, usado quando o e-mail não existe: o login roda o scrypt
 * do mesmo jeito, e o tempo de resposta não revela quais e-mails estão cadastrados.
 */
export function getDummyHash(): Promise<string> {
  dummyHash ??= hashPassword('comandai-dummy-password');
  return dummyHash;
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}
