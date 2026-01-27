/**
 * Consumer encargado de suscribirse a los eventos publicados por el microservicio
 * User-Auth-Service en el exchange `auth_exchange`.
 *
 * Su función principal es procesar los eventos relacionados con usuarios
 * (creación, restablecimiento de contraseña, solicitudes de 2FA)
 * y enviar los correos electrónicos correspondientes a cada evento.
 */
import { Inject, Injectable, Logger } from '@nestjs/common';
import { RabbitSubscribe } from '@golevelup/nestjs-rabbitmq';

import { IZohoMail } from '../../zohomail/interfaces/zohomail.interface';
import { EmailErrorHandler } from '../../common/utils/error-handler.util';
import { EmailTemplateService } from '../../core/services/email-template.service';
import {
  PasswordChangedEvent,
  PasswordResetEvent,
  PasswordResetOtpEvent,
  TwoFACodeEvent,
  UserCreatedEvent,
} from '../interfaces/email-event-payload.interface';
import { RABBITMQ_QUEUES, RABBITMQ_ROUTING_KEYS } from '../constants/rabbitmq.constants';

@Injectable()
export class EmailUserAuthConsumer {
  private readonly logger = new Logger(EmailUserAuthConsumer.name);

  constructor(
    @Inject('IZohoMail') private readonly zohomail: IZohoMail,
    private readonly templateService: EmailTemplateService,
  ) {}

  /**
   * Maneja el evento `user.created`.
   * Este evento se publica cuando un nuevo usuarios ha sido registrado en el sistema.
   *
   * Acciones:
   *  - Recibe la información del nuevo usuario desde RabbitMQ.
   *  - Envía un correo con las credenciales de acceso al usuario.
   *  - Si ocurre un error, se delega al `EmailErrorHandler` para logging estructurado.
   *
   * @param event - Datos del nuevo usuario (id, nombre, correo, credenciales).
   */
  @RabbitSubscribe({
    exchange: 'users_auth_exchange',
    routingKey: RABBITMQ_ROUTING_KEYS.USER_CREATED,
    queue: RABBITMQ_QUEUES.USER_CREATED,
    createQueueIfNotExists: false,
  })
  public async handleUserCreated(event: UserCreatedEvent) {
    this.logger.log(`Evento recibido: (email.user.created) => ${JSON.stringify(event.eventId)}`);

    try {
      // Renderizar plantilla externa
      const htmlBody = this.templateService.render('user-created', {
        fullName: event.fullName,
        username: event.username,
        email: event.email,
        password: event.password,
        loginUrl: 'http://localhost:5173/auth/login',
      });

      await this.zohomail.sendEmail({
        to: event.email,
        subject: 'Credenciales de Acceso',
        body: htmlBody,
        priority: 'normal',
        tags: ['user-management', 'welcome', 'credentials'],
      });
    } catch (err: unknown) {
      EmailErrorHandler.logError(this.logger, 'handleUserCreated', event.email, err);
    }
  }

  /**
   * Maneja el evento `user.password_reset`.
   * Este evento se publica cuando un usuario solicita restablecer si contraseña.
   *
   * Acciones:
   *  - Recibe la información del usuario y el token de restablecimiento.
   *  - Envía un correo con un enlace seguro para restablecer la contraseña.
   *  - Si ocurre un error, se delega al `EmailErrorHandler`.
   *
   * @param event - Objeto con el email del usuario y el token de restablecimiento.
   */
  @RabbitSubscribe({
    exchange: 'users_auth_exchange',
    routingKey: RABBITMQ_ROUTING_KEYS.PASSWORD_RESET,
    queue: RABBITMQ_QUEUES.PASSWORD_RESET,
    createQueueIfNotExists: false,
  })
  public async handlePasswordReset(event: PasswordResetEvent) {
    this.logger.log(`Evento recibido: (email.password.reset) => ${JSON.stringify(event.eventId)}`);

    try {
      // Renderizar plantilla externa
      const htmlBody = this.templateService.render('password-reset', {
        resetUrl: `http://localhost:5173/auth/reset-password?token=${event.resetToken}`,
      });

      await this.zohomail.sendEmail({
        to: event.email,
        subject: 'Restablecimiento de Contraseña',
        body: htmlBody,
        priority: 'high',
        tags: ['authentication', 'password-reset', 'security'],
      });
    } catch (err: unknown) {
      EmailErrorHandler.logError(this.logger, 'handlePasswordReset', event.email, err);
    }
  }

