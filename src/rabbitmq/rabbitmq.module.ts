import { RabbitMQModule } from '@golevelup/nestjs-rabbitmq';
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { rabbitMQConfig } from '../config/rabbitmq.config';

@Module({
  imports: [
    ConfigModule,
    // RabbitMQ
    RabbitMQModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: rabbitMQConfig,
    }),
  ],
  exports: [RabbitMQModule],
})
export class RabbitmqModule {}
