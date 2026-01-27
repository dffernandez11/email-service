import { Module } from '@nestjs/common';
import { TerminusModule } from '@nestjs/terminus';
import { HttpModule } from '@nestjs/axios';
import { HealthController } from './health.controller';
import { RabbitMQHealthIndicator } from './rabbitmq.health';
import { RabbitmqModule } from '../rabbitmq/rabbitmq.module';

/**
 * Módulo de health check para monitoreo de la aplicación.
 * Proporciona endpoints para verificar el estado de los servicios críticos.
 */
@Module({
  imports: [
    TerminusModule,
    HttpModule,
    RabbitmqModule, // Importar para acceder a AmqpConnection
  ],
  controllers: [HealthController],
  providers: [RabbitMQHealthIndicator],
})
export class HealthModule {}
