/**
 * DTO (Data Transfer Object) para la entrada de datos
 * al microservicio de correo electrónico.
 *
 * Este contrato se usa en la capa de transporte (RabbitMQ y HTTP)
 * para validar la entrada antes de enviarla al servicio principal.
 */
import {
  IsArray,
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  Validate,
  ValidatorConstraint,
  ValidatorConstraintInterface,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { HtmlSanitizer } from '../../common/utils/html-sanitizer.util';

/**
 * Validador personalizado para detectar contenido HTML peligroso.
 * Rechaza correos con scripts, event handlers u otros elementos maliciosos.
 */
@ValidatorConstraint({ name: 'isNotDangerousHtml', async: false })
class IsNotDangerousHtml implements ValidatorConstraintInterface {
  validate(html: string) {
    if (!html) return true;
    return !HtmlSanitizer.containsDangerousContent(html);
  }

  defaultMessage() {
    return 'El contenido HTML contiene elementos peligrosos (scripts, event handlers, etc.)';
  }
}

/**
 * DTO para archivos adjuntos
 */
class AttachmentDto {
  @IsString()
  @IsNotEmpty()
  filename!: string;

  @IsString()
  @IsNotEmpty()
  content!: string; // Base64 encoded

  @IsOptional()
  @IsString()
  contentType?: string;
}

/**
 * Enum para prioridad de correos
 */
export enum EmailPriority {
  LOW = 'low',
  NORMAL = 'normal',
  HIGH = 'high',
}

export class SendEmailDto {
  /** Dirección de correo electrónico principal del destinatario */
  @IsEmail()
  @IsNotEmpty()
  to!: string;

  /** Lista de direcciones de correo en CC (opcional) */
  @IsOptional()
  @IsArray()
  @IsEmail({}, { each: true })
  cc?: string[];

  /** Lista de direcciones de correo en BCC (opcional) */
  @IsOptional()
  @IsArray()
  @IsEmail({}, { each: true })
  bcc?: string[];

  /** Dirección de respuesta (opcional)*/
  @IsOptional()
  @IsEmail()
  replyTo?: string;

  /**
   * Asunto del correo electrónico.
   * Si no se especifica, se usará "Notificación".
   */
  @IsOptional()
  @IsString()
  subject?: string;

  /**
   * Cuerpo dinámico principal que se insertará en la plantilla corporativa.
   * Se valida que no contenga elementos peligrosos antes de sanitizar.
   */
  @IsOptional()
  @IsString()
  @Validate(IsNotDangerousHtml)
  body: string;

  /**
   * Variables dinámicas adicionales que pueden ser usadas en la plantilla.
   * En la plantilla se reemplazarán automáticamente.
   */
  @IsOptional()
  @IsObject()
  variables?: Record<string, string>;

  /**
   * Archivos adjuntos (opcional)
   */
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AttachmentDto)
  attachments?: AttachmentDto[];

  /**
   * Prioridad del correo (opcional, por defecto: normal)
   */
  @IsOptional()
  @IsEnum(EmailPriority)
  priority?: EmailPriority;

  /**
   * Etiquetas para categorización (opcional)
   */
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];
}
