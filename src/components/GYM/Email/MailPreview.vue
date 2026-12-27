<script setup lang="ts">
// Vista previa realista del correo: encabezado con logo y nombre del gimnasio,
// asunto destacado, cuerpo con sus saltos de línea y pie del gimnasio.
import { computed, ref, watch } from 'vue';
import type { GymBrand } from '@/composables/useMailComposer';
import { sanitizeRichHtml } from '@/utils/security';
import { regionActual } from '@/utils/region';

const props = defineProps<{
  subject: string;
  html: string;
  hasMessage: boolean;
  recipientLabel: string;
  brand: GymBrand;
  lang: string;
}>();

const en = computed(() => props.lang === 'en');
const gymName = computed(() => props.brand.nombre || (en.value ? 'Your gym' : 'Tu gimnasio'));
const initial = computed(() => gymName.value.trim().charAt(0).toUpperCase() || 'G');
const logoFailed = ref(false);
watch(() => props.brand.logo, () => { logoFailed.value = false; });
const safeHtml = computed(() => sanitizeRichHtml(props.html || ''));
const date = computed(() =>
  new Intl.DateTimeFormat(regionActual(), { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date())
);
</script>

<template>
  <div class="mp">
    <div class="mp-meta">
      <div class="mp-avatar" aria-hidden="true">
        <img v-if="brand.logo && !logoFailed" :src="brand.logo" alt="" @error="logoFailed = true" />
        <span v-else>{{ initial }}</span>
      </div>
      <div class="mp-from">
        <strong>{{ gymName }}</strong>
        <span>{{ en ? 'to' : 'para' }} {{ recipientLabel }}</span>
      </div>
      <time class="mp-date">{{ date }}</time>
    </div>

    <div class="mp-mail">
      <header class="mp-brand">
        <div class="mp-logo">
          <img v-if="brand.logo && !logoFailed" :src="brand.logo" :alt="gymName" @error="logoFailed = true" />
          <span v-else>{{ initial }}</span>
        </div>
        <div class="mp-brand-text">
          <strong>{{ gymName }}</strong>
          <small v-if="brand.sede">{{ brand.sede }}</small>
        </div>
      </header>

      <div class="mp-content">
        <h3 class="mp-subject" :class="{ placeholder: !subject.trim() }">{{ subject.trim() || (en ? 'No subject' : 'Sin asunto') }}</h3>
        <div v-if="hasMessage" class="mp-body" v-html="safeHtml"></div>
        <div v-else class="mp-empty">
          <strong>{{ en ? 'Your message will appear here' : 'Tu mensaje aparecerá aquí' }}</strong>
          <span>{{ en ? 'Start writing or pick a template.' : 'Empieza a escribir o elige una plantilla.' }}</span>
        </div>
      </div>

      <footer class="mp-foot">
        <strong>{{ gymName }}</strong>
        <span v-if="brand.sede">{{ brand.sede }}</span>
        <small>{{ en ? 'You are receiving this email because you are a member of this gym.' : 'Recibes este correo porque eres miembro de este gimnasio.' }}</small>
      </footer>
    </div>
  </div>
</template>

<style scoped>
.mp { display: flex; flex-direction: column; gap: 12px; padding: 14px; }
.mp-meta { display: flex; align-items: center; gap: 10px; min-width: 0; }
.mp-avatar { width: 36px; height: 36px; flex: none; display: grid; place-items: center; overflow: hidden; border-radius: 50%; background: var(--ui-primary); color: var(--ui-on-primary); font-weight: 700; font-size: .85rem; }
.mp-avatar img { width: 100%; height: 100%; object-fit: cover; background: #fff; }
.mp-from { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 1px; }
.mp-from strong { color: var(--ui-title); font-size: .82rem; font-weight: 650; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.mp-from span { color: var(--ui-muted); font-size: .72rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.mp-date { flex: none; color: var(--ui-muted); font-size: .68rem; }

.mp-mail { overflow: hidden; border-radius: 12px; background: var(--ff-papel-2); color: var(--ff-tinta); box-shadow: 0 1px 0 rgba(255,255,255,.04) inset, 0 14px 34px rgba(0,0,0,.28); }
.mp-brand { display: flex; align-items: center; gap: 12px; padding: 16px 20px; background: #ffffff; border-bottom: 3px solid var(--ui-primary); }
.mp-logo { width: 44px; height: 44px; flex: none; display: grid; place-items: center; overflow: hidden; border-radius: 10px; background: var(--ui-primary); color: var(--ui-on-primary); font-weight: 800; font-size: 1.1rem; }
.mp-logo img { width: 100%; height: 100%; object-fit: contain; background: #fff; }
.mp-brand-text { min-width: 0; display: flex; flex-direction: column; }
.mp-brand-text strong { color: var(--ff-tinta); font-size: .95rem; font-weight: 700; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.mp-brand-text small { color: var(--ff-tinta-2); font-size: .72rem; }

.mp-content { margin: 14px; padding: 20px 22px 22px; border-radius: 10px; background: #ffffff; }
.mp-subject { margin: 0 0 14px; padding-bottom: 12px; border-bottom: 1px solid var(--ff-papel-2); color: var(--ff-tinta); font-family: var(--ff-font-body); font-size: 1.12rem; font-weight: 700; line-height: 1.35; letter-spacing: 0; text-transform: none; overflow-wrap: anywhere; }
.mp-subject.placeholder { color: var(--ff-tinta-3); font-weight: 600; }
.mp-body { max-height: 360px; overflow-y: auto; color: var(--ff-tinta); font-size: .86rem; line-height: 1.65; overflow-wrap: anywhere; white-space: normal; }
.mp-body :deep(p), .mp-body :deep(div) { margin: 0 0 10px; }
.mp-body :deep(ul), .mp-body :deep(ol) { margin: 0 0 12px; padding-left: 20px; }
.mp-body :deep(img) { display: block; max-width: 100%; height: auto; margin: 0 auto; border-radius: 8px; }
.mp-body :deep(strong), .mp-body :deep(b) { color: var(--ff-tinta); }
.mp-body :deep(a) { color: var(--ff-primary); }
.mp-empty { min-height: 150px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; color: var(--ff-tinta-3); text-align: center; }
.mp-empty strong { color: var(--ff-tinta-2); font-size: .82rem; }
.mp-empty span { font-size: .74rem; }

.mp-foot { display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 4px 20px 18px; color: var(--ff-tinta-2); text-align: center; font-size: .72rem; }
.mp-foot strong { color: var(--ff-tinta); font-size: .76rem; }
.mp-foot small { margin-top: 6px; color: var(--ff-tinta-3); font-size: .66rem; line-height: 1.4; }
</style>
