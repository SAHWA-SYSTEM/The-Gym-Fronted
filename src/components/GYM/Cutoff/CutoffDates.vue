<template>
  <div class="form-panel" :class="{ 'is-page': page, 'is-readonly': soloLectura }">
    <NotificationSystem ref="toastRef" />

    <!-- ================= ENCABEZADO ================= -->
    <header class="panel-header fade-up">
      <FfEncabezado
        icono="corte"
        :nivel="page ? 'h1' : 'h2'"
        :ruta="t('billingConfig')"
        :titulo="t('addTitle')"
        :acento="t('addHighlight')"
        :detalle="soloLectura ? t('viewSubtitle') : t('addSubtitle')"
      />
      <button v-if="!page" type="button" class="close-x" @click="$emit('close')" :aria-label="t('close')">
        <i class="bi bi-x-lg"></i>
      </button>
    </header>

    <div v-if="soloLectura" class="readonly-banner fade-up" role="note">
      <i class="bi bi-lock"></i><span>{{ t('readOnlyNotice') }}</span>
    </div>

    <!-- ================= TARJETAS RESUMEN ================= -->
    <FfResumen :datos="datosResumen" class="fc-resumen" />

    <div class="form-body">
      <!-- ================= COLUMNA PRINCIPAL ================= -->
      <div class="col col-main">
        <template v-if="!soloLectura">
          <!-- Nueva configuración -->
          <section class="card config-section fade-up" id="cutoff-config" :style="{ '--c': colorNuevo, '--cc': colorNuevoCorte, '--ink': textoSobre(colorNuevo), '--cc-ink': textoSobre(colorNuevoCorte), '--d': '180ms' }">
            <div class="section-heading">
              <div class="section-icon"><i class="bi bi-sliders"></i></div>
              <div>
                <h3>{{ editando ? t('editConfig') : t('periodConfig') }}</h3>
                <p>{{ editando ? t('editConfigDesc') : t('periodConfigDesc') }}</p>
              </div>
            </div>

            <!-- 1 · Tipo de pago -->
            <div class="step">
              <span class="step-label"><span class="step-num">1</span>{{ t('paymentType') }}</span>
              <div class="payment-options" role="radiogroup" :aria-label="t('paymentType')">
                <button
                  type="button"
                  role="radio"
                  :aria-checked="form.tipo === 'Mensual'"
                  class="payment-option"
                  :class="{ active: form.tipo === 'Mensual' }"
                  @click="form.tipo = 'Mensual'"
                >
                  <span class="payment-option-icon"><i class="bi bi-calendar-month"></i></span>
                  <span class="payment-option-text">
                    <strong>{{ t('monthly') }}</strong>
                    <small>{{ t('monthlyDesc') }}</small>
                  </span>
                  <span class="radio-dot"></span>
                </button>

                <button
                  type="button"
                  role="radio"
                  :aria-checked="form.tipo === 'Quincenal'"
                  class="payment-option"
                  :class="{ active: form.tipo === 'Quincenal' }"
                  @click="form.tipo = 'Quincenal'"
                >
                  <span class="payment-option-icon"><i class="bi bi-calendar2-week"></i></span>
                  <span class="payment-option-text">
                    <strong>{{ t('biweekly') }}</strong>
                    <small>{{ t('biweeklyDesc') }}</small>
                  </span>
                  <span class="radio-dot"></span>
                </button>
              </div>
              <FfOpciones v-if="form.tipo === 'Quincenal'" v-model="modo" class="fc-modo" :etiqueta="t('biweeklyMode')" :opciones="opcionesModo" />
            </div>

            <!-- 2 · Tarifas -->
            <div class="step">
              <span class="step-label"><span class="step-num">2</span>{{ t('ratesStep') }}</span>
              <FfSelector v-model="tarifaElegida" :etiqueta="t('ratesStep')" :opciones="opcionesTarifa" />
              <p class="fc-nota">{{ tarifaElegida ? t('ownRateNote') : t('allRatesNote') }}</p>
            </div>

            <!-- 3 · Dos cortes al mes -->
            <div v-if="esQuincena" class="step">
              <span class="step-label"><span class="step-num">3</span>{{ t('twoCutoffs') }}</span>
              <div class="fc-dos">
                <div class="field"><span class="fc-etiqueta">{{ t('firstCutoff') }}</span><FfSelector v-model="quincena.primero" :etiqueta="t('firstCutoff')" :opciones="diasPrimero" /></div>
                <div class="field"><span class="fc-etiqueta">{{ t('secondCutoff') }}</span><FfSelector v-model="quincena.segundo" :etiqueta="t('secondCutoff')" :opciones="diasSegundo" /></div>
              </div>
              <div class="field fc-minimo"><span class="fc-etiqueta">{{ t('firstPayment') }}</span><FfSelector v-model="quincena.minimo" :etiqueta="t('firstPayment')" :opciones="opcionesMinimo" /></div>
              <p class="fc-nota">{{ t('firstPaymentNote') }}</p>
            </div>

            <!-- 3 · Periodo -->
            <div v-if="!esQuincena" class="step">
              <span class="step-label"><span class="step-num">3</span>{{ t('stepPeriod') }}</span>
              <div class="range-row">
                <div class="field">
                  <label for="sel-inicio">{{ t('start') }}</label>
                  <div class="select-wrapper">
                    <i class="bi bi-calendar-event select-lead"></i>
                    <select id="sel-inicio" v-model.number="form.inicio" class="custom-select has-lead">
                      <option v-for="n in 31" :key="'in-' + n" :value="n" :disabled="diaOcupado(n)">
                        {{ t('dayLabel') }} {{ n }}{{ diaOcupado(n) ? ' · ' + t('occupied') : '' }}
                      </option>
                    </select>
                    <i class="bi bi-chevron-down select-arrow"></i>
                  </div>
                </div>

                <span class="range-link" aria-hidden="true"><i class="bi bi-arrow-right"></i></span>

                <div class="field">
                  <label for="sel-termino">{{ t('end') }}</label>
                  <div class="select-wrapper">
                    <i class="bi bi-calendar-check select-lead"></i>
                    <select id="sel-termino" v-model.number="form.termino" class="custom-select has-lead">
                      <option v-for="n in 31" :key="'ter-' + n" :value="n" :disabled="diaOcupado(n)">
                        {{ t('dayLabel') }} {{ n }}{{ diaOcupado(n) ? ' · ' + t('occupied') : '' }}
                      </option>
                    </select>
                    <i class="bi bi-chevron-down select-arrow"></i>
                  </div>
                </div>
              </div>

              <Transition name="slide-down">
                <div v-if="formCruzaMes" class="wrap-note">
                  <i class="bi bi-arrow-repeat"></i>
                  <span>{{ t('wrapNote') }}</span>
                </div>
              </Transition>
            </div>

            <!-- 4 · Días de corte -->
            <div v-if="!esQuincena" class="step cutoff-field" ref="cortesBox">
              <span class="step-label" id="lbl-cortes">
                <span class="step-num">4</span>{{ t('cutoff') }} <em>· {{ t('multiHint') }}</em>
              </span>

              <button
                type="button"
                class="multi-trigger"
                :data-etiqueta="t('cutoff')"
                data-fito-alias="corte|cortes|dia de corte|dias de corte"
                :class="{ open: cortesOpen, 'has-value': form.cortes.length }"
                aria-haspopup="listbox"
                :aria-expanded="cortesOpen"
                aria-labelledby="lbl-cortes"
                @click="cortesOpen = !cortesOpen"
                @keydown.esc="cortesOpen = false"
              >
                <i class="bi bi-scissors select-lead"></i>
                <span class="multi-value">
                  <span v-if="!form.cortes.length" class="placeholder">{{ t('selectDays') }}</span>
                  <TransitionGroup v-else name="tag">
                    <span v-for="n in form.cortes.slice(0, 8)" :key="'tg-' + n" class="multi-tag">
                      {{ n }}
                      <i class="bi bi-x" role="button" :aria-label="t('delete')" @click.stop="toggleCorte(n)"></i>
                    </span>
                    <span v-if="form.cortes.length > 8" key="more" class="multi-more">+{{ form.cortes.length - 8 }}</span>
                  </TransitionGroup>
                </span>
                <i class="bi bi-chevron-down select-arrow" :class="{ flip: cortesOpen }"></i>
              </button>

              <Transition name="pop">
                <div v-if="cortesOpen" class="multi-panel" role="listbox" aria-multiselectable="true">
                  <div class="multi-panel-head">
                    <span>{{ form.cortes.length }} {{ t('daysSelected') }}</span>
                    <div class="multi-actions">
                      <button type="button" class="link-btn" @click="selectAllCortes">{{ t('selectAll') }}</button>
                      <button type="button" class="link-btn muted" @click="clearCortes" :disabled="!form.cortes.length">{{ t('clear') }}</button>
                    </div>
                  </div>

                  <div class="multi-grid">
                    <button
                      v-for="(n, i) in diasDe(form)"
                      :key="'cd-' + n"
                      type="button"
                      role="option"
                      :aria-selected="form.cortes.includes(n)"
                      class="day-opt"
                      :class="{ active: form.cortes.includes(n) }"
                      :style="{ '--i': i }"
                      @click="toggleCorte(n)"
                    >{{ n }}</button>
                  </div>

                  <div class="multi-panel-foot">
                    <small>{{ t('cutoffHelp') }}</small>
                    <button type="button" class="btn-done" @click="cortesOpen = false">{{ t('done') }}</button>
                  </div>
                </div>
              </Transition>
            </div>

            <!-- 5 · Colores -->
            <div class="step">
              <span class="step-label"><span class="step-num">{{ esQuincena ? 4 : 5 }}</span>{{ t('colors') }}</span>
              <SelectorColoresCorte
                :colores="{ periodo: colorActual('new', 'periodo'), corte: colorActual('new', 'corte') }"
                :t="t"
                @elegir="(campo, col) => elegirColor('new', campo, col)"
              />
            </div>

            <!-- Resumen + botón -->
            <div class="rule-preview" :class="{ 'has-conflict': conflicto }">
              <div class="rule-preview-top">
                <div class="rule-preview-content">
                  <span class="rule-label"><span class="rule-swatch"></span>{{ t('newRule') }}</span>
                  <strong class="rule-range">
                    {{ t('dayLabel') }} {{ form.inicio }}
                    <i class="bi bi-arrow-right"></i>
                    {{ t('dayLabel') }} {{ form.termino }}
                  </strong>
                </div>
                <div class="rule-tags">
                  <span class="tag">{{ diasEnRango(form) }} {{ t('daysUnit') }}</span>
                  <span class="tag tag-cutoff">
                    <i class="bi bi-scissors"></i>
                    {{ form.cortes.length ? form.cortes.join(', ') : '—' }}
                  </span>
                  <span class="tag tag-type">{{ form.tipo === 'Mensual' ? t('monthly') : t('biweekly') }}</span>
                  <span class="tag">{{ opcionesTarifa.find((o) => o.valor === tarifaElegida)?.texto }}</span>
                  <span v-if="formCruzaMes" class="tag">{{ t('crossesMonth') }}</span>
                </div>
              </div>

              <div class="mini-strip preview-strip" aria-hidden="true">
                <span
                  v-for="n in 31"
                  :key="'pv-' + n"
                  :style="{ '--i': n, '--c': diaOcupado(n) && !enRango(n, form) ? colorDe(cortes.findIndex((c) => mismoAlcance(c) && enRango(n, c))) : colorNuevo }"
                  :class="{
                    on: enRango(n, form),
                    taken: diaOcupado(n) && !enRango(n, form),
                    clash: diaOcupado(n) && enRango(n, form),
                    cut: form.cortes.includes(n) && !diaOcupado(n)
                  }"
                ></span>
              </div>

              <div class="rule-foot">
                <Transition name="fade" mode="out-in">
                  <p v-if="conflicto" :key="conflicto" class="conflict-msg" role="alert">
                    <i class="bi bi-exclamation-circle"></i>
                    {{ conflicto === 'full' ? t('pickCutoff') : conflicto === 'gap' ? t('gapNote') : mesCompleto || esQuincena ? t('monthFullDesc') : t('daysTaken') }}
                  </p>
                  <p v-else key="ok" class="ok-msg"><i class="bi bi-check2-circle"></i>{{ t('readyToSave') }}</p>
                </Transition>

                <FfButton v-if="editando" variante="secundario" :disabled="guardando" @click="cancelarEdicion">{{ t('cancel') }}</FfButton>
                <button
                  type="button"
                  class="btn-save"
                  data-fito="final"
                  :disabled="!!conflicto || guardando || cargando"
                  @click="addCorte"
                  :title="editando ? t('saveChanges') : t('addBtnTitle')"
                >
                  <i class="bi" :class="guardando ? 'bi-arrow-repeat spin' : editando ? 'bi-check-lg' : 'bi-plus-lg'"></i>
                  <span>{{ guardando ? t('saving') : editando ? t('saveChanges') : t('addRule') }}</span>
                </button>
              </div>
            </div>
          </section>
        </template>

        <!-- Configuraciones activas -->
        <section class="card saved-section fade-up" id="cutoff-list" style="--d: 240ms">
          <div class="section-heading">
            <div class="section-icon"><i class="bi bi-list-ul"></i></div>
            <div class="heading-grow">
              <h3>{{ t('activeConfigs') }}</h3>
              <p>{{ cortes.length }} {{ cortes.length === 1 ? t('configuredRule') : t('configuredRules') }}</p>
            </div>
            <span v-if="cortes.length" class="count-badge">{{ cortes.length }}</span>
            <FfButton v-if="!soloLectura && cortes.length" class="fc-copiar" variante="secundario" tamano="sm" :disabled="copiando || guardando || cargando" @click="confirmarCopia = true"><i class="bi bi-copy" aria-hidden="true"></i> {{ t('copyAll') }}</FfButton>
          </div>

          <p v-if="cargando && !cortes.length" class="data-message">
            <i class="bi bi-arrow-repeat spin"></i> {{ t('loading') }}
          </p>
          <div v-else-if="cortes.length === 0" class="empty-state">
            <div class="empty-icon"><i class="bi bi-calendar-plus"></i></div>
            <div>
              <strong>{{ t('noConfigs') }}</strong>
              <p>{{ t('noConfigsDesc') }}</p>
            </div>
          </div>

          <TransitionGroup v-else name="list" tag="div" class="saved-list">
            <article
              v-for="(item, index) in cortes"
              :key="item.id ?? index"
              class="saved-item"
              :class="{ editando: editando === item.id }"
              :style="{ '--c': colorDe(index), '--cc': colorCorteDe(index), '--ink': textoSobre(colorDe(index)), '--cc-ink': textoSobre(colorCorteDe(index)), '--d': index * 80 + 'ms' }"
            >
              <div class="saved-index">R{{ index + 1 }}</div>

              <div class="saved-main">
                <div class="saved-top">
                  <strong class="saved-range">
                    {{ t('dayLabel') }} {{ item.inicio }}
                    <i class="bi bi-arrow-right"></i>
                    {{ t('dayLabel') }} {{ item.termino }}
                  </strong>
                  <span class="type-badge">
                    <i class="bi" :class="item.tipo === 'Mensual' ? 'bi-calendar-month' : 'bi-calendar2-week'"></i>
                    {{ item.tipo === 'Mensual' ? t('monthly') : t('biweekly') }}
                  </span>
                </div>

                <strong class="saved-tarifa">{{ item.idPrecio ? item.tarifa || t('oneRate') : item.tipo === 'Mensual' ? t('allMonthly') : t('allBiweekly') }}</strong>
                <div class="saved-bottom">
                  <span class="meta cutoff-info">
                    <i class="bi bi-scissors"></i>
                    {{ t('cutoffLabel') }}
                    <span v-for="d in item.cortes" :key="'sc-' + d" class="cut-pill">{{ d }}</span>
                  </span>
                  <span class="meta"><i class="bi bi-calendar-range"></i> {{ item.quincena ? t('everyFortnight') : t('everyMonth') }}</span>
                  <span v-if="cruzaMes(item)" class="meta wrap-meta">
                    <i class="bi bi-arrow-repeat"></i> {{ t('crossesMonth') }}
                  </span>
                </div>

                <div class="mini-strip" aria-hidden="true">
                  <span
                    v-for="n in 31"
                    :key="'st-' + index + '-' + n"
                    :style="{ '--i': n }"
                    :class="{ on: enRango(n, item), cut: item.cortes.includes(n) }"
                  ></span>
                </div>
              </div>

              <div v-if="!soloLectura" class="saved-actions">
                <button
                  type="button"
                  class="icon-btn icon-edit"
                  :disabled="guardando || cargando"
                  @click="editarCorte(index)"
                  :title="t('edit')"
                  :aria-label="t('edit')"
                >
                  <i class="bi bi-pencil"></i>
                </button>
                <button
                  type="button"
                  class="icon-btn icon-color"
                  :class="{ active: editColorId === item.id }"
                  @click="editColorId = editColorId === item.id ? null : item.id ?? null"
                  :title="t('editColors')"
                  :aria-label="t('editColors')"
                  :aria-expanded="editColorId === item.id"
                >
                  <span class="dual-dot">
                    <span :style="{ background: colorDe(index) }"></span>
                    <span :style="{ background: colorCorteDe(index) }"></span>
                  </span>
                </button>
                <button
                  type="button"
                  class="icon-btn icon-del"
                  @click="removeCorte(index)"
                  :disabled="guardando || cargando"
                  :title="t('delete')"
                  :aria-label="t('delete')"
                >
                  <i class="bi bi-trash3"></i>
                </button>
              </div>

              <Transition name="slide-down">
                <div v-if="!soloLectura && editColorId === item.id" class="color-editor">
                  <SelectorColoresCorte
                    :colores="{ periodo: colorActual(index, 'periodo'), corte: colorActual(index, 'corte') }"
                    :t="t"
                    @elegir="(campo, col) => elegirColor(index, campo, col)"
                  />
                  <div class="color-editor-foot">
                    <small>{{ t('colorsLocalNote') }}</small>
                    <button type="button" class="link-btn muted" @click="restablecerColores(index)">{{ t('resetColors') }}</button>
                  </div>
                </div>
              </Transition>
            </article>
          </TransitionGroup>
        </section>
      </div>

      <!-- ================= CALENDARIO ================= -->
      <div class="col col-side">
        <CorteCalendario
          :cortes="cortes"
          :cargando="cargando"
          :idioma="settings.idioma"
          :t="t"
          :color-de="colorDe"
          :color-corte-de="colorCorteDe"
          :dias-cubiertos="diasCubiertos"
          :dias-libres="diasLibres"
        />
      </div>
    </div>

    <FfDialogo v-if="confirmarCopia" :titulo="t('copyAll')" ancho="sm" :ocupado="copiando" @cerrar="confirmarCopia = false">
      <p class="fc-aviso-copia">{{ t('copyNote') }}</p>
      <template #pie>
        <FfButton variante="secundario" :disabled="copiando" @click="confirmarCopia = false">{{ t('cancel') }}</FfButton>
        <FfButton :cargando="copiando" :texto-cargando="t('copying')" @click="copiarASedes">{{ t('copyConfirm') }}</FfButton>
      </template>
    </FfDialogo>
  </div>
