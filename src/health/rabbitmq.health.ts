import { Injectable } from '@nestjs/common';
import { HealthIndicatorResult } from '@nestjs/terminus';
import { AmqpConnection } from '@golevelup/nestjs-rabbitmq';

/**
 * Indicador de salud personalizado para RabbitMQ.
 * Verifica el estado de la conexión a RabbitMQ.
 *
 * Utiliza la nueva API de health indicators (NestJS Terminus v11+)
 * que retorna directamente el resultado sin usar las clases deprecadas
 * HealthIndicator y HealthCheckError.
 */
@Injectable()
export class RabbitMQHealthIndicator {
  constructor(private readonly amqpConnection: AmqpConnection) {}

  /**
   * Verifica si la conexión a RabbitMQ está activa.
   * @param key - Nombre de la clave para el resultado del health check
   * @returns Resultado del health check
   */
  check(key: string): HealthIndicatorResult {
    // Verificar si la conexión está inicializada y activa
    const isConnected = this.amqpConnection.managedConnection?.isConnected() ?? false;

    if (isConnected) {
      // Reportar estado saludable con la nueva API
      return { [key]: { status: 'up' } };
    }

    // Reportar estado no saludable lanzando un error
    throw new Error('RabbitMQ connection is not active');
  }
}
