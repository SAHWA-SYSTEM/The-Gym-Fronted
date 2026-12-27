<script setup>
/**
 * Detalle de una clase o evento (modal de ClassesBooking.vue): fotos/video, información, cupo y acciones.
 * Las acciones se emiten al padre, que hace las llamadas a la API. Se monta con :key por clase, así que
 * abrir otra clase reinicia el visor de medios.
 */
import { ref, computed, toRef, onMounted, onUnmounted } from 'vue';
import '../miembro.css';
import FfDialogo from '@/components/ui/FfDialogo.vue';
import FfButton from '@/components/ui/FfButton.vue';
import { useClaseHelpers } from './useClaseHelpers.js';

const props = defineProps({
  cls: { type: Object, required: true },
  booked: { type: Boolean, default: false },
  busy: { type: Boolean, default: false },
  pagoEnLinea: { type: Boolean, default: false }
});
const emit = defineEmits(['close', 'pay', 'qr', 'cancel', 'fix', 'start', 'book', 'waitlist']);
const {
  t, shortDate, translateLevel, priceLabel, accessTone, accessHint, spotsLeft, occupancyPct,
  occLevel, bookLabel, canBook, canCancel, endTime, emptyImage, onImgError, avatarInstructor,
  inicialInstructor, onInstructorError, posterOf
} = useClaseHelpers(toRef(props, 'pagoEnLinea'));

const activeMediaIndex = ref(0);
const mediaItems = computed(() => {
  const c = props.cls;
  if (!c) return [];
  const imgs = c.images?.length ? c.images : (c.image && c.image !== emptyImage ? [c.image] : []);
  const items = imgs.map(src => ({ type: 'image', src }));
  if (c.video) items.push({ type: 'video', src: c.video });
  if (!items.length) items.push({ type: 'image', src: emptyImage });
  return items;
});
const currentMedia = computed(() => mediaItems.value[Math.min(activeMediaIndex.value, mediaItems.value.length - 1)] || { type: 'image', src: emptyImage });
const hayMedios = computed(() => mediaItems.value.some((m) => m.src !== emptyImage));
const stepMedia = dir => {
  const n = mediaItems.value.length;
  if (n < 2) return;
  activeMediaIndex.value = (activeMediaIndex.value + dir + n) % n;
};

const flechas = e => {
  if (mediaItems.value.length > 1) {
    if (e.key === 'ArrowLeft') stepMedia(-1);
    if (e.key === 'ArrowRight') stepMedia(1);
  }
};
onMounted(() => window.addEventListener('keydown', flechas));
onUnmounted(() => window.removeEventListener('keydown', flechas));
</script>

