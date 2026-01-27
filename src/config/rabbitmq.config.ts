/**
 * RabbitMQConfig
 *
 * Este archivo expone una función de configuración que utiliza `ConfigService`
 * para obtener la URI y otros parámetros de conexión desde variables de entorno.
 * Ahora soporta múltiples exchanges explícitos:
 *  - `USERS_AUTH_EXCHANGE`: para eventos de autenticación y gestión de usuarios (User-Auth-Service).
 *  - `EMAIL_RETRY_EXCHANGE`: para eventos que no se enviaron y hay que reintentar el envío.
 *  - `EMAIL_DLQ_EXCHANGE`: para eventos que no se lograron enviar después de hacer reintentos.
 */

import { RabbitMQConfig } from '@golevelup/nestjs-rabbitmq';
import { ConfigService } from '@nestjs/config';
import { RABBITMQ_QUEUES, RABBITMQ_ROUTING_KEYS } from '../rabbitmq/constants/rabbitmq.constants';

export const rabbitMQConfig = (configService: ConfigService): RabbitMQConfig => ({
  uri: configService.getOrThrow<string>('RABBITMQ_URI'), // URI de conexión a RabbitMQ
  /** Configuración de los exchange */
  exchanges: [
    /** Exchange para las colas de reintentos de correos */
    {
      name: configService.getOrThrow<string>('EMAIL_RETRY_EXCHANGE'),
      type: 'direct',
      options: {
        durable: true, // Sobrevive a reinicios de RabbitMQ
        autoDelete: false, // No se eliinar cuando hay bindings
        arguments: {
          'x-message-ttl': 86400000, // 1 día (en ms)
        },
      },
    },
    /** Exchange para las colas muertas de correos */
    {
      name: configService.getOrThrow<string>('EMAIL_DLQ_EXCHANGE'),
      type: 'direct',
      options: {
        durable: true, // Sobrevive a reinicios de RabbitMQ
        autoDelete: false, // No se eliinar cuando hay bindings
        arguments: {
          'x-message-ttl': 86400000, // 1 día (en ms)
        },
      },
    },
    /** Exchange para las colas del User-Auth-Service */
    {
      name: configService.getOrThrow<string>('USERS_AUTH_EXCHANGE'),
      type: 'topic', // Permite routing basado en patterns
      options: {
        durable: true, // Sobrevive a reinicios de RabbitMQ
        autoDelete: false, // No se eliinar cuando hay bindings
        arguments: {
          /** Tiempo en el que se descartan mensajes */
          'x-message-ttl': 1800000, // 30 minutos (en ms)
        },
      },
    },
  ],
  /** Configuración de las queues (colas) */
  queues: [
    {
      name: RABBITMQ_QUEUES.EMAIL_RETRY,
      exchange: configService.getOrThrow<string>('EMAIL_RETRY_EXCHANGE'),
      routingKey: RABBITMQ_ROUTING_KEYS.EMAIL_RETRY,
      options: {
        durable: true,
        autoDelete: false,
      },
    },
    {
      name: RABBITMQ_QUEUES.EMAIL_DLQ,
      exchange: configService.getOrThrow<string>('EMAIL_DLQ_EXCHANGE'),
      routingKey: RABBITMQ_ROUTING_KEYS.EMAIL_DLQ,
      options: {
        durable: true,
        autoDelete: false,
      },
    },
  ],

  /** Opciones de inicialización de conexión */
  connectionInitOptions: {
    wait: true, // Espera conexión antes de consumir
    timeout: 10000, // 10 segundos de timeout
    reject: true, // Rechazar si no se puede conectar
  },
  prefetchCount: 1,
  /** Opciones de gestión de conexión */
  connectionManagerOptions: {
    heartbeatIntervalInSeconds: 15,
    reconnectTimeInSeconds: 30,
  },
});
