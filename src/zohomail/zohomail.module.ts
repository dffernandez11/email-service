import { forwardRef, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';

import { ZohoMailService } from './zohomail.service';
import { ProviderFallbackService } from './services/provider-fallback.service';
import { ProviderZohoService } from './services/provider-zoho.service';
import { RabbitmqModule } from '../rabbitmq/rabbitmq.module';
import { EmailTemplateRenderer } from '../core/utils/email-template.renderer';
import retryConfig from '../config/retry.config';

@Module({
  imports: [
    ConfigModule.forFeature(retryConfig), // Importar configuración de reintentos
    // Módulo RabbittMQ
    forwardRef(() => RabbitmqModule),
  ],
  providers: [
    ZohoMailService,
    ProviderFallbackService,
    ProviderZohoService,
    EmailTemplateRenderer, // Agregar provider para ProviderZohoService
    {
      provide: 'IZohoMail', // Token de la interfaz
      useExisting: ZohoMailService, // Implementación concreta
    },
  ],
  exports: ['IZohoMail', ProviderFallbackService, ProviderZohoService],
})
export class ZohoMailModule {}
