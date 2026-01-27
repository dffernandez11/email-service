/**
 * Contrato para cualquier servicio de correos electrónicos de ZohoMail.
 *
 * Esta interfaz asegura que cualquier implementación de transporte (SMTP, API externa,
 * fallback entre proveedores, etc.) exponga un método unificado para enviar correos.
 */
import { EmailJob } from '../../common/interfaces/email-job.interface';

export interface IZohoMail {
  /**
   * Envía un correo electrónico usando la infraestructura de ZohoMail.
   *
   * @param job - Objeto que contiene los datos del correo (destinatario, asunto, cuerpo, etc.).
   */
  sendEmail(job: EmailJob): Promise<void>;
}
