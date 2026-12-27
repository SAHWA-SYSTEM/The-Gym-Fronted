<script setup lang="ts">
/** "Acerca del gimnasio": descripción y amenidades (edita el formulario del perfil que recibe). */
import { useAccountProfileTexto } from '@/composables/gym/profile/useAccountProfileTexto';
import type { PerfilForm } from '@/composables/gym/profile/formPerfil';

type Tipo = 'success' | 'warning' | 'info' | 'error';
const props = defineProps<{ form: PerfilForm; lang: string }>();
const emit = defineEmits<{ (e: 'notify', mensaje: string, tipo: Tipo): void }>();
const { t, tr, txt } = useAccountProfileTexto(() => props.lang);

const agregarAmenidad = () => {
  if (!props.form.nuevaAmenidadTexto.trim()) return;
  props.form.amenidades.push({
    id: Date.now(),
    nombre: props.form.nuevaAmenidadTexto.trim()
  });
  props.form.nuevaAmenidadTexto = '';
  emit('notify', txt('Amenidad agregada correctamente','Amenity added successfully'),'success');
};
const eliminarAmenidad = (id: number) => {
  props.form.amenidades = props.form.amenidades.filter(a => a.id !== id);
  emit('notify', txt('Amenidad eliminada','Amenity removed'),'info');
};
</script>

<template>
<section id="gym-details" class="settings-card">
  <header class="card-header">
    <div class="card-header-icon">
      <svg viewBox="0 0 24 24">
        <path d="M4 5h16M4 12h16M4 19h10"/>
      </svg>
    </div>
    <div>
      <span class="card-eyebrow">{{ tr('detailsEyebrow', 'PRESENTACIÓN') }}</span>
      <h2>{{ t('sectionGymDetailsTitle') }}</h2>
      <p>{{ tr('detailsDescription', 'Describe tu gimnasio y los servicios disponibles para tus clientes.') }}</p>
    </div>
  </header>

  <div class="input-group">
    <label for="descripcionGimnasio">{{ t('labelGymDescription') }}</label>
    <textarea
      id="descripcionGimnasio"
      v-model="form.descripcionGimnasio"
      rows="4"
      :placeholder="t('placeholderGymDescription')"
    ></textarea>
  </div>

  <div class="section-divider"></div>

  <div class="amenities-block">
    <div class="field-heading">
      <div>
        <label>{{ t('labelAmenitiesServices') }}</label>
        <small>
          {{ tr('amenitiesDescription', 'Agrega las amenidades y servicios que ofrece esta sede.') }}
        </small>
      </div>
    </div>

    <div class="add-amenity-row">
      <input
        v-model="form.nuevaAmenidadTexto"
        type="text"
        class="plain-input"
        :placeholder="t('placeholderNewAmenity')"
        @keyup.enter.prevent="agregarAmenidad"
      />
      <button type="button" class="btn-add-amenity" @click="agregarAmenidad">
        <span>+</span>
        {{ t('btnAddAmenity') }}
      </button>
    </div>

    <div class="amenities-tags-container">
      <div v-for="amenidad in form.amenidades" :key="amenidad.id" class="amenity-tag-pill">
        <span class="amenity-check">✓</span>
        <input v-model="amenidad.nombre" type="text" class="amenity-tag-input" />
        <button
          type="button"
          class="btn-remove-amenity-tag"
          :title="t('titleRemoveAmenity')"
          @click="eliminarAmenidad(amenidad.id)"
        >
          ×
        </button>
      </div>
    </div>
  </div>
</section>
</template>

<style scoped src="../../GYM/Profile/profile-kit-comun.css"></style>
<style scoped src="../../GYM/Profile/profile-kit-form.css"></style>