<template>
  <FfDialogo :titulo="cls.name" :subtitulo="`${shortDate(cls.date)}, ${cls.startTime} – ${endTime(cls)}`" ancho="lg" :ocupado="busy" @cerrar="emit('close')">
    <div class="cd" :class="{ 'sin-foto': !hayMedios }">
      <div v-if="hayMedios" class="cd-medios">
        <div class="cd-visor">
          <img v-if="currentMedia.type === 'image'" :key="currentMedia.src" :src="currentMedia.src" :alt="cls.name" @error="onImgError" />
          <video v-else :key="currentMedia.src" :src="currentMedia.src" :poster="posterOf(cls)" controls playsinline preload="metadata"></video>
        </div>
        <div v-if="mediaItems.length > 1" class="cd-minis"><button v-for="(m, i) in mediaItems" :key="m.src + i" type="button" :aria-pressed="i === activeMediaIndex" :aria-label="m.type === 'video' ? 'Video' : `${$tx('Foto', 'Photo')} ${i + 1}`" @click="activeMediaIndex = i"><img :src="m.type === 'image' ? m.src : (posterOf(cls) || emptyImage)" alt="" loading="lazy" @error="onImgError" /><svg v-if="m.type === 'video'" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.500v15l12-7.500z" /></svg></button></div>
      </div>

      <div class="cd-info">
        <div class="mp-etqs"><span class="mp-etq">{{ t.cats[cls.category] || cls.category }}</span><span class="mp-etq">{{ translateLevel(cls.level) }}</span><span class="mp-etq" :class="accessTone(cls) === 'ok' ? 'ok' : 'aviso'">{{ priceLabel(cls) }}</span></div>
        <p v-if="cls.description">{{ cls.description }}</p>
        <div class="cd-quien"><span class="mp-avatar"><img v-if="avatarInstructor(cls)" :src="avatarInstructor(cls)" alt="" @error="onInstructorError" /><template v-else>{{ inicialInstructor(cls.instructor) }}</template></span><div><strong>{{ cls.instructor }}</strong><small>{{ t.instructorLabel }}</small></div></div>
        <ul class="mp-filas cd-datos">
          <li><span>{{ t.durationLabel }}</span><b>{{ cls.duration }} {{ t.minutesShort }}</b></li>
          <li v-if="cls.location"><span>{{ t.placeLabel }}</span><b>{{ cls.location }}</b></li>
          <li><span>{{ t.summarySpotsLeft }}</span><b>{{ spotsLeft(cls) }} {{ $tx('de', 'of') }} {{ cls.capacity }}</b></li>
        </ul>
        <div class="mp-medidor" :class="{ mid: 'aviso', high: 'peligro' }[occLevel(cls)]"><i :style="{ width: `${occupancyPct(cls)}%` }"></i></div>
        <p class="mp-nota" :class="cls.myBooking && !cls.bookingPending ? 'ok' : accessTone(cls) === 'ok' && !cls.bookingPending && spotsLeft(cls) > 0 ? 'ok' : 'aviso'"><span>{{ cls.bookingPending ? t.pendingHint : cls.myBooking ? $tx('Ya tienes tu lugar reservado.', 'Your spot is booked.') : spotsLeft(cls) <= 0 ? $tx('La clase está llena. Te avisamos si alguien cancela.', 'The class is full. We will notify you if someone cancels.') : accessHint(cls) }}</span></p>
        <p v-if="cls.waitlistPosition && !booked" class="mp-nota"><span>{{ $tx(`Estás en la lista de espera, lugar ${cls.waitlistPosition}. Te avisaremos si se libera un lugar.`, `You are on the waitlist, position ${cls.waitlistPosition}. We will notify you if a spot opens up.`) }}</span></p>
        <p class="mp-sub">{{ cls.weekly ? t.weeklyHint : t.eventHint }}</p>
      </div>
    </div>

    <template #pie>
      <template v-if="booked">
        <FfButton v-if="!cls.bookingPending" variante="secundario" :disabled="busy || !canCancel(cls)" @click="emit('cancel', cls, false)">{{ $tx('Cancelar reserva', 'Cancel booking') }}</FfButton>
        <FfButton v-if="cls.myFixed" variante="secundario" :disabled="busy" @click="emit('cancel', cls, true)">{{ $tx('Quitar mi lugar fijo', 'Remove my fixed seat') }}</FfButton>
        <FfButton v-else-if="cls.canFix" variante="secundario" :disabled="busy" @click="emit('fix', cls)">{{ $tx('Apartar cada semana', 'Keep every week') }}</FfButton>
        <FfButton v-if="cls.bookingPending" :cargando="busy" @click="emit('pay', cls)">{{ t.completePayBtn }}</FfButton>
        <FfButton v-else-if="cls.bookingQr" @click="emit('qr', cls)">{{ t.viewQrBtn }}</FfButton>
      </template>
      <template v-else>
        <FfButton v-if="cls.canFix && cls.included" variante="secundario" :disabled="busy || !canBook(cls)" @click="emit('book', cls, true)">{{ $tx('Reservar cada semana', 'Book every week') }}</FfButton>
        <FfButton v-if="!cls.started && spotsLeft(cls) <= 0" :variante="cls.waitlistPosition ? 'secundario' : 'primario'" :cargando="busy" @click="emit('waitlist', cls, !cls.waitlistPosition)">{{ cls.waitlistPosition ? $tx('Salir de la lista', 'Leave the waitlist') : $tx('Avisarme si hay lugar', 'Notify me if a spot opens') }}</FfButton>
        <FfButton v-else :cargando="busy" :disabled="!canBook(cls)" @click="emit('start', cls)">{{ bookLabel(cls) }}</FfButton>
      </template>
    </template>
  </FfDialogo>
</template>

<style scoped>
.cd { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 24px; }
.cd.sin-foto { grid-template-columns: minmax(0, 1fr); }
.cd-medios { display: grid; align-content: start; gap: 10px; }
.cd-visor { aspect-ratio: 4 / 3; overflow: hidden; border-radius: var(--ui-radius); background: color-mix(in srgb, var(--ui-text) 8%, transparent); }
.cd-visor :is(img, video) { width: 100%; height: 100%; display: block; object-fit: contain; }
.cd-minis { display: flex; flex-wrap: wrap; gap: 8px; }
.cd-minis button { position: relative; width: 62px; height: 62px; padding: 0; overflow: hidden; border: 2px solid transparent; border-radius: 12px; background: none; cursor: pointer; }
.cd-minis button[aria-pressed='true'] { border-color: var(--ui-accent); }
.cd-minis img { width: 100%; height: 100%; object-fit: cover; }
.cd-minis svg { position: absolute; inset: 0; width: 26px; margin: auto; fill: var(--ui-title); }
.cd-info { min-width: 0; display: grid; align-content: start; gap: 16px; }
.cd-info p { margin: 0; line-height: 1.55; }
.cd-quien { display: flex; align-items: center; gap: 12px; }
.cd-quien strong { display: block; color: var(--ui-title); font-weight: 600; }
.cd-quien small { color: var(--ui-muted); font-size: 0.9rem; }
.cd-datos > li { justify-content: space-between; }
.cd-datos b { color: var(--ui-title); font-weight: 600; text-align: right; overflow-wrap: anywhere; }
@media (max-width: 720px) { .cd { grid-template-columns: minmax(0, 1fr); gap: 18px; } }
</style>
