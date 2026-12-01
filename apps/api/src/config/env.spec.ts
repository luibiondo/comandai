import { validateEnv } from './env.js';

const base = {
  DATABASE_URL: 'postgresql://u:p@localhost:5432/db',
  JWT_SECRET: 'a'.repeat(32),
};

describe('validateEnv', () => {
  it('aplica os padrões e converte a duração do token para segundos', () => {
    const env = validateEnv(base);
    expect(env.PORT).toBe(3001);
    expect(env.NODE_ENV).toBe('development');
    expect(env.JWT_EXPIRES_IN).toBe(12 * 60 * 60);
  });

  it('aceita duração em minutos, horas e dias', () => {
    expect(validateEnv({ ...base, JWT_EXPIRES_IN: '15m' }).JWT_EXPIRES_IN).toBe(
      900,
    );
    expect(validateEnv({ ...base, JWT_EXPIRES_IN: '7d' }).JWT_EXPIRES_IN).toBe(
      604800,
    );
  });

  it('recusa JWT_SECRET curto', () => {
    expect(() => validateEnv({ ...base, JWT_SECRET: 'curto' })).toThrow(
      /JWT_SECRET/,
    );
  });

  it('recusa quando falta DATABASE_URL', () => {
    expect(() => validateEnv({ JWT_SECRET: base.JWT_SECRET })).toThrow(
      /DATABASE_URL/,
    );
  });

  it('recusa duração em formato inválido', () => {
    expect(() => validateEnv({ ...base, JWT_EXPIRES_IN: '12 horas' })).toThrow(
      /JWT_EXPIRES_IN/,
    );
  });
});
