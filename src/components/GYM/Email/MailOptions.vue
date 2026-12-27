<script setup lang="ts">
// Personalización rápida del correo: saludo según el tono y firma con el gimnasio y la sede.
import { computed } from 'vue';
import { toneOptions, type MailTone } from '@/composables/useMailComposer';

const props = defineProps<{ lang: string; gymName: string; sede: string }>();
const tone = defineModel<MailTone>('tone', { required: true });
const signature = defineModel<boolean>('signature', { required: true });
const options = computed(() => toneOptions(props.lang));
const en = computed(() => props.lang === 'en');
</script>

<template>
  <div class="mo">
    <div class="mo-row">
      <span class="mo-label">{{ en ? 'Greeting' : 'Saludo' }}</span>
      <div class="mo-seg" role="radiogroup" :aria-label="en ? 'Greeting tone' : 'Tono del saludo'">
        <button
          v-for="o in options"
          :key="o.id"
          type="button"
          role="radio"
          class="mo-opt"
          :class="{ active: tone === o.id }"
          :aria-checked="tone === o.id"
          @click="tone = o.id"
        >{{ o.label }}</button>
      </div>
    </div>
    <label class="mo-sign">
      <input v-model="signature" type="checkbox" />
      <span>
        {{ en ? 'Add signature' : 'Agregar firma' }}
        <small>{{ en ? 'The' : 'Equipo' }} {{ gymName || (en ? 'gym' : 'del gimnasio') }}{{ en ? ' team' : '' }}{{ sede ? ' · ' + sede : '' }}</small>
      </span>
    </label>
  </div>
</template>

<style scoped>
.mo { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px 16px; margin-bottom: 12px; }
.mo-row { display: flex; align-items: center; gap: 10px; min-width: 0; flex-wrap: wrap; }
.mo-label { color: var(--ui-muted); font-size: .66rem; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; }
.mo-seg { display: inline-flex; flex-wrap: wrap; gap: 4px; padding: 3px; border: 1px solid var(--ui-border); border-radius: 999px; background: var(--ui-input); }
.mo-opt { min-height: 28px; padding: 0 12px; border: 0; border-radius: 999px; background: transparent; color: var(--ui-muted); font: 600 .72rem var(--ff-font-body); cursor: pointer; transition: background-color .16s ease, color .16s ease; }
.mo-opt:hover { color: var(--ui-title); }
.mo-opt.active { background: color-mix(in srgb, var(--ui-primary) 18%, transparent); color: var(--ui-title); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--ui-primary) 55%, transparent); }
.mo-sign { display: inline-flex; align-items: center; gap: 9px; color: var(--ui-title); font-size: .78rem; font-weight: 600; cursor: pointer; }
.mo-sign input { width: 16px; height: 16px; accent-color: var(--ui-primary); }
.mo-sign span { display: flex; flex-direction: column; line-height: 1.25; }
.mo-sign small { color: var(--ui-muted); font-size: .68rem; font-weight: 500; }
</style>
