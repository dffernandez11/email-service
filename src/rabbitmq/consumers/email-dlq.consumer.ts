/**
 * Consumidor para la Dead Letter Queue (DLQ) de correos electrónicos.
 *
 * Este consumidor procesa los correos que fallaron incluso
 * después de múltiples reintentos en la cola (`email_retry_queue`)
 * y fueron redirigidos a la cola (`email_dlq_queue`).
 *
 * Su función es interceptar los mensajes de correo que no puedieron ser
 * entregados después de múltiples intentos, y procesarlos de forma adecuada:
 *  - Persistir la información del fallo en MongoDB.
 *  - Notificar al equipo de soporte con los detalles del error.
 */
import { Model } from 'mongoose';
import { InjectModel } from '@nestjs/mongoose';
import { Injectable, Logger } from '@nestjs/common';
import { RabbitSubscribe } from '@golevelup/nestjs-rabbitmq';

import { EmailJob } from '../../common/interfaces/email-job.interface';
import { FailedEmail } from '../../core/schemas/failed-email.schema';

import { NotificationService } from '../../core/services/notification.service';
import { RABBITMQ_QUEUES, RABBITMQ_ROUTING_KEYS } from '../constants/rabbitmq.constants';

@Injectable()
export class EmailDLQConsumer {
  private readonly logger = new Logger(EmailDLQConsumer.name);

  constructor(
    @InjectModel(FailedEmail.name)
    private readonly failedEmailModel: Model<FailedEmail>,
    private readonly notificationService: NotificationService,
  ) {}

  /**
   * Suscripción a la cola de Dead Letter Queue (`email_dlq_queue`).
   *
   * @param job - Contrato de datos del correo (EmailJob).
   */
  @RabbitSubscribe({
    exchange: 'email_dlq_exchange',
    routingKey: RABBITMQ_ROUTING_KEYS.EMAIL_DLQ,
    queue: RABBITMQ_QUEUES.EMAIL_DLQ,
  })
  public async handleDeadLetter(job: EmailJob & { attempts?: number }): Promise<void> {
    this.logger.error(`Correo para ${job.to} llegó a la DLQ tras ${job.attempts ?? 0} intentos.`);

    // Persistir en MongoDB
    await this.persistFailedEmail(job);

    // Notificar a soporte
    await this.notifySupport(job);

    this.logger.warn(`El mensaje para ${job.to} quedó en la DLQ. Requiere intervención manual.`);
  }

  /**
   * Persiste un correo fallido en la base de datos MongoDB cuando
   * el sistema ha agotado el número máximo de reintentos.
   *
   * Este método recibe un objeto extendido con el número de intentos
   * realizados (`attempts`) y guarda los siguientes datos:
   *  - `recipient`: dirección de destino del correo.
   *  - `subject`: asunto original del correo.
   *  - `body`: cuerpo del correo.
   *  - `attempts`: número de reintentos acumulados.
   *  - `reason`: motivo del fallo (fijo en "MAX_RETRIES_EXCEEDED")
   *
   * Este información permite auditar por qué un correo llegó a la DLQ
   * y habilita la posibilidad de reintentos manuales posteriores.
   *
   * @param job - Objeto de tipo `EmailJob` con información del correo fallido
   *              y opcionalmente el número de intentos realizados.
   */
  private async persistFailedEmail(job: EmailJob & { attempts?: number }): Promise<void> {
    try {
      await this.failedEmailModel.create({
        recipient: job.to,
        subject: job.subject,
        body: job.body,
        attempts: job.attempts ?? 0,
        reason: 'MAX_RETRIES_EXCEEDED',
        tags: job.tags || [],
      });
    } catch (err) {
      this.logger.error(`Error persistiendo. Email fallido en MongoDB:`, err);
    }
  }

  /**
   * Notifica al equipo de soporte cuando un correo falla
   * definitivamente y llega a la DLQ.
   *
   * Este método delega la lógica de envío de la notificación al
   * `NotifiacationService`, garantizando que soporte reciba la
   * información clave para actuar de manera proactiva.
   *
   * Datos enviados en la notificación:
   *  - `type`: tipo de evento (fijo en "EMAIL_FAILED").
   *  - `recipient`: dirección del destinatario original.
   *  - `subject`: asunto del correo fallido (si no existe, se usa
   *               "(Notificación) Correo fallido").
   *  - `timestamp`: fecha y hora en que se detectó el fallo.
   * @param job -Objeto de tipo `EmailJob` con información del correo fallido.
   */
  private async notifySupport(job: EmailJob): Promise<void> {
    await this.notificationService.notifySupport({
      type: 'EMAIL_FAILED',
      recipient: job.to,
      subject: job.subject ?? '(Notificación) Correo fallido',
      timestamp: new Date(),
    });
  }
}
