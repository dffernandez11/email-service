import { Logger } from '@nestjs/common';

export class EmailErrorHandler {
  /**
   * Formatea un error (Error | unknown) a string seguro.
   */
  static formatErrorMessage(error: unknown): string {
    return error instanceof Error ? error.message : String(error);
  }

  /**
   * Registra un error de envío de correo con logger.
   *
   * @param logger - Instancia del logger NestJS
   * @param context - Contexto de ejecución (ej: ProviderFallbackService, EmailRetryConsumer)
   * @param recipient - Dirección de correo de destino
   * @param error - Objeto de error capturado
   */
  static logError(logger: Logger, context: string, recipient: string, error: unknown): void {
    const message = this.formatErrorMessage(error);
    logger.error(`${context}: Error enviando correo para "${recipient}": ${message}`);
  }
}