</template>

<script setup lang="ts">
import { hoyActual, regionActual } from '@/utils/region';
import FfResumen, { type DatoResumen } from '@/components/ui/FfResumen.vue';
import FfEncabezado from '@/components/ui/FfEncabezado.vue';
import FfButton from '@/components/ui/FfButton.vue';
import FfDialogo from '@/components/ui/FfDialogo.vue';
import FfOpciones from '@/components/ui/FfOpciones.vue';
import FfSelector from '@/components/ui/FfSelector.vue';
import { textoSeguro } from '@/utils/erroresApi';
import { tx } from '@/composables/useUiLang';
/**
 * Fechas de corte de cobro (periodos mensual/quincenal y días de corte por sucursal).
 * Componente compartido: se usa como modal (dashboards, registro de clientes) y como
 * página completa (views/CutoffDatesPage.vue) con la prop `page`.
 * Propietario, Admin y Gerente editan (igual que el backend); Recepción solo consulta.
 */
import { ref, reactive, computed, watch, nextTick, onMounted, onUnmounted } from 'vue';
import NotificationSystem from '@/components/Modals/NotificationSystem.vue';
import CorteCalendario from './CorteCalendario.vue';
import SelectorColoresCorte from './SelectorColoresCorte.vue';
import {
  DIAS, cruzaMes, diasEnRango, enRango, indiceRegla, indiceCorte, paletaDe, textoSobre,
  type CorteItem, type CampoColor, type ColoresRegla
} from './cortesUtils';

const props = withDefaults(defineProps<{ page?: boolean; readonly?: boolean }>(), {
  page: false,
  readonly: undefined
});
defineEmits<{ (e: 'close'): void }>();

const ROLES_EDITORES = ['GYM_ACCOUNT', 'GYM_ADMIN', 'GYM_MANAGER'];
const rolActual = () => String(sessionStorage.getItem('user_role') || 'GYM_ACCOUNT').trim();
const soloLectura = computed(() =>
  props.readonly !== undefined ? props.readonly : !ROLES_EDITORES.includes(rolActual())
);

