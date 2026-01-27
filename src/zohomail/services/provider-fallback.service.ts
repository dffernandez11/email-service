/**
 * Servicio de fallback que implementa EmailProvider.
 *
 * Este servicio centraliza la tolerancia a fallos y selección de proveedor:
 *  - Intenta enviar correos con ZohoMail
 *  - Si falla de forma definitiva, publica el EmailJob en la cola de
 *    reintentos (RabbitMQ).
 *
 * Uso:
 *  - El `EmailService` siempre utiliza este servicio como proveedor único.
 *  - Internamente, este servicio delega en `ProviderZohoService`.
 *  - En caso de error, envía el EmailJob a la cola `email_retry_queue`
 *    para reintentos posteriores.
 *
 * Ventajas:
 *  - Evita duplicar lógica de fallback en cada proveedor.
 *  - Permite agregar nuevo proveedores en el futuro sin modificar
 *    `EmailService`.
 *  - Usa la integración nativa de NestJS con RabbitMQ a través de
 *    `@golevelup/nestjs-rabbitmq`.
 */
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AmqpConnection } from '@golevelup/nestjs-rabbitmq';

import { ProviderZohoService } from './provider-zoho.service';

import { EmailProvider } from '../../common/interfaces/email-provider.interface';
import { EmailJob } from '../../common/interfaces/email-job.interface';

import { EmailErrorHandler } from '../../common/utils/error-handler.util';
import { EMAIL_LOG_MESSAGES } from '../../common/constants/email.constants';

@Injectable()
export class ProviderFallbackService implements EmailProvider {
  private readonly logger = new Logger(ProviderFallbackService.name);
  private readonly EMAIL_RETRY_EXCHANGE: string;
  private readonly RETRY_QUEUE = 'email.retry.queue';

  constructor(
    private readonly zohoProvider: ProviderZohoService,
    private readonly amqpConnection: AmqpConnection,
    private readonly configService: ConfigService,
  ) {
    this.EMAIL_RETRY_EXCHANGE = this.configService.getOrThrow<string>('EMAIL_RETRY_EXCHANGE');
  }

  /**
   * Intenta enviar un correo usando el proveedor principal (ZohoMail).
   * Si falla, envía el EmailJob a la cola de reintentos en RabbitMQ.
   *
   * @param job - Contrato de datos del correo (EmailJob).
   */
  public async sendEmail(job: EmailJob): Promise<void> {
    try {
      this.logger.log(EMAIL_LOG_MESSAGES.SENDING(job.to));
      await this.zohoProvider.sendEmail(job);
    } catch (err: unknown) {
      // Manejo de error centralizado
      EmailErrorHandler.logError(this.logger, ProviderFallbackService.name, job.to, err);

      // Fallback => publicar en retry queue
      await this.publishRetry(job);
      throw new Error(`Envío fallido para ${job.to}. Correo en cola de reintentos.`);
    }
  }

  /**
   * Publica un EmailJob en la cola de reintentos de RabbitMQ.
   *
   * @param job - Contrato de datos del correo (EmailJob).
   */
  private async publishRetry(job: EmailJob): Promise<void> {
    try {
      await this.amqpConnection.publish(this.EMAIL_RETRY_EXCHANGE, this.RETRY_QUEUE, job);
      this.logger.warn(
        `Correo para ${job.to} enviado a la cola de reintentos: ${this.RETRY_QUEUE}.`,
      );
    } catch (err: unknown) {
      EmailErrorHandler.logError(
        this.logger,
        `${ProviderFallbackService.name} - publishRetry`,
        job.to,
        err,
      );
    }
  }
}
