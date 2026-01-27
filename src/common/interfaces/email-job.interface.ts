/**
 * Contrato genérico para un "job" de envío de correo electrónico.
 *
 * Este contrato se utiliza internamente en el microservicio
 * para representar cualquier tipo de correo a enviar, ya sea
 * generado por evento o por llamada HTTP.
 */
export interface EmailJob {
  to: string;
  cc?: string[];
  bcc?: string[];
  replyTo?: string;
  templateId?: string; // Plantilla predefinida
  subject?: string; // Alternativa si no se usa plantilla
  body?: string; // HTML o texto plano si no se usa plantilla
  variables?: Record<string, unknown>;
  attachments?: {
    filename: string;
    content: Buffer | string;
    contentType?: string;
  }[];
  priority?: 'low' | 'normal' | 'high';
  scheduleAt?: string; // ISO 8601
  dedupeKey?: string; // Idempotencia
  tags?: string[];
}