<style scoped>
.profile-divider,
.section-divider {
  height: 1px;
  margin: 20px 0;
  background: var(--line);
}
.card-header > div:last-child,
.card-header-main > div:last-child { min-width: 0; }
.input-group label,
.field-heading label,
.address-search label {
  color: var(--text);
  font-size: 0.7812rem;
  font-weight: 600;
  line-height: 1.2;
}
.input-group > input,
.input-group > textarea,
.plain-input {
  width: 100%;
  min-width: 0;
  color: var(--text);
  background: var(--field);
  border: 1px solid var(--line-strong);
  border-radius: 11px;
  outline: none;
  transition: border-color 0.2s, box-shadow 0.2s, background 0.2s;
}
.input-group > input,
.plain-input { height: 46px; padding: 0 14px; font-size: 0.875rem; }
.input-group > textarea {
  padding: 13px 14px;
  font-size: 0.875rem;
  line-height: 1.6;
  resize: vertical;
}
.input-group > input:hover,
.input-group > textarea:hover,
.plain-input:hover { border-color: rgba(255, 255, 255, 0.25); }
.input-group > input:focus,
.input-group > textarea:focus,
.plain-input:focus {
  background: var(--field);
  border-color: var(--accent);
  box-shadow: 0 0 0 3px var(--accent-soft);
}
.input-group > input::placeholder,
.input-group > textarea::placeholder,
.plain-input::placeholder { color: var(--muted2); }
.field-heading {
  margin-bottom: 12px;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 15px;
}
.field-heading > div { min-width: 0; display: flex; flex-direction: column; gap: 4px; }
.field-heading small {
  color: var(--muted2);
  font-size: 0.7188rem;
  line-height: 1.4;
}
.add-amenity-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 10px;
}
.btn-add-amenity {
  height: 46px;
  padding: 0 18px;
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--color-texto-botones, #0a0a0a);
  white-space: nowrap;
  cursor: pointer;
  background: var(--color-botones, var(--accent));
  border: 0;
  border-radius: 11px;
  font-size: 0.75rem;
  font-weight: 700;
}
.btn-add-amenity span { font-size: 1.125rem; font-weight: 400; line-height: 1; }
.amenities-tags-container {
  margin-top: 14px;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.amenity-tag-pill {
  min-width: 0;
  max-width: 100%;
  height: 38px;
  padding: 0 8px 0 11px;
  display: flex;
  align-items: center;
  gap: 7px;
  background: rgba(255, 255, 255, 0.035);
  border: 1px solid var(--line);
  border-radius: 10px;
  transition: border-color 0.2s;
}
.amenity-tag-pill:focus-within { border-color: var(--accent); }
.amenity-check { color: var(--ui-success); font-size: 0.6875rem; }
.amenity-tag-input {
  width: 170px;
  min-width: 0;
  max-width: 100%;
  padding: 0;
  color: var(--text);
  font-size: 0.7812rem;
  background: transparent;
  border: 0;
  outline: none;
}
.btn-remove-amenity-tag {
  width: 22px;
  height: 22px;
  flex: none;
  color: var(--muted);
  cursor: pointer;
  background: none;
  border: 0;
  border-radius: 6px;
  font-size: 1rem;
  line-height: 1;
}
.btn-remove-amenity-tag:hover { color: var(--ui-danger); background: color-mix(in srgb, color-mix(in srgb, var(--ui-danger) 85%, #000) 10%, transparent); }
@media (max-width: 1180px) {
.settings-card { padding: 24px; }
}
@media (max-width: 650px) {
.settings-card { padding: 20px 14px; border-radius: 16px; }
.card-header { margin-bottom: 20px; }
.field-heading { flex-wrap: wrap; }
.add-amenity-row,
  .address-search-row { grid-template-columns: minmax(0, 1fr); }
.btn-add-amenity,
  .address-search-row button { justify-content: center; }
.amenity-tag-pill { width: 100%; }
.amenity-tag-input { width: 100%; flex: 1; }
}
@media (max-width: 380px) {
.settings-card { padding: 18px 12px; }
}
@media (max-width: 899px) {
.settings-card { scroll-margin-bottom: calc(var(--ff-bottom-clear, 0px) + 80px); }
}
@media (prefers-reduced-motion: reduce) {
*, *::before, *::after {
    scroll-behavior: auto !important;
    transition: none !important;
    animation-duration: 0.01ms !important;
  }
}
</style>