  /**
   * Maneja el evento `auth.2fa`.
   * Este evento se publica cuando un usuario solicita intenta realizar un inicio de sesión.
   *
   * Acciones:
   *  - Recibe la dirección de correo y el código 2FA generado.
   *  - Envía un correo con el código de verificación al usuario.
   *  - Si ocurre un error, se delega al `EmailErrorHandler`.
   *
   * @param event - Objeto con el email del usuario y el código de verificación (2FA).
   */
  @RabbitSubscribe({
    exchange: 'users_auth_exchange',
    routingKey: RABBITMQ_ROUTING_KEYS.TWO_FA_CODE,
    queue: RABBITMQ_QUEUES.TWO_FA_CODE,
    createQueueIfNotExists: false,
  })
  public async handleTwoFACode(event: TwoFACodeEvent) {
    this.logger.log(`Evento recibido: (email.2fa.code) -> ${JSON.stringify(event.eventId)}`);

    try {
      // Renderizar plantilla externa
      const htmlBody = this.templateService.render('two-fa-code', {
        code: event.code,
      });

      await this.zohomail.sendEmail({
        to: event.email,
        subject: 'Verificación de Dos Pasos - (2FA)',
        body: htmlBody,
        priority: 'high',
        tags: ['authentication', '2fa', 'security'],
      });
    } catch (err: unknown) {
      EmailErrorHandler.logError(this.logger, 'handleTwoFACode', event.email, err);
    }
  }

  /** */
  @RabbitSubscribe({
    exchange: 'users_auth_exchange',
    routingKey: RABBITMQ_ROUTING_KEYS.PASSWORD_RESET_OTP,
    queue: RABBITMQ_QUEUES.PASSWORD_RESET_OTP,
    createQueueIfNotExists: false,
  })
  public async handlePasswordResetOtp(event: PasswordResetOtpEvent) {
    this.logger.log(
      `Evento recibido: (email.password.reset.otp) => ${JSON.stringify(event.eventId)}`,
    );

    try {
      // Renderizar plantilla externa
      const htmlBody = this.templateService.render('password-reset-otp', {
        otp: event.code,
      });

      await this.zohomail.sendEmail({
        to: event.email,
        subject: 'Verificación de Restablecimiento de Contraseña - (OTP)',
        body: htmlBody,
        priority: 'high',
        tags: ['authentication', 'password-reset', 'otp', 'security'],
      });
    } catch (err: unknown) {
      EmailErrorHandler.logError(this.logger, 'handlePasswordResetOtp', event.email, err);
    }
  }

  /** */
  @RabbitSubscribe({
    exchange: 'users_auth_exchange',
    routingKey: RABBITMQ_ROUTING_KEYS.PASSWORD_CHANGED,
    queue: RABBITMQ_QUEUES.PASSWORD_CHANGED,
    createQueueIfNotExists: false,
  })
  public async handlePasswordChanged(event: PasswordChangedEvent) {
    this.logger.log(
      `Evento recibido: (email.password.changed) => ${JSON.stringify(event.eventId)}`,
    );

    try {
      // Renderizar plantilla externa
      const htmlBody = this.templateService.render('password-changed', {
        changeDate: event.changedAt,
        email: event.email,
        supportUrl: 'http://localhost:5173/support',
      });

      await this.zohomail.sendEmail({
        to: event.email,
        subject: 'Cambio de Contraseña Exitoso',
        body: htmlBody,
        priority: 'normal',
        tags: ['authentication', 'password-changed', 'notification'],
      });
    } catch (err: unknown) {
      EmailErrorHandler.logError(this.logger, 'handlePasswordChanged', event.email, err);
    }
  }
}
