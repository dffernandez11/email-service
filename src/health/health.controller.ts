import { Controller, Get } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import {
  HealthCheckService,
  HealthCheck,
  MongooseHealthIndicator,
  HealthCheckResult,
} from '@nestjs/terminus';
import { RabbitMQHealthIndicator } from './rabbitmq.health';

/**
 * Controlador de health check para verificar el estado de la aplicación.
 * Este endpoint es público (sin autenticación) para permitir monitoreo externo.
 */
@ApiTags('Health')
@Controller()
export class HealthController {
  constructor(
    private readonly health: HealthCheckService,
    private readonly mongooseHealth: MongooseHealthIndicator,
    private readonly rabbitmqHealth: RabbitMQHealthIndicator,
  ) {}

  /**
   * Endpoint de health check que verifica el estado de todos los servicios críticos.
   *
   * @returns Estado de salud de la aplicación incluyendo MongoDB y RabbitMQ
   */
  @Get('health')
  @HealthCheck()
  @ApiOperation({
    summary: 'Verificar el estado de salud de la aplicación',
    description:
      'Verifica el estado de MongoDB, RabbitMQ y el servicio en general. Este endpoint no requiere autenticación.',
  })
  @ApiResponse({
    status: 200,
    description: 'Servicio saludable - Todos los componentes funcionan correctamente',
    schema: {
      type: 'object',
      properties: {
        status: { type: 'string', example: 'ok' },
        info: {
          type: 'object',
          properties: {
            mongodb: {
              type: 'object',
              properties: {
                status: { type: 'string', example: 'up' },
              },
            },
            rabbitmq: {
              type: 'object',
              properties: {
                status: { type: 'string', example: 'up' },
              },
            },
          },
        },
        error: { type: 'object' },
        details: {
          type: 'object',
          properties: {
            mongodb: {
              type: 'object',
              properties: {
                status: { type: 'string', example: 'up' },
              },
            },
            rabbitmq: {
              type: 'object',
              properties: {
                status: { type: 'string', example: 'up' },
              },
            },
          },
        },
      },
    },
  })
  @ApiResponse({
    status: 503,
    description: 'Servicio no saludable - Uno o más componentes no funcionan correctamente',
    schema: {
      type: 'object',
      properties: {
        status: { type: 'string', example: 'error' },
        info: { type: 'object' },
        error: {
          type: 'object',
          properties: {
            mongodb: {
              type: 'object',
              properties: {
                status: { type: 'string', example: 'down' },
                message: { type: 'string', example: 'Connection timeout' },
              },
            },
          },
        },
        details: {
          type: 'object',
          properties: {
            mongodb: {
              type: 'object',
              properties: {
                status: { type: 'string', example: 'down' },
                message: { type: 'string', example: 'Connection timeout' },
              },
            },
            rabbitmq: {
              type: 'object',
              properties: {
                status: { type: 'string', example: 'up' },
              },
            },
          },
        },
      },
    },
  })
  async check(): Promise<HealthCheckResult> {
    return this.health.check([
      // Verificar conexión a MongoDB
      () => this.mongooseHealth.pingCheck('mongodb'),

      // Verificar conexión a RabbitMQ
      () => this.rabbitmqHealth.check('rabbitmq'),
    ]);
  }

  /**
   * Endpoint de readiness check para balanceadores de carga.
   * Verifica si la aplicación está lista para recibir tráfico.
   *
   * Diferencia con /health:
   * - /health (liveness): ¿Está viva la aplicación? → Reiniciar si falla
   * - /ready (readiness): ¿Está lista para tráfico? → Quitar del pool si falla
   *
   * @returns Estado de preparación de la aplicación
   */
  @Get('ready')
  @HealthCheck()
  @ApiOperation({
    summary: 'Verificar si la aplicación está lista para recibir tráfico',
    description:
      'Endpoint de readiness para balanceadores de carga y orquestadores. ' +
      'Verifica que todas las dependencias críticas (MongoDB, RabbitMQ) estén disponibles ' +
      'antes de permitir que el balanceador envíe tráfico a esta instancia. ' +
      'Este endpoint no requiere autenticación.',
  })
  @ApiResponse({
    status: 200,
    description: 'Aplicación lista - Puede recibir tráfico',
    schema: {
      type: 'object',
      properties: {
        status: { type: 'string', example: 'ok' },
        info: {
          type: 'object',
          properties: {
            mongodb: {
              type: 'object',
              properties: {
                status: { type: 'string', example: 'up' },
              },
            },
            rabbitmq: {
              type: 'object',
              properties: {
                status: { type: 'string', example: 'up' },
              },
            },
          },
        },
        error: { type: 'object' },
        details: {
          type: 'object',
          properties: {
            mongodb: {
              type: 'object',
              properties: {
                status: { type: 'string', example: 'up' },
              },
            },
            rabbitmq: {
              type: 'object',
              properties: {
                status: { type: 'string', example: 'up' },
              },
            },
          },
        },
      },
    },
  })
  @ApiResponse({
    status: 503,
    description: 'Aplicación no lista - No debe recibir tráfico',
    schema: {
      type: 'object',
      properties: {
        status: { type: 'string', example: 'error' },
        info: { type: 'object' },
        error: {
          type: 'object',
          properties: {
            mongodb: {
              type: 'object',
              properties: {
                status: { type: 'string', example: 'down' },
                message: { type: 'string', example: 'Connection timeout' },
              },
            },
          },
        },
        details: {
          type: 'object',
          properties: {
            mongodb: {
              type: 'object',
              properties: {
                status: { type: 'string', example: 'down' },
                message: { type: 'string', example: 'Connection timeout' },
              },
            },
            rabbitmq: {
              type: 'object',
              properties: {
                status: { type: 'string', example: 'up' },
              },
            },
          },
        },
      },
    },
  })
  async readiness(): Promise<HealthCheckResult> {
    return this.health.check([
      // Verificar conexión a MongoDB
      () => this.mongooseHealth.pingCheck('mongodb'),

      // Verificar conexión a RabbitMQ
      () => this.rabbitmqHealth.check('rabbitmq'),
    ]);
  }
}
