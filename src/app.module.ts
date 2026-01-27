/**
 * Módulo raíz de la aplicación de correos electrónicos.
 *
 * Configura:
 *  - Variables de entorno y validación.
 *  - Conexión a MongoDB.
 *  - Conexión a RabbitMQ
 *  - Módulos de dominio (Email y Transporter).
 */
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';

import { validationSchema } from './config/validation';

import { EmailModule } from './core/email.module';
import { ZohoMailModule } from './zohomail/zohomail.module';
import { RabbitmqModule } from './rabbitmq/rabbitmq.module';
import { HealthModule } from './health/health.module';

@Module({
  imports: [
    // Configuración global
    ConfigModule.forRoot({
      isGlobal: true,
      validationSchema,
    }),

    // MongoDB (conexión global)
    MongooseModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        uri: configService.getOrThrow<string>('MONGODB_URI'),
      }),
    }),

    // Módulos de dominio
    RabbitmqModule,
    EmailModule,
    ZohoMailModule,

    // Módulo de health check
    HealthModule,
  ],
})
export class AppModule {}
