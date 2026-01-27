import * as Joi from 'joi';

export const validationSchema = Joi.object({
  NODE_ENV: Joi.string().valid('development', 'production', 'test').default('development'),

  PORT: Joi.number().default(3035),

  // =============================
  // Zoho Mail (todos los entornos)
  // =============================
  ZOHO_HOST: Joi.string().required().messages({
    'any.required': '[ZOHO]:[HOST] Variable requerida',
  }),
  ZOHO_PORT: Joi.number().default(587),
  ZOHO_USER: Joi.string().required().messages({
    'any.required': '[ZOHO]:[USER] Variable requerida',
  }),
  ZOHO_PASS: Joi.string().required().messages({
    'any.required': '[ZOHO]:[PASSWORD] Variable requerida',
  }),
  ZOHO_FROM_NAME: Joi.string().required().messages({
    'any.required': '[ZOHO]:[FROM NAME] Variable requerida',
  }),
  ZOHO_FROM_EMAIL: Joi.string().email().required().messages({
    'any.required': '[ZOHO]:[FROM EMAIL] Variable requerida',
  }),

  // ========================
  // Configuración RabbitMQ
  // ========================
  RABBITMQ_URI: Joi.string().uri().required(),
  EMAIL_RETRY_EXCHANGE: Joi.string().default('email_retry_exchange'),
  EMAIL_DLQ_EXCHANGE: Joi.string().default('email_dlq_exchange'),
  USERS_AUTH_EXCHANGE: Joi.string().default('users_auth_exchange'),

  // ====================
  // Configuración CORS
  // ====================
  ALLOWED_ORIGINS: Joi.string().required(),

  // =======================
  // Configuración general
  // =======================
  API_PREFIX: Joi.string().default('api/v1'),

  // =======================
  // Configuración MongoDB
  // =======================
  MONGODB_URI: Joi.string().uri().required(),

  // ============================
  // Configuración de Reintentos
  // ============================
  EMAIL_MAX_RETRY_ATTEMPTS: Joi.number().integer().min(1).max(10).default(3),
  EMAIL_RETRY_FACTOR: Joi.number().integer().min(1).max(5).default(2),
  EMAIL_MIN_RETRY_TIMEOUT: Joi.number().integer().min(100).max(5000).default(1000),
  EMAIL_MAX_RETRY_TIMEOUT: Joi.number().integer().min(5000).max(60000).default(30000),

  // ============================
  // Configuración de Soporte
  // ============================
  SUPPORT_EMAIL: Joi.string().email().required().messages({
    'any.required': '[SUPPORT]:[EMAIL] Variable requerida para notificaciones DLQ',
  }),
});
