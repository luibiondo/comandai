import { createHash, randomBytes } from 'node:crypto';

/** Token opaco de 256 bits. Vai só para o cliente; o banco guarda o hash. */
export function generateRefreshToken(): string {
  return randomBytes(32).toString('base64url');
}

/**
 * SHA-256 basta aqui (não precisa de scrypt): o token é aleatório e longo,
 * então não há dicionário para atacar. Permite buscar o token pelo hash.
 */
export function hashRefreshToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

/**
 * Por quanto tempo, depois do primeiro uso, um refresh token ainda pode ser reapresentado
 * sem ser tratado como roubo. Cobre retries de rede (resposta perdida no Wi-Fi do salão)
 * e refreshes simultâneos do mesmo app. Mesma ideia do "reuse interval" do Auth0.
 */
export const REFRESH_TOKEN_REUSE_GRACE_MS = 30_000;
