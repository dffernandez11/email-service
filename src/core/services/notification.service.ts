/**
 * NotificationService
 *
 * Actualmente su responsabilidad principal es alertar al equipo de soporte
 * cuando ocurre un fallo en el envío de correos electrónicos.
 *
 * Este servicio centraliza la lógica de notificación, lo cual permite
 * que a futuro se puedan agregar nuevos tipos de alertas o canales
 * (Ej: SMS, mensajería instantánea, notificaciones push, etc.).
 */

import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EmailService } from '../email.service';

@Injectable()
export class NotificationService {
  private readonly logger = new Logger(NotificationService.name);

  constructor(
    private readonly configService: ConfigService,
    private readonly emailService: EmailService,
  ) {}

  /**
   * Envía una notificación al equipo de soporte.
   *
   * La notificación contiene información sobre un error ocurrido
   * en el flujo de envío de correos electrónicos (Ej: DLQ, reintentos).
   *
   * @param payload - Objeto con los detalles del error:
   *  - `type`: tipo de error que originó la notificación.
   *  - `recipient`: dirección de correo electrónico del destinatario original.
   *  - `subject`: asunto original del correo que falló.
   *  - `timestamp`: fecha y hora en que ocurrió el error.
   */
  async notifySupport(payload: {
    type: string;
    recipient: string;
    subject: string;
    timestamp: Date;
  }): Promise<void> {
    try {
      await this.emailService.sendEmail({
        to: this.configService.getOrThrow<string>('SUPPORT_EMAIL'),
        subject: `[ALERTA] ${payload.type}: Falla en envío de correo`,
        body: `
          <p><b>Destinatario:</b> ${payload.recipient}</p>
          <p><b>Asunto:</b> ${payload.subject}</p>
          <p><b>Fecha:</b> ${payload.timestamp.toISOString()}</p>
        `,
      });

      this.logger.log(
        `Notificación enviada a soporte por error con destinatario: ${payload.recipient}`,
      );
    } catch (err) {
      this.logger.error(`¡Error! No se pudo notificar a soporte:`, err);
    }
  }
}
