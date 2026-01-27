/**
 * Proveedor SMTP para ZohoMail que implementa el contrato EmailProvider.
 *
 * Características:
 *  - Conexión segura usando TLS.
 *  - Reintentos automáticos con backoff exponencial (p-retry).
 *  - Compatible con el contrato interno `EmailJob`.
 *
 * Nota:
 * Esta clase se encarga solo de enviar correos electrónicos con ZohoMail.
 * No maneja fallback. Para eso existe `ProviderFallbackService`.
 */
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import * as nodemailer from 'nodemailer';
import pRetry, { FailedAttemptError } from 'p-retry';

import { EmailJob } from '../../common/interfaces/email-job.interface';
import { EmailProvider } from '../../common/interfaces/email-provider.interface';
import { EmailTemplateRenderer } from '../../core/utils/email-template.renderer';
import { EMAIL_DEFAULTS, EMAIL_LOG_MESSAGES } from '../../common/constants/email.constants';

@Injectable()
export class ProviderZohoService implements EmailProvider {
  private readonly logger = new Logger(ProviderZohoService.name);
  private transporter: nodemailer.Transporter;
  private readonly retryConfig: {
    maxAttempts: number;
    factor: number;
    minTimeout: number;
    maxTimeout: number;
  };

  constructor(
    private readonly configService: ConfigService,
    private readonly templateRenderer: EmailTemplateRenderer,
  ) {
    this.transporter = nodemailer.createTransport({
      host: this.configService.getOrThrow<string>('ZOHO_HOST'),
      port: this.configService.getOrThrow<number>('ZOHO_PORT'),
      secure: false, // STARTTLS en puerto 587
      auth: {
        user: this.configService.getOrThrow<string>('ZOHO_USER'),
        pass: this.configService.getOrThrow<string>('ZOHO_PASS'),
      },
    });

    // Cargar configuración de reintentos desde variables de entorno
    this.retryConfig = {
      maxAttempts: this.configService.get<number>('retry.maxAttempts', EMAIL_DEFAULTS.MAX_RETRIES),
      factor: this.configService.get<number>('retry.factor', EMAIL_DEFAULTS.RETRY_FACTOR),
      minTimeout: this.configService.get<number>(
        'retry.minTimeout',
        EMAIL_DEFAULTS.MIN_RETRY_TIMEOUT,
      ),
      maxTimeout: this.configService.get<number>(
        'retry.maxTimeout',
        EMAIL_DEFAULTS.MAX_RETRY_TIMEOUT,
      ),
    };
  }

  /**
   * Envía un correo electrónico usando ZohoMail.
   * Implementa reintentos automáticos con backoff exponencial.
   *
   * NOTA: NO sanitiza el contenido aquí - ya viene sanitizado de EmailService.
   * Esto evita sanitización redundante y mejora el rendimiento.
   *
   * @param job - Contrato de datos del correo (EmailJob).
   */
  async sendEmail(job: EmailJob): Promise<void> {
    // NO sanitizar aquí - ya viene sanitizado de EmailService
    const htmlContent = job.body ?? EMAIL_DEFAULTS.BODY;
    const subject = job.subject || EMAIL_DEFAULTS.SUBJECT;

    // Usar EmailTemplateRenderer para conversión a texto plano (método correcto)
    const textContent = this.templateRenderer.renderPlainText(htmlContent);

    this.logger.log(EMAIL_LOG_MESSAGES.SENDING(job.to));

    // Mapear priority a headers SMTP
    const priority = job.priority || 'normal';
    const priorityHeaders: Record<string, string> = {};

    if (priority === 'high') {
      priorityHeaders['X-Priority'] = '1';
      priorityHeaders['X-MSMail-Priority'] = 'High';
      priorityHeaders['Importance'] = 'high';
    } else if (priority === 'low') {
      priorityHeaders['X-Priority'] = '5';
      priorityHeaders['X-MSMail-Priority'] = 'Low';
      priorityHeaders['Importance'] = 'low';
    } else {
      priorityHeaders['X-Priority'] = '3';
      priorityHeaders['X-MSMail-Priority'] = 'Normal';
      priorityHeaders['Importance'] = 'normal';
    }

    await pRetry(
      async () => {
        await this.transporter.sendMail({
          from: `"${this.configService.getOrThrow<string>('ZOHO_FROM_NAME')}" <${this.configService.getOrThrow<string>('ZOHO_FROM_EMAIL')}>`,
          to: job.to,
          cc: job.cc,
          bcc: job.bcc,
          replyTo: job.replyTo,
          subject: subject,
          html: htmlContent,
          text: textContent,
          attachments: job.attachments,
          priority: priority === 'high' ? 'high' : priority === 'low' ? 'low' : 'normal',
          headers: priorityHeaders,
        });
        this.logger.log(EMAIL_LOG_MESSAGES.SENT(job.to));
      },
      {
        retries: this.retryConfig.maxAttempts,
        factor: this.retryConfig.factor,
        minTimeout: this.retryConfig.minTimeout,
        maxTimeout: this.retryConfig.maxTimeout,
        onFailedAttempt: (error: FailedAttemptError) => {
          this.logger.warn(EMAIL_LOG_MESSAGES.ERROR(job.to));
          this.logger.warn(
            `Intento ${error.attemptNumber}, reintentos restantes: ${error.retriesLeft}`,
          );
        },
      },
    );
  }
}
