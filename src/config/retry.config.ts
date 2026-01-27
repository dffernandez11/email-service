import { registerAs } from '@nestjs/config';

/**
 * Configuración de reintentos para envío de emails.
 * Soporta configuración vía variables de entorno.
 */
export default registerAs('retry', () => ({
  /**
   * Número máximo de intentos antes de enviar a DLQ
   * Variable de entorno: EMAIL_MAX_RETRY_ATTEMPTS
   * Por defecto: 3
   */
  maxAttempts: parseInt(process.env.EMAIL_MAX_RETRY_ATTEMPTS || '3', 10),

  /**
   * Factor de backoff exponencial
   * Variable de entorno: EMAIL_RETRY_FACTOR
   * Por defecto: 2
   */
  factor: parseInt(process.env.EMAIL_RETRY_FACTOR || '2', 10),

  /**
   * Timeout mínimo entre reintentos (ms)
   * Variable de entorno: EMAIL_MIN_RETRY_TIMEOUT
   * Por defecto: 1000ms (1 segundo)
   */
  minTimeout: parseInt(process.env.EMAIL_MIN_RETRY_TIMEOUT || '1000', 10),

  /**
   * Timeout máximo entre reintentos (ms)
   * Variable de entorno: EMAIL_MAX_RETRY_TIMEOUT
   * Por defecto: 30000ms (30 segundos)
   */
  maxTimeout: parseInt(process.env.EMAIL_MAX_RETRY_TIMEOUT || '30000', 10),
}));
