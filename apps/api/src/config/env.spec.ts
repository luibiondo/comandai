import { validateEnv } from './env.js';

const base = {
  DATABASE_URL: 'postgresql://u:p@localhost:5432/db',
  JWT_SECRET: 'a'.repeat(32),
};

describe('validateEnv', () => {
  it('aplica os padrões e converte a validade dos tokens para segundos', () => {
    const env = validateEnv(base);
    expect(env.PORT).toBe(3001);
    expect(env.NODE_ENV).toBe('development');
    expect(env.ACCESS_TOKEN_EXPIRES_IN).toBe(15 * 60);
    expect(env.REFRESH_TOKEN_EXPIRES_IN).toBe(30 * 24 * 60 * 60);
  });

  it('aceita duração em minutos, horas e dias', () => {
    expect(
      validateEnv({ ...base, ACCESS_TOKEN_EXPIRES_IN: '2h' })
        .ACCESS_TOKEN_EXPIRES_IN,
    ).toBe(7200);
    expect(
      validateEnv({ ...base, REFRESH_TOKEN_EXPIRES_IN: '7d' })
        .REFRESH_TOKEN_EXPIRES_IN,
    ).toBe(604800);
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
    expect(() =>
      validateEnv({ ...base, ACCESS_TOKEN_EXPIRES_IN: '12 horas' }),
    ).toThrow(/ACCESS_TOKEN_EXPIRES_IN/);
  });

  it('TRUST_PROXY: desligado por padrão, aceita a quantidade de proxies', () => {
    expect(validateEnv(base).TRUST_PROXY).toBe(0);
    expect(validateEnv({ ...base, TRUST_PROXY: '1' }).TRUST_PROXY).toBe(1);
    expect(() => validateEnv({ ...base, TRUST_PROXY: 'true' })).toThrow(
      /TRUST_PROXY/,
    );
  });

  it('WEB_ORIGINS: usa o padrão quando não definido e lista as origens', () => {
    expect(validateEnv(base).WEB_ORIGINS).toEqual(['http://localhost:3000']);
    expect(
      validateEnv({ ...base, WEB_ORIGINS: ' http://a.com , http://b.com,' })
        .WEB_ORIGINS,
    ).toEqual(['http://a.com', 'http://b.com']);
  });

  it.each(['', '   ', ',', ' , ,'])(
    'recusa WEB_ORIGINS vazio (%j) em vez de virar lista vazia',
    (value) => {
      expect(() => validateEnv({ ...base, WEB_ORIGINS: value })).toThrow(
        /WEB_ORIGINS/,
      );
    },
  );
});
