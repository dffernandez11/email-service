/**
 * Servicio centralizado de transporte de correos de ZohoMail.
 *
 * Implementa la interfaz `IZohoMail` para garantizar consistencia
 * y delega la lógica de envío al `ProviderFallbackService`
 */
import { Injectable } from '@nestjs/common';

import { ProviderFallbackService } from './services/provider-fallback.service';

import { IZohoMail } from '../zohomail/interfaces/zohomail.interface';
import { EmailJob } from '../common/interfaces/email-job.interface';

@Injectable()
export class ZohoMailService implements IZohoMail {
  constructor(private readonly providerFallback: ProviderFallbackService) {}

  /**
   * Envía un correo electrónico delegando en el proveedor con fallback.
   *
   * @param job - Objeto que contiene los datos del correo.
   */
  async sendEmail(job: EmailJob): Promise<void> {
    return this.providerFallback.sendEmail(job);
  }
}
