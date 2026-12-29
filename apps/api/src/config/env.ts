import { z } from 'zod';

const DURATION_UNITS = { s: 1, m: 60, h: 3600, d: 86400 } as const;

/** Converte "15m", "12h", "7d" para segundos. */
const duration = z
  .string()
  .regex(
    /^\d+[smhd]$/,
    'use um número seguido de s, m, h ou d (ex.: 15m, 12h, 7d)',
  )
  .transform((value) => {
    const unit = value.at(-1) as keyof typeof DURATION_UNITS;
    return Number(value.slice(0, -1)) * DURATION_UNITS[unit];
  });

/**
 * Lista separada por vírgula (ex.: "http://a.com, http://b.com"), sem itens vazios.
 * Precisa ter ao menos uma origem: vazio (ou só vírgulas/espaços) é erro de
 * configuração, não "ninguém liberado".
 */
const originList = z
  .string()
  .transform((value) =>
    value
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
  )
  .pipe(
    z
      .array(z.string())
      .min(1, 'informe ao menos uma origem (ou remova a variável)'),
  );

export const envSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  PORT: z.coerce.number().int().positive().default(3001),
  DATABASE_URL: z.string().min(1),
  JWT_SECRET: z.string().min(32, 'precisa ter pelo menos 32 caracteres'),
  /** Validade do access token (JWT), em segundos depois da validação. */
  ACCESS_TOKEN_EXPIRES_IN: duration.prefault('15m'),
  /** Validade do refresh token, em segundos. Renovada a cada troca (rotação). */
  REFRESH_TOKEN_EXPIRES_IN: duration.prefault('30d'),
  /** Origens do portal web liberadas no CORS (lista separada por vírgula). */
  WEB_ORIGINS: originList.prefault('http://localhost:3000'),
  /**
   * Quantos proxies confiáveis existem na frente da API (`X-Forwarded-For`).
   * 0 ignora o cabeçalho. Só ligue se ninguém alcança a API sem passar por eles.
   */
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
});

export type Env = z.infer<typeof envSchema>;

/** Usado pelo ConfigModule: a API não sobe com variáveis de ambiente inválidas. */
export function validateEnv(config: Record<string, unknown>): Env {
  const result = envSchema.safeParse(config);
  if (!result.success) {
    throw new Error(
      `Variáveis de ambiente inválidas:\n${z.prettifyError(result.error)}`,
    );
  }
  return result.data;
}
