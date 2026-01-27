/**
 * EmailTemplateRenderer
 *
 * Este servicio carga la plantilla `/src/core/templates/base.html` y reemplaza
 * el marcador `{{{ EMAIL_BODY }}}` con el contenido dinámico recibido, manteniendo
 * intacto los estilos, clases y estructura definidos en el archivo HTML.
 *
 * Además, genera una versión en texto plano para clientes de correo que no soportan HTML.
 *
 * NOTA: Este servicio NO sanitiza el contenido - asume que ya viene sanitizado de EmailService.
 */
import { Injectable, Logger } from '@nestjs/common';
import { join } from 'path';
import { readFileSync } from 'fs';
import { convert } from 'html-to-text';
import * as Handlebars from 'handlebars';

@Injectable()
export class EmailTemplateRenderer {
  private readonly logger = new Logger(EmailTemplateRenderer.name);
  private readonly template: Handlebars.TemplateDelegate;

  constructor() {
    try {
      // Ruta absoluta hacia la plantilla corporativa base.html
      const templatePath = join(process.cwd(), 'templates', 'base.html');

      // Precargamos la plantilla en memoria (para no leer el disco en cada correo)
      const templateSource = readFileSync(templatePath, 'utf-8');

      this.template = Handlebars.compile(templateSource);
      this.logger.log(`Plantilla cargada desde ${templatePath}`);
    } catch (error) {
      this.logger.error('No se pudo cargar la plantilla HTML', error);
      throw error;
    }
  }

  /**
   * Renderiza la plantilla corporativa e inserta las variables dinámicas.
   *
   * NOTA: Las variables deben venir ya sanitizadas de EmailService.
   * No se sanitiza nuevamente para evitar redundancia y mejorar rendimiento.
   *
   * @param variables - Diccionario de variables a reemplazar en la plantilla.
   * @returns HTML final renderizado.
   */
  renderTemplate(variables: Record<string, string>): string {
    try {
      // Las variables ya vienen sanitizadas de EmailService
      // No es necesario sanitizar nuevamente
      return this.template(variables);
    } catch (error) {
      this.logger.error('Error renderizando la plantilla HTML', error);
      throw error;
    }
  }

  /**
   * Convierte un HTML ya renderizado en su versión de texto plano.
   * Esto asegura compatibilidad con clientes de correo que no soportan HTML.
   *
   * @param html - HTML renderizado.
   * @returns Texto plano equivalente.
   */
  renderPlainText(html: string): string {
    return convert(html, { wordwrap: 130 });
  }
}
