<template>
  <div class="mail-panel">
    <NotificationSystem ref="toastRef" />

    <!-- HEADER -->
    <header class="mail-header">
      <div class="header-left">
        <div class="header-icon">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <rect x="3" y="5" width="18" height="14" rx="2" />
            <polyline points="3 7 12 13 21 7" />
          </svg>
        </div>
        <div class="title-group">
          <div class="title-row">
            <h2 class="form-title">{{ t('massTitle') }} <span class="highlight">{{ t('massHighlight') }}</span></h2>
            <span class="campaign-badge"><span class="campaign-dot"></span>{{ t('campaign') }}</span>
          </div>
          <p class="form-subtitle">{{ t('massSubtitle') }}</p>
        </div>
      </div>
      <button type="button" class="close-x" :aria-label="t('close')" @click="emit('close')">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12" /></svg>
      </button>
    </header>

    <!-- BODY (con scroll) -->
    <div class="form-body">
      <div class="mobile-view-switcher">
        <button type="button" class="view-switch-btn" :class="{ active: activeMailView === 'editor' }" @click="activeMailView = 'editor'">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9" /><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg>
          {{ t('edit') }}
        </button>
        <button type="button" class="view-switch-btn" :class="{ active: activeMailView === 'preview' }" @click="activeMailView = 'preview'">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" /></svg>
          {{ t('preview') }}
        </button>
      </div>

      <div class="mail-workspace">
        <!-- COLUMNA IZQUIERDA: EDITOR -->
        <div class="composer-column" :class="{ 'mobile-hidden': activeMailView !== 'editor' }">
          <section class="form-section">
            <div class="section-heading">
              <span class="section-number">01</span>
              <div class="section-heading-copy">
                <label class="section-label" for="mc-recipient-input">{{ t('recipients') }}</label>
                <span class="section-description">{{ t('recipientsHelp') }}</span>
              </div>
              <span v-if="recipientCount > 0" class="section-count">{{ recipientCount }}</span>
            </div>

            <div v-if="groupsLoading || recipientGroups.length" class="rcpt-groups" data-fito="opciones" :data-etiqueta="t('recipients')">
              <span class="templates-label">{{ t('quickSelect') }}</span>
              <span v-if="groupsLoading" class="rcpt-groups-loading">{{ t('loadingClients') }}</span>
              <button
                v-for="g in recipientGroups"
                :key="g.id"
                type="button"
                class="group-chip"
                :disabled="!g.emails.length"
                :title="t('addGroup')"
                @click="addGroup(g)"
              >
                <span class="opt-name">{{ g.label }}</span>
                <b>{{ g.emails.length }}</b>
              </button>
            </div>

            <div class="rcpt-box" :class="{ 'has-error': invalidCount > 0 }" @click="draftInput?.focus()">
              <span v-for="r in visibleChips" :key="r.email" class="rcpt-chip" :class="{ invalid: !r.valid }">
                <svg v-if="!r.valid" class="rcpt-chip-warn" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9" /><path d="M12 8v4M12 16h.01" /></svg>
                <span class="rcpt-chip-text">{{ r.email }}</span>
                <button type="button" class="rcpt-chip-x" :aria-label="t('remove')" @click.stop="removeRecipient(r.email)">
                  <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12" /></svg>
                </button>
              </span>
              <span v-if="hiddenChips > 0" class="rcpt-chip rcpt-chip-more">+{{ hiddenChips }}</span>

              <input
                id="mc-recipient-input"
                :data-valor="recipientCount || undefined"
                ref="draftInput"
                v-model="recipientDraft"
                class="rcpt-input"
                type="text"
                inputmode="email"
                autocomplete="off"
                autocapitalize="off"
                spellcheck="false"
                :placeholder="recipientCount > 0 ? t('addMore') : t('recipientsPlaceholder')"
                @keydown="onDraftKeydown"
                @input="onDraftInput"
                @paste="onDraftPaste"
                @blur="commitDraft"
              />
            </div>

            <div class="rcpt-meta">
              <div class="rcpt-stats">
                <span v-if="validCount > 0" class="meta-pill ok"><i></i>{{ validCount }} {{ t('valid') }}</span>
                <span v-if="invalidCount > 0" class="meta-pill bad"><i></i>{{ invalidCount }} {{ t('invalid') }}</span>
              </div>
              <button v-if="recipientCount > 0" type="button" class="rcpt-clear" @click="clearRecipients">{{ t('clearAll') }}</button>
            </div>
          </section>

          <section class="form-section">
            <div class="section-heading">
              <span class="section-number">02</span>
              <div class="section-heading-copy">
                <label class="section-label" for="mc-subject">{{ t('subject') }}</label>
                <span class="section-description">{{ t('subjectHelp') }}</span>
              </div>
            </div>

            <div class="field-wrapper">
              <div class="field-icon">
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="2" /><path d="M8 9h8" /><path d="M8 13h5" /></svg>
              </div>
              <input id="mc-subject" v-model="emailForm.asunto" type="text" class="custom-input with-icon with-counter" :placeholder="t('subjectPlaceholder')" maxlength="150" />
              <span class="field-counter">{{ emailForm.asunto.length }}/150</span>
            </div>
          </section>

          <section class="form-section message-section">
            <div class="section-heading">
              <span class="section-number">03</span>
              <div class="section-heading-copy">
                <label class="section-label">{{ t('message') }}</label>
                <span class="section-description">{{ t('messageHelp') }}</span>
              </div>
            </div>

            <div class="templates-row">
              <span class="templates-label">{{ t('templates') }}</span>
              <div class="templates-scroll">
                <button v-for="tpl in templates" :key="tpl.id" type="button" class="template-btn" @click="applyTemplate(tpl)">
                  {{ tpl.label }}
                </button>
              </div>
            </div>

            <MailOptions v-model:tone="tone" v-model:signature="withSignature" :lang="settings.idioma" :gym-name="brand.nombre" :sede="brand.sede" />

            <div class="editor-container">
              <div class="toolbar">
                <div class="toolbar-group">
                  <button type="button" class="tool-btn" :title="t('bold')" @mousedown.prevent @click="execCommand('bold')"><strong>B</strong></button>
                  <button type="button" class="tool-btn italic-tool" :title="t('italic')" @mousedown.prevent @click="execCommand('italic')">I</button>
                  <button type="button" class="tool-btn underline-tool" :title="t('underline')" @mousedown.prevent @click="execCommand('underline')">U</button>
                  <button type="button" class="tool-btn" :title="t('list')" @mousedown.prevent @click="execCommand('insertUnorderedList')">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="9" y1="6" x2="20" y2="6" /><line x1="9" y1="12" x2="20" y2="12" /><line x1="9" y1="18" x2="20" y2="18" /><circle cx="4.5" cy="6" r="1" /><circle cx="4.5" cy="12" r="1" /><circle cx="4.5" cy="18" r="1" /></svg>
                  </button>
                  <button type="button" class="tool-btn" :title="t('clearFormat')" @mousedown.prevent @click="execCommand('removeFormat')">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7V4h16v3" /><path d="M9 20h6" /><path d="M12 4v8" /><path d="M3 21 21 3" /></svg>
                  </button>
                </div>

                <div class="toolbar-separator"></div>

                <div class="toolbar-group">
                  <button type="button" class="tool-btn tool-btn-image" :title="t('attachImage')" @click="fileInput?.click()">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" /><polyline points="21 15 16 10 5 21" /></svg>
                    <span>{{ t('image') }}</span>
                  </button>
                  <input ref="fileInput" type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple class="hidden-file-input" @change="handleImage" />
                </div>

                <div class="toolbar-spacer"></div>
                <span class="editor-status"><span class="status-dot"></span>{{ t('editor') }}</span>
              </div>

              <div
                ref="editor"
                class="editor-area"
                contenteditable="true"
                role="textbox"
                aria-multiline="true"
                :aria-label="t('message')"
                :data-placeholder="t('editorPlaceholder')"
                @input="syncMessage"
                @paste="handlePaste"
                @drop="handleDrop"
              ></div>

              <div v-if="images.length" class="images-bar">
                <div class="images-bar-head">
                  <strong>{{ t('imagesBelow') }} ({{ images.length }})</strong>
                  <small>{{ t('imagesBelowHint') }}</small>
                </div>
                <ul class="images-grid">
                  <li v-for="(img, i) in images" :key="img.id" class="image-card">
                    <img :src="img.src" :alt="img.name || `${t('image')} ${i + 1}`" />
                    <span class="image-index">{{ i + 1 }}</span>
                    <button type="button" class="image-remove" :title="t('removeImage')" :aria-label="t('removeImage')" @click="removeImage(img.id)">
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12" /></svg>
                    </button>
                  </li>
                </ul>
              </div>

              <div class="editor-footer">
                <div class="editor-tip">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10" /><line x1="12" y1="16" x2="12" y2="12" /><line x1="12" y1="8" x2="12.01" y2="8" /></svg>
                  {{ t('editorTip') }}
                </div>
                <span class="char-count">{{ charCount }} {{ t('chars') }}</span>
              </div>
            </div>
          </section>
        </div>

        <!-- COLUMNA DERECHA: PREVIEW -->
        <aside class="preview-column" :class="{ 'mobile-hidden': activeMailView !== 'preview' }">
          <div class="preview-panel-header">
            <div class="preview-title-group">
              <div class="preview-icon">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" /></svg>
              </div>
              <div>
                <strong>{{ t('preview') }}</strong>
                <span>{{ t('previewSubtitle') }}</span>
              </div>
            </div>
            <div class="live-badge"><span></span>{{ t('live') }}</div>
          </div>

          <MailPreview
            :subject="emailForm.asunto"
            :html="finalHtml"
            :has-message="hasMessage"
            :recipient-label="recipientPreview"
            :brand="brand"
            :lang="settings.idioma"
          />

          <div class="mail-check">
            <div class="mail-check-item">
              <span class="mail-check-label">{{ t('recipients') }}</span>
              <strong class="mail-check-value" :class="{ success: validCount > 0 && invalidCount === 0, danger: invalidCount > 0 }">{{ recipientCount }}</strong>
            </div>
            <div class="mail-check-item">
              <span class="mail-check-label">{{ t('subject') }}</span>
              <strong class="mail-check-value" :class="{ success: emailForm.asunto.trim() }">{{ emailForm.asunto.trim() ? t('ready') : t('pending') }}</strong>
            </div>
            <div class="mail-check-item">
              <span class="mail-check-label">{{ t('message') }}</span>
              <strong class="mail-check-value" :class="{ success: hasMessage }">{{ hasMessage ? t('ready') : t('pending') }}</strong>
            </div>
          </div>
        </aside>
      </div>
    </div>

    <!-- FOOTER FIJO -->
    <footer class="composer-footer">
      <div class="send-info">
        <div class="send-info-icon" :class="{ warn: invalidCount > 0 }">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /><polyline points="9 12 11 14 15 10" /></svg>
        </div>
        <div>
          <strong>{{ recipientCount }} {{ recipientCount === 1 ? t('recipientSingular') : t('recipientPlural') }}</strong>
          <span>{{ invalidCount > 0 ? invalidCount + ' ' + t('invalidWarning') : t('verifyBeforeSend') }}</span>
        </div>
      </div>
      <button type="button" class="btn-send" :disabled="sending" @click="requestSendEmail">
        <span>{{ sending ? t('sending') : t('btnSend') }}</span>
        <span class="send-icon">
          <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2"><line x1="22" y1="2" x2="11" y2="13" /><polygon points="22 2 15 22 11 13 2 9 22 2" /></svg>
        </span>
      </button>
    </footer>

    <!-- MODAL PERSONALIZADO DE CONFIRMACIÓN -->
    <Teleport to="body">
      <transition name="confirm-pop">
        <div
          v-if="showConfirmModal"
          class="confirm-backdrop ff-layer"
          role="dialog"
          aria-modal="true"
          aria-labelledby="mc-confirm-title"
          aria-describedby="mc-confirm-desc"
          @click.self="closeConfirmModal"
        >
          <div class="confirm-card">
            <div class="confirm-icon-wrap">
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <line x1="22" y1="2" x2="11" y2="13" />
                <polygon points="22 2 15 22 11 13 2 9 22 2" />
              </svg>
            </div>

            <div class="confirm-content">
              <span class="confirm-kicker">{{ t('campaign') }}</span>
              <h3 id="mc-confirm-title">{{ t('confirmTitle') }}</h3>
              <p id="mc-confirm-desc">
                {{
                  settings.idioma === 'en'
                    ? `You are about to send "${emailForm.asunto.trim()}" to ${pendingRecipients.length} ${pendingRecipients.length === 1 ? 'recipient' : 'recipients'}.`
                    : `Enviarás "${emailForm.asunto.trim()}" a ${pendingRecipients.length} ${pendingRecipients.length === 1 ? 'destinatario' : 'destinatarios'}.`
                }}
              </p>

              <div class="confirm-summary-pills">
                <span class="confirm-pill">
                  <strong>{{ pendingRecipients.length }}</strong>
                  {{ pendingRecipients.length === 1 ? t('recipientSingular') : t('recipientPlural') }}
                </span>
                <span v-if="images.length" class="confirm-pill muted">
                  <strong>{{ images.length }}</strong>
                  {{ images.length === 1 ? t('image') : `${t('image')}s` }}
                </span>
              </div>
            </div>

            <div class="confirm-actions">
              <button type="button" class="confirm-btn cancel" @click="closeConfirmModal">
                {{ t('cancel') }}
              </button>
              <button type="button" class="confirm-btn accept" :disabled="sending" @click="confirmAndSend">
                {{ sending ? (settings.idioma === 'en' ? 'Sending...' : 'Enviando...') : t('confirmSend') }}
              </button>
            </div>
          </div>
        </div>
      </transition>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { textoSeguro } from '@/utils/erroresApi';
