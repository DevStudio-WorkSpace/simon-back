import { validateEnv } from './env.validation';

describe('validateEnv', () => {
  it('debe aceptar una configuracion con PORT valido', () => {
    const config = { PORT: '3000' };

    expect(() => validateEnv(config)).not.toThrow();
  });

  it('debe usar el puerto por defecto cuando PORT no esta definido', () => {
    expect(() => validateEnv({})).not.toThrow();
  });

  it('debe rechazar un PORT no numerico', () => {
    expect(() => validateEnv({ PORT: 'no-es-un-puerto' })).toThrow(/PORT/);
  });

  it('debe rechazar un PORT fuera de rango', () => {
    expect(() => validateEnv({ PORT: '70000' })).toThrow(/PORT/);
  });
});
