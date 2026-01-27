/**
 * Punto de entrada principal del microservicio de envío de correos electrónicos.
 *
 * Responsabilidades:
 *  - Inicializa la aplicación NestJS con AppModule.
 *  - Aplica middlewares globales de seguridad (Helmet).
 *  - Configura CORS basándose en variables de entorno.
 *  - Aplica tuberías globales de validación para los DTOs.
 *  - Expone la documentación Swagger (solo para entornos de desarrollo/staging).
 *  - Arranca el servidor HTTP en el puerto definido.
 */

import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { ValidationPipe, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import helmet from 'helmet';

/**
 * Función principal de arranque del servicio de email
 * Configura la aplicación NestJS con todas las medidas de seguridad necesarias
 * para un entorno de producción de envío de correos electrónicos.
 */
async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const logger = new Logger('Bootstrap');

  const configService = app.get(ConfigService);
  const port = configService.get<number>('PORT', 3035);
  const nodeEnv = configService.get<string>('NODE_ENV');
  const globalPrefix = configService.get<string>('API_PREFIX', 'api/v1');

  // Seguridad con Helmet
  app.use(helmet());

  // Validaciones globales
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    }),
  );

  // CORS con headers necesarios
  app.enableCors({
    origin: (configService.get<string>('ALLOWED_ORIGINS') ?? '').split(','),
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE',
    allowedHeaders: ['Content-Type', 'x-api-key'],
  });

  // Usar prefijo desde configuración
  app.setGlobalPrefix(globalPrefix);

  // Swagger
  if (nodeEnv !== 'production') {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('Email Service')
      .setDescription('API para el envío de correos electrónicos')
      .setVersion('1.0.0')
      .addApiKey({ type: 'apiKey', name: 'x-api-key', in: 'header' }, 'x-api-key')
      .build();

    const document = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup(`${globalPrefix}/docs`, app, document);

    logger.log(`🚀 Email-Service escuchando en http://localhost:${port}/${globalPrefix}/docs`);
  }

  // Levantar servidor
  await app.listen(port);

  logger.log(`App iniciada en modo: ${nodeEnv}`);
  logger.log(`Email-Service escuchando en http://localhost:${port}/${globalPrefix}`);
}

// Iniciar la aplicación
bootstrap();
