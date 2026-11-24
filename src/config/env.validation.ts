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

  return config;
}