import { ref, reactive, computed, onMounted, onUnmounted, watch } from 'vue';
import { useRoute } from 'vue-router';
import NotificationSystem from '@/components/Modals/NotificationSystem.vue';
import { sanitizeRichHtml, validateImageFile } from '@/utils/security';
import MailPreview from './MailPreview.vue';
import MailOptions from './MailOptions.vue';
import { buildTemplates, composeMessage, loadRecipientGroups, useGymBrand, type MailTemplate, type MailTone, type RecipientGroup } from '@/composables/useMailComposer';

const emit = defineEmits<{ (e: 'close'): void }>();
const props = withDefaults(defineProps<{ destinatariosIniciales?: string[] }>(), { destinatariosIniciales: () => [] });

type RoleKey = 'GYM_ACCOUNT' | 'GYM_ADMIN' | 'GYM_MANAGER' | 'GYM_RECEPCIONIST';
const VALID_ROLES: RoleKey[] = ['GYM_ACCOUNT', 'GYM_ADMIN', 'GYM_MANAGER', 'GYM_RECEPCIONIST'];

const route = useRoute();
const roleKey = computed<RoleKey>(() => {
  const r = String(route?.meta?.allowedRole || sessionStorage.getItem('user_role') || 'GYM_ACCOUNT').trim() as RoleKey;
  return VALID_ROLES.includes(r) ? r : 'GYM_ACCOUNT';
});

const leerIdiomaRol = (): string => {
  if (typeof localStorage === 'undefined') return 'es';
  return (
    localStorage.getItem(`${roleKey.value}-idioma`) ||
    localStorage.getItem('GYM_ACCOUNT-idioma') ||
    'es'
  );
};

const toastRef = ref<InstanceType<typeof NotificationSystem> | null>(null);
const editor = ref<HTMLElement | null>(null);
const fileInput = ref<HTMLInputElement | null>(null);
const draftInput = ref<HTMLInputElement | null>(null);

const settings = reactive({ idioma: leerIdiomaRol() });

watch(roleKey, () => {
  settings.idioma = leerIdiomaRol();
});

