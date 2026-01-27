/**
 * Interfaz que define el contrato por cualquier proveedor
 * de envío de correos electrónicos.
 *
 * Implementaciones concretas pueden ser SMTP, API REST, etc.
 */
import { EmailJob } from './email-job.interface';

export interface EmailProvider {
  /**
   * Envía un correo electrónico según los datos especificados en el job.
   * @param job - Datos completos del correo a envíar.
   */
  sendEmail(job: EmailJob): Promise<void>;
}