const leerIdiomaEditor = (): string => {
  return (
    localStorage.getItem(`${rolActual()}-idioma`) ||
    localStorage.getItem('GYM_ACCOUNT-idioma') ||
    'es'
  );
};

const settings = reactive({
  idioma: leerIdiomaEditor()
});

const translations: Record<string, Record<string, string>> = {
  es: {
    addTitle: 'FECHAS DE',
    addHighlight: 'CORTE',
    addSubtitle: 'Configura los periodos, fechas de corte y frecuencia de cobro.',
    viewSubtitle: 'Consulta las reglas y fechas de corte registradas en tu sede.',
    readOnlyNotice: 'Vista de solo lectura. Las fechas de corte solo pueden administrarlas Propietario, Administración o Gerencia.',
    loading: 'Cargando fechas de corte...',
    billingConfig: 'Configuración de cobros',
    close: 'Cerrar',
    start: 'Desde',
    end: 'Hasta',
    cutoff: 'Corte',
    paymentType: 'Tipo de pago',
    monthly: 'Mensual',
    biweekly: 'Quincenal',
    monthlyDesc: 'Un cobro por mes',
    biweeklyDesc: 'Para tus tarifas quincenales',
    biweeklyMode: 'Cómo se cobra la quincena',
    twoPerMonth: 'Dos cortes al mes', twoPerMonthDesc: 'Paga cada quincena, por ejemplo el 15 y el último día.',
    onePerMonth: 'Un corte al mes', onePerMonthDesc: 'Se maneja como un mes regular.',
    ratesStep: 'Tarifas', allMonthly: 'Todas las mensuales', allBiweekly: 'Todas las quincenales', oneRate: 'Una tarifa',
    allRatesNote: 'Se usa en las tarifas de este tipo que no tengan sus propios cortes.',
    ownRateNote: 'Solo para esta tarifa. Puede compartir días con las demás.',
    twoCutoffs: 'Días de corte', firstCutoff: 'Primer corte', secondCutoff: 'Segundo corte', lastDay: 'Último día',
    firstPayment: 'Primer pago', minDays: 'Al menos {n} días antes del corte', anyDay: 'Al corte más cercano',
    firstPaymentNote: 'Si al inscribirse faltan menos días, su primer corte será el siguiente. Los socios actuales cambian en su próximo pago.',
    gapNote: 'Deja unos 15 días entre los dos cortes.', everyFortnight: 'Cada quincena', everyMonth: 'Cada mes',
    edit: 'Editar', editConfig: 'Editar configuración', editConfigDesc: 'Cambia los días, el corte o las tarifas y guarda.',
    saveChanges: 'Guardar cambios', cancel: 'Cancelar', editedMsg: 'Fecha de corte actualizada', retired: 'retirada',
    copyAll: 'Copiar a todas las sedes', copyConfirm: 'Copiar a todas', copying: 'Copiando...', copiedMsg: 'Fechas de corte copiadas a las otras sucursales.',
    copyNote: 'Las otras sedes tendrán las mismas fechas de corte que esta. Se reemplazan las que tengan esas mismas tarifas; los socios actuales cambian en su próximo pago.',
    addBtnTitle: 'Agregar fecha de corte',
    addRule: 'Agregar fecha de corte',
    activeConfigs: 'Configuraciones activas',
    cutoffLabel: 'Corte',
    delete: 'Eliminar',
    previewMonth: 'Vista previa',
    dayLabel: 'Día',
    duplicateError: 'Esta configuración ya existe',
    successMsg: 'Fecha de corte guardada con éxito',
    deleteMsg: 'Fecha de corte eliminada',
    periodConfig: 'Nueva configuración',
    periodConfigDesc: 'Define el periodo, los días de corte y la frecuencia.',
    stepPeriod: 'Periodo',
    newRule: 'Resumen',
    configuredRule: 'regla configurada',
    configuredRules: 'reglas configuradas',
    noConfigs: 'Sin configuraciones',
    noConfigsDesc: 'Agrega un periodo de cobro para verlo aquí.',
    calendarHint: 'Agrega una configuración para ver los días de cobro.',
    daysUnit: 'días',
    crossesMonth: 'Cruza de mes',
    wrapNote: 'El periodo empieza en un mes y termina en el siguiente (por ejemplo, del 24 al 7).',
    occupied: 'ocupado',
    daysTaken: 'Algunos días ya están ocupados por otro corte de estas tarifas.',
    allTaken: 'Ya registraste un corte mensual y uno quincenal. Elimina uno para agregar otro.',
    pickCutoff: 'Selecciona al menos un día de corte.',
    readyToSave: 'Listo para guardar',
    multiHint: 'puedes elegir varios',
    selectDays: 'Selecciona los días de corte',
    daysSelected: 'seleccionados',
    selectAll: 'Todos',
    clear: 'Limpiar',
    done: 'Listo',
    cutoffHelp: 'Solo se muestran los días dentro del periodo.',
    saving: 'Guardando...',
    daysCovered: 'días cubiertos',
    coverage: 'Cobertura del mes',
    free: 'Libres',
    monthFullDesc: 'Estas tarifas ya tienen cortes. Elige otra tarifa o elimina su configuración.',
    nextCutoff: 'Próximo corte',
    inDays: 'Faltan {n} días',
    todayCutoff: '¡Hoy es día de corte!',
    noCutoffs: 'Sin cortes registrados',
    currentPeriod: 'Periodo actual',
    noPeriod: 'Hoy no pertenece a ningún periodo',
    today: 'Hoy',
    prevMonth: 'Mes anterior',
    nextMonth: 'Mes siguiente',
    colors: 'Colores',
    periodColor: 'Días del periodo',
    cutoffColor: 'Días de corte',
    customColor: 'Color personalizado',
    editColors: 'Cambiar colores',
    resetColors: 'Restablecer',
    colorsLocalNote: 'Los colores se guardan en este navegador para esta sucursal.',
    shortMonthNote: 'Este mes tiene {n} días, así que el corte del día {d} cae en el último día.'
  },
  en: {
    addTitle: 'CUTOFF',
    addHighlight: 'DATES',
    addSubtitle: 'Configure billing periods, cutoff dates and payment frequency.',
    viewSubtitle: 'View the billing rules and cutoff dates saved for your branch.',
    readOnlyNotice: 'Read-only view. Cutoff dates can only be managed by the owner, admins or managers.',
    loading: 'Loading cutoff dates...',
    billingConfig: 'Billing configuration',
    close: 'Close modal',
    start: 'From',
    end: 'To',
    cutoff: 'Cutoff',
    paymentType: 'Payment type',
    monthly: 'Monthly',
    biweekly: 'Biweekly',
    monthlyDesc: 'One charge per month',
    biweeklyDesc: 'For your biweekly plans',
    biweeklyMode: 'How the fortnight is billed',
    twoPerMonth: 'Two cutoffs a month', twoPerMonthDesc: 'Pays every fortnight, for example on the 15th and the last day.',
    onePerMonth: 'One cutoff a month', onePerMonthDesc: 'Handled as a regular month.',
    ratesStep: 'Plans', allMonthly: 'All monthly plans', allBiweekly: 'All biweekly plans', oneRate: 'One plan',
    allRatesNote: 'Used by plans of this type that have no cutoffs of their own.',
    ownRateNote: 'Only for this plan. It can share days with the others.',
    twoCutoffs: 'Cutoff days', firstCutoff: 'First cutoff', secondCutoff: 'Second cutoff', lastDay: 'Last day',
    firstPayment: 'First payment', minDays: 'At least {n} days before the cutoff', anyDay: 'To the nearest cutoff',
    firstPaymentNote: 'If fewer days are left when they join, their first cutoff is the next one. Current members switch on their next payment.',
    gapNote: 'Leave about 15 days between the two cutoffs.', everyFortnight: 'Every fortnight', everyMonth: 'Every month',
    edit: 'Edit', editConfig: 'Edit configuration', editConfigDesc: 'Change the days, cutoff or plans and save.',
    saveChanges: 'Save changes', cancel: 'Cancel', editedMsg: 'Cutoff date updated', retired: 'retired',
    copyAll: 'Copy to all branches', copyConfirm: 'Copy to all', copying: 'Copying...', copiedMsg: 'Cutoff dates copied to the other branches.',
    copyNote: 'The other branches will have the same cutoff dates as this one. Those for the same plans are replaced; current members switch on their next payment.',
    addBtnTitle: 'Add cutoff date',
    addRule: 'Add cutoff date',
    activeConfigs: 'Active configurations',
    cutoffLabel: 'Cutoff',
    delete: 'Delete',
    previewMonth: 'Preview',
    dayLabel: 'Day',
    duplicateError: 'This configuration already exists',
    successMsg: 'Cutoff date saved successfully',
    deleteMsg: 'Cutoff date deleted',
    periodConfig: 'New configuration',
    periodConfigDesc: 'Define the period, cutoff days and frequency.',
    stepPeriod: 'Period',
    newRule: 'Summary',
    configuredRule: 'configured rule',
    configuredRules: 'configured rules',
    noConfigs: 'No configurations',
    noConfigsDesc: 'Add a billing period to see it here.',
    calendarHint: 'Add a configuration to see the billing days.',
    daysUnit: 'days',
    crossesMonth: 'Crosses months',
    wrapNote: 'The period starts in one month and ends in the next (for example, from the 24th to the 7th).',
    occupied: 'taken',
    daysTaken: 'Some days are already used by another cutoff of these plans.',
    allTaken: 'You already registered one monthly and one biweekly cutoff. Delete one to add another.',
    pickCutoff: 'Select at least one cutoff day.',
    readyToSave: 'Ready to save',
    multiHint: 'you can pick several',
    selectDays: 'Select cutoff days',
    daysSelected: 'selected',
    selectAll: 'All',
    clear: 'Clear',
    done: 'Done',
    cutoffHelp: 'Only days within the period are shown.',
    saving: 'Saving...',
    daysCovered: 'days covered',
    coverage: 'Month coverage',
    free: 'Free',
    monthFullDesc: 'These plans already have cutoffs. Choose another plan or delete their configuration.',
    nextCutoff: 'Next cutoff',
    inDays: '{n} days left',
    todayCutoff: 'Today is a cutoff day!',
    noCutoffs: 'No cutoffs registered',
    currentPeriod: 'Current period',
    noPeriod: 'Today is not in any period',
    today: 'Today',
    prevMonth: 'Previous month',
    nextMonth: 'Next month',
    colors: 'Colors',
    periodColor: 'Period days',
    cutoffColor: 'Cutoff days',
    customColor: 'Custom color',
    editColors: 'Change colors',
    resetColors: 'Reset',
    colorsLocalNote: 'Colors are saved in this browser for this branch.',
    shortMonthNote: 'This month has {n} days, so the cutoff on day {d} falls on the last day.'
  }
};

