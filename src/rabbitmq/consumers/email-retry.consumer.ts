/**
 * Consumidor de correos electrónicos en la cola de reintentos.
 *
 * Este consumidor escucha la cola `email_retry_queue` en RabbitMQ
 * y procesa los mensajes que no pudieron enviarse en el primer intento.
 *
 * Flujo:
 *  - Cuando un correo falla en `ProviderFallbackService`, se envía a la cola de reintentos.
 *  - Este consumidor recibe el mensaje, lo deserializa y vuelve a intentar el envío.
 *  - (Opcional) Si el envío vuelve a fallar, el mensaje puede reenviarse a la misma cola
 *    o a una Dead Letter Queue (DLQ) para análisis manual.
 *
 * Ventajas:
 *  - Asegura que ningún correo se pierda.
 *  - Proporciona tolerancia a fallos y resilencia del microservicio.
 */
import { ConfigService } from '@nestjs/config';
import { Injectable, Logger } from '@nestjs/common';
import { AmqpConnection, RabbitSubscribe } from '@golevelup/nestjs-rabbitmq';

import { EmailErrorHandler } from '../../common/utils/error-handler.util';
import { EmailJob } from '../../common/interfaces/email-job.interface';
import { ProviderZohoService } from '../../zohomail/services/provider-zoho.service';
import { RABBITMQ_QUEUES } from '../constants/rabbitmq.constants';
import { EMAIL_DEFAULTS, EMAIL_LOG_MESSAGES } from '../../common/constants/email.constants';

@Injectable()
export class EmailRetryConsumer {
  private readonly logger = new Logger(EmailRetryConsumer.name);
  private readonly EMAIL_RETRY_EXCHANGE: string;
  private readonly EMAIL_DLQ_EXCHANGE: string;
  private readonly maxAttempts: number;

  constructor(
    private readonly zohoProvider: ProviderZohoService,
    private readonly amqpConnection: AmqpConnection,
    private readonly configService: ConfigService,
  ) {
    this.EMAIL_RETRY_EXCHANGE = this.configService.getOrThrow<string>('EMAIL_RETRY_EXCHANGE');
    this.EMAIL_DLQ_EXCHANGE = this.configService.getOrThrow<string>('EMAIL_DLQ_EXCHANGE');
    this.maxAttempts = this.configService.get<number>(
      'retry.maxAttempts',
      EMAIL_DEFAULTS.MAX_RETRIES,
    );
  }

  /**
   * Suscriptor a la cola `email_retry_queue`.
   *
   * @param job - Mensaje recibido (EmailJob).
   */
  @RabbitSubscribe({
    exchange: 'email_retry_exchange',
    routingKey: 'email.retry', // cola de reintentos
    queue: RABBITMQ_QUEUES.EMAIL_RETRY, // nombre de la cola
  })
  public async handleRetryEmail(job: EmailJob & { attempts?: number }): Promise<void> {
    const attempts = (job.attempts ?? 0) + 1;

    // NO sanitizar aquí - ya viene sanitizado de EmailService
    try {
      this.logger.log(EMAIL_LOG_MESSAGES.RETRYING(job.to, attempts, this.maxAttempts));

      // Intentar reenvío directo con ProviderZohoService (sin fallback)
      await this.zohoProvider.sendEmail(job);
    } catch (err: unknown) {
      EmailErrorHandler.logError(this.logger, EmailRetryConsumer.name, job.to, err);

      if (attempts >= this.maxAttempts) {
        this.logger.error(EMAIL_LOG_MESSAGES.DLQ(job.to, this.maxAttempts));

        // Enviar a Dead Letter Queue con manejo de errores
        try {
          await this.amqpConnection.publish(this.EMAIL_DLQ_EXCHANGE, RABBITMQ_QUEUES.EMAIL_DLQ, {
            ...job,
            attempts,
          });
        } catch (publishErr: unknown) {
          this.logger.error(
            `Error al publicar en DLQ para ${job.to}: ${publishErr instanceof Error ? publishErr.message : String(publishErr)}`,
          );
          // No propagar el error - el email ya fue logueado y el fallo fue registrado
        }
      } else {
        // Reencolar en retry queue con attempts++ con manejo de errores
        try {
          await this.amqpConnection.publish(
            this.EMAIL_RETRY_EXCHANGE,
            RABBITMQ_QUEUES.EMAIL_RETRY,
            {
              ...job,
              attempts,
            },
          );
        } catch (publishErr: unknown) {
          this.logger.error(
            `Error al reencolar email para ${job.to}: ${publishErr instanceof Error ? publishErr.message : String(publishErr)}`,
          );
          // No propagar el error - el email ya fue logueado y el fallo fue registrado
        }
      }
    }
  }
}
