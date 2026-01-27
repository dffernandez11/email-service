/**
 * HtmlSanitizer
 *
 * Utilidad centralizada para sanitización de contenido HTML en correos electrónicos.
 * Previene ataques XSS (Cross-Site Scripting) removiendo:
 * - Event handlers maliciosos (onclick, onerror, onload, etc.)
 * - Tags de script
 * - JavaScript en URLs (javascript: protocol)
 * - Iframes y objetos externos
 * - Cualquier otro contenido potencialmente peligroso
 *
 * Utiliza la librería sanitize-html con una configuración restrictiva
 * que solo permite tags y atributos seguros.
 */
import { Logger } from '@nestjs/common';
import * as sanitizeHtml from 'sanitize-html';

export class HtmlSanitizer {
  private static readonly logger = new Logger(HtmlSanitizer.name);

  /**
   * Configuración de sanitización restrictiva.
   * Solo permite tags HTML seguros y atributos específicos.
   */
  private static readonly sanitizeOptions: sanitizeHtml.IOptions = {
    // Tags HTML permitidos
    allowedTags: [
      'p',
      'br',
      'strong',
      'b',
      'em',
      'i',
      'u',
      'h1',
      'h2',
      'h3',
      'h4',
      'h5',
      'h6',
      'ul',
      'ol',
      'li',
      'a',
      'img',
      'table',
      'thead',
      'tbody',
      'tr',
      'td',
      'th',
      'div',
      'span',
      'blockquote',
      'code',
      'pre',
      'hr',
    ],

    // Atributos permitidos por tag
    allowedAttributes: {
      a: ['href', 'title', 'target'],
      img: ['src', 'alt', 'width', 'height', 'title'],
      div: ['class'],
      span: ['class'],
      td: ['colspan', 'rowspan'],
      th: ['colspan', 'rowspan'],
    },

    // Protocolos permitidos en URLs
    allowedSchemes: ['http', 'https', 'mailto'],

    // Protocolos permitidos en atributos específicos
    allowedSchemesByTag: {
      img: ['http', 'https', 'data'],
    },

    // Remover tags no permitidos (en lugar de escaparlos)
    allowedIframeHostnames: [],

    // Configuración de estilos (deshabilitado por seguridad)
    allowedStyles: {},

    // Transformaciones personalizadas
    transformTags: {
      // Asegurar que los enlaces externos abran en nueva pestaña
      a: (tagName, attribs) => {
        const href = attribs.href || '';
        if (href.startsWith('http://') || href.startsWith('https://')) {
          return {
            tagName: 'a',
            attribs: {
              ...attribs,
              target: '_blank',
              rel: 'noopener noreferrer',
            },
          };
        }
        return { tagName, attribs };
      },
    },
  };

  /**
   * Sanitiza contenido HTML removiendo elementos peligrosos.
   *
   * @param html - Contenido HTML a sanitizar
   * @param context - Contexto de la sanitización (para logging)
   * @returns HTML sanitizado y seguro
   */
  static sanitize(html: string, context?: string): string {
    if (!html) {
      return '';
    }

    try {
      const originalLength = html.length;
      const sanitized = sanitizeHtml(html, this.sanitizeOptions);
      const sanitizedLength = sanitized.length;

      // Log si se removió contenido significativo
      if (originalLength !== sanitizedLength) {
        const removed = originalLength - sanitizedLength;
        const percentage = ((removed / originalLength) * 100).toFixed(1);
        this.logger.warn(
          `Sanitized HTML${context ? ` in ${context}` : ''}: removed ${removed} characters (${percentage}% of content)`,
        );
      } else {
        this.logger.debug(
          `HTML sanitization${context ? ` in ${context}` : ''}: no dangerous content detected`,
        );
      }

      return sanitized;
    } catch (error) {
      this.logger.error(`Error sanitizing HTML${context ? ` in ${context}` : ''}:`, error);
      // En caso de error, retornar string vacío por seguridad
      return '';
    }
  }

  /**
   * Sanitiza el subject de un email para prevenir header injection.
   * Remueve caracteres de control y saltos de línea.
   *
   * @param subject - Subject del email
   * @returns Subject sanitizado
   */
  static sanitizeSubject(subject: string): string {
    if (!subject) {
      return '';
    }

    // Remover caracteres de control, saltos de línea y tabs
    const sanitized = subject
      .replace(/[\r\n\t]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    if (sanitized !== subject) {
      this.logger.warn('Sanitized email subject: removed control characters or line breaks');
    }

    return sanitized;
  }

  /**
   * Verifica si un HTML contiene elementos peligrosos sin sanitizarlo.
   * Útil para validaciones previas.
   *
   * @param html - HTML a verificar
   * @returns true si contiene elementos peligrosos
   */
  static containsDangerousContent(html: string): boolean {
    if (!html) {
      return false;
    }

    const dangerous = [
      /<script/i,
      /javascript:/i,
      /on\w+\s*=/i, // Event handlers (onclick, onerror, etc.)
      /<iframe/i,
      /<object/i,
      /<embed/i,
      /<form/i,
      /<input/i,
      /<button[^>]+onclick/i,
    ];

    return dangerous.some((pattern) => pattern.test(html));
  }
}
