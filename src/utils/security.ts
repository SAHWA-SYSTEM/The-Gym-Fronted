/**
 * Utilidades centralizadas de seguridad para el frontend de SAHWA:
 * - Escape HTML contra XSS en impresión/plantillas
 * - Sanitización de HTML enriquecido antes de v-html
 * - Validación estricta de archivos (MIME real, magic bytes, tamaño y bloqueo de ejecutables)
 */

const BLOCKED_EXTENSIONS = new Set([
  'php', 'phtml', 'phar', 'php3', 'php4', 'php5', 'php7', 'php8',
  'sh', 'bash', 'bat', 'cmd', 'com', 'exe', 'dll', 'msi', 'ps1', 'vbs',
  'js', 'mjs', 'cjs', 'ts', 'html', 'htm', 'xhtml', 'svg', 'svgz', 'xml',
  'jsp', 'jspx', 'asp', 'aspx', 'cgi', 'pl', 'py', 'rb', 'jar', 'war',
  'htaccess', 'env', 'sql', 'ini', 'config',
]);

export const SAFE_IMAGE_ACCEPT = 'image/jpeg,image/png,image/webp';
export const SAFE_VIDEO_ACCEPT = 'video/mp4,video/webm';

export function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const ALLOWED_HTML_TAGS = new Set([
  'p', 'br', 'b', 'strong', 'i', 'em', 'u', 's', 'ul', 'ol', 'li',
  'div', 'span', 'h1', 'h2', 'h3', 'h4', 'blockquote', 'hr', 'a', 'img',
]);

export function sanitizeRichHtml(rawHtml: string): string {
  if (!rawHtml || typeof rawHtml !== 'string') return '';
  if (typeof DOMParser === 'undefined') return escapeHtml(rawHtml);

  const doc = new DOMParser().parseFromString(rawHtml, 'text/html');

  const cleanNode = (node: Node): void => {
    const children = Array.from(node.childNodes);
    for (const child of children) {
      if (child.nodeType === Node.COMMENT_NODE) {
        child.remove();
        continue;
      }
      if (child.nodeType !== Node.ELEMENT_NODE) continue;

      const el = child as HTMLElement;
      const tag = el.tagName.toLowerCase();

      if (['script', 'style', 'iframe', 'object', 'embed', 'svg', 'math', 'form', 'input', 'button', 'textarea', 'link', 'meta', 'base'].includes(tag)) {
        el.remove();
        continue;
      }

      if (!ALLOWED_HTML_TAGS.has(tag)) {
        // Reemplazar etiqueta no permitida conservando sus hijos limpios
        cleanNode(el);
        const frag = doc.createDocumentFragment();
        while (el.firstChild) frag.appendChild(el.firstChild);
        el.replaceWith(frag);
        continue;
      }

      for (const attr of Array.from(el.attributes)) {
        const name = attr.name.toLowerCase();
        const val = attr.value.trim();

        if (name.startsWith('on')) {
          el.removeAttribute(attr.name);
          continue;
        }

        if (tag === 'a' && (name === 'href' || name === 'target' || name === 'rel')) {
          if (name === 'href' && !/^(https?:\/\/|mailto:)/i.test(val)) {
            el.removeAttribute(attr.name);
          }
          continue;
        }

        if (tag === 'img' && (name === 'src' || name === 'alt' || name === 'style')) {
          if (
            name === 'src' &&
            !/^(https:\/\/|data:image\/(jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=\s]+$)/i.test(val)
          ) {
            el.removeAttribute(attr.name);
          }
          if (name === 'style') {
            const safeStyle = sanitizeInlineStyle(val);
            if (safeStyle) el.setAttribute('style', safeStyle);
            else el.removeAttribute(attr.name);
          }
          continue;
        }

        if (name === 'style') {
          const safeStyle = sanitizeInlineStyle(val);
          if (safeStyle) el.setAttribute('style', safeStyle);
          else el.removeAttribute(attr.name);
          continue;
        }

        el.removeAttribute(attr.name);
      }

      if (tag === 'a' && el.hasAttribute('href')) {
        el.setAttribute('rel', 'noopener noreferrer');
        el.setAttribute('target', '_blank');
      }

      cleanNode(el);
    }
  };

  cleanNode(doc.body);
  return doc.body.innerHTML;
}

const SAFE_CSS_PROPS = new Set([
  'color', 'background-color', 'font-weight', 'font-style', 'text-decoration',
  'text-align', 'font-size', 'line-height', 'margin', 'margin-top', 'margin-bottom',
  'margin-left', 'margin-right', 'padding', 'border-radius', 'max-width', 'width',
  'height', 'display', 'word-break',
]);

