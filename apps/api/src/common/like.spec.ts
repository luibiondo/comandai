import { escapeLike } from './like.js';

describe('escapeLike', () => {
  it('escapa os curingas e a barra invertida', () => {
    expect(escapeLike('50%_off\\x')).toBe('50\\%\\_off\\\\x');
  });

  it('não mexe em texto comum', () => {
    expect(escapeLike('Filé à parmegiana')).toBe('Filé à parmegiana');
  });
});
