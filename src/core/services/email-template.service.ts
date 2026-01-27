/**
 * EmailTemplateService
 *
 * Servicio responsable de cargar y renderizar plantillas de email externas (.hbs).
 * Utiliza Handlebars para compilar plantillas y registrar partials reutilizables.
 *
 * Características:
 * - Carga plantillas desde el directorio templates/emails/
 * - Registra partials desde templates/partials/
 * - Compila plantillas en memoria para mejor performance
 * - Soporta variables dinámicas con escape automático de Handlebars
 */
import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { join } from 'path';
import { readFileSync, readdirSync } from 'fs';
import * as Handlebars from 'handlebars';

@Injectable()
export class EmailTemplateService implements OnModuleInit {
  private readonly logger = new Logger(EmailTemplateService.name);
  private readonly templates: Map<string, Handlebars.TemplateDelegate> = new Map();
  private readonly templatesPath = join(process.cwd(), 'templates', 'emails');
  private readonly partialsPath = join(process.cwd(), 'templates', 'partials');

  /**
   * Se ejecuta al inicializar el módulo.
   * Carga todos los partials y plantillas en memoria.
   */
  onModuleInit() {
    this.registerPartials();
    this.loadTemplates();
    this.registerHelpers();
  }

  /**
   * Registra todos los partials desde templates/partials/
   */
  private registerPartials(): void {
    try {
      const partialFiles = readdirSync(this.partialsPath).filter((file) => file.endsWith('.hbs'));

      for (const file of partialFiles) {
        const partialName = file.replace('.hbs', '');
        const partialPath = join(this.partialsPath, file);
        const partialContent = readFileSync(partialPath, 'utf-8');

        Handlebars.registerPartial(partialName, partialContent);
        this.logger.log(`Partial registrado: ${partialName}`);
      }

      this.logger.log(`${partialFiles.length} partials registrados correctamente`);
    } catch (error) {
      this.logger.error('Error registrando partials', error);
      throw error;
    }
  }

  /**
   * Carga todas las plantillas desde templates/emails/
   */
  private loadTemplates(): void {
    try {
      const templateFiles = readdirSync(this.templatesPath).filter((file) => file.endsWith('.hbs'));

      for (const file of templateFiles) {
        const templateName = file.replace('.hbs', '');
        const templatePath = join(this.templatesPath, file);
        const templateContent = readFileSync(templatePath, 'utf-8');

        const compiled = Handlebars.compile(templateContent);
        this.templates.set(templateName, compiled);

        this.logger.log(`Plantilla cargada: ${templateName}`);
      }

      this.logger.log(`${templateFiles.length} plantillas cargadas correctamente`);
    } catch (error) {
      this.logger.error('Error cargando plantillas', error);
      throw error;
    }
  }

  /**
   * Registra helpers personalizados de Handlebars
   */
  private registerHelpers(): void {
    // Helper para concatenar strings
    Handlebars.registerHelper('concat', function (...args: any[]) {
      // El último argumento es el objeto de opciones de Handlebars, lo descartamos
      void args.pop();
      // Filtrar solo strings y números
      return args.filter((arg) => typeof arg === 'string' || typeof arg === 'number').join('');
    });

    this.logger.log('Helpers de Handlebars registrados');
  }

  /**
   * Renderiza una plantilla con las variables proporcionadas.
   *
   * @param templateName - Nombre de la plantilla (sin extensión .hbs)
   * @param variables - Variables a insertar en la plantilla
   * @returns HTML renderizado
   */
  render(templateName: string, variables: Record<string, any>): string {
    const template = this.templates.get(templateName);

    if (!template) {
      const availableTemplates = Array.from(this.templates.keys()).join(', ');
      throw new Error(
        `Plantilla '${templateName}' no encontrada. Plantillas disponibles: ${availableTemplates}`,
      );
    }

    try {
      return template(variables);
    } catch (error) {
      this.logger.error(`Error renderizando plantilla '${templateName}'`, error);
      throw error;
    }
  }

  /**
   * Obtiene la lista de plantillas disponibles
   */
  getAvailableTemplates(): string[] {
    return Array.from(this.templates.keys());
  }
}