const t = (key: string) =>
  (settings.idioma === 'en' && translations.en?.[key] ? tx(translations.es?.[key] ?? '', translations.en[key]) : translations.es?.[key]) || key;

const form = reactive<CorteItem>({
  inicio: 1,
  termino: 15,
  corte: 2,
  cortes: [],
  tipo: 'Mensual'
});

/* ---------- Tarifas y quincena con dos cortes ---------- */
const tarifas = ref<{ id: number; nombre: string; periodo: string }[]>([]);
const tarifaElegida = ref(0); // 0 = todas las de su tipo
const modo = ref<'dos' | 'uno'>('dos');
const quincena = reactive({ primero: 15, segundo: 31, minimo: 7 });
const esQuincena = computed(() => form.tipo === 'Quincenal' && modo.value === 'dos');
/** Regla que se está editando (null = se agrega una nueva). */
const editando = ref<number | null>(null);
const opcionesModo = computed(() => [
  { valor: 'dos' as const, texto: t('twoPerMonth'), detalle: t('twoPerMonthDesc') },
  { valor: 'uno' as const, texto: t('onePerMonth'), detalle: t('onePerMonthDesc') }
]);
const opcionesTarifa = computed(() => [
  { valor: 0, texto: form.tipo === 'Mensual' ? t('allMonthly') : t('allBiweekly') },
  ...tarifas.value.filter((x) => x.periodo === form.tipo).map((x) => ({ valor: x.id, texto: x.nombre })),
  ...tarifaRetirada.value
]);
/** Al editar una regla cuya tarifa ya no está activa, se muestra para no cambiarla sin querer. */
const tarifaRetirada = computed(() => {
  const c = cortes.value.find((x) => x.id === editando.value);
  return c?.idPrecio && c.tipo === form.tipo && !tarifas.value.some((x) => x.id === c.idPrecio && x.periodo === form.tipo)
    ? [{ valor: c.idPrecio, texto: `${c.tarifa || t('oneRate')} · ${t('retired')}` }] : [];
});
const opcionDia = (n: number) => ({ valor: n, texto: n === 31 ? t('lastDay') : `${t('dayLabel')} ${n}` });
const diasPrimero = computed(() => DIAS.filter((n) => n <= 19).map(opcionDia));
const diasSegundo = computed(() => DIAS.filter((n) => n >= quincena.primero + 12 && n <= quincena.primero + 18).map(opcionDia));
const opcionesMinimo = computed(() => [0, 3, 5, 7, 10].map((n) => ({ valor: n, texto: n ? t('minDays').replace('{n}', String(n)) : t('anyDay') })));
/** Dos reglas chocan solo si son del mismo tipo y para las mismas tarifas. */
const mismoAlcance = (c: CorteItem) => c.id !== editando.value && c.tipo === form.tipo && (c.idPrecio || 0) === tarifaElegida.value;

const cortes = ref<CorteItem[]>([]);
const cargando = ref(false);
const guardando = ref(false);
const selectedSede = ref<number>(0);
const toastRef = ref<any>(null);

const base = String(import.meta.env.VITE_API_URL || '').replace(/\/+$/, '').replace(/\/api$/i, '');
const api = `${base}${base.endsWith('/api') ? '' : '/api'}/gym/cortes`;
const token = () => sessionStorage.getItem('auth_token') || '';
const obtenerSede = () => Number(sessionStorage.getItem('selected_sede_id') || 0);