const translations: Record<string, Record<string, string>> = {
  es: {
    massTitle: 'ENVÍO', massHighlight: 'MASIVO',
    massSubtitle: 'Crea, revisa y envía comunicaciones a múltiples destinatarios.',
    campaign: 'Campaña', close: 'Cerrar modal',
    edit: 'Editar', preview: 'Vista previa', previewSubtitle: 'Así se verá el correo', live: 'En vivo',
    recipients: 'Destinatarios', recipientsHelp: 'Escribe o pega correos; sepáralos con coma, espacio o Enter.',
    recipientsPlaceholder: 'correo@ejemplo.com',
    addMore: 'Agregar otro correo…', clearAll: 'Quitar todos',
    recipientSingular: 'destinatario', recipientPlural: 'destinatarios',
    valid: 'válidos', invalid: 'con error', invalidWarning: 'correos con formato inválido', remove: 'Quitar',
    subject: 'Asunto', subjectHelp: 'Escribe un asunto claro para tus destinatarios.', subjectPlaceholder: 'Ej. Promoción especial',
    message: 'Mensaje', messageHelp: 'Diseña el contenido que recibirán tus usuarios.',
    quickSelect: 'Selección rápida', loadingClients: 'Cargando clientes…', addGroup: 'Agregar todos los correos de este grupo',
    templates: 'Plantillas', tplPayment: 'Recordatorio de pago', tplPromo: 'Promoción', tplSchedule: 'Cambio de horario',
    bold: 'Negrita', italic: 'Cursiva', underline: 'Subrayado', list: 'Lista', clearFormat: 'Quitar formato',
    attachImage: 'Adjuntar imagen', image: 'Imagen', removeImage: 'Eliminar imagen',
    imagesBelow: 'Imágenes del mensaje', imagesBelowHint: 'Siempre se mostrarán debajo del texto.',
    editor: 'Editor', editorPlaceholder: 'Escribe el contenido del correo...',
    editorTip: 'Puedes aplicar formato y adjuntar imágenes.', chars: 'caracteres',
    mail: 'Correo', noSubject: 'Sin asunto', gymSender: 'Gimnasio', to: 'para', noRecipients: 'Sin destinatarios',
    previewEmptyTitle: 'Tu mensaje aparecerá aquí', previewEmptyText: 'Comienza a escribir para visualizar el correo.',
    automaticMessage: 'Este mensaje fue enviado desde el sistema de administración.',
    reply: 'Responder', forward: 'Reenviar', ready: 'Listo', pending: 'Pendiente',
    verifyBeforeSend: 'Verifica destinatarios y contenido antes de realizar el envío.',
    btnSend: 'Enviar Correo Masivo', sending: 'Enviando...',
    confirmTitle: 'Confirmar envío masivo', cancel: 'Cancelar', confirmSend: 'Enviar ahora',
    imgAdded: 'Imagen añadida debajo del texto', imgRemoved: 'Imagen eliminada',
    completeFields: 'Completa destinatarios, asunto y mensaje',
    invalidRecipients: 'Revisa los correos de los destinatarios', emailSent: 'Correo enviado masivamente',
    noBackend: 'No está configurada la URL del backend.', signInAgain: 'Inicia sesión nuevamente.',
    sendError: 'No se pudo enviar el correo.'
  },
  en: {
    massTitle: 'MASS', massHighlight: 'EMAIL',
    massSubtitle: 'Create, review and send communications to multiple recipients.',
    campaign: 'Campaign', close: 'Close modal',
    edit: 'Edit', preview: 'Preview', previewSubtitle: 'This is how the email will look', live: 'Live',
    recipients: 'Recipients', recipientsHelp: 'Type or paste emails; separate them with a comma, space or Enter.',
    recipientsPlaceholder: 'email@example.com',
    addMore: 'Add another email…', clearAll: 'Remove all',
    recipientSingular: 'recipient', recipientPlural: 'recipients',
    valid: 'valid', invalid: 'with errors', invalidWarning: 'emails with invalid format', remove: 'Remove',
    subject: 'Subject', subjectHelp: 'Write a clear subject for your recipients.', subjectPlaceholder: 'E.g. Special promotion',
    message: 'Message', messageHelp: 'Design the content your users will receive.',
    quickSelect: 'Quick select', loadingClients: 'Loading clients…', addGroup: 'Add every email in this group',
    templates: 'Templates', tplPayment: 'Payment reminder', tplPromo: 'Promotion', tplSchedule: 'Schedule change',
    bold: 'Bold', italic: 'Italic', underline: 'Underline', list: 'List', clearFormat: 'Clear formatting',
    attachImage: 'Attach image', image: 'Image', removeImage: 'Remove image',
    imagesBelow: 'Message images', imagesBelowHint: 'They are always shown below the text.',
    editor: 'Editor', editorPlaceholder: 'Write the email content...',
    editorTip: 'You can apply formatting and attach images.', chars: 'characters',
    mail: 'Mail', noSubject: 'No subject', gymSender: 'Gym', to: 'to', noRecipients: 'No recipients',
    previewEmptyTitle: 'Your message will appear here', previewEmptyText: 'Start writing to preview the email.',
    automaticMessage: 'This message was sent from the administration system.',
    reply: 'Reply', forward: 'Forward', ready: 'Ready', pending: 'Pending',
    verifyBeforeSend: 'Check recipients and content before sending.',
    btnSend: 'Send Mass Email', sending: 'Sending...',
    confirmTitle: 'Confirm mass send', cancel: 'Cancel', confirmSend: 'Send now',
    imgAdded: 'Image added below the text', imgRemoved: 'Image removed',
    completeFields: 'Complete recipients, subject and message',
    invalidRecipients: 'Check the recipient email addresses', emailSent: 'Mass email sent successfully',
    noBackend: 'Backend URL is not configured.', signInAgain: 'Sign in again.',
    sendError: 'Could not send email.'
  }
};

const t = (key: string): string => translations[settings.idioma]?.[key] ?? translations['es']?.[key] ?? key;

const emailForm = reactive({ asunto: '', destinatarios: '', mensaje: '' });

watch(
  () => props.destinatariosIniciales,
  (items) => {
    emailForm.destinatarios = Array.from(new Set((items || []).map(e => String(e).trim()).filter(Boolean))).join(', ');
  },
  { immediate: true }
);

const activeMailView = ref<'editor' | 'preview'>('editor');

const templates = computed<MailTemplate[]>(() => buildTemplates(settings.idioma));

// Personalización: saludo, firma y marca del gimnasio
const brand = useGymBrand();
const tone = ref<MailTone>('friendly');
const withSignature = ref(true);

// Selección rápida de destinatarios con los clientes de la sede activa
const recipientGroups = ref<RecipientGroup[]>([]);
const groupsLoading = ref(false);
const cargarGrupos = async () => {
  groupsLoading.value = true;
  try { recipientGroups.value = await loadRecipientGroups(settings.idioma); }
  catch { recipientGroups.value = []; }
  finally { groupsLoading.value = false; }
};

const applyTemplate = (tpl: MailTemplate) => {
  emailForm.asunto = tpl.subject;
  emailForm.mensaje = tpl.body;
  if (editor.value) editor.value.innerHTML = tpl.body;
};

const isValidEmail = (email: string): boolean => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

const recipientList = computed<string[]>(() => {
  const all = emailForm.destinatarios.split(/[,;\n]+/).map(e => e.trim()).filter(Boolean);
  return Array.from(new Set(all));
});
const recipientEntries = computed(() => recipientList.value.map(email => ({ email, valid: isValidEmail(email) })));
const recipientCount = computed(() => recipientList.value.length);
const validCount = computed(() => recipientEntries.value.filter(r => r.valid).length);
const invalidCount = computed(() => recipientCount.value - validCount.value);

const MAX_CHIPS = 150;
const visibleChips = computed(() => recipientEntries.value.slice(0, MAX_CHIPS));
const hiddenChips = computed(() => Math.max(0, recipientCount.value - MAX_CHIPS));
const allRecipientsAreValid = computed(() => recipientCount.value > 0 && invalidCount.value === 0);

const removeRecipient = (email: string) => {
  emailForm.destinatarios = recipientList.value.filter(e => e !== email).join(', ');
};

const recipientDraft = ref('');
const SEPARATORS = /[\s,;]+/;

const addRecipients = (tokens: string[]) => {
  const clean = tokens.map(item => item.trim()).filter(Boolean);
  if (!clean.length) return;
  emailForm.destinatarios = Array.from(new Set([...recipientList.value, ...clean])).join(', ');
};

const addGroup = (group: RecipientGroup) => {
  const before = recipientCount.value;
  addRecipients(group.emails);
  const added = recipientCount.value - before;
  toastRef.value?.notify(
    settings.idioma === 'en' ? `${added} recipients added (${group.label}).` : `${added} destinatarios agregados (${group.label}).`,
    added > 0 ? 'success' : 'info'
  );
};

const commitDraft = () => {
  if (recipientDraft.value.trim()) addRecipients(recipientDraft.value.split(SEPARATORS));
  recipientDraft.value = '';
};

const onDraftInput = () => {
  if (!SEPARATORS.test(recipientDraft.value)) return;
  const parts = recipientDraft.value.split(SEPARATORS);
  const endsWithSeparator = /[\s,;]$/.test(recipientDraft.value);
  const rest = endsWithSeparator ? '' : (parts.pop() ?? '');
  addRecipients(parts);
  recipientDraft.value = rest;
};

const onDraftKeydown = (event: KeyboardEvent) => {
  if (event.key === 'Enter') {
    event.preventDefault();
    commitDraft();
    return;
  }
  if (event.key === 'Backspace' && !recipientDraft.value) {
    const last = recipientList.value[recipientList.value.length - 1];
    if (last) removeRecipient(last);
  }
};

const onDraftPaste = (event: ClipboardEvent) => {
  const text = event.clipboardData?.getData('text/plain') ?? '';
  if (!text) return;
  event.preventDefault();
  addRecipients(text.split(SEPARATORS));
};

const clearRecipients = () => {
  emailForm.destinatarios = '';
  recipientDraft.value = '';
  draftInput.value?.focus();
};

const recipientPreview = computed<string>(() => {
  const [first] = recipientList.value;
  if (!first) return t('noRecipients');
  return recipientList.value.length === 1 ? first : `${first} +${recipientList.value.length - 1}`;
});

interface MailImage { id: number; src: string; name: string }

const images = ref<MailImage[]>([]);
let imageSeq = 0;

