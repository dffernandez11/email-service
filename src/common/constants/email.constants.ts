/**
 * Constantes globales para el servicio de correo electrónico.
 * Centraliza valores por defecto para evitar duplicación.
 */
export const EMAIL_DEFAULTS = {
  /** Subject por defecto cuando no se especifica */
  SUBJECT: 'Notificación',

  /** Body por defecto (string vacío) */
  BODY: '',

  /** Número máximo de reintentos para envío de emails */
  MAX_RETRIES: 3,

  /** Factor de backoff exponencial para reintentos */
  RETRY_FACTOR: 2,

  /** Timeout mínimo entre reintentos (ms) */
  MIN_RETRY_TIMEOUT: 1000,

  /** Timeout máximo entre reintentos (ms) */
  MAX_RETRY_TIMEOUT: 30000,
} as const;

/**
 * Mensajes de log estandarizados
 */
export const EMAIL_LOG_MESSAGES = {
  SENDING: (recipient: string) => `Enviando correo para ${recipient}`,
  SENT: (recipient: string) => `Correo enviado a ${recipient}`,
  ERROR: (recipient: string) => `Error enviando correo para ${recipient}`,
  RETRYING: (recipient: string, attempt: number, max: number) =>
    `Reintentando envío para ${recipient}. Intento #${attempt}/${max}`,
  DLQ: (recipient: string, attempts: number) =>
    `Correo para ${recipient} falló tras ${attempts} intentos. Enviando a DLQ.`,
} as const;