const request = async (path: string, options: RequestInit = {}) => {
  const res = await fetch(`${api}${path}`, {
    ...options,
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${token()}`,
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers || {})
    }
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || data.error || `Error HTTP ${res.status}`);
  return data;
};

const cargarCortes = async () => {
  const sede = obtenerSede();
  selectedSede.value = sede;
  if (!sede) {
    cortes.value = [];
    toastRef.value?.notify?.('Selecciona una sucursal', 'error');
    return;
  }
  cargarColores();
  cargando.value = true;
  try {
    const data = await request(`?sede_id=${sede}`);
    cortes.value = (Array.isArray(data) ? data : data.data || []).map((x: any) => ({
      id: Number(x.ID_Corte_Regla),
      inicio: Number(x.Inicio),
      termino: Number(x.Termino),
      corte: Number(x.Corte),
      cortes: (Array.isArray(x.Dias_Corte) ? x.Dias_Corte : [Number(x.Corte)]).map(Number),
      tipo: x.Tipo ?? x.Tipo_Pago,
      idPrecio: Number(x.ID_Precio) || 0,
      tarifa: x.Tarifa || '',
      quincena: Boolean(x.Cada_Quincena),
      minimo: Number(x.Dias_Minimos ?? 7)
    }));
    let cambio = false;
    const siguiente = { ...coloresGuardados.value };
    cortes.value.forEach((c, i) => {
      if (c.id != null && !siguiente[String(c.id)]) {
        siguiente[String(c.id)] = { periodo: paletaDe(i), corte: paletaDe(i) };
        cambio = true;
      }
    });
    if (cambio) {
      coloresGuardados.value = siguiente;
      guardarColores();
    }
  } catch (e: any) {
    cortes.value = [];
    toastRef.value?.notify?.(textoSeguro(e), 'error');
  } finally {
    cargando.value = false;
  }
};

const cargarTarifas = async () => {
  const sede = obtenerSede();
  if (!sede || soloLectura.value) return;
  try {
    const res = await fetch(`${api.replace(/cortes$/, 'precios')}?sede_id=${sede}`, { headers: { Accept: 'application/json', Authorization: `Bearer ${token()}` } });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || `Error HTTP ${res.status}`);
    tarifas.value = (Array.isArray(data) ? data : data.data || [])
      .filter((x: any) => x.ID_Precio && (x.Estado_Paquete ?? 'Activo') === 'Activo')
      .map((x: any) => ({ id: Number(x.ID_Precio), nombre: String(x.Nombre_Paquete || ''), periodo: String(x.Periodo || '') }));
  } catch (e: any) {
    toastRef.value?.notify?.(textoSeguro(e), 'error');
  }
};

const formCruzaMes = computed(() => cruzaMes(form));

const diaOcupado = (n: number) => cortes.value.some((c) => mismoAlcance(c) && enRango(n, c));
const diasDe = (c: CorteItem) => DIAS.filter((n) => enRango(n, c));

/* ---------- Colores: cada regla tiene su propio color ---------- */

/* Colores elegidos por el usuario, guardados por sucursal y por ID de regla */
const coloresGuardados = ref<Record<string, ColoresRegla>>({});
const claveColores = () => `sahwa:cortes-colores:${obtenerSede()}`;
const cargarColores = () => {
  try {
    const data = JSON.parse(localStorage.getItem(claveColores()) || '{}');
    coloresGuardados.value = data && typeof data === 'object' ? data : {};
  } catch {
    coloresGuardados.value = {};
  }
};
const guardarColores = () => {
  try {
    localStorage.setItem(claveColores(), JSON.stringify(coloresGuardados.value));
  } catch {
    /* almacenamiento no disponible: los colores solo duran esta sesión */
  }
};
const fijarColores = (id: number, colores: ColoresRegla) => {
  coloresGuardados.value = { ...coloresGuardados.value, [String(id)]: colores };
  guardarColores();
};

const coloresDe = (i: number): ColoresRegla => {
  const id = cortes.value[i]?.id;
  const guardado = id != null ? coloresGuardados.value[String(id)] : undefined;
  const periodo = guardado?.periodo || paletaDe(i);
  return { periodo, corte: guardado?.corte || periodo };
};
const colorDe = (i: number): string => coloresDe(i).periodo;
const colorCorteDe = (i: number): string => coloresDe(i).corte;

/* Colores de la regla nueva (vacío = usar el de la paleta) */
const colorForm = reactive<ColoresRegla>({ periodo: '', corte: '' });
const colorNuevo = computed(() => colorForm.periodo || (editando.value ? colorDe(cortes.value.findIndex((c) => c.id === editando.value)) : paletaDe(cortes.value.length)));
const colorNuevoCorte = computed(() => colorForm.corte || (editando.value && !colorForm.periodo ? colorCorteDe(cortes.value.findIndex((c) => c.id === editando.value)) : colorNuevo.value));

const editColorId = ref<number | null>(null);

const colorActual = (target: 'new' | number, campo: CampoColor): string => {
  if (target === 'new') return campo === 'periodo' ? colorNuevo.value : colorNuevoCorte.value;
  return coloresDe(target)[campo];
};
const elegirColor = (target: 'new' | number, campo: CampoColor, color: string) => {
  if (target === 'new') {
    colorForm[campo] = color;
    return;
  }
  const id = cortes.value[target]?.id;
  if (id == null) return;
  fijarColores(id, { ...coloresDe(target), [campo]: color });
};
const restablecerColores = (i: number) => {
  const id = cortes.value[i]?.id;
  if (id == null) return;
  fijarColores(id, { periodo: paletaDe(i), corte: paletaDe(i) });
};
const reglaIdx = (n: number) => indiceRegla(cortes.value, n);
const corteIdx = (n: number) => indiceCorte(cortes.value, n);

const diasCubiertos = computed(() => DIAS.filter((n) => reglaIdx(n) >= 0).length);
const diasLibres = computed(() => 31 - diasCubiertos.value);
const mesCompleto = computed(() => DIAS.every((n) => diaOcupado(n)));

/* ---------- Calendario del mes: CorteCalendario.vue ---------- */
const hoy = new Date(`${hoyActual()}T12:00:00`);
const locale = computed(() => regionActual());

/* ---------- Tarjetas resumen ---------- */
const fmtFecha = (f: Date) =>
  f.toLocaleDateString(locale.value, { day: '2-digit', month: '2-digit', year: 'numeric' });

const proximoCorte = computed(() => {
  if (!cortes.value.length) return null;
  for (let k = 0; k < 70; k++) {
    const f = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + k);
    const idx = indiceCorte(cortes.value, f.getDate(), new Date(f.getFullYear(), f.getMonth() + 1, 0).getDate());
    if (idx >= 0) return { fecha: f, dias: k, idx };
  }
  return null;
});

const periodoActual = computed(() => {
  const idx = reglaIdx(hoy.getDate());
  const item = cortes.value[idx];
  return item ? { item, idx } : null;
});

/* ---------- Multi select de días de corte ---------- */
const cortesOpen = ref(false);
const cortesBox = ref<HTMLElement | null>(null);

const syncCorte = () => {
  form.corte = form.cortes[0] || 0;
};
const toggleCorte = (n: number) => {
  form.cortes = form.cortes.includes(n)
    ? form.cortes.filter((x) => x !== n)
    : [...form.cortes, n].sort((a, b) => a - b);
  syncCorte();
};
const selectAllCortes = () => {
  form.cortes = diasDe(form);
  syncCorte();
};
const clearCortes = () => {
  form.cortes = [];
  syncCorte();
};
const onDocClick = (e: MouseEvent) => {
  if (cortesOpen.value && cortesBox.value && !cortesBox.value.contains(e.target as Node)) {
    cortesOpen.value = false;
  }
};

watch([() => form.inicio, () => form.termino], () => {
  form.cortes = form.cortes.filter((n) => enRango(n, form));
  syncCorte();
});

const conflicto = computed<'gap' | 'days' | 'full' | null>(() => {
  if (esQuincena.value && !diasSegundo.value.some((o) => o.valor === quincena.segundo)) return 'gap';
  if (!form.cortes.length) return 'full';
  if (diasDe(form).some((n) => diaOcupado(n))) return 'days';
  return null;
});

/** Si el periodo del formulario choca con reglas guardadas, propone el primer bloque libre. */
const elegirRangoLibre = () => {
  if (soloLectura.value || esQuincena.value || editando.value || !cortes.value.length) return;
  if (!diasDe(form).some((n) => diaOcupado(n))) return;
  const inicio = DIAS.find((n) => !diaOcupado(n));
  if (!inicio) return;
  let termino = inicio;
  while (termino < 31 && !diaOcupado(termino + 1)) termino++;
  form.inicio = inicio;
  form.termino = termino;
  form.cortes = [];
  syncCorte();
};

watch(
  cortes,
  () => elegirRangoLibre(),
  { deep: true }
);
watch(() => form.tipo, () => { tarifaElegida.value = 0; });
watch(() => quincena.primero, () => {
  if (!diasSegundo.value.some((o) => o.valor === quincena.segundo)) quincena.segundo = Math.min(31, quincena.primero + 15);
});
/* Con dos cortes al mes la regla abarca el mes completo. */
watch([esQuincena, tarifaElegida, () => quincena.primero, () => quincena.segundo], async ([dos], [antes]) => {
  if (dos) { form.inicio = 1; form.termino = 31; form.cortes = [quincena.primero, quincena.segundo]; }
  else if (antes) { form.inicio = 1; form.termino = 15; form.cortes = []; }
  syncCorte();
  elegirRangoLibre();
});

const addCorte = async () => {
  if (soloLectura.value || conflicto.value || guardando.value) return;
  const sede = obtenerSede();
  if (!sede) {
    toastRef.value?.notify?.('Selecciona una sucursal', 'error');
    return;
  }
  guardando.value = true;
  const id = editando.value;
  const antes = new Set(cortes.value.map((c) => c.id));
  const pendiente = { periodo: colorNuevo.value, corte: colorNuevoCorte.value };
  try {
    await request(id ? `/${id}` : '', {
      method: id ? 'PUT' : 'POST',
      body: JSON.stringify({
        sede_id: sede,
        inicio: form.inicio,
        termino: form.termino,
        corte: form.cortes[0],
        cortes: form.cortes,
        tipo: form.tipo,
        id_precio: tarifaElegida.value || null,
        cada_quincena: esQuincena.value,
        dias_minimos: quincena.minimo
      })
    });
    await cargarCortes();
    const nueva = cortes.value.find((c) => (id ? c.id === id : !antes.has(c.id)));
    if (id) cancelarEdicion();
    if (nueva?.id != null) fijarColores(nueva.id, { periodo: pendiente.periodo, corte: pendiente.corte });
    colorForm.periodo = '';
    colorForm.corte = '';
    window.dispatchEvent(new CustomEvent('sahwa:cortes-changed', { detail: { sede_id: sede } }));
    toastRef.value?.notify?.(t(id ? 'editedMsg' : 'successMsg'), 'success');
  } catch (e: any) {
    toastRef.value?.notify?.(textoSeguro(e), 'error');
  } finally {
    guardando.value = false;
  }
};

/* ---------- Editar una regla guardada ---------- */
const editarCorte = async (index: number) => {
  const c = cortes.value[index];
  if (soloLectura.value || !c?.id || guardando.value) return;
  editColorId.value = null;
  cortesOpen.value = false;
  colorForm.periodo = '';
  colorForm.corte = '';
  editando.value = c.id;
  form.tipo = c.tipo;
  modo.value = c.tipo !== 'Quincenal' || c.quincena ? 'dos' : 'uno';
  if (c.quincena) {
    quincena.primero = c.cortes[0] ?? 15;
    await nextTick();
    quincena.segundo = c.cortes[1] ?? 31;
    quincena.minimo = c.minimo ?? 7;
  }
  // Cambiar el tipo o los días limpia lo que depende de ellos: se espera a que termine antes de poner lo siguiente.
  await nextTick();
  tarifaElegida.value = c.idPrecio || 0;
  await nextTick();
  form.inicio = c.inicio;
  form.termino = c.termino;
  await nextTick();
  form.cortes = [...c.cortes];
  syncCorte();
  document.getElementById('cutoff-config')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
};
const cancelarEdicion = () => {
  editando.value = null;
  cortesOpen.value = false;
  colorForm.periodo = '';
  colorForm.corte = '';
  elegirRangoLibre();
};

/* ---------- Copiar a las otras sedes ---------- */
const confirmarCopia = ref(false);
const copiando = ref(false);
const copiarASedes = async () => {
  if (copiando.value) return;
  copiando.value = true;
  try {
    const r = await request('/copiar-sedes', { method: 'POST', body: JSON.stringify({ sede_id: obtenerSede() }) });
    toastRef.value?.notify?.(settings.idioma === 'en' && !r.omitidas?.length ? t('copiedMsg') : r.message || t('copiedMsg'), r.omitidas?.length ? 'warning' : 'success');
  } catch (e: any) {
    toastRef.value?.notify?.(textoSeguro(e), 'error');
  } finally {
    copiando.value = false;
    confirmarCopia.value = false;
  }
};

const removeCorte = async (index: number) => {
  const item = cortes.value[index];
  if (soloLectura.value || !item?.id || guardando.value) return;
  guardando.value = true;
  try {
    await request(`/${item.id}?sede_id=${obtenerSede()}`, { method: 'DELETE' });
    const { [String(item.id)]: _borrado, ...resto } = coloresGuardados.value;
    coloresGuardados.value = resto;
    guardarColores();
    if (editColorId.value === item.id) editColorId.value = null;
    if (editando.value === item.id) cancelarEdicion();
    await cargarCortes();
    window.dispatchEvent(new CustomEvent('sahwa:cortes-changed', { detail: { sede_id: obtenerSede() } }));
    toastRef.value?.notify?.(t('deleteMsg'), 'info');
  } catch (e: any) {
    toastRef.value?.notify?.(textoSeguro(e), 'error');
  } finally {
    guardando.value = false;
  }
};

const handleLanguageChange = (e: Event) => {
  const customEvent = e as CustomEvent;
  settings.idioma = customEvent.detail?.idioma || leerIdiomaEditor();
};

const alCambiarSede = () => { cancelarEdicion(); confirmarCopia.value = false; tarifaElegida.value = 0; void cargarCortes(); void cargarTarifas(); };
onMounted(() => {
  settings.idioma = leerIdiomaEditor();
  window.addEventListener('idioma-changed', handleLanguageChange);
  window.addEventListener('sahwa:branch-changed', alCambiarSede);
  document.addEventListener('click', onDocClick);
  void cargarCortes();
  void cargarTarifas();
});

onUnmounted(() => {
  window.removeEventListener('idioma-changed', handleLanguageChange);
  window.removeEventListener('sahwa:branch-changed', alCambiarSede);
  document.removeEventListener('click', onDocClick);
});

const fmtCorta = (f: Date) => f.toLocaleDateString(regionActual(), { day: 'numeric', month: 'short' });
const datosResumen = computed<DatoResumen[]>(() => {
  const p = proximoCorte.value;
  const a = periodoActual.value;
  return [
    { etiqueta: t('nextCutoff'), valor: p ? fmtCorta(p.fecha) : '—', nota: !p ? t('noCutoffs') : p.dias === 0 ? t('todayCutoff') : t('inDays').replace('{n}', String(p.dias)) },
    { etiqueta: t('currentPeriod'), valor: a ? `${a.item.inicio} – ${a.item.termino}` : '—', nota: a ? (a.item.tipo === 'Mensual' ? t('monthly') : t('biweekly')) : t('noPeriod') },
    { etiqueta: t('coverage'), valor: `${diasCubiertos.value}/31`, tono: diasLibres.value === 0 && cortes.value.length ? 'ok' : undefined },
  ];
});
</script>

<style scoped>@import url('https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.min.css');
* { box-sizing: border-box; }
i.bi { display: inline-block; line-height: 1; }
.form-panel {
  --accent: var(--color-highlight, #d4d4d4);
  --coral: var(--ka1, #d4d4d4);
  --green: var(--ui-success);
  --red: var(--ui-danger);
  --yellow: var(--ui-warning);
  --card-bg: var(--bg-cards, #111317);
  --surface: color-mix(in srgb, var(--card-bg) 92%, black);
  --surface-2: color-mix(in srgb, var(--card-bg) 80%, black);
  --text: var(--color-texto-general, #f4f4f5);
  --title: var(--color-titulos, #ffffff);
  --muted: color-mix(in srgb, var(--text) 62%, transparent);
  --muted-2: color-mix(in srgb, var(--text) 38%, transparent);
  --line: color-mix(in srgb, var(--text) 9%, transparent);
  --line-strong: color-mix(in srgb, var(--text) 17%, transparent);
  --ease-spring: cubic-bezier(0.34, 1.56, 0.64, 1);
  --ease-out: cubic-bezier(0.22, 1, 0.36, 1);

  width: min(96vw, 760px);
  max-height: 92vh;
  overflow-y: auto;
  padding: 24px;
  border: 1px solid var(--line);
  border-radius: var(--app-border-radius, 16px);
  background: var(--card-bg);
  color: var(--text);
  font-family: var(--ff-font-body);
  box-shadow: 0 28px 70px rgba(0, 0, 0, 0.58);
  scrollbar-width: thin;
  scrollbar-color: color-mix(in srgb, var(--text) 18%, transparent) transparent;
}
.form-panel::-webkit-scrollbar { width: 6px; }
.form-panel::-webkit-scrollbar-thumb { border-radius: 10px; background: color-mix(in srgb, var(--text) 18%, transparent); }
/* ================= Animaciones base ================= */
.fade-up { animation: fade-up 0.55s var(--ease-out) both; animation-delay: var(--d, 0ms); }
.spin { display: inline-block; animation: cut-spin 0.9s linear infinite; }
/* ================= Encabezado ================= */
.panel-header {
  display: flex; align-items: flex-start; justify-content: space-between; gap: 16px;
  padding-bottom: 18px; margin-bottom: 18px; border-bottom: 1px solid var(--line);
}
.header-left { min-width: 0; display: flex; align-items: center; gap: 14px; }
.header-icon {
  width: 48px; height: 48px; flex-shrink: 0; display: grid; place-items: center; font-size: 1.3rem;
  color: var(--accent); border: 1px solid color-mix(in srgb, var(--accent) 35%, transparent);
  border-radius: 13px; background: linear-gradient(145deg, color-mix(in srgb, var(--accent) 22%, transparent), color-mix(in srgb, var(--accent) 6%, transparent));
  box-shadow: 0 8px 24px color-mix(in srgb, var(--accent) 22%, transparent);
  animation: float 4s ease-in-out infinite;
}
.title-group { min-width: 0; }
.section-kicker { display: block; margin-bottom: 2px; color: var(--accent); font-size: 0.74rem; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; }
.form-title { margin: 0; color: var(--title); font-family: var(--ff-font-heading); font-size: 1.55rem; font-weight: 600; line-height: 1.1; letter-spacing: 0.4px; }
.highlight {
  background: linear-gradient(90deg, var(--accent), var(--coral));
  -webkit-background-clip: text; background-clip: text; color: transparent;
}
.form-subtitle { margin: 5px 0 0; color: var(--muted); font-size: 0.86rem; line-height: 1.45; }
.close-x {
  width: 38px; height: 38px; flex-shrink: 0; display: grid; place-items: center; cursor: pointer;
  color: var(--muted); border: 1px solid var(--line); border-radius: 10px; background: var(--surface);
  transition: all 0.2s ease;
}
.close-x:hover { color: var(--text); border-color: var(--line-strong); transform: rotate(90deg); }
.readonly-banner {
  display: flex; align-items: center; gap: 10px; margin-bottom: 16px; padding: 12px 14px;
  color: var(--text); font-size: 0.85rem; line-height: 1.45;
  border: 1px solid color-mix(in srgb, var(--accent) 28%, transparent); border-radius: 12px;
  background: color-mix(in srgb, var(--accent) 7%, transparent);
}
.readonly-banner i { color: var(--accent); flex-shrink: 0; }
/* ================= Tarjetas resumen ================= */
/* ================= Estructura ================= */
.form-body { display: flex; flex-direction: column; gap: 16px; }
.col { min-width: 0; display: flex; flex-direction: column; gap: 16px; }
.card {
  padding: 22px; border: 1px solid var(--line); border-radius: 16px;
  background:
    radial-gradient(90% 60% at 100% 0%, color-mix(in srgb, var(--accent) 6%, transparent), transparent 60%),
    linear-gradient(180deg, color-mix(in srgb, var(--surface) 100%, white 2%), var(--surface));
}
.section-heading { display: flex; align-items: center; gap: 12px; margin-bottom: 20px; }
.heading-grow { flex: 1; min-width: 0; }
.section-icon {
  width: 40px; height: 40px; flex-shrink: 0; display: grid; place-items: center; font-size: 1.05rem;
  color: var(--accent); border-radius: 11px; background: color-mix(in srgb, var(--accent) 12%, transparent);
  border: 1px solid color-mix(in srgb, var(--accent) 22%, transparent);
}
.section-heading h3 { margin: 0; color: var(--title); font-family: var(--ff-font-heading); font-size: 1.1rem; font-weight: 600; letter-spacing: 0.3px; }
.section-heading p { margin: 2px 0 0; color: var(--muted); font-size: 0.8rem; line-height: 1.4; }
.count-badge {
  min-width: 32px; height: 32px; display: grid; place-items: center; padding: 0 9px;
  color: var(--accent); font-family: var(--ff-font-body); font-size: 0.85rem; font-weight: 700;
  border: 1px solid color-mix(in srgb, var(--accent) 30%, transparent); border-radius: 9px;
  background: color-mix(in srgb, var(--accent) 12%, transparent);
}
/* ================= Formulario ================= */
.step { margin-bottom: 20px; }
.step-label { display: flex; align-items: center; gap: 8px; margin-bottom: 10px; color: var(--text); font-size: 0.82rem; font-weight: 700; }
.step-label em { color: var(--muted-2); font-style: normal; font-weight: 500; }
.step-num {
  width: 22px; height: 22px; display: grid; place-items: center; flex-shrink: 0;
  color: var(--ink, #111); font-family: var(--ff-font-body); font-size: 0.72rem; font-weight: 800;
  border-radius: 50%; background: var(--c); box-shadow: 0 0 12px color-mix(in srgb, var(--c) 45%, transparent);
}
.field { min-width: 0; display: flex; flex-direction: column; }
.field > label { display: block; margin: 0 0 6px; color: var(--muted); font-size: 0.76rem; font-weight: 600; }
.range-row { display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); align-items: end; gap: 10px; }
.range-link { height: 48px; display: grid; place-items: center; color: var(--c); font-size: 1.05rem; }
.range-link i { animation: nudge 1.8s ease-in-out infinite; }
.select-wrapper { position: relative; min-width: 0; }
.select-lead { position: absolute; top: 50%; left: 14px; z-index: 1; transform: translateY(-50%); color: var(--c, var(--muted)); font-size: 0.92rem; pointer-events: none; }
.select-arrow { position: absolute; top: 50%; right: 14px; transform: translateY(-50%); color: var(--muted); font-size: 0.72rem; pointer-events: none; transition: transform 0.25s var(--ease-spring); }
.select-arrow.flip { transform: translateY(-50%) rotate(180deg); }
.custom-select {
  width: 100%; height: 48px; padding: 0 36px 0 14px; outline: none; cursor: pointer;
  appearance: none; -webkit-appearance: none; color-scheme: dark;
  color: var(--text); font-family: var(--ff-font-body); font-size: 0.9rem; font-weight: 600;
  text-overflow: ellipsis; white-space: nowrap;
  border: 1px solid var(--line-strong); border-radius: 11px; background: var(--surface-2);
  transition: border-color 0.2s ease, box-shadow 0.2s ease;
}
.custom-select.has-lead { padding-left: 40px; }
.custom-select:hover { border-color: color-mix(in srgb, var(--c) 45%, transparent); }
.custom-select:focus { border-color: var(--c); box-shadow: 0 0 0 4px color-mix(in srgb, var(--c) 16%, transparent); }
.custom-select option { background: var(--ui-bg); color: var(--ui-title); }
.custom-select option:disabled { color: var(--ui-muted); }
.wrap-note {
  display: flex; align-items: flex-start; gap: 10px; margin-top: 12px; padding: 11px 13px;
  color: var(--text); font-size: 0.82rem; line-height: 1.45;
  border: 1px solid color-mix(in srgb, var(--c) 30%, transparent); border-radius: 10px;
  background: color-mix(in srgb, var(--c) 8%, transparent);
}
.wrap-note i { flex-shrink: 0; margin-top: 2px; color: var(--c); }
.cutoff-field { position: relative; }
.multi-trigger {
  position: relative; width: 100%; min-height: 48px; display: flex; align-items: center;
  padding: 7px 40px; text-align: left; cursor: pointer; outline: none;
  color: var(--text); font-family: var(--ff-font-body); font-size: 0.9rem; font-weight: 600;
  border: 1px solid var(--line-strong); border-radius: 11px; background: var(--surface-2);
  transition: border-color 0.2s ease, box-shadow 0.2s ease;
}
.multi-trigger:hover { border-color: color-mix(in srgb, var(--c) 45%, transparent); }
.multi-trigger:focus-visible, .multi-trigger.open { border-color: var(--c); box-shadow: 0 0 0 4px color-mix(in srgb, var(--c) 16%, transparent); }
.multi-value { min-width: 0; flex: 1; display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
.placeholder { color: var(--muted-2); font-weight: 500; }
.multi-tag {
  display: inline-flex; align-items: center; gap: 3px; height: 28px; padding: 0 5px 0 10px;
  color: var(--cc-ink, #111); font-family: var(--ff-font-body); font-size: 0.82rem; font-weight: 800;
  border-radius: 8px; background: var(--cc); box-shadow: 0 4px 12px color-mix(in srgb, var(--cc) 35%, transparent);
}
.multi-tag i { display: grid; place-items: center; width: 18px; height: 18px; font-size: 1rem; border-radius: 5px; opacity: 0.65; cursor: pointer; }
.multi-tag i:hover { opacity: 1; background: rgba(0, 0, 0, 0.15); }
.multi-more { color: var(--muted); font-family: var(--ff-font-body); font-size: 0.8rem; font-weight: 600; }
.multi-panel {
  position: absolute; top: calc(100% + 6px); left: 0; right: 0; z-index: 30;
  padding: 14px; border: 1px solid var(--line-strong); border-radius: 14px;
  background: color-mix(in srgb, var(--card-bg) 94%, black); box-shadow: 0 22px 50px rgba(0, 0, 0, 0.6);
}
.multi-panel-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 12px; color: var(--muted); font-size: 0.8rem; font-weight: 600; }
.multi-actions { display: flex; align-items: center; gap: 4px; }
.link-btn {
  height: 28px; padding: 0 10px; cursor: pointer; color: var(--c);
  font-family: inherit; font-size: 0.78rem; font-weight: 700; border: 0; border-radius: 7px; background: transparent;
  transition: background 0.15s ease;
}
.link-btn:hover:not(:disabled) { background: color-mix(in srgb, var(--c) 14%, transparent); }
.link-btn.muted { color: var(--muted); }
.link-btn:disabled { opacity: 0.4; cursor: not-allowed; }
.multi-grid { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 6px; max-height: 230px; overflow-y: auto; padding: 2px; scrollbar-width: thin; }
.day-opt {
  height: 38px; cursor: pointer; color: var(--muted);
  font-family: var(--ff-font-body); font-size: 0.86rem; font-weight: 700;
  border: 1px solid var(--line); border-radius: 9px; background: var(--surface-2);
  animation: pop-in 0.35s var(--ease-spring) both; animation-delay: calc(var(--i) * 14ms);
  transition: background-color 0.18s ease, border-color 0.18s ease, color 0.18s ease, transform 0.18s var(--ease-spring);
}
.day-opt:hover { color: var(--text); border-color: color-mix(in srgb, var(--c) 50%, transparent); transform: translateY(-2px); }
.day-opt.active { color: var(--cc-ink, #111); border-color: var(--cc); background: var(--cc); box-shadow: 0 6px 16px color-mix(in srgb, var(--cc) 35%, transparent); }
.multi-panel-foot { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-top: 12px; padding-top: 12px; border-top: 1px solid var(--line); }
.multi-panel-foot small { color: var(--muted-2); font-size: 0.75rem; line-height: 1.35; }
.btn-done {
  height: 34px; padding: 0 16px; cursor: pointer; flex-shrink: 0;
  color: var(--color-texto-botones, #0a0a0a); font-family: inherit; font-size: 0.8rem; font-weight: 700;
  border: 0; border-radius: 9px; background: var(--color-botones, #ffffff);
}
.btn-done:hover { filter: brightness(1.1); }
.fc-modo { margin-top: 12px; }
.fc-dos { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.fc-minimo { margin-top: 14px; }
.fc-etiqueta { margin-bottom: 6px; color: var(--ui-label); font-size: 0.86rem; font-weight: 600; }
.fc-nota { margin: 8px 0 0; color: var(--ui-label); font-size: 0.86rem; line-height: 1.45; }
.saved-tarifa { color: var(--ui-title); font-size: 0.92rem; font-weight: 600; overflow-wrap: anywhere; }
.payment-options { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
.payment-option {
  min-width: 0; display: flex; align-items: center; gap: 12px; padding: 12px 14px; cursor: pointer;
  color: var(--muted); font-family: inherit; text-align: left;
  border: 1px solid var(--line-strong); border-radius: 13px; background: var(--surface-2);
  transition: all 0.22s var(--ease-out);
}
.payment-option:hover { color: var(--text); border-color: color-mix(in srgb, var(--c) 45%, transparent); transform: translateY(-2px); }
.payment-option.active {
  color: var(--text); border-color: var(--c);
  background: linear-gradient(135deg, color-mix(in srgb, var(--c) 16%, var(--surface-2)), var(--surface-2));
  box-shadow: 0 10px 24px color-mix(in srgb, var(--c) 16%, transparent);
}
.payment-option-icon { width: 38px; height: 38px; flex-shrink: 0; display: grid; place-items: center; font-size: 1.05rem; border-radius: 10px; background: color-mix(in srgb, var(--text) 6%, transparent); transition: all 0.22s ease; }
.payment-option.active .payment-option-icon { color: var(--ink, #111); background: var(--c); transform: rotate(-6deg) scale(1.05); }
.payment-option-text { min-width: 0; flex: 1; }
.payment-option strong { display: block; color: inherit; font-size: 0.92rem; font-weight: 700; }
.payment-option small { display: block; margin-top: 2px; color: var(--muted); font-size: 0.76rem; }
.radio-dot { width: 18px; height: 18px; flex-shrink: 0; border: 2px solid var(--line-strong); border-radius: 50%; transition: all 0.25s var(--ease-spring); }
.payment-option.active .radio-dot { border-color: var(--c); background: radial-gradient(circle, var(--c) 0 42%, transparent 48%); transform: scale(1.1); }
.rule-preview {
  display: flex; flex-direction: column; gap: 14px; padding: 16px;
  border: 1px solid color-mix(in srgb, var(--c) 35%, var(--line)); border-radius: 14px;
  background: linear-gradient(135deg, color-mix(in srgb, var(--c) 10%, var(--surface-2)), var(--surface-2) 60%);
  transition: border-color 0.25s ease;
}
.rule-preview.has-conflict { border-color: color-mix(in srgb, var(--red) 40%, var(--line)); }
.rule-preview-top { display: flex; align-items: flex-end; justify-content: space-between; flex-wrap: wrap; gap: 10px 16px; }
.rule-preview-content { min-width: 0; }
.rule-label { display: flex; align-items: center; gap: 7px; color: var(--c); font-size: 0.72rem; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; }
.rule-swatch { width: 10px; height: 10px; border-radius: 3px; background: var(--c); box-shadow: 0 0 10px var(--c); }
.rule-range { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; margin-top: 5px; color: var(--title); font-family: var(--ff-font-body); font-size: 1.15rem; }
.rule-range i { color: var(--c); font-size: 0.9rem; }
.rule-tags { display: flex; flex-wrap: wrap; gap: 6px; }
.tag { display: inline-flex; align-items: center; gap: 5px; min-height: 26px; padding: 0 10px; color: var(--muted); font-size: 0.74rem; font-weight: 600; border-radius: 999px; background: color-mix(in srgb, var(--text) 7%, transparent); }
.tag-type { color: var(--c); background: color-mix(in srgb, var(--c) 15%, transparent); }
.tag-cutoff { color: var(--cc); background: color-mix(in srgb, var(--cc) 15%, transparent); }
.rule-foot { display: flex; align-items: center; justify-content: space-between; gap: 14px; }
.conflict-msg, .ok-msg { display: flex; align-items: flex-start; gap: 7px; margin: 0; font-size: 0.8rem; line-height: 1.4; }
.conflict-msg { color: var(--red); }
.ok-msg { color: var(--green); }
.conflict-msg i, .ok-msg i { flex-shrink: 0; margin-top: 2px; }
.btn-save {
  position: relative; overflow: hidden; min-height: 46px; flex-shrink: 0; display: inline-flex; align-items: center; justify-content: center; gap: 8px;
  padding: 0 20px; cursor: pointer; white-space: nowrap;
  color: var(--color-texto-botones, #0a0a0a); font-family: var(--ff-font-body); font-size: 0.88rem; font-weight: 700;
  border: 1px solid transparent; border-radius: 11px; background: var(--color-botones, #ffffff);
  box-shadow: 0 10px 24px color-mix(in srgb, var(--color-botones, #ffffff) 35%, transparent);
  transition: filter 0.15s ease, transform 0.2s var(--ease-spring), box-shadow 0.2s ease;
}
.btn-save::after {
  content: ''; position: absolute; inset: 0; transform: translateX(-120%);
  background: linear-gradient(110deg, transparent 30%, rgba(255, 255, 255, 0.35) 50%, transparent 70%);
}
.btn-save:hover:not(:disabled) { filter: brightness(1.08); transform: translateY(-2px); }
.btn-save:hover:not(:disabled)::after { animation: shimmer 0.8s ease; }
.btn-save:active:not(:disabled) { transform: scale(0.97); }
.btn-save:disabled { cursor: not-allowed; color: var(--muted-2); border-color: var(--line); background: color-mix(in srgb, var(--text) 5%, transparent); box-shadow: none; }
/* ================= Tiras de 31 días ================= */
.mini-strip { display: grid; grid-template-columns: repeat(31, minmax(0, 1fr)); gap: 2px; height: 7px; }
.mini-strip span {
  border-radius: 2px; background: color-mix(in srgb, var(--text) 8%, transparent);
  animation: strip-in 0.4s var(--ease-out) both; animation-delay: calc(var(--i) * 18ms);
}
.mini-strip span.on { background: var(--c); box-shadow: 0 0 6px color-mix(in srgb, var(--c) 40%, transparent); }
.mini-strip span.cut { background: var(--cc, #fff); box-shadow: 0 0 8px var(--cc, var(--c)); transform: scaleY(1.5); }
.preview-strip { height: 9px; }
.preview-strip span.taken { background: color-mix(in srgb, var(--c) 35%, transparent); box-shadow: none; }
.preview-strip span.clash { background: var(--red); box-shadow: 0 0 8px var(--red); }
/* ================= Mes completo ================= */
/* ================= Lista de reglas ================= */
.empty-state { display: flex; align-items: center; gap: 14px; padding: 18px; border: 1px dashed var(--line-strong); border-radius: 12px; background: var(--surface-2); }
.empty-icon { width: 44px; height: 44px; flex-shrink: 0; display: grid; place-items: center; font-size: 1.25rem; color: var(--muted); border-radius: 11px; background: color-mix(in srgb, var(--text) 5%, transparent); }
.empty-state strong { display: block; color: var(--text); font-size: 0.94rem; }
.empty-state p { margin: 3px 0 0; color: var(--muted); font-size: 0.84rem; }
.saved-list { position: relative; display: flex; flex-direction: column; gap: 10px; }
.saved-item {
  position: relative; display: flex; align-items: center; gap: 14px; padding: 14px 14px 14px 18px; overflow: hidden;
  border: 1px solid color-mix(in srgb, var(--c) 25%, var(--line)); border-radius: 14px;
  background: linear-gradient(110deg, color-mix(in srgb, var(--c) 10%, var(--surface-2)), var(--surface-2) 55%);
  animation: fade-up 0.5s var(--ease-out) both; animation-delay: var(--d);
  transition: transform 0.25s var(--ease-out), border-color 0.25s ease, box-shadow 0.25s ease;
}
.saved-item::before { content: ''; position: absolute; top: 0; bottom: 0; left: 0; width: 4px; background: var(--c); box-shadow: 0 0 14px var(--c); }
.saved-item:hover { transform: translateX(3px); border-color: color-mix(in srgb, var(--c) 50%, transparent); box-shadow: 0 10px 26px color-mix(in srgb, var(--c) 14%, transparent); }
.saved-index {
  width: 38px; height: 38px; flex-shrink: 0; display: grid; place-items: center;
  color: var(--ink, #111); font-family: var(--ff-font-body); font-size: 0.8rem; font-weight: 800;
  border-radius: 11px; background: var(--c); box-shadow: 0 6px 16px color-mix(in srgb, var(--c) 35%, transparent);
}
.saved-main { min-width: 0; flex: 1; display: flex; flex-direction: column; gap: 8px; }
.saved-top { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.saved-range { display: flex; align-items: center; flex-wrap: wrap; gap: 7px; color: var(--title); font-family: var(--ff-font-body); font-size: 0.98rem; }
.saved-range i { color: var(--c); font-size: 0.82rem; }
.type-badge { display: inline-flex; align-items: center; gap: 5px; flex-shrink: 0; min-height: 24px; padding: 0 10px; color: var(--c); font-size: 0.72rem; font-weight: 700; border: 1px solid color-mix(in srgb, var(--c) 30%, transparent); border-radius: 999px; background: color-mix(in srgb, var(--c) 13%, transparent); }
.saved-bottom { display: flex; align-items: center; flex-wrap: wrap; gap: 6px 14px; }
.meta { display: inline-flex; align-items: center; gap: 6px; color: var(--muted); font-size: 0.8rem; }
.cutoff-info i { color: var(--cc); }
.cut-pill { display: inline-grid; place-items: center; min-width: 24px; height: 22px; padding: 0 6px; color: var(--cc-ink, #111); font-family: var(--ff-font-body); font-size: 0.74rem; font-weight: 800; border-radius: 6px; background: var(--cc); box-shadow: 0 3px 10px color-mix(in srgb, var(--cc) 35%, transparent); }
.wrap-meta { color: var(--c); }
.saved-item { flex-wrap: wrap; }
.saved-actions { display: flex; align-items: center; gap: 6px; flex-shrink: 0; }
.icon-btn {
  width: 38px; height: 38px; flex-shrink: 0; display: grid; place-items: center; cursor: pointer;
  color: var(--muted); border: 1px solid var(--line); border-radius: 10px; background: rgba(0, 0, 0, 0.15);
  transition: all 0.2s ease;
}
.icon-edit:hover:not(:disabled), .saved-item.editando .icon-edit { color: var(--c); border-color: color-mix(in srgb, var(--c) 55%, transparent); background: color-mix(in srgb, var(--c) 12%, transparent); }
.icon-edit:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.icon-edit:disabled { opacity: 0.45; cursor: not-allowed; }
.saved-item.editando { border-color: var(--c); }
.fc-aviso-copia { margin: 0; line-height: 1.5; }
.icon-color:hover, .icon-color.active { border-color: color-mix(in srgb, var(--c) 55%, transparent); background: color-mix(in srgb, var(--c) 12%, transparent); transform: scale(1.06); }
.icon-color.active .dual-dot { transform: rotate(180deg); }
.dual-dot { display: flex; transition: transform 0.35s var(--ease-spring); }
.dual-dot span { width: 13px; height: 13px; border: 2px solid var(--surface-2); border-radius: 50%; }
.dual-dot span + span { margin-left: -5px; }
/* ================= Selector de colores ================= */
.swatch-custom input { position: absolute; inset: 0; width: 100%; height: 100%; padding: 0; border: 0; opacity: 0; cursor: pointer; }
.swatch-custom i { pointer-events: none; text-shadow: 0 1px 3px rgba(0, 0, 0, 0.7); }
.color-editor {
  flex-basis: 100%; padding: 14px; margin-top: 2px;
  border: 1px solid color-mix(in srgb, var(--c) 25%, var(--line)); border-radius: 12px; background: rgba(0, 0, 0, 0.18);
}
.color-editor-foot { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-top: 12px; padding-top: 10px; border-top: 1px solid var(--line); }
.color-editor-foot small { color: var(--muted-2); font-size: 0.72rem; line-height: 1.35; }
.icon-del:hover:not(:disabled) { color: var(--red); border-color: color-mix(in srgb, color-mix(in srgb, var(--ui-danger) 85%, #000) 45%, transparent); background: color-mix(in srgb, color-mix(in srgb, var(--ui-danger) 85%, #000) 12%, transparent); transform: scale(1.06); }
.icon-del:hover:not(:disabled) i { animation: wiggle 0.4s ease; }
.icon-del:disabled { opacity: 0.45; cursor: not-allowed; }
/* ================= Calendario ================= */
.coverage { margin-bottom: 16px; }
.weekdays span { text-align: center; color: var(--muted); font-size: 0.74rem; font-weight: 800; letter-spacing: 0.06em; }
.short-note i { flex-shrink: 0; margin-top: 2px; color: var(--accent); }
.data-message { display: flex; align-items: center; gap: 8px; margin: 0; padding: 14px; color: var(--muted); font-size: 0.86rem; }
.payment-option:focus-visible, .btn-save:focus-visible, .close-x:focus-visible, .icon-del:focus-visible,
.day-opt:focus-visible, .btn-done:focus-visible, .link-btn:focus-visible, .nav-btn:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
/* ================= Transiciones Vue ================= */
.pop-enter-active, .pop-leave-active { transition: opacity 0.2s ease, transform 0.25s var(--ease-spring); }
.pop-enter-from, .pop-leave-to { opacity: 0; transform: translateY(-8px) scale(0.97); }
.fade-enter-active, .fade-leave-active { transition: opacity 0.2s ease, transform 0.2s ease; }
.fade-enter-from { opacity: 0; transform: translateY(4px); }
.fade-leave-to { opacity: 0; transform: translateY(-4px); }
.slide-down-enter-active, .slide-down-leave-active { transition: all 0.3s var(--ease-out); overflow: hidden; }
.slide-down-enter-from, .slide-down-leave-to { opacity: 0; max-height: 0; margin-top: 0; padding-top: 0; padding-bottom: 0; }
.slide-down-enter-to, .slide-down-leave-from { max-height: 260px; }
.tag-enter-active, .tag-leave-active { transition: all 0.25s var(--ease-spring); }
.tag-enter-from, .tag-leave-to { opacity: 0; transform: scale(0.5); }
.list-enter-active { transition: all 0.45s var(--ease-out); }
.list-leave-active { transition: all 0.3s ease; }
.list-enter-from { opacity: 0; transform: translateX(-20px); }
.list-leave-to { opacity: 0; transform: translateX(30px) scale(0.96); }
.list-move { transition: transform 0.4s var(--ease-out); }
.month-next-enter-active, .month-next-leave-active, .month-prev-enter-active, .month-prev-leave-active { transition: opacity 0.22s ease, transform 0.22s ease; }
.month-next-enter-from, .month-prev-leave-to { opacity: 0; transform: translateX(24px); }
.month-next-leave-to, .month-prev-enter-from { opacity: 0; transform: translateX(-24px); }
/* ================= Página completa ================= */
.form-panel.is-page {
  width: 100%; max-width: 1400px; max-height: none; margin: 0 auto; overflow: visible;
  padding: 40px 32px 56px; border: 0; border-radius: 0; background: transparent; box-shadow: none;
}
.is-page .panel-header { align-items: flex-end; padding-bottom: 0; margin-bottom: 24px; border-bottom: 0; }
.is-page .header-left { align-items: flex-start; }
.is-page .header-icon { margin-top: 4px; }
.is-page .title-group { display: flex; flex-direction: column; gap: 6px; }
.is-page .section-kicker { margin: 0; }
.is-page .form-title {
  font-family: var(--ff-font-heading); font-size: clamp(1.9rem, 3vw, 2.5rem); font-weight: 400;
  line-height: 1; letter-spacing: 0.02em; text-transform: uppercase;
}
.is-page .title-group::after {
  content: ''; order: 2; display: block; width: 58px; height: 3px; border-radius: 999px;
  background: linear-gradient(90deg, var(--accent), var(--coral), transparent);
}
.is-page .form-subtitle { order: 3; max-width: 620px; margin: 0; }
.is-page .card { padding: 24px; box-shadow: 0 14px 34px rgba(0, 0, 0, 0.22); scroll-margin-top: 90px; }
.is-page .form-body { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); align-items: start; gap: 20px; }
@media (max-width: 1100px) {
.form-panel.is-page { padding: 32px 20px 40px; }
}
@media (max-width: 960px) {
.is-page .form-body { grid-template-columns: minmax(0, 1fr); }
.is-page .col-side { order: -1; }
}
@media (max-width: 640px) {
.form-panel:not(.is-page) { width: min(97vw, 560px); padding: 18px; }
.form-panel.is-page { padding: 22px 12px 32px; }
.is-page .panel-header { align-items: flex-start; margin-bottom: 18px; }
.card, .is-page .card { padding: 16px; border-radius: 14px; }
.section-heading { margin-bottom: 16px; }
#cutoff-list .section-heading { flex-wrap: wrap; }
.fc-copiar { width: 100%; }
.step { margin-bottom: 18px; }
.multi-panel { position: static; margin-top: 8px; box-shadow: none; }
.rule-preview { padding: 14px; }
.rule-foot { flex-direction: column; align-items: stretch; gap: 12px; }
.btn-save { width: 100%; }
}
@media (max-width: 480px) {
.form-panel:not(.is-page) { width: calc(100vw - 12px); max-height: 96vh; padding: 14px; border-radius: 13px; }
.form-title { font-size: 1.35rem; }
.header-icon { width: 42px; height: 42px; font-size: 1.15rem; }
.range-row { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
.range-link { display: none; }
.custom-select { font-size: 0.85rem; padding-right: 30px; }
.custom-select.has-lead { padding-left: 36px; }
.select-lead { left: 12px; }
.select-arrow { right: 11px; }
.payment-option { gap: 10px; padding: 11px 12px; }
.payment-option-icon { display: none; }
.payment-option small { font-size: 0.72rem; }
.saved-item { gap: 10px; padding: 12px 10px 12px 14px; align-items: flex-start; }
.saved-index { width: 32px; height: 32px; font-size: 0.72rem; border-radius: 9px; }
.saved-top { flex-wrap: wrap; gap: 6px; }
.saved-range { font-size: 0.88rem; }
.icon-btn { width: 32px; height: 32px; }
.saved-actions { flex-direction: column; }
.color-editor { padding: 12px 10px; }
.multi-grid { gap: 5px; }
.day-opt { height: 36px; font-size: 0.8rem; }
.multi-panel-foot small { display: none; }
.multi-panel-foot { justify-content: flex-end; }
}
@media (prefers-reduced-motion: reduce) {
*, *::before, *::after { animation: none !important; transition: none !important; }
}
@keyframes fade-up { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: none; } }
@keyframes pop-in {
  0% { opacity: 0; transform: scale(0.55) translateY(8px); }
  65% { opacity: 1; transform: scale(1.06); }
  100% { opacity: 1; transform: none; }
}
@keyframes shimmer { from { transform: translateX(-100%); } to { transform: translateX(100%); } }
@keyframes strip-in { from { opacity: 0; transform: scaleY(0.2); } to { opacity: 1; transform: none; } }
@keyframes float { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-3px); } }
@keyframes cut-spin { to { transform: rotate(360deg); } }
@keyframes bar-grow { from { transform: scaleX(0); } to { transform: scaleX(1); } }
@keyframes nudge { 0%, 100% { transform: translateX(0); } 50% { transform: translateX(4px); } }
@keyframes wiggle { 0%, 100% { transform: rotate(0); } 25% { transform: rotate(-12deg); } 75% { transform: rotate(12deg); } }

.fc-resumen { margin-bottom: 18px; }
/* Reglas guardadas: una lista limpia; el color solo marca el número. */
.saved-item::before { display: none; }
.saved-item:hover { transform: none; box-shadow: none; }
.saved-range { font-size: 1.02rem; }
.saved-list .meta { font-size: .86rem; }
.fade-up { animation: none !important; opacity: 1 !important; transform: none !important; }
</style>