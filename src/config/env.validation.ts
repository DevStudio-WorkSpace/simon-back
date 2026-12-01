/**
 * Validacion de variables de entorno.
 *
 * Solo se valida lo necesario para esta etapa. Las variables de Supabase,
 * RP-TECH y SINOT se incorporaran cuando se definan sus contratos.
 */
export function validateEnv(
  config: Record<string, unknown>,
): Record<string, unknown> {
  const requiredStrings: string[] = [];

  for (const key of requiredStrings) {
    const value = config[key];
    if (value === undefined || value === '') {
      throw new Error(
        `Falta la variable de entorno obligatoria "${key}" en la configuracion.`,
      );
    }
  }

  const rawPort = config['PORT'];
  const port =
    typeof rawPort === 'number'
      ? rawPort
      : Number.parseInt(typeof rawPort === 'string' ? rawPort : '3000', 10);

  if (!Number.isInteger(port) || port <= 0 || port > 65535) {
    throw new Error(
      'La variable de entorno "PORT" debe ser un numero entero entre 1 y 65535.',
    );
  }

  // RP-TECH: opcional. Si se configura, URL valida y clave de 32+ caracteres.
  const urlRpTech = config['RP_TECH_URL'];
  if (typeof urlRpTech === 'string' && urlRpTech !== '') {
    let url: URL;
    try {
      url = new URL(urlRpTech);
    } catch {
      throw new Error(
        'La variable de entorno "RP_TECH_URL" no es una URL valida.',
      );
    }
    const local = ['localhost', '127.0.0.1'].includes(url.hostname);
    if (url.protocol !== 'https:' && !local) {
      throw new Error('La variable de entorno "RP_TECH_URL" debe usar https.');
    }
    const clave = config['RP_TECH_CLAVE'];
    if (typeof clave !== 'string' || clave.length < 32) {
      throw new Error(
        'La variable de entorno "RP_TECH_CLAVE" es obligatoria con RP_TECH_URL y debe tener 32 caracteres o mas.',
      );
    }
  }

  return config;
}