const readImage = async (file: File): Promise<MailImage | null> => {
  if (!file.type.startsWith('image/') || file.type === 'image/svg+xml') return null;
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error('No se puede leer esta imagen'));
      element.src = url;
    });
    let width = img.naturalWidth;
    let height = img.naturalHeight;
    if (!width || !height || width > 12000 || height > 12000) return null;
    const ratio = Math.min(1, 1600 / Math.max(width, height));
    width = Math.max(1, Math.round(width * ratio));
    height = Math.max(1, Math.round(height * ratio));
    for (let attempt = 0; attempt < 7; attempt++) {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);
      const src = canvas.toDataURL('image/jpeg', attempt < 3 ? 0.84 - attempt * 0.12 : 0.65);
      const bytes = Math.round((src.length - src.indexOf(',') - 1) * 0.75);
      if (bytes <= 1024 * 1024) return { id: ++imageSeq, src, name: file.name.replace(/\.[^.]+$/, '') + '.jpg' };
      width = Math.max(1, Math.round(width * 0.75));
      height = Math.max(1, Math.round(height * 0.75));
    }
    return null;
  } catch { return null; }
  finally { URL.revokeObjectURL(url); }
};

const addImageFiles = async (files: File[]) => {
  const remaining = 3 - images.value.length;
  if (remaining <= 0) {
    toastRef.value?.notify('Máximo 3 imágenes por correo.', 'error');
    return;
  }
  const candidates = files.slice(0, remaining);
  const validFiles: File[] = [];
  for (const file of candidates) {
    const check = await validateImageFile(file, { maxBytes: 5 * 1024 * 1024, allowGif: true });
    if (check.ok) validFiles.push(file);
  }
  const loaded = (await Promise.all(validFiles.map(readImage))).filter((i): i is MailImage => i !== null);
  if (loaded.length) {
    images.value = [...images.value, ...loaded];
    toastRef.value?.notify(t('imgAdded'), 'success');
  }
  if (loaded.length !== files.length) {
    toastRef.value?.notify('Máximo 3 imágenes. Usa únicamente JPG, PNG, WebP o GIF válidos.', 'error');
  }
};

const handleImage = (event: Event) => {
  const target = event.target as HTMLInputElement;
  const files = Array.from(target.files ?? []);
  target.value = '';
  void addImageFiles(files);
};

const removeImage = (id: number) => {
  images.value = images.value.filter(i => i.id !== id);
  toastRef.value?.notify(t('imgRemoved'), 'success');
};

const DATA_IMG_SEGURA = /^data:image\/(jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=\s]+$/i;

const imagesHtml = computed(() =>
  images.value
    .filter(img => DATA_IMG_SEGURA.test(img.src))
    .map(img => `<p style="margin:16px 0 0;text-align:center;"><img src="${img.src}" alt="" style="display:block;max-width:100%;height:auto;margin:0 auto;border-radius:8px;"></p>`)
    .join('')
);

const messageHtml = computed(() => sanitizeRichHtml(emailForm.mensaje + imagesHtml.value));
// Lo que se envía y se previsualiza: saludo + mensaje + firma
const finalHtml = computed(() => composeMessage(messageHtml.value, { tone: tone.value, signature: withSignature.value, brand, lang: settings.idioma }));

const plainText = computed<string>(() => {
  const doc = new DOMParser().parseFromString(emailForm.mensaje || '', 'text/html');
  return doc.body.textContent?.trim() ?? '';
});
const hasMessage = computed<boolean>(() => plainText.value.length > 0 || images.value.length > 0);
const charCount = computed(() => plainText.value.length);

const extractStrayImages = () => {
  const area = editor.value;
  if (!area) return;
  const stray = Array.from(area.querySelectorAll('img'));
  if (!stray.length) return;
  const found: MailImage[] = [];
  stray.forEach((img) => {
    const src = img.getAttribute('src') || '';
    if (DATA_IMG_SEGURA.test(src)) found.push({ id: ++imageSeq, src, name: '' });
    img.remove();
  });
  if (found.length) images.value = [...images.value, ...found];
};

const syncMessage = () => {
  extractStrayImages();
  if (editor.value) emailForm.mensaje = editor.value.innerHTML;
};

const execCommand = (cmd: string) => {
  if (!editor.value) return;
  editor.value.focus();
  document.execCommand(cmd, false, undefined);
  syncMessage();
};

const handlePaste = (event: ClipboardEvent) => {
  event.preventDefault();
  const files = Array.from(event.clipboardData?.files ?? []).filter(f => f.type.startsWith('image/'));
  if (files.length) {
    void addImageFiles(files);
    return;
  }
  const text = event.clipboardData?.getData('text/plain') ?? '';
  document.execCommand('insertText', false, text);
  syncMessage();
};

const handleDrop = (event: DragEvent) => {
  event.preventDefault();
  const files = Array.from(event.dataTransfer?.files ?? []).filter(f => f.type.startsWith('image/'));
  if (files.length) {
    void addImageFiles(files);
    return;
  }
  const text = event.dataTransfer?.getData('text/plain') ?? '';
  if (text) {
    document.execCommand('insertText', false, text);
    syncMessage();
  }
};

const sending = ref(false);
const showConfirmModal = ref(false);
const pendingRecipients = ref<string[]>([]);
const API = String(import.meta.env.VITE_API_URL || '').replace(/\/+$/, '').replace(/\/api$/i, '');

const getAuthToken = (): string => {
  for (const s of [sessionStorage, localStorage]) {
    for (const k of ['auth_token', 'token', 'access_token', 'gym_token', 'GYM_ACCOUNT_token', 'gymAccountToken']) {
      const v = s.getItem(k);
      if (v) return v.replace(/^Bearer\s+/i, '');
    }
    for (const k of ['auth', 'user', 'session', 'gymAccount', 'gym_account']) {
      try {
        const d = JSON.parse(s.getItem(k) || 'null');
        const v = d?.token || d?.access_token || d?.accessToken;
        if (v) return String(v).replace(/^Bearer\s+/i, '');
      } catch {}
    }
  }
  return '';
};

const closeConfirmModal = () => {
  showConfirmModal.value = false;
  pendingRecipients.value = [];
};

const requestSendEmail = () => {
  commitDraft();
  if (sending.value) return;

  if (recipientCount.value === 0 || !emailForm.asunto.trim() || !hasMessage.value) {
    toastRef.value?.notify(t('completeFields'), 'error');
    return;
  }
  if (!allRecipientsAreValid.value) {
    toastRef.value?.notify(t('invalidRecipients'), 'error');
    return;
  }
  if (!API) {
    toastRef.value?.notify(t('noBackend'), 'error');
    return;
  }
  const auth = getAuthToken();
  if (!auth) {
    toastRef.value?.notify(t('signInAgain'), 'error');
    return;
  }

  pendingRecipients.value = [...recipientList.value];
  showConfirmModal.value = true;
};

const confirmAndSend = async () => {
  if (sending.value) return;
  const all = [...pendingRecipients.value];
  closeConfirmModal();
  if (!all.length) return;

  const auth = getAuthToken();
  if (!auth) {
    toastRef.value?.notify(t('signInAgain'), 'error');
    return;
  }

  sending.value = true;
  let success = 0;
  const BATCH_SIZE = 20;
  const html = finalHtml.value;

  try {
    for (let i = 0; i < all.length; i += BATCH_SIZE) {
      const lote = all.slice(i, i + BATCH_SIZE);
      const response = await fetch(`${API}/api/gym/correos/enviar`, {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json', Authorization: `Bearer ${auth}` },
        body: JSON.stringify({ destinatarios: lote, asunto: emailForm.asunto.trim(), mensaje: html })
      });
      const data = await response.json().catch(() => ({}));
      const sent = Math.max(0, Number(data.enviados || 0));
      success += sent;
      if (!response.ok || sent !== lote.length) {
        throw new Error(`${data.message || `HTTP ${response.status}`} (${success}/${all.length})`);
      }
      if (i + BATCH_SIZE < all.length) {
        await new Promise(resolve => setTimeout(resolve, 22000));
      }
    }

    toastRef.value?.notify(
      settings.idioma === 'en'
        ? `${success} emails submitted to the mail server.`
        : `${success} correos enviados al servidor de correo.`,
      'success'
    );
    emailForm.asunto = '';
    emailForm.mensaje = '';
    images.value = [];
    if (editor.value) editor.value.innerHTML = '';
  } catch (e) {
    toastRef.value?.notify(textoSeguro(e, t('sendError')), 'error');
  } finally {
    sending.value = false;
  }
};

const handleConfirmEscape = (event: KeyboardEvent) => {
  if (event.key === 'Escape' && showConfirmModal.value) {
    closeConfirmModal();
  }
};

const handleLanguageChange = (event: Event) => {
  const detail = (event as CustomEvent<{ idioma?: string }>).detail;
  const nuevo = detail?.idioma || leerIdiomaRol();
  if (nuevo) settings.idioma = nuevo;
};

