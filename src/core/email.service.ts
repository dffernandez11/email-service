/**
 * Servicio principal para envío de correos electrónicos.
 *
 * Este servicio:
 *  - Recibe el DTO del controlador o eventos de otros microservicios.
 *  - Renderiza la plantilla corporativa con el contenido dinámico.
 *  - Construye el contrato interno `EmailJob`.
 *  - Envía el correo usando la interfaz `ITransporter`
 *    (fachada que maneja proveedores y fallback).
 */
import { Inject, Injectable, InternalServerErrorException, Logger } from '@nestjs/common';

import { EmailTemplateRenderer } from './utils/email-template.renderer';
import { IZohoMail } from '../zohomail/interfaces/zohomail.interface';
import { SendEmailDto } from './dto/send-email.dto';
import { EmailJob } from '../common/interfaces/email-job.interface';
import { HtmlSanitizer } from '../common/utils/html-sanitizer.util';
import { EMAIL_DEFAULTS } from '../common/constants/email.constants';

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);

  constructor(
    private readonly templateRenderer: EmailTemplateRenderer,
    @Inject('IZohoMail') private readonly zohomail: IZohoMail,
  ) {}

  /**
   * Procesa y envía un correo electrónico.
   * @param dto - Datos de entrada (destinatario, asunto, cuerpo dinámico, etc.).
   */
  async sendEmail(dto: SendEmailDto): Promise<void> {
    try {
      this.logger.log(`Preparando correo para ${dto.to}`);

      // Sanitizar el cuerpo del correo para prevenir XSS
      const sanitizedBody = HtmlSanitizer.sanitize(dto.body, 'EmailService.sendEmail');

      // Sanitizar el subject para prevenir header injection
      const sanitizedSubject = HtmlSanitizer.sanitizeSubject(dto.subject || EMAIL_DEFAULTS.SUBJECT);

      // Renderizar plantilla corporativa con el cuerpo dinámico sanitizado
      const htmlContent = this.templateRenderer.renderTemplate({
        EMAIL_BODY: sanitizedBody,
      });

      // Generar versión de texto plano
      const textContent = this.templateRenderer.renderPlainText(sanitizedBody);

      // Convertir attachments de Base64 a Buffer
      const attachments = dto.attachments?.map((att) => ({
        filename: att.filename,
        content: Buffer.from(att.content, 'base64'),
        contentType: att.contentType,
      }));

      // Construir EmailJob (contrato génerico interno)
      const job: EmailJob = {
        to: dto.to,
        cc: dto.cc,
        bcc: dto.bcc,
        replyTo: dto.replyTo,
        subject: sanitizedSubject,
        body: htmlContent || textContent,
        attachments,
        priority: dto.priority || 'normal',
        tags: dto.tags,
      };

      // Enviar usando la implementación inyectada de ITransporter
      this.logger.log(`Enviando correo para ${dto.to} usando implementación de IZohoMail`);
      await this.zohomail.sendEmail(job);
    } catch (error) {
      if (error instanceof Error) {
        this.logger.error(`Error enviando correo a ${dto.to}: ${error.message}`);
      } else {
        this.logger.error(`Error desconocido enviando correo a ${dto.to}`);
      }
      throw new InternalServerErrorException('No se pudo enviar el correo electrónico');
    }
  }
}
