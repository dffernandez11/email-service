/**
 * Constantes para nombres de queues y routing keys de RabbitMQ.
 *
 * NOTA: Los exchanges YA están configurados en src/config/rabbitmq.config.ts
 * y se leen desde variables de entorno:
 * - USERS_AUTH_EXCHANGE
 * - EMAIL_RETRY_EXCHANGE
 * - EMAIL_DLQ_EXCHANGE
 *
 * Este archivo solo define constantes para queues y routing keys
 * para evitar duplicar strings en múltiples archivos.
 */

/**
 * Nombres de queues de RabbitMQ (valores fijos)
 */
export const RABBITMQ_QUEUES = {
  /** Cola para evento de usuario creado */
  USER_CREATED: 'email.user.created',

  /** Cola para evento de reset de contraseña */
  PASSWORD_RESET: 'email.password.reset',

  /** Cola para evento de código 2FA */
  TWO_FA_CODE: 'email.2fa.code',

  /** Cola para evento de OTP de reset de contraseña */
  PASSWORD_RESET_OTP: 'email.password.reset.otp',

  /** Cola para evento de contraseña cambiada */
  PASSWORD_CHANGED: 'email.password.changed',

  /** Cola de reintentos de emails (YA configurada en rabbitmq.config.ts) */
  EMAIL_RETRY: 'email.retry.queue',

  /** Dead Letter Queue para emails fallidos (YA configurada en rabbitmq.config.ts) */
  EMAIL_DLQ: 'email.dlq.queue',
} as const;

/**
 * Routing keys de RabbitMQ (valores fijos)
 */
export const RABBITMQ_ROUTING_KEYS = {
  /** Routing key para usuario creado */
  USER_CREATED: 'email.user.created',

  /** Routing key para reset de contraseña */
  PASSWORD_RESET: 'email.password.reset',

  /** Routing key para código 2FA */
  TWO_FA_CODE: 'email.2fa.code',

  /** Routing key para OTP de reset */
  PASSWORD_RESET_OTP: 'email.password.reset.otp',

  /** Routing key para contraseña cambiada */
  PASSWORD_CHANGED: 'email.password.changed',

  /** Routing key para reintentos (YA configurada en rabbitmq.config.ts) */
  EMAIL_RETRY: 'email.retry',

  /** Routing key para DLQ */
  EMAIL_DLQ: 'email.dlq',
} as const;