onMounted(() => {
  settings.idioma = leerIdiomaRol();
  window.addEventListener('idioma-changed', handleLanguageChange);
  window.addEventListener('keydown', handleConfirmEscape);
  void cargarGrupos();
});

onUnmounted(() => {
  window.removeEventListener('idioma-changed', handleLanguageChange);
  window.removeEventListener('keydown', handleConfirmEscape);
});
</script>

<style scoped>

.mail-panel {
  --accent: var(--color-highlight, #d4d4d4);
  --panel: var(--bg-cards, #121416);
  --input: var(--bg-input, #0c0e10);
  --text: var(--color-texto-general, #e5e7eb);
  --title: var(--color-titulos, #ffffff);
  --muted: color-mix(in srgb, var(--color-texto-general, #94a3b8) 62%, transparent);
  --border: color-mix(in srgb, var(--color-texto-general, #94a3b8) 15%, transparent);
  --border-soft: color-mix(in srgb, var(--color-texto-general, #94a3b8) 9%, transparent);

  width: min(96vw, 1200px);
  height: min(90dvh, 880px);
  max-height: calc(100dvh - 24px);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border: 1px solid var(--border);
  border-radius: var(--app-border-radius, 18px);
  background:
    radial-gradient(520px 220px at 100% 0%, color-mix(in srgb, var(--accent) 9%, transparent), transparent 70%),
    var(--panel);
  color: var(--text);
  font-family: var(--ff-font-body);
  -webkit-font-smoothing: antialiased;
  box-shadow: 0 30px 80px rgba(0, 0, 0, 0.45), 0 0 0 1px rgba(255, 255, 255, 0.015);
}

.mail-panel *, .mail-panel *::before, .mail-panel *::after { box-sizing: border-box; }

.mail-header { position: relative; display: flex; align-items: center; justify-content: space-between; gap: 18px; flex-shrink: 0; padding: 18px 22px; border-bottom: 1px solid var(--border-soft); }
.mail-header::after { content: ''; position: absolute; bottom: -1px; left: 22px; width: 64px; height: 2px; border-radius: 999px; background: var(--accent); }
.header-left { min-width: 0; display: flex; align-items: center; gap: 14px; }
.header-icon {
  width: 46px; height: 46px; display: flex; align-items: center; justify-content: center; flex-shrink: 0;
  border: 1px solid color-mix(in srgb, var(--accent) 32%, transparent); border-radius: 14px;
  background: linear-gradient(160deg, color-mix(in srgb, var(--accent) 20%, transparent), color-mix(in srgb, var(--accent) 6%, transparent));
  color: var(--accent); box-shadow: 0 8px 22px -10px var(--accent);
}
.title-group { min-width: 0; display: flex; flex-direction: column; gap: 4px; }
.title-row { display: flex; align-items: center; gap: 9px; flex-wrap: wrap; }
.form-title { margin: 0; color: var(--title); font-family: var(--ff-font-heading); font-size: 1.25rem; font-weight: 600; letter-spacing: 0.035em; }
.highlight { color: var(--accent); }
.form-subtitle { margin: 0; color: var(--muted); font-size: 0.8rem; font-weight: 500; line-height: 1.4; }
.campaign-badge {
  min-height: 22px; display: inline-flex; align-items: center; gap: 6px; padding: 3px 10px;
  border: 1px solid color-mix(in srgb, var(--accent) 26%, transparent); border-radius: 999px;
  background: color-mix(in srgb, var(--accent) 8%, transparent); color: var(--accent); font-size: 0.66rem; font-weight: 650;
}
.campaign-dot { width: 5px; height: 5px; border-radius: 50%; background: currentColor; }
.close-x {
  width: 38px; height: 38px; display: flex; align-items: center; justify-content: center; flex-shrink: 0; padding: 0;
  border: 1px solid var(--border); border-radius: 11px; background: color-mix(in srgb, var(--text) 3%, transparent); color: var(--muted); cursor: pointer;
  transition: background 0.18s ease, border-color 0.18s ease, color 0.18s ease, transform 0.18s ease;
}
.close-x:hover { border-color: color-mix(in srgb, var(--ui-danger) 30%, transparent); background: color-mix(in srgb, var(--ui-danger) 8%, transparent); color: var(--ui-danger); }
.close-x:active { transform: scale(0.94); }

.form-body {
  flex: 1 1 auto; min-height: 0; padding: 22px 22px 32px; overflow-y: auto; overscroll-behavior: contain;
  scrollbar-width: thin; scrollbar-color: color-mix(in srgb, var(--text) 15%, transparent) transparent;
}
.form-body::-webkit-scrollbar { width: 5px; }
.form-body::-webkit-scrollbar-thumb { border-radius: 999px; background: color-mix(in srgb, var(--text) 16%, transparent); }
.mail-workspace { display: grid; grid-template-columns: minmax(0, 1.1fr) minmax(360px, 0.9fr); gap: 24px; align-items: start; }
.composer-column, .preview-column { min-width: 0; }

.form-section { margin-bottom: 24px; }
.message-section { margin-bottom: 0; }
.section-heading { display: flex; align-items: flex-start; gap: 11px; margin-bottom: 11px; }
.section-number {
  width: 28px; height: 28px; display: grid; place-items: center; flex-shrink: 0; margin-top: 1px;
  border: 1px solid color-mix(in srgb, var(--accent) 30%, transparent); border-radius: 9px;
  background: color-mix(in srgb, var(--accent) 12%, transparent); color: var(--accent);
  font-family: var(--ff-font-heading); font-size: 0.72rem; font-weight: 600; letter-spacing: 0.04em;
}
.section-heading-copy { min-width: 0; flex: 1; display: flex; flex-direction: column; gap: 3px; }
.section-label { color: var(--title); font-size: 0.92rem; font-weight: 650; letter-spacing: 0.01em; }
.section-description { color: var(--muted); font-size: 0.76rem; line-height: 1.45; }
.section-count {
  min-width: 26px; height: 24px; display: inline-flex; align-items: center; justify-content: center; padding: 0 9px;
  border-radius: 999px; background: var(--accent); color: var(--bg-cards, #151515); font-size: 0.7rem; font-weight: 800; box-shadow: 0 6px 14px -6px var(--accent);
}

.rcpt-box {
  max-height: 168px; display: flex; flex-wrap: wrap; align-items: center; align-content: flex-start; gap: 6px; padding: 9px; overflow-y: auto;
  border: 1px solid var(--border); border-radius: 13px; background: var(--input); cursor: text;
  scrollbar-width: thin; scrollbar-color: color-mix(in srgb, var(--text) 18%, transparent) transparent;
  transition: border-color 0.18s ease, box-shadow 0.18s ease;
}
.rcpt-box:hover { border-color: color-mix(in srgb, var(--text) 24%, transparent); }
.rcpt-box:focus-within { border-color: var(--accent); box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 13%, transparent); }
.rcpt-box.has-error:not(:focus-within) { border-color: color-mix(in srgb, var(--ui-danger) 40%, transparent); }
.rcpt-chip {
  min-width: 0; max-width: 100%; min-height: 28px; display: inline-flex; align-items: center; gap: 6px; flex: 0 1 auto; padding: 3px 4px 3px 11px;
  border: 1px solid color-mix(in srgb, var(--accent) 28%, transparent); border-radius: 999px;
  background: color-mix(in srgb, var(--accent) 10%, transparent); color: var(--text); font-size: 0.74rem; font-weight: 550;
}
.rcpt-chip.invalid { border-color: color-mix(in srgb, var(--ui-danger) 45%, transparent); background: color-mix(in srgb, var(--ui-danger) 10%, transparent); color: color-mix(in srgb, var(--ui-danger) 65%, #fff); }
.rcpt-chip-warn { flex-shrink: 0; margin-left: -3px; }
.rcpt-chip-text { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.rcpt-chip-x {
  width: 20px; height: 20px; display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; padding: 0;
  border: 0; border-radius: 50%; background: color-mix(in srgb, var(--text) 12%, transparent); color: inherit; cursor: pointer;
  transition: background 0.15s ease, color 0.15s ease;
}
.rcpt-chip-x:hover { background: color-mix(in srgb, var(--ui-danger) 90%, transparent); color: #fff; }
.rcpt-chip-more { padding: 3px 12px; border-style: dashed; background: transparent; color: var(--muted); }
.rcpt-input {
  flex: 1 1 150px; min-width: 130px; height: 30px; padding: 0 6px; border: 0; background: transparent;
  color: var(--color-texto-input, var(--text)); font-family: var(--ff-font-body); font-size: 0.84rem; outline: none;
}
.rcpt-input::placeholder { color: var(--muted); opacity: 0.7; }
.rcpt-groups { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-bottom: 10px; }
.rcpt-groups-loading { color: var(--muted); font-size: 0.72rem; }
.group-chip {
  min-height: 30px; display: inline-flex; align-items: center; gap: 7px; padding: 0 6px 0 12px;
  border: 1px solid var(--border); border-radius: 999px; background: transparent; color: var(--title);
  font-family: var(--ff-font-body); font-size: 0.72rem; font-weight: 600; cursor: pointer;
  transition: border-color 0.16s ease, background-color 0.16s ease;
}
.group-chip b { min-width: 22px; height: 20px; display: inline-grid; place-items: center; padding: 0 6px; border-radius: 999px; background: color-mix(in srgb, var(--text) 10%, transparent); color: var(--text); font-size: 0.66rem; font-variant-numeric: tabular-nums; }
.group-chip:hover:not(:disabled) { border-color: color-mix(in srgb, var(--accent) 55%, transparent); background: color-mix(in srgb, var(--accent) 8%, transparent); }
.group-chip:disabled { opacity: 0.45; cursor: not-allowed; }
.rcpt-meta { min-height: 28px; display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-top: 9px; }
.rcpt-stats { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; }
.meta-pill { display: inline-flex; align-items: center; gap: 6px; padding: 3px 10px; border: 1px solid; border-radius: 999px; font-size: 0.7rem; font-weight: 650; }
.meta-pill i { width: 6px; height: 6px; border-radius: 50%; background: currentColor; }
.meta-pill.ok { border-color: color-mix(in srgb, var(--ui-success) 28%, transparent); background: color-mix(in srgb, var(--ui-success) 8%, transparent); color: var(--ui-success); }
.meta-pill.bad { border-color: color-mix(in srgb, var(--ui-danger) 32%, transparent); background: color-mix(in srgb, var(--ui-danger) 9%, transparent); color: var(--ui-danger); }
.rcpt-clear {
  flex-shrink: 0; padding: 5px 10px; border: 0; border-radius: 8px; background: transparent; color: var(--muted);
  font-family: var(--ff-font-body); font-size: 0.72rem; font-weight: 600; cursor: pointer; transition: background 0.16s ease, color 0.16s ease;
}
.rcpt-clear:hover { background: color-mix(in srgb, var(--ui-danger) 10%, transparent); color: var(--ui-danger); }

.field-wrapper { position: relative; }
.field-icon { position: absolute; z-index: 2; top: 50%; left: 14px; display: flex; color: var(--muted); pointer-events: none; transform: translateY(-50%); transition: color 0.18s ease; }
.field-wrapper:focus-within .field-icon { color: var(--accent); }
.custom-input {
  width: 100%; height: 48px; padding: 0 13px; border: 1px solid var(--border); border-radius: 12px;
  background: var(--input); color: var(--color-texto-input, var(--text));
  font-family: var(--ff-font-body); font-size: 0.86rem; font-weight: 450; outline: none;
  transition: border-color 0.18s ease, box-shadow 0.18s ease, background 0.18s ease;
}
.custom-input.with-icon { padding-left: 42px; }
.custom-input.with-counter { padding-right: 62px; }
.custom-input::placeholder { color: var(--muted); opacity: 0.65; }
.custom-input:hover { border-color: color-mix(in srgb, var(--text) 24%, transparent); }
.custom-input:focus { border-color: var(--accent); box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 13%, transparent); }
.field-counter { position: absolute; top: 50%; right: 13px; color: var(--muted); font-size: 0.66rem; font-weight: 600; font-variant-numeric: tabular-nums; pointer-events: none; transform: translateY(-50%); }

.templates-row { display: flex; align-items: center; gap: 10px; margin-bottom: 11px; }
.templates-label { flex-shrink: 0; color: var(--muted); font-size: 0.66rem; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; }
.templates-scroll { min-width: 0; display: flex; gap: 6px; padding-bottom: 2px; overflow-x: auto; scrollbar-width: none; }
.templates-scroll::-webkit-scrollbar { display: none; }
.template-btn {
  min-height: 30px; flex-shrink: 0; padding: 0 13px; border: 1px solid var(--border); border-radius: 999px;
  background: color-mix(in srgb, var(--text) 3%, transparent); color: var(--text);
  font-family: var(--ff-font-body); font-size: 0.72rem; font-weight: 600; white-space: nowrap; cursor: pointer;
  transition: background 0.16s ease, border-color 0.16s ease, color 0.16s ease;
}
.template-btn:hover { border-color: color-mix(in srgb, var(--accent) 50%, transparent); background: color-mix(in srgb, var(--accent) 10%, transparent); color: var(--accent); }

.editor-container { position: relative; overflow: hidden; border: 1px solid var(--border); border-radius: 14px; background: var(--input); transition: border-color 0.18s ease, box-shadow 0.18s ease; }
.editor-container:focus-within { border-color: var(--accent); box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 12%, transparent); }
.toolbar { min-height: 48px; display: flex; align-items: center; gap: 7px; flex-wrap: wrap; padding: 7px 9px; border-bottom: 1px solid var(--border-soft); background: color-mix(in srgb, var(--panel) 82%, var(--input)); }
.toolbar-group { display: flex; align-items: center; gap: 3px; }
.toolbar-spacer { flex: 1; }
.toolbar-separator { width: 1px; height: 22px; margin: 0 3px; background: var(--border); }
.tool-btn {
  min-width: 34px; height: 34px; display: inline-flex; align-items: center; justify-content: center; gap: 6px; padding: 0 8px;
  border: 1px solid transparent; border-radius: 9px; background: transparent; color: var(--muted);
  font-family: var(--ff-font-body); font-size: 0.82rem; font-weight: 600; cursor: pointer;
  transition: background 0.16s ease, border-color 0.16s ease, color 0.16s ease;
}
.tool-btn:hover { border-color: var(--border); background: color-mix(in srgb, var(--text) 7%, transparent); color: var(--title); }
.italic-tool { font-style: italic; }
.underline-tool { text-decoration: underline; }
.tool-btn-image { padding: 0 11px; }
.hidden-file-input { display: none; }
.editor-status { display: inline-flex; align-items: center; gap: 6px; padding-right: 4px; color: var(--muted); font-size: 0.66rem; font-weight: 600; }
.status-dot { width: 6px; height: 6px; border-radius: 50%; background: var(--ui-success); box-shadow: 0 0 0 3px color-mix(in srgb, var(--ui-success) 12%, transparent); }

.editor-area {
  width: 100%; min-height: 200px; max-height: 340px; padding: 16px 17px; overflow-y: auto; resize: vertical;
  background: transparent; color: var(--text); font-family: var(--ff-font-body); font-size: 0.88rem; line-height: 1.65;
  text-align: left; outline: none; scrollbar-width: thin;
}
.editor-area:empty::before { content: attr(data-placeholder); display: block; color: var(--muted); opacity: 0.6; pointer-events: none; }
.editor-area :deep(ul), .editor-area :deep(ol) { padding-left: 22px; margin: 8px 0; }
.editor-area :deep(p) { margin: 0 0 10px; }

.images-bar { padding: 12px 14px 14px; border-top: 1px dashed var(--border); background: color-mix(in srgb, var(--accent) 3%, transparent); }
.images-bar-head { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; flex-wrap: wrap; margin-bottom: 10px; }
.images-bar-head strong { color: var(--title); font-size: 0.76rem; font-weight: 650; }
.images-bar-head small { color: var(--muted); font-size: 0.68rem; }
.images-grid { margin: 0; padding: 0; list-style: none; display: grid; grid-template-columns: repeat(auto-fill, minmax(104px, 1fr)); gap: 10px; }
.image-card {
  position: relative; aspect-ratio: 4 / 3; overflow: hidden;
  border: 1px solid var(--border); border-radius: 11px; background: var(--input);
  transition: border-color 0.16s ease, transform 0.16s ease;
}
.image-card:hover { border-color: var(--accent); transform: translateY(-2px); }
.image-card img { width: 100%; height: 100%; display: block; object-fit: cover; }
.image-index {
  position: absolute; left: 6px; bottom: 6px; min-width: 20px; height: 20px; display: grid; place-items: center; padding: 0 6px;
  border-radius: 999px; background: rgba(0, 0, 0, 0.62); color: #fff; font-size: 0.62rem; font-weight: 700;
}
.image-remove {
  position: absolute; top: 6px; right: 6px; width: 28px; height: 28px; display: grid; place-items: center; padding: 0;
  border: 1px solid rgba(255, 255, 255, 0.18); border-radius: 8px;
  background: color-mix(in srgb, color-mix(in srgb, var(--ui-bg) 55%, #000) 72%, transparent); color: #fff; cursor: pointer; backdrop-filter: blur(4px);
  transition: background 0.16s ease, border-color 0.16s ease;
}
.image-remove:hover { border-color: color-mix(in srgb, var(--ui-danger) 70%, #000); background: color-mix(in srgb, var(--ui-danger) 70%, #000); }

.editor-footer { min-height: 38px; display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 7px 13px; border-top: 1px solid var(--border-soft); background: color-mix(in srgb, var(--panel) 70%, transparent); }
.editor-tip { display: flex; align-items: center; gap: 6px; color: var(--muted); font-size: 0.68rem; }
.editor-tip svg { flex-shrink: 0; opacity: 0.7; }
.char-count { flex-shrink: 0; color: var(--muted); font-size: 0.68rem; font-weight: 600; font-variant-numeric: tabular-nums; }

.preview-column { position: sticky; top: 0; align-self: start; overflow: hidden; border: 1px solid var(--border); border-radius: 15px; background: color-mix(in srgb, var(--panel) 90%, #000000); }
.preview-panel-header { min-height: 60px; display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 11px 14px; border-bottom: 1px solid var(--border-soft); }
.preview-title-group { display: flex; align-items: center; gap: 10px; }
.preview-icon { width: 34px; height: 34px; display: flex; align-items: center; justify-content: center; flex-shrink: 0; border: 1px solid color-mix(in srgb, var(--accent) 24%, transparent); border-radius: 10px; background: color-mix(in srgb, var(--accent) 8%, transparent); color: var(--accent); }
.preview-title-group > div:last-child { display: flex; flex-direction: column; gap: 1px; }
.preview-title-group strong { color: var(--title); font-size: 0.82rem; font-weight: 650; }
.preview-title-group span { color: var(--muted); font-size: 0.68rem; }
.live-badge { display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; border: 1px solid color-mix(in srgb, var(--ui-success) 20%, transparent); border-radius: 999px; background: color-mix(in srgb, var(--ui-success) 7%, transparent); color: var(--ui-success); font-size: 0.64rem; font-weight: 650; }
.live-badge > span { width: 5px; height: 5px; border-radius: 50%; background: currentColor; box-shadow: 0 0 0 3px color-mix(in srgb, var(--ui-success) 12%, transparent); }

.email-client { margin: 12px; overflow: hidden; border: 1px solid var(--ff-papel-linea); border-radius: 11px; background: #ffffff; color: var(--ff-tinta); font-family: var(--ff-font-body); box-shadow: 0 12px 30px rgba(0, 0, 0, 0.17); }
.email-client-topbar { height: 42px; display: flex; align-items: center; justify-content: space-between; padding: 0 13px; border-bottom: 1px solid var(--ff-papel-linea); background: var(--ff-papel-2); }
.client-brand { display: flex; align-items: center; gap: 7px; color: var(--ff-tinta-2); font-size: 0.7rem; font-weight: 600; }
.client-logo { width: 23px; height: 23px; display: flex; align-items: center; justify-content: center; border-radius: 6px; background: var(--ff-tono-coral); color: #ffffff; font-size: 0.65rem; font-weight: 700; }
.client-actions { display: flex; gap: 5px; }
.client-actions span { width: 5px; height: 5px; border-radius: 50%; background: var(--ff-tinta-3); }
.email-preview-header { padding: 16px 18px 13px; border-bottom: 1px solid var(--ff-papel-2); }
.preview-subject { margin-bottom: 14px; color: var(--ff-tinta); font-size: 1.02rem; font-weight: 500; line-height: 1.35; overflow-wrap: anywhere; }
.preview-subject.placeholder { color: var(--ff-tinta-3); }
.preview-mail-meta { display: flex; align-items: flex-start; gap: 9px; }
.preview-avatar { width: 34px; height: 34px; display: flex; align-items: center; justify-content: center; flex-shrink: 0; border-radius: 50%; background: var(--ff-tono-coral); color: #ffffff; font-size: 0.72rem; font-weight: 700; }
.preview-sender { min-width: 0; flex: 1; }
.sender-name-row { display: flex; align-items: center; gap: 5px; flex-wrap: wrap; font-size: 0.76rem; }
.sender-name-row strong { color: var(--ff-tinta); font-weight: 600; }
.sender-email { color: var(--ff-tinta-2); font-size: 0.66rem; }
.recipient-line { margin-top: 2px; overflow: hidden; color: var(--ff-tinta-2); font-size: 0.66rem; text-overflow: ellipsis; white-space: nowrap; }
.preview-date { flex-shrink: 0; color: var(--ff-tinta-3); font-size: 0.62rem; }
.email-preview-body { min-height: 230px; max-height: 380px; padding: 20px; overflow-y: auto; background: #ffffff; scrollbar-width: thin; }
.preview-html-content { color: var(--ff-tinta); font-size: 0.82rem; line-height: 1.65; overflow-wrap: anywhere; }
.preview-html-content :deep(p) { margin: 0 0 12px; }
.preview-html-content :deep(ul), .preview-html-content :deep(ol) { padding-left: 20px; margin: 0 0 12px; }
.preview-html-content :deep(img) { display: block; max-width: 100%; height: auto; margin: 0 auto; border-radius: 8px; }
.preview-html-content :deep(a) { color: var(--ff-tono-coral); }
.preview-html-content :deep(strong), .preview-html-content :deep(b) { color: var(--ff-tinta); }
.preview-empty { min-height: 190px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; color: var(--ff-tinta-3); text-align: center; }
.preview-empty-icon { width: 47px; height: 47px; display: flex; align-items: center; justify-content: center; margin-bottom: 5px; border: 1px solid var(--ff-papel-linea); border-radius: 12px; background: var(--ff-papel-2); color: var(--ff-tinta-3); }
.preview-empty strong { color: var(--ff-tinta-2); font-size: 0.78rem; font-weight: 600; }
.preview-empty span { max-width: 230px; font-size: 0.68rem; line-height: 1.45; }
.preview-signature { padding: 12px 20px 16px; border-top: 1px solid var(--ff-papel-2); background: #ffffff; color: var(--ff-tinta-3); font-size: 0.62rem; line-height: 1.45; }
.signature-line { width: 38px; height: 1px; margin-bottom: 8px; background: var(--ff-papel-linea); }
.email-client-footer { display: flex; gap: 7px; padding: 10px 17px; border-top: 1px solid var(--ff-papel-2); background: var(--ff-papel-2); }
.fake-mail-action { min-height: 30px; display: inline-flex; align-items: center; justify-content: center; gap: 5px; padding: 0 10px; border: 1px solid var(--ff-papel-linea); border-radius: 7px; background: #ffffff; color: var(--ff-tinta-2); font-family: var(--ff-font-body); font-size: 0.64rem; pointer-events: none; }

.mail-check { display: flex; flex-direction: row; flex-wrap: nowrap; align-items: stretch; gap: 8px; margin: 0 12px 12px; padding: 11px 8px; border: 1px solid var(--border-soft); border-radius: 11px; background: color-mix(in srgb, var(--text) 2%, transparent); }
.mail-check-item { flex: 1 1 0; min-width: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px; padding: 2px 4px; text-align: center; }
.mail-check-item + .mail-check-item { border-left: 1px solid var(--border-soft); }
.mail-check-label { max-width: 100%; overflow: hidden; color: var(--muted); font-size: 0.66rem; font-weight: 500; text-overflow: ellipsis; white-space: nowrap; }
.mail-check-value { max-width: 100%; overflow: hidden; color: var(--ui-warning); font-size: 0.76rem; font-weight: 650; text-overflow: ellipsis; white-space: nowrap; }
.mail-check-value.success { color: var(--ui-success); }
.mail-check-value.danger { color: var(--ui-danger); }

.mobile-view-switcher { display: none; margin-bottom: 16px; }
.view-switch-btn {
  min-height: 40px; display: flex; align-items: center; justify-content: center; gap: 7px; flex: 1; border: 0; border-radius: 9px;
  background: transparent; color: var(--muted); font-family: var(--ff-font-body); font-size: 0.78rem; font-weight: 600; cursor: pointer;
  transition: background 0.16s ease, color 0.16s ease, box-shadow 0.16s ease;
}
.view-switch-btn.active { background: color-mix(in srgb, var(--accent) 15%, transparent); color: var(--accent); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--accent) 30%, transparent); }

.composer-footer { display: flex; align-items: center; justify-content: space-between; gap: 18px; flex-shrink: 0; padding: 14px 22px; border-top: 1px solid var(--border-soft); background: color-mix(in srgb, var(--panel) 92%, #000000); }
.send-info { min-width: 0; display: flex; align-items: center; gap: 11px; }
.send-info-icon { width: 36px; height: 36px; display: flex; align-items: center; justify-content: center; flex-shrink: 0; border: 1px solid color-mix(in srgb, var(--ui-success) 22%, transparent); border-radius: 10px; background: color-mix(in srgb, var(--ui-success) 8%, transparent); color: var(--ui-success); }
.send-info-icon.warn { border-color: color-mix(in srgb, var(--ui-warning) 32%, transparent); background: color-mix(in srgb, var(--ui-warning) 9%, transparent); color: var(--ui-warning); }
.send-info > div:last-child { min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.send-info strong { color: var(--title); font-size: 0.8rem; font-weight: 650; }
.send-info span { color: var(--muted); font-size: 0.68rem; }
.btn-send {
  min-width: 240px; height: 48px; display: inline-flex; align-items: center; justify-content: center; gap: 10px; flex-shrink: 0; padding: 0 8px 0 20px;
  border: 1px solid rgba(255, 255, 255, 0.16); border-radius: 13px;
  background: linear-gradient(135deg, var(--accent), color-mix(in srgb, var(--accent) 78%, black));
  color: var(--ui-on-primary, #0a0a0a); font-family: var(--ff-font-body); font-size: 0.82rem; font-weight: 650; cursor: pointer;
  box-shadow: 0 10px 24px -10px var(--accent);
  transition: filter 0.18s ease, box-shadow 0.18s ease, transform 0.18s ease, opacity 0.18s ease;
}
.send-icon { width: 32px; height: 32px; display: flex; align-items: center; justify-content: center; border-radius: 9px; background: rgba(255, 255, 255, 0.18); }
.btn-send:hover:not(:disabled) { filter: brightness(1.08); transform: translateY(-1px); }
.btn-send:active:not(:disabled) { transform: translateY(0); }
.btn-send:disabled { opacity: 0.7; cursor: wait; }

/* ============ MODAL PERSONALIZADO DE CONFIRMACIÓN ============ */
.confirm-backdrop {
  --accent: var(--color-highlight, #d4d4d4);
  --panel: var(--bg-cards, #121416);
  --text: var(--color-texto-general, #e5e7eb);
  --title: var(--color-titulos, #ffffff);
  --muted: color-mix(in srgb, var(--text) 62%, transparent);
  --border: color-mix(in srgb, var(--text) 16%, transparent);

  position: fixed;
  inset: 0;
  z-index: 99990;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 18px;
  background: rgba(0, 0, 0, 0.72);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  font-family: var(--ff-font-body);
}

.confirm-card {
  width: min(420px, 100%);
  padding: 24px;
  border: 1px solid var(--border);
  border-radius: var(--app-border-radius, 18px);
  background:
    radial-gradient(360px 140px at 100% 0%, color-mix(in srgb, var(--accent) 14%, transparent), transparent 72%),
    var(--panel);
  color: var(--text);
  box-shadow: 0 28px 70px rgba(0, 0, 0, 0.6);
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.confirm-icon-wrap {
  width: 46px;
  height: 46px;
  display: grid;
  place-items: center;
  border-radius: 13px;
  border: 1px solid color-mix(in srgb, var(--accent) 34%, transparent);
  background: color-mix(in srgb, var(--accent) 12%, transparent);
  color: var(--accent);
}

.confirm-content {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.confirm-kicker {
  color: var(--accent);
  font-size: 0.66rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.confirm-content h3 {
  margin: 0;
  color: var(--title);
  font-family: var(--ff-font-heading);
  font-size: 1.25rem;
  font-weight: 600;
  letter-spacing: 0.02em;
}

.confirm-content p {
  margin: 0;
  color: var(--muted);
  font-size: 0.84rem;
  line-height: 1.5;
  overflow-wrap: anywhere;
}

.confirm-summary-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 8px;
}

.confirm-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 11px;
  border-radius: 999px;
  border: 1px solid color-mix(in srgb, var(--accent) 30%, transparent);
  background: color-mix(in srgb, var(--accent) 10%, transparent);
  color: var(--title);
  font-size: 0.72rem;
  font-weight: 600;
}

.confirm-pill.muted {
  border-color: var(--border);
  background: color-mix(in srgb, var(--text) 4%, transparent);
  color: var(--muted);
}

.confirm-actions {
  display: flex;
  gap: 10px;
}

.confirm-btn {
  flex: 1;
  min-height: 42px;
  padding: 0 16px;
  border-radius: 11px;
  font-family: var(--ff-font-body);
  font-size: 0.8rem;
  font-weight: 650;
  cursor: pointer;
  transition: transform 0.16s ease, filter 0.16s ease, background 0.16s ease, border-color 0.16s ease;
}

.confirm-btn.cancel {
  border: 1px solid var(--border);
  background: color-mix(in srgb, var(--text) 4%, transparent);
  color: var(--text);
}

.confirm-btn.cancel:hover {
  background: color-mix(in srgb, var(--text) 8%, transparent);
}

.confirm-btn.accept {
  border: 1px solid color-mix(in srgb, var(--accent) 55%, transparent);
  background: linear-gradient(135deg, var(--accent), color-mix(in srgb, var(--accent) 78%, black));
  color: var(--color-texto-botones, #0a0a0a);
  box-shadow: 0 8px 20px -8px var(--accent);
}

.confirm-btn.accept:hover {
  filter: brightness(1.08);
  transform: translateY(-1px);
}

.confirm-btn:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}

.confirm-pop-enter-active,
.confirm-pop-leave-active {
  transition: opacity 0.18s ease;
}

.confirm-pop-enter-active .confirm-card,
.confirm-pop-leave-active .confirm-card {
  transition: transform 0.2s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.18s ease;
}

.confirm-pop-enter-from,
.confirm-pop-leave-to {
  opacity: 0;
}

.confirm-pop-enter-from .confirm-card,
.confirm-pop-leave-to .confirm-card {
  opacity: 0;
  transform: translateY(8px) scale(0.97);
}

:deep(.notification-container),
:deep(.toast-container) {
  width: calc(100% - 32px) !important; max-width: 480px !important; box-sizing: border-box !important;
  left: 50% !important; right: auto !important; margin: 0 auto !important; transform: translateX(-50%) !important;
}

.close-x:focus-visible, .tool-btn:focus-visible, .btn-send:focus-visible, .view-switch-btn:focus-visible,
.template-btn:focus-visible, .rcpt-chip-x:focus-visible, .rcpt-clear:focus-visible, .image-remove:focus-visible {
  outline: 2px solid var(--accent); outline-offset: 2px;
}

@media (max-width: 950px) {
  .mail-panel { width: min(95vw, 720px); }
  .mail-workspace { grid-template-columns: 1fr; }
  .mobile-view-switcher { display: flex; padding: 4px; border: 1px solid var(--border); border-radius: 12px; background: var(--input); }
  .composer-column.mobile-hidden, .preview-column.mobile-hidden { display: none; }
  .preview-column { position: static; width: 100%; }
  .email-client { max-width: 620px; margin: 12px auto; }
  .mail-check { max-width: 620px; margin: 0 auto 12px; }
}

@media (max-width: 600px) {
  .mail-panel { width: calc(100vw - 16px); height: calc(100dvh - 16px); border-radius: 16px; }
  .mail-header { padding: 14px; }
  .mail-header::after { left: 14px; }
  .header-icon { width: 40px; height: 40px; border-radius: 12px; }
  .form-title { font-size: 1.05rem; }
  .form-subtitle { font-size: 0.72rem; }
  .campaign-badge { display: none; }
  .close-x { width: 36px; height: 36px; }
  .form-body { padding: 14px 13px; }
  .form-section { margin-bottom: 22px; }
  .section-number { width: 26px; height: 26px; font-size: 0.68rem; }
  .section-label { font-size: 0.9rem; }
  .section-description { font-size: 0.72rem; }
  .rcpt-box { max-height: 148px; padding: 8px; }
  .rcpt-chip { font-size: 0.72rem; }
  .templates-row { flex-direction: column; align-items: stretch; gap: 7px; }
  .toolbar-spacer { display: none; }
  .editor-status { margin-left: auto; }
  .tool-btn-image span { display: none; }
  .editor-area { min-height: 170px; padding: 14px; }
  .editor-tip { display: none; }
  .images-grid { grid-template-columns: repeat(auto-fill, minmax(88px, 1fr)); }
  .composer-footer { padding: 11px 13px; gap: 10px; }
  .send-info > div:last-child span { display: none; }
  .btn-send { flex: 1; min-width: 0; }
  .email-client { margin: 9px; }
  .email-preview-header { padding: 14px; }
  .email-preview-body { padding: 16px 14px; }
  .sender-email, .preview-date { display: none; }
  .mail-check { margin: 0 9px 9px; gap: 4px; }
  .mail-check-label { font-size: 0.62rem; }
  .mail-check-value { font-size: 0.7rem; }
  .confirm-actions { flex-direction: column-reverse; }
}

@media (max-width: 380px) {
  .mail-panel { width: calc(100vw - 8px); height: calc(100dvh - 8px); }
  .header-icon, .send-info { display: none; }
  .mail-header, .form-body { padding: 11px; }
  .mail-check { padding: 8px 4px; }
}

@media (prefers-reduced-motion: reduce) {
  .custom-input, .editor-container, .rcpt-box, .tool-btn, .close-x, .btn-send, .view-switch-btn, .template-btn, .image-card, .image-remove, .confirm-btn, .confirm-pop-enter-active, .confirm-pop-leave-active { transition: none !important; }
}
</style>