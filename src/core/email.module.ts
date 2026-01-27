import { forwardRef, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { EmailService } from './email.service';
import { NotificationService } from '../core/services/notification.service';
import { EmailTemplateService } from './services/email-template.service';

import { EmailTemplateRenderer } from './utils/email-template.renderer';

import { FailedEmail, FailedEmailSchema } from '../core/schemas/failed-email.schema';

import { EmailRetryConsumer } from '../rabbitmq/consumers/email-retry.consumer';
import { EmailDLQConsumer } from '../rabbitmq/consumers/email-dlq.consumer';
import { EmailUserAuthConsumer } from '../rabbitmq/consumers/email-user-auth.consumer';

import { ZohoMailModule } from '../zohomail/zohomail.module';
import { RabbitmqModule } from '../rabbitmq/rabbitmq.module';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: FailedEmail.name, schema: FailedEmailSchema }]),
    forwardRef(() => ZohoMailModule),
    forwardRef(() => RabbitmqModule),
  ],
  controllers: [],
  providers: [
    EmailService,
    NotificationService,
    EmailTemplateService, // Nuevo servicio para plantillas externas
    EmailTemplateRenderer,
    EmailUserAuthConsumer,
    EmailRetryConsumer,
    EmailDLQConsumer,
  ],
  exports: [EmailService, NotificationService, EmailTemplateService],
})
export class EmailModule {}