function sanitizeInlineStyle(raw: string): string {
  if (!raw || raw.includes('\\') || /expression|url\s*\(|javascript:|behavior:|@import/i.test(raw)) {
    return '';
  }
  const kept: string[] = [];
  for (const decl of raw.split(';')) {
    const idx = decl.indexOf(':');
    if (idx <= 0) continue;
    const prop = decl.slice(0, idx).trim().toLowerCase();
    const val = decl.slice(idx + 1).trim();
    if (!SAFE_CSS_PROPS.has(prop) || !val || /[{}<>]/.test(val)) continue;
    if (prop === 'display' && !/^(block|inline|inline-block|none)$/i.test(val)) continue;
    kept.push(`${prop}:${val}`);
  }
  return kept.join(';');
}

function hasBlockedExtension(filename: string): boolean {
  if (!filename || filename.includes('\0')) return true;
  const parts = filename.toLowerCase().split('.');
  if (parts.length <= 1) return false;
  parts.shift();
  return parts.some((ext) => BLOCKED_EXTENSIONS.has(ext.trim()));
}

async function readFileHeader(file: File, length = 16): Promise<Uint8Array> {
  const buf = await file.slice(0, length).arrayBuffer();
  return new Uint8Array(buf);
}

function detectImageMagic(bytes: Uint8Array): string | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg';
  }
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 &&
    bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a
  ) {
    return 'image/png';
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
    bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
  ) {
    return 'image/webp';
  }
  if (
    bytes.length >= 6 &&
    bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38 &&
    (bytes[4] === 0x37 || bytes[4] === 0x39) && bytes[5] === 0x61
  ) {
    return 'image/gif';
  }
  return null;
}

function detectVideoMagic(bytes: Uint8Array): string | null {
  if (
    bytes.length >= 12 &&
    bytes[4] === 0x66 && bytes[5] === 0x74 && bytes[6] === 0x79 && bytes[7] === 0x70
  ) {
    return 'video/mp4';
  }
  if (
    bytes.length >= 4 &&
    bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3
  ) {
    return 'video/webm';
  }
  return null;
}

export interface FileValidationResult {
  ok: boolean;
  error?: string;
  detectedMime?: string;
}

export async function validateImageFile(
  file: File,
  options: { maxBytes?: number; allowGif?: boolean } = {}
): Promise<FileValidationResult> {
  const maxBytes = options.maxBytes ?? 3 * 1024 * 1024;
  const allowGif = options.allowGif ?? false;

  if (!file || !(file instanceof File)) {
    return { ok: false, error: 'Archivo inválido.' };
  }
  if (hasBlockedExtension(file.name)) {
    return { ok: false, error: 'Archivo bloqueado por políticas de seguridad.' };
  }
  if (file.size <= 0 || file.size > maxBytes) {
    const mb = (maxBytes / (1024 * 1024)).toFixed(maxBytes % (1024 * 1024) === 0 ? 0 : 1);
    return { ok: false, error: `La imagen no debe superar ${mb} MB.` };
  }

  const allowed = allowGif
    ? new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
    : new Set(['image/jpeg', 'image/png', 'image/webp']);

  if (file.type && !allowed.has(file.type.toLowerCase())) {
    return { ok: false, error: 'Formato no permitido. Usa únicamente JPG, PNG o WebP.' };
  }

  const bytes = await readFileHeader(file, 16);
  const magic = detectImageMagic(bytes);
  if (!magic || !allowed.has(magic)) {
    return { ok: false, error: 'El archivo no corresponde a una imagen válida (JPG, PNG o WebP).' };
  }

  return { ok: true, detectedMime: magic };
}

export async function validateVideoFile(
  file: File,
  options: { maxBytes?: number } = {}
): Promise<FileValidationResult> {
  const maxBytes = options.maxBytes ?? 15 * 1024 * 1024;

  if (!file || !(file instanceof File)) {
    return { ok: false, error: 'Archivo inválido.' };
  }
  if (hasBlockedExtension(file.name)) {
    return { ok: false, error: 'Archivo bloqueado por políticas de seguridad.' };
  }
  if (file.size <= 0 || file.size > maxBytes) {
    const mb = Math.round(maxBytes / (1024 * 1024));
    return { ok: false, error: `El video no debe superar ${mb} MB.` };
  }

  const allowed = new Set(['video/mp4', 'video/webm']);
  if (file.type && !allowed.has(file.type.toLowerCase())) {
    return { ok: false, error: 'Formato de video no permitido. Usa únicamente MP4 o WebM.' };
  }

  const bytes = await readFileHeader(file, 16);
  const magic = detectVideoMagic(bytes);
  if (!magic || !allowed.has(magic)) {
    return { ok: false, error: 'El archivo no tiene una firma binaria válida de video MP4 o WebM.' };
  }

  return { ok: true, detectedMime: magic };
}
