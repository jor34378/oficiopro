import dotenv from 'dotenv';

dotenv.config();

export const ENV = {
  PORT: Number(process.env.PORT) || 3000,
  IS_PROD: process.env.NODE_ENV === 'production',
  ACCESS_COOKIE_NAME: 'oficiopro_sb_access',
  REFRESH_COOKIE_NAME: 'oficiopro_sb_refresh',
  SUPABASE_URL: process.env.SUPABASE_URL?.trim() || '',
  SUPABASE_ANON_KEY: process.env.SUPABASE_ANON_KEY?.trim() || '',
  SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || '',
  MERCADOPAGO_ACCESS_TOKEN: process.env.MERCADOPAGO_ACCESS_TOKEN?.trim() || '',
  MERCADOPAGO_WEBHOOK_SECRET: process.env.MERCADOPAGO_WEBHOOK_SECRET?.trim() || '',
  APP_URL: process.env.APP_URL?.trim() || '',
  PLATFORM_USD_TO_ARS_RATE: Math.max(100, Number(process.env.PLATFORM_USD_TO_ARS_RATE) || 1200),
  BOT_INTERNAL_SECRET: process.env.BOT_INTERNAL_SECRET?.trim() || '',
};

export const PLAN_USD_PRICE = {
  pro: 7,
  business: 20,
} as const;

export function validateEnv(): void {
  const criticalVars = [
    { key: 'SUPABASE_URL', value: ENV.SUPABASE_URL },
    { key: 'SUPABASE_ANON_KEY', value: ENV.SUPABASE_ANON_KEY },
    { key: 'SUPABASE_SERVICE_ROLE_KEY', value: ENV.SUPABASE_SERVICE_ROLE_KEY },
    { key: 'MERCADOPAGO_ACCESS_TOKEN', value: ENV.MERCADOPAGO_ACCESS_TOKEN },
    { key: 'MERCADOPAGO_WEBHOOK_SECRET', value: ENV.MERCADOPAGO_WEBHOOK_SECRET },
  ] as const;

  const missing = criticalVars.filter(({ value }) => !value).map(({ key }) => key);

  if (missing.length > 0) {
    const errorMsg = `[Config Error] Faltan variables de entorno críticas: ${missing.join(', ')}`;
    if (ENV.IS_PROD) {
      console.error(`FATAL: ${errorMsg}. El servidor no puede iniciar en producción sin estas variables.`);
      throw new Error(errorMsg);
    } else {
      console.warn(`[Config Warning] Entorno no productivo: faltan variables críticas (${missing.join(', ')}).`);
    }
  }
}

// Ejecutar validación al arranque del módulo
validateEnv();
