<template>
  <component :is="HeadingComponent">
    <NotificationSystem ref="toastRef" />
    <main class="reg-page">
      <FfEncabezado
        class="reg-enc"
        icono="personal"
        volver
        :ruta="$tx('Todo el personal', 'All staff')"
        :titulo="$tx('Registrar', 'Register')"
        :acento="$tx('personal', 'staff')"
        :detalle="$tx('Elige su puesto, sus sedes y su acceso al sistema.', 'Choose their role, branches and system access.')"
        @volver="$router.push(`/${roleKey}/view-staff`)"
      />
      <div class="reg-layout">
        <!-- =====================================================
             PERFIL / FOTO
        ====================================================== -->
        <aside class="profile-card" id="tutorial-step-0">
          <div class="avatar-wrap">
            <div class="avatar-ring">
              <div class="avatar-circle" role="button" tabindex="0" :title="t('titleAvatarClick')"
                @click="openPhotoOptions" @keydown.enter="openPhotoOptions" @keydown.space.prevent="openPhotoOptions">
                <img v-if="avatarPreview" :src="avatarPreview" :alt="t('altEmployeePreview')" class="avatar-img" />
                <i v-else class="bi bi-person-fill avatar-default"></i>
                <div class="avatar-overlay">
                  <i class="bi bi-camera-fill"></i>
                  <span>{{ L('Cambiar foto', 'Change photo', 'Changer la photo', 'Alterar foto') }}</span>
                </div>
              </div>
            </div>
            <button type="button" class="avatar-action" @click="openPhotoOptions" :title="t('titleUploadPhoto')">
              <i class="bi bi-camera-fill"></i>
            </button>
          </div>
          <p class="profile-hint">{{ t('hintEmployeePhoto') }}</p>
          <ul class="profile-summary">
            <li class="summary-row">
              <span class="summary-ico"><i class="bi bi-person"></i></span>
              <span class="summary-body">
                <span class="summary-label">{{ L('Personal', 'Staff member', 'Employé', 'Funcionário') }}</span>
                <strong class="summary-value" :class="{ empty: !staffName }">{{ staffName || L('Nuevo integrante', 'New team member', 'Nouveau membre', 'Novo membro') }}</strong>
              </span>
            </li>
            <li class="summary-row">
              <span class="summary-ico"><i class="bi bi-shield-check"></i></span>
              <span class="summary-body">
                <span class="summary-label">{{ t('systemRole') }}</span>
                <strong class="summary-value" :class="{ empty: !form.rol }">
                  <span v-if="form.rol" class="plan-chip">{{ roleLabel }}</span>
                  <template v-else>—</template>
                </strong>
              </span>
            </li>
            <li class="summary-row">
              <span class="summary-ico"><i class="bi bi-geo-alt"></i></span>
              <span class="summary-body">
                <span class="summary-label">{{ t('allowedLocations') }}</span>
                <strong class="summary-value" :class="{ empty: sedesSummary.empty }">{{ sedesSummary.text }}</strong>
              </span>
            </li>
            <li class="summary-row">
              <span class="summary-ico ok"><i class="bi bi-clock"></i></span>
              <span class="summary-body">
                <span class="summary-label">{{ t('workSchedule') }}</span>
                <strong class="summary-value" :class="{ empty: scheduleSummary.empty }">{{ scheduleSummary.text }}</strong>
              </span>
            </li>
          </ul>
        </aside>
        <!-- =====================================================
             FORMULARIOS
        ====================================================== -->
        <div class="forms-col">
          <!-- CREDENCIALES Y ROL -->
          <section class="card credentials-card" id="tutorial-step-1">
            <header class="card-head">
              <span class="card-icon"><i class="bi bi-shield-lock"></i></span>
              <div class="grow">
                <h3 class="card-title">{{ t('credentialsAndRole') }}</h3>
                <p class="card-desc">{{ L('Elige el rol y los datos de acceso al sistema.', 'Choose the role and the system access details.', 'Choisissez le rôle et les accès au système.', 'Escolha a função e os dados de acesso ao sistema.') }}</p>
              </div>
            </header>
            <div class="stack">
              <!-- ROL -->
              <div class="field">
                <label id="rol-label">{{ t('systemRole') }} <span class="req">*</span></label>
                <div class="role-grid" role="radiogroup" aria-labelledby="rol-label">
                  <button v-for="r in roleOptions" :key="r.value" type="button" role="radio" class="role-tile"
                    :class="{ active: form.rol === r.value }" :aria-checked="form.rol === r.value" @click="form.rol = r.value">
                    <span class="role-icon"><i class="bi" :class="r.icon"></i></span>
                    <span class="role-text"><strong>{{ r.label }}</strong><small>{{ r.hint }}</small></span>
                    <span class="role-check"><i class="bi bi-check-lg"></i></span>
                  </button>
                </div>
              </div>
              <div class="grid grid-2">
                <!-- CORREO -->
                <div class="field">
                  <label for="staff-email">{{ t('email') }} <span class="req">*</span></label>
                  <div class="control has-icon">
                    <i class="bi bi-envelope control-icon"></i>
                    <input id="staff-email" type="email" inputmode="email" autocapitalize="off" spellcheck="false" v-model="form.email" v-bind="v.bind('email')" @blur="normalizarCorreo" placeholder="correo@ejemplo.com" autocomplete="email" />
                  </div>
                  <small v-if="v.error('email')" class="lv-msg">{{ v.error('email') }}</small>
                </div>
                <!-- ESPECIALIDAD -->
                <div v-if="isTrainer" class="field">
                  <label for="staff-specialty">{{ t('specialty') }} <span class="req">*</span></label>
                  <div class="control has-icon">
                    <i class="bi bi-trophy control-icon"></i>
                    <input id="staff-specialty" type="text" v-model="form.especialidad" v-bind="v.bind('especialidad')" :placeholder="t('placeholderSpecialty')" />
                  </div>
                  <small v-if="v.error('especialidad')" class="lv-msg">{{ v.error('especialidad') }}</small>
                </div>
              </div>
              <!-- CONTRASEÑAS -->
              <div v-if="needsPassword" class="grid grid-2">
                <div class="field">
                  <label for="staff-pass">{{ t('password') }} <span class="req">*</span></label>
                  <div class="control has-icon has-action">
                    <i class="bi bi-lock control-icon"></i>
                    <input id="staff-pass" :type="verPass ? 'text' : 'password'" v-model="form.password" v-bind="v.bind('password')" placeholder="Mínimo 8 caracteres" autocomplete="new-password" />
                    <button type="button" class="control-action" :aria-label="verPass ? L('Ocultar contraseña', 'Hide password', 'Masquer', 'Ocultar senha') : L('Mostrar contraseña', 'Show password', 'Afficher', 'Mostrar senha')" @click="verPass = !verPass">
                      <i class="bi" :class="verPass ? 'bi-eye-slash' : 'bi-eye'"></i>
                    </button>
                  </div>
                  <small v-if="v.error('password')" class="lv-msg">{{ v.error('password') }}</small>
                  <PasswordRules :password="form.password" :confirm="form.confirmPassword" :lang="currentLang" />
                </div>
                <div class="field">
                  <label for="staff-pass2">{{ t('confirmPassword') }} <span class="req">*</span></label>
                  <div class="control has-icon has-action" :class="{ ok: passwordsMatch }">
                    <i class="bi control-icon" :class="passwordsMatch ? 'bi-check2-circle' : 'bi-lock-fill'"></i>
                    <input id="staff-pass2" :type="verPass ? 'text' : 'password'" v-model="form.confirmPassword" v-bind="v.bind('confirmPassword')" placeholder="Repite la contraseña" autocomplete="new-password" />
                    <button type="button" class="control-action" :aria-label="verPass ? L('Ocultar contraseña', 'Hide password', 'Masquer', 'Ocultar senha') : L('Mostrar contraseña', 'Show password', 'Afficher', 'Mostrar senha')" @click="verPass = !verPass">
                      <i class="bi" :class="verPass ? 'bi-eye-slash' : 'bi-eye'"></i>
                    </button>
                  </div>
                  <small v-if="v.error('confirmPassword')" class="lv-msg">{{ v.error('confirmPassword') }}</small>
                </div>
              </div>
              <!-- SEDES -->
              <div class="field">
                <label id="sedes-label">
                  {{ t('allowedLocations') }}
                  <span v-if="form.rol && !isOwner" class="req">*</span>
                </label>
                <!-- PROPIETARIO: todas las sucursales -->
                <div v-if="isOwner" class="sedes-static">
                  <span class="sedes-static-icon"><i class="bi bi-buildings"></i></span>
                  <span class="sedes-static-text">
                    <strong>{{ L('Todas las sucursales', 'All locations', 'Tous les sites', 'Todas as unidades') }}</strong>
                    <small>{{ listaSedes.length }} {{ L('sedes, incluidas las futuras', 'locations, including future ones', 'sites, y compris les futurs', 'unidades, incluindo as futuras') }}</small>
                  </span>
                  <i class="bi bi-lock sedes-static-lock"></i>
                </div>
                <!-- OTROS ROLES -->
                <div v-else class="ff-select" :class="{ open: isDropdownOpen }" ref="dropdownRef">
                  <button type="button" class="ff-trigger" :disabled="!form.rol" aria-haspopup="listbox" aria-labelledby="sedes-label"
                    :aria-expanded="isDropdownOpen" @click="toggleDropdown" @keydown.esc="isDropdownOpen = false">
                    <span class="ff-trigger-icon"><i class="bi bi-geo-alt"></i></span>
                    <span class="ff-trigger-value" :class="{ placeholder: form.sedes.length === 0 }">
                      <strong v-if="form.sedes.length">{{ getSedesDisplayText() }}</strong>
                      <template v-else>{{ getSedesDisplayText() }}</template>
                    </span>
                    <i class="bi bi-chevron-down ff-chevron"></i>
                  </button>
                  <transition name="dd">
                    <ul v-if="isDropdownOpen" class="ff-menu" role="listbox" aria-labelledby="sedes-label" :aria-multiselectable="!isReception">
                      <li v-if="multiSedes" role="option" class="select-all" :class="{ selected: allSedesSelected }" :aria-selected="allSedesSelected" @click="toggleAllSedes">
                        <span class="opt-box"><i v-if="allSedesSelected" class="bi bi-check-lg"></i></span>
                        <span class="opt-name">{{ L('Todas las sedes', 'All locations', 'Tous les sites', 'Todas as unidades') }}</span>
                      </li>
                      <li v-if="sedesCargando && !listaSedes.length" class="ff-empty"><i class="bi bi-arrow-repeat spin"></i> Cargando sucursales...</li>
                      <li v-else-if="!listaSedes.length" class="ff-empty"><i class="bi bi-inbox"></i> No hay sucursales disponibles</li>
                      <li v-for="sede in listaSedes" :key="sede.id" role="option" :class="{ selected: form.sedes.includes(sede.id) }"
                        :aria-selected="form.sedes.includes(sede.id)" @click="toggleSede(sede.id)">
                        <span class="opt-box" :class="{ radio: isReception }">
                          <i v-if="form.sedes.includes(sede.id) && !isReception" class="bi bi-check-lg"></i>
                          <span v-else-if="form.sedes.includes(sede.id) && isReception" class="radio-dot"></span>
                        </span>
                        <span class="opt-name">{{ sede.nombre }}</span>
                      </li>
                    </ul>
                  </transition>
                </div>
                <p v-if="sedesHint" class="field-hint"><i class="bi bi-info-circle"></i>{{ sedesHint }}</p>
              </div>
            </div>
          </section>
          <!-- DATOS PERSONALES -->
          <section class="card" id="tutorial-step-2">
            <header class="card-head">
              <span class="card-icon"><i class="bi bi-person-vcard"></i></span>
              <div class="grow">
                <h3 class="card-title">{{ L('Datos personales', 'Personal data', 'Données personnelles', 'Dados pessoais') }}</h3>
                <p class="card-desc">{{ L('Información básica del integrante.', 'Basic information about the team member.', 'Informations de base du membre.', 'Informações básicas do integrante.') }}</p>
              </div>
            </header>
            <div class="stack">
              <div class="grid grid-3">
                <div class="field">
                  <label for="staff-nombres">{{ t('names') }} <span class="req">*</span></label>
                  <input id="staff-nombres" type="text" v-model="form.nombres" v-bind="v.bind('nombres')" @input="normalizarCampo('nombres')" :placeholder="t('placeholderName')" autocomplete="given-name" />
                  <small v-if="v.error('nombres')" class="lv-msg">{{ v.error('nombres') }}</small>
                </div>
                <div class="field">
                  <label for="staff-ap">{{ t('lastNameP') }} <span class="req">*</span></label>
                  <input id="staff-ap" type="text" v-model="form.apellidoP" v-bind="v.bind('apellidoP')" @input="normalizarCampo('apellidoP')" :placeholder="t('placeholderLastNameP')" autocomplete="family-name" />
                  <small v-if="v.error('apellidoP')" class="lv-msg">{{ v.error('apellidoP') }}</small>
                </div>
                <div class="field">
                  <label for="staff-am">{{ t('lastNameM') }}</label>
                  <input id="staff-am" type="text" v-model="form.apellidoM" @input="normalizarCampo('apellidoM')" :placeholder="t('placeholderLastNameM')" />
                </div>
              </div>
              <div class="grid grid-2">
                <div class="field">
                  <label for="staff-nac">{{ t('birthDate') }}</label>
                  <div class="control has-icon">
                    <i class="bi bi-calendar-event control-icon"></i>
                    <input id="staff-nac" type="date" v-model="form.fechaNacimiento" :readonly="fechaDesdeCurpBloqueada" :aria-readonly="fechaDesdeCurpBloqueada" :title="fechaDesdeCurpBloqueada ? 'Calculada automáticamente desde la CURP' : ''" />
                  </div>
                  <small v-if="fechaDesdeCurpBloqueada" style="display:block;margin-top:4px;font-size:0.6875rem;opacity:.75">{{ $tx('Calculada automáticamente desde la CURP', 'Automatically calculated from the CURP') }}</small>
                </div>
                <div class="field">
                  <label for="staff-cel">{{ t('cellphone') }} <span class="req">*</span></label>
                  <div class="control has-icon">
                    <i class="bi bi-telephone control-icon"></i>
                    <input id="staff-cel" type="tel" :value="form.celular" @input="onCelularInput" @paste="onCelularPaste"
                      v-bind="v.bind('celular')" placeholder="481 111 1231" inputmode="tel" autocomplete="tel-national" maxlength="12" aria-describedby="staff-cell-hint" />
                  </div>
                  <small v-if="v.error('celular')" class="lv-msg">{{ v.error('celular') }}</small>
                  <small id="staff-cell-hint" class="field-hint">10 dígitos, sin +52. Ejemplo: 481 111 1231.</small>
                </div>
              </div>
              <div class="field">
                <label for="staff-curp">
                  {{ t('curp') }}
                  <span class="badge opt">{{ L('OPCIONAL', 'OPTIONAL', 'FACULTATIF', 'OPCIONAL') }}</span>
                </label>
                <div class="control has-icon" :class="{ ok: form.curp && curpValidation.valid, bad: !!v.error('curp') }">
                  <i class="bi control-icon" :class="!form.curp ? 'bi-person-badge' : curpValidation.valid ? 'bi-patch-check' : v.error('curp') ? 'bi-exclamation-octagon' : 'bi-person-badge'"></i>
                  <input id="staff-curp" type="text" v-model="form.curp" @input="form.curp = $event.target.value.toUpperCase()"
                    placeholder="Ej. ABCD010101HDF000" maxlength="18" autocomplete="off" autocapitalize="characters" class="uppercase"
                    v-bind="v.bind('curp')" aria-describedby="curp-validation-message" />
                </div>
                <a class="curp-lookup" href="https://www.gob.mx/curp/" target="_blank" rel="noopener noreferrer">{{ L('¿No conoces tu CURP? Consúltala aquí', 'Don’t know your CURP? Look it up', 'Consulter la CURP', 'Consultar CURP') }}</a>
                <p v-if="form.curp && (curpValidation.valid || v.error('curp'))" id="curp-validation-message" class="note" :class="curpValidation.valid ? 'ok' : 'bad'" aria-live="polite">
                  <i class="bi" :class="curpValidation.valid ? 'bi-check-circle' : 'bi-x-circle'"></i>
                  <span>{{ curpValidation.valid ? 'CURP válida en formato y dígito verificador' : curpValidation.message }}</span>
                </p>
              </div>
            </div>
          </section>
          <!-- REDES SOCIALES (solo entrenador) -->
          <section v-if="isTrainer" class="card">
            <header class="card-head">
              <span class="card-icon"><i class="bi bi-share"></i></span>
              <div class="grow">
                <h3 class="card-title">{{ L('Redes sociales', 'Social networks', 'Réseaux sociaux', 'Redes sociais') }}</h3>
                <p class="card-desc">{{ L('Para que los miembros encuentren al entrenador.', 'So members can find the trainer.', 'Pour que les membres trouvent l’entraîneur.', 'Para que os membros encontrem o treinador.') }}</p>
              </div>
              <span class="badge opt">{{ L('OPCIONAL', 'OPTIONAL', 'FACULTATIF', 'OPCIONAL') }}</span>
            </header>
            <div class="grid grid-2">
              <div class="field">
                <label for="staff-fb">{{ t('facebook') }}</label>
                <div class="control has-icon"><i class="bi bi-facebook control-icon"></i><input id="staff-fb" type="text" v-model="form.facebook" placeholder="usuario_fb" /></div>
              </div>
              <div class="field">
                <label for="staff-ig">{{ t('instagram') }}</label>
                <div class="control has-icon"><i class="bi bi-instagram control-icon"></i><input id="staff-ig" type="text" v-model="form.instagram" placeholder="@usuario_ig" /></div>
              </div>
              <div class="field">
                <label for="staff-tt">{{ t('tiktok') }}</label>
                <div class="control has-icon"><i class="bi bi-tiktok control-icon"></i><input id="staff-tt" type="text" v-model="form.tiktok" placeholder="@usuario_tt" /></div>
              </div>
              <div class="field">
                <label for="staff-otras">{{ t('otherApps') }}</label>
                <div class="control has-icon"><i class="bi bi-link-45deg control-icon"></i><input id="staff-otras" type="text" v-model="form.otrasApps" :placeholder="t('placeholderOtherApps')" /></div>
              </div>
            </div>
          </section>
          <!-- HORARIO DE TRABAJO
               Recepción: obligatorio · Entrenador: opcional · Propietario / Gerente: no aplica -->
          <section class="card" id="tutorial-step-3">
            <header class="card-head">
              <span class="card-icon"><i class="bi bi-clock-history"></i></span>
              <div class="grow">
                <h3 class="card-title">{{ t('workSchedule') }}</h3>
                <p class="card-desc">{{ L('Hora de entrada y salida del integrante.', 'Check-in and check-out time for the team member.', 'Heure d’arrivée et de départ.', 'Horário de entrada e saída.') }}</p>
              </div>
              <span v-if="scheduleMode === 'required'" class="badge required">{{ L('OBLIGATORIO', 'REQUIRED', 'OBLIGATOIRE', 'OBRIGATÓRIO') }}</span>
              <span v-else-if="scheduleMode === 'optional'" class="badge opt">{{ L('OPCIONAL', 'OPTIONAL', 'FACULTATIF', 'OPCIONAL') }}</span>
            </header>
            <p v-if="scheduleMode === 'idle' || scheduleMode === 'none'" class="note info">
              <i class="bi bi-info-circle"></i><span>{{ scheduleNote }}</span>
            </p>
            <div v-else class="stack">
              <label v-if="scheduleMode === 'optional'" class="switch-row">
                <span class="switch">
                  <input type="checkbox" v-model="form.tieneHorario" />
                  <span class="switch-track"></span>
                </span>
                <span class="switch-copy">
                  <strong>{{ L('Asignar horario de trabajo', 'Assign work schedule', 'Attribuer un horaire de travail', 'Atribuir horário de trabalho') }}</strong>
                  <small>{{ L('Actívalo solo si este entrenador tiene un horario fijo.', 'Turn it on only if this trainer has a fixed schedule.', 'Activez-le uniquement si cet entraîneur a un horaire fixe.', 'Ative apenas se este treinador tiver horário fixo.') }}</small>
                </span>
              </label>
              <div v-if="showTimes" class="grid grid-2">
                <div class="field">
                  <label for="staff-entrada">{{ t('entryTime') }} <span v-if="scheduleMode === 'required'" class="req">*</span></label>
                  <div class="control has-icon">
                    <i class="bi bi-box-arrow-in-right control-icon"></i>
                    <input id="staff-entrada" type="time" v-model="form.horaEntrada" />
                  </div>
                </div>
                <div class="field">
                  <label for="staff-salida">{{ t('exitTime') }} <span v-if="scheduleMode === 'required'" class="req">*</span></label>
                  <div class="control has-icon">
                    <i class="bi bi-box-arrow-right control-icon"></i>
                    <input id="staff-salida" type="time" v-model="form.horaSalida" />
                  </div>
                </div>
              </div>
            </div>
          </section>
          <!-- REGISTRAR -->
          <div class="reg-footer">
            <div class="req-hint"><span class="req">*</span> {{ L('Campos obligatorios', 'Required fields', 'Champs obligatoires', 'Campos obrigatórios') }}</div>
            <div class="footer-actions">
              <button type="button" class="btn btn-primary save-btn" :disabled="guardando" @click="saveRegistration">
                <i class="bi" :class="guardando ? 'bi-arrow-repeat spin' : 'bi-person-plus'"></i>
                {{ guardando ? L('Guardando...', 'Saving...', 'Enregistrement...', 'Salvando...') : t('finishButtonStaff') }}
              </button>
            </div>
          </div>
        </div>
      </div>
    </main>
    <GymPhotoCapture
      v-model:open="showPhotoOptions"
      :lang="currentLang"
      :eyebrow="currentLang === 'en' ? 'Photo' : 'Fotografía'"
      :title="currentLang === 'en' ? 'Add photo' : 'Agregar fotografía'"
      :subtitle="currentLang === 'en' ? 'Choose how you want to add the image.' : 'Selecciona cómo quieres agregar la imagen.'"
      :camera-title="currentLang === 'en' ? 'Take photo' : 'Tomar fotografía'"
      file-prefix="personal"
      :max-bytes="4 * 1024 * 1024"
      @picked="onPhotoPicked"
      @notify="(message, type) => toastRef?.notify(message, type)"
    />
  </component>
</template>

<script setup>
import FfEncabezado from '@/components/ui/FfEncabezado.vue';
import {
  ref,
  reactive,
  computed,
  watch,
  onMounted,
  onUnmounted,
  nextTick,
  defineAsyncComponent
} from 'vue';
import { vincularFechaConCurp } from '@/utils/curp';
import { errorDeRespuesta, mensajeErrorRed, textoSeguro } from '@/utils/erroresApi';
import { useRoute } from 'vue-router';
import NotificationSystem from '@/components/Modals/NotificationSystem.vue';
import PasswordRules from '@/components/ui/PasswordRules.vue';
import { useLiveValidation } from '@/composables/useLiveValidation';
import GymPhotoCapture from '@/components/GYM/Media/GymPhotoCapture.vue';
import { traducciones } from '@/components/GYM/Settings/i18n.js';

const HEADINGS = {
  GYM_ACCOUNT: defineAsyncComponent(() => import('@/components/GYM_ACCOUNT/HeadingGYM_ACCOUNT.vue')),
  GYM_ADMIN: defineAsyncComponent(() => import('@/components/GYM_ADMIN/HeadingGYM_ADMIN.vue')),
};

const route = useRoute();
const roleKey = computed(() => {
  const r = String(route?.meta?.allowedRole || sessionStorage.getItem('user_role') || 'GYM_ACCOUNT').trim();
  return HEADINGS[r] ? r : 'GYM_ACCOUNT';
});
const HeadingComponent = computed(() => HEADINGS[roleKey.value]);

/* =========================================================
   NOTIFICACIONES
========================================================= */
const toastRef = ref(null);

/* =========================================================
   IDIOMA
========================================================= */
const leerIdiomaRol = () =>
  localStorage.getItem(`${roleKey.value}-idioma`) ||
  localStorage.getItem('GYM_ACCOUNT-idioma') ||
  'es';

const currentLang = ref(leerIdiomaRol());

const t = (key) => {
  const langTable = traducciones[currentLang.value] || traducciones.es;
  return langTable?.[key] || traducciones.es?.[key] || key;
};

const L = (es, en, fr, pt) => {
  const texts = {
    es,
    en,
    fr: fr ?? en,
    pt: pt ?? en
  };
  return texts[currentLang.value] ?? es;
};

const handleLangChange = (event) => {
  const nuevo = event?.detail?.idioma || leerIdiomaRol();
  if (nuevo) currentLang.value = nuevo;
};

watch(roleKey, () => {
  currentLang.value = leerIdiomaRol();
});

/* =========================================================
   FORMULARIO
========================================================= */
const nombreTitulo = (valor) => String(valor ?? '').toLocaleLowerCase('es-MX').replace(/(^|[\s'-])([\p{L}])/gu, (_, sep, letra) => sep + letra.toLocaleUpperCase('es-MX'));
const correoNormal = (valor) => String(valor ?? '').trim().toLowerCase();
const validarCorreo = (valor) => {
  const correo = correoNormal(valor);
  if (!/^[a-z0-9.!#$%&'*+\/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/.test(correo)) return false;
  const dominio = correo.split('@')[1];
  const errores = ['gmail.con', 'gmial.com', 'gmal.com', 'gmai.com', 'gmail.co', 'gmail.comm', 'hotmail.con', 'hotmial.com', 'hotmail.co', 'outlook.con', 'outlok.com', 'yahoo.con', 'yaho.com', 'icloud.con'];
  if (errores.includes(dominio)) return false;
  const tld = dominio.split('.').at(-1);
  return tld.length >= 2 && tld.length <= 24;
};
const normalizarCampo = (clave) => { form[clave] = nombreTitulo(form[clave]); };
const normalizarCorreo = () => { form.email = correoNormal(form.email); };

const form = reactive({
  rol: '',
  email: '',
  password: '',
  confirmPassword: '',
  especialidad: '',
  sedes: [],
  curp: '',
  nombres: '',
  apellidoP: '',
  apellidoM: '',
  fechaNacimiento: '',
  celular: '',
  facebook: '',
  instagram: '',
  tiktok: '',
  otrasApps: '',
  tieneHorario: false,
  horaEntrada: '',
  horaSalida: ''
});

const celularDigitos = (valor) => String(valor ?? '').replace(/\D/g, '').slice(0, 10);
const formatoCelular = (valor) => {
  const d = celularDigitos(valor);
  return [d.slice(0, 3), d.slice(3, 6), d.slice(6, 10)].filter(Boolean).join(' ');
};
const onCelularInput = (event) => {
  const valor = String(event.target.value ?? '');
  if (valor.includes('+') || /^\s*52[\s-]/.test(valor)) {
    warn('No agregues +52. Ingresa solamente los 10 dígitos de tu celular.');
    form.celular = '';
    event.target.value = '';
    return;
  }
  form.celular = formatoCelular(valor);
  event.target.value = form.celular;
};
const onCelularPaste = (event) => {
  const texto = event.clipboardData?.getData('text') ?? '';
  if (/\+\s*52/.test(texto) || /^\s*52[\s-]/.test(texto)) {
    event.preventDefault();
    warn('El número no debe incluir +52. Pega únicamente los 10 dígitos nacionales.');
  }
};

/* =========================================================
   REGLAS POR ROL
========================================================= */
const isOwner = computed(() => form.rol === 'GYM_ADMIN');
const isManager = computed(() => form.rol === 'GYM_MANAGER');
const isTrainer = computed(() => form.rol === 'GYM_COACH');
const isReception = computed(() => form.rol === 'GYM_RECEPCIONIST');
const needsPassword = computed(() => true);
const verPass = ref(false);
const guardando = ref(false);
const passwordsMatch = computed(() => !!form.password && form.password === form.confirmPassword);
const staffName = computed(() =>
  [form.nombres, form.apellidoP, form.apellidoM].filter(Boolean).join(' ')
);

const roleOptions = computed(() => [
  {
    value: 'GYM_ADMIN',
    icon: 'bi-award',
    label: L('Propietario', 'Owner', 'Propriétaire', 'Proprietário'),
    hint: L('Todas las sedes · sin horario', 'All locations · no schedule', 'Tous les sites · sans horaire', 'Todas as unidades · sem horário')
  },
  {
    value: 'GYM_MANAGER',
    icon: 'bi-briefcase',
    label: L('Gerente', 'Manager', 'Gérant', 'Gerente'),
    hint: L('Una, varias o todas las sedes', 'One, several or all locations', 'Un, plusieurs ou tous les sites', 'Uma, várias ou todas as unidades')
  },
  {
    value: 'GYM_COACH',
    icon: 'bi-trophy',
    label: t('roleTrainer'),
    hint: L('Varias sedes · horario opcional', 'Several locations · optional schedule', 'Plusieurs sites · horaire facultatif', 'Várias unidades · horário opcional')
  },
  {
    value: 'GYM_RECEPCIONIST',
    icon: 'bi-headset',
    label: t('roleReception'),
    hint: L('Una sola sede · horario obligatorio', 'One location · required schedule', 'Un seul site · horaire obligatoire', 'Uma unidade · horário obrigatório')
  }
]);

const multiSedes = computed(() => isManager.value || isTrainer.value);

const scheduleMode = computed(() => {
  if (isReception.value) return 'required';
  if (isTrainer.value) return 'optional';
  if (form.rol) return 'none';
  return 'idle';
});

const showTimes = computed(
  () =>
    scheduleMode.value === 'required' ||
    (scheduleMode.value === 'optional' && form.tieneHorario)
);

const roleLabel = computed(() => {
  if (isOwner.value) return L('Propietario', 'Owner', 'Propriétaire', 'Proprietário');
  if (isManager.value) return L('Gerente', 'Manager', 'Gérant', 'Gerente');
  if (isTrainer.value) return t('roleTrainer');
  if (isReception.value) return t('roleReception');
  return '';
});

const scheduleNote = computed(() =>
  scheduleMode.value === 'idle'
    ? L(
        'Selecciona un rol para ver las opciones de horario.',
        'Select a role to see the schedule options.',
        'Sélectionnez un rôle pour voir les options d’horaire.',
        'Selecione uma função para ver as opções de horário.'
      )
    : L(
        'Este rol no tiene horario de trabajo.',
        'This role has no work schedule.',
        'Ce rôle n’a pas d’horaire de travail.',
        'Esta função não tem horário de trabalho.'
      )
);

const sedesHint = computed(() => {
  if (!form.rol) {
    return L(
      'Selecciona primero un rol.',
      'Select a role first.',
      'Sélectionnez d’abord un rôle.',
      'Selecione primeiro uma função.'
    );
  }
  if (isReception.value) {
    return L(
      'Recepción solo puede tener una sede.',
      'Reception can only have one location.',
      'La réception ne peut avoir qu’un seul site.',
      'A recepção só pode ter uma unidade.'
    );
  }
  if (multiSedes.value) {
    return L(
      'Puede tener una, varias o todas las sedes.',
      'Can have one, several or all locations.',
      'Peut avoir un, plusieurs ou tous les sites.',
      'Pode ter uma, várias ou todas as unidades.'
    );
  }
  return '';
});

const sedesSummary = computed(() => {
  if (isOwner.value) {
    return {
      text: L('Todas', 'All', 'Tous', 'Todas'),
      empty: false
    };
  }
  if (form.sedes.length === 0) {
    return { text: '—', empty: true };
  }
  const n = form.sedes.length;
  return {
    text: L(
      `${n} ${n === 1 ? 'sede' : 'sedes'}`,
      `${n} ${n === 1 ? 'location' : 'locations'}`,
      `${n} ${n === 1 ? 'site' : 'sites'}`,
      `${n} ${n === 1 ? 'unidade' : 'unidades'}`
    ),
    empty: false
  };
});

const scheduleSummary = computed(() => {
  if (scheduleMode.value === 'none') {
    return {
      text: L('No aplica', 'Not applicable', 'Non applicable', 'Não se aplica'),
      empty: true
    };
  }
  if (scheduleMode.value === 'optional' && !form.tieneHorario) {
    return {
      text: L('Sin horario asignado', 'No schedule assigned', 'Aucun horaire attribué', 'Sem horário atribuído'),
      empty: true
    };
  }
  if (showTimes.value && form.horaEntrada && form.horaSalida) {
    return {
      text: `${form.horaEntrada} – ${form.horaSalida}`,
      empty: false
    };
  }
  return { text: '—', empty: true };
});

/* =========================================================
   SEDES
========================================================= */
const leerSedesSesion = () => {
  try {
    const raw = JSON.parse(sessionStorage.getItem('gym_account') || '{}');
    const account = raw.usuario || raw;
    return (Array.isArray(account.sedes) ? account.sedes : []).map(s => ({
      id: Number(s.ID_Sede ?? s.id),
      nombre: String(s.Sede_Colonia ?? s.nombre ?? s.Nombre ?? `Sucursal ${s.ID_Sede ?? s.id}`)
    })).filter(s => Number.isFinite(s.id) && s.id > 0);
  } catch { return []; }
};

const listaSedes = ref(leerSedesSesion());
const sedesCargando = ref(false);
const sedesError = ref('');

const cargarSedes = async () => {
  sedesCargando.value = true;
  sedesError.value = '';
  const base = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
  const url = `${base}${base.endsWith('/api') ? '' : '/api'}/personal/sedes`;
  const token = sessionStorage.getItem('auth_token') || localStorage.getItem('auth_token') || sessionStorage.getItem('token') || localStorage.getItem('token');
  try {
    const response = await fetch(url, { headers: { Accept: 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) } });
    const type = response.headers.get('content-type') || '';
    if (!type.includes('application/json')) throw new Error('La API devolvió HTML en lugar de JSON. Revisa VITE_API_URL y /api/personal/sedes.');
    const json = await response.json();
    if (!response.ok) throw new Error(json.message || `Error HTTP ${response.status} al cargar sucursales`);
    const items = Array.isArray(json) ? json : (json.sedes ?? json.data ?? []);
    if (!Array.isArray(items)) throw new Error('Formato de sucursales no válido');
    const sedes = items.map(x => ({ id: Number(x.ID_Sede ?? x.id), nombre: String(x.Sede_Colonia ?? x.nombre ?? x.Nombre ?? `Sucursal ${x.ID_Sede ?? x.id}`) })).filter(x => Number.isFinite(x.id) && x.id > 0);
    listaSedes.value = sedes;
    if (isOwner.value) {
      form.sedes = sedes.map(x => x.id);
    } else {
      form.sedes = form.sedes.filter(id => sedes.some(x => x.id === id));
    }
  } catch (e) {
    sedesError.value = textoSeguro(e);
    if (!listaSedes.value.length) console.error('Error al cargar sucursales:', e);
  } finally { sedesCargando.value = false; }
};

const isDropdownOpen = ref(false);
const dropdownRef = ref(null);
const allSedesSelected = computed(
  () =>
    listaSedes.value.length > 0 &&
    form.sedes.length === listaSedes.value.length
);

const toggleDropdown = () => {
  if (!form.rol) return;
  isDropdownOpen.value = !isDropdownOpen.value;
};

const toggleSede = (id) => {
  if (isReception.value) {
    form.sedes = [id];
    isDropdownOpen.value = false;
    return;
  }
  const index = form.sedes.indexOf(id);
  if (index === -1) form.sedes.push(id);
  else form.sedes.splice(index, 1);
};

const toggleAllSedes = () => {
  form.sedes = allSedesSelected.value ? [] : listaSedes.value.map((sede) => sede.id);
};

const getSedesDisplayText = () => {
  if (!form.rol) {
    return L('Selecciona un rol primero', 'Select a role first', 'Sélectionnez d’abord un rôle', 'Selecione primeiro uma função');
  }
  if (form.sedes.length === 0) {
    return L(
      isReception.value ? 'Seleccionar sede' : 'Seleccionar sedes',
      isReception.value ? 'Select location' : 'Select locations',
      isReception.value ? 'Sélectionner le site' : 'Sélectionner les sites',
      isReception.value ? 'Selecionar unidade' : 'Selecionar unidades'
    );
  }
  if (allSedesSelected.value && multiSedes.value) {
    return L('Todas las sedes', 'All locations', 'Tous les sites', 'Todas as unidades');
  }
  if (form.sedes.length === 1) {
    const sede = listaSedes.value.find((item) => item.id === form.sedes[0]);
    return sede?.nombre || '1';
  }
  if (currentLang.value === 'en') return `${form.sedes.length} locations selected`;
  if (currentLang.value === 'fr') return `${form.sedes.length} sites sélectionnés`;
  if (currentLang.value === 'pt') return `${form.sedes.length} unidades selecionadas`;
  return `${form.sedes.length} sedes seleccionadas`;
};

const handleClickOutside = (event) => {
  if (dropdownRef.value && !dropdownRef.value.contains(event.target)) {
    isDropdownOpen.value = false;
  }
};

watch(
  () => form.rol,
  (rol, previous) => {
    isDropdownOpen.value = false;
    if (rol === 'GYM_ADMIN') {
      form.sedes = listaSedes.value.map((sede) => sede.id);
    } else if (previous === 'GYM_ADMIN') {
      form.sedes = [];
    } else if (rol === 'GYM_RECEPCIONIST' && form.sedes.length > 1) {
      form.sedes = [form.sedes[0]];
    }
    form.horaEntrada = '';
    form.horaSalida = '';
    form.tieneHorario = rol === 'GYM_RECEPCIONIST';
  }
);

watch(
  () => form.tieneHorario,
  (active) => {
    if (!active && isTrainer.value) {
      form.horaEntrada = '';
      form.horaSalida = '';
    }
  }
);

/* =========================================================
   FOTO / GALERÍA
========================================================= */
const avatarPreview = ref(null);
const avatarFile = ref(null);
const showPhotoOptions = ref(false);

const openPhotoOptions = () => { showPhotoOptions.value = true; };
const setAvatarFile = (file) => {
  if (!file) return;
  if (avatarPreview.value && avatarPreview.value.startsWith('blob:')) {
    URL.revokeObjectURL(avatarPreview.value);
  }
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 4 * 1024 * 1024) {
    toastRef.value?.notify('Foto JPG, PNG o WEBP de máximo 4 MiB.', 'warning');
    return;
  }
  avatarFile.value = file;
  avatarPreview.value = URL.createObjectURL(file);
};
const onPhotoPicked = (file) => {
  setAvatarFile(file);
  toastRef.value?.notify(currentLang.value === 'en' ? 'Photo added successfully.' : 'Foto agregada correctamente.', 'success');
};

/* =========================================================
   CÁMARA
========================================================= */
/* =========================================================
   VALIDACIÓN
========================================================= */
const warn = (message) => {
  toastRef.value?.notify(message, 'warning');
  return false;
};

const validarCURP = (entrada) => {
  const curp = String(entrada || '').trim().toUpperCase();
  if (!curp) return { valid: true, message: '' };
  if (curp.length !== 18) return { valid: false, message: 'La CURP debe tener exactamente 18 caracteres.' };
  const patron = /^[A-Z][AEIOUX][A-Z]{2}\d{2}(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])[HM](AS|BC|BS|CC|CL|CM|CS|CH|DF|DG|GT|GR|HG|JC|MC|MN|MS|NT|NL|OC|PL|QT|QR|SP|SL|SR|TC|TS|TL|VZ|YN|ZS|NE)[B-DF-HJ-NP-TV-Z]{3}[A-Z0-9]\d$/;
  if (!patron.test(curp)) return { valid: false, message: 'La estructura de la CURP no es válida.' };
  const yy = Number(curp.slice(4, 6));
  const mm = Number(curp.slice(6, 8));
  const dd = Number(curp.slice(8, 10));
  const year = (/[0-9]/.test(curp[16]) ? 1900 : 2000) + yy;
  const fecha = new Date(Date.UTC(year, mm - 1, dd));
  const hoy = new Date();
  if (fecha.getUTCFullYear() !== year || fecha.getUTCMonth() !== mm - 1 || fecha.getUTCDate() !== dd || fecha.getTime() > hoy.getTime()) {
    return { valid: false, message: 'La fecha de nacimiento dentro de la CURP es inválida.' };
  }
  const alfabeto = '0123456789ABCDEFGHIJKLMNÑOPQRSTUVWXYZ';
  let suma = 0;
  for (let i = 0; i < 17; i++) {
    const valor = alfabeto.indexOf(curp[i]);
    if (valor < 0) return { valid: false, message: 'La CURP contiene caracteres no permitidos.' };
    suma += valor * (18 - i);
  }
  const digito = (10 - (suma % 10)) % 10;
  if (digito !== Number(curp[17])) return { valid: false, message: 'El dígito verificador de la CURP es incorrecto.' };
  return { valid: true, message: '' };
};

const curpValidation = computed(() => validarCURP(form.curp));

// Validación por campo mientras se escribe: el error aparece bajo el campo al pausar o salir de él.
const v = useLiveValidation({
  email: () => (!form.email.trim()
    ? L('Ingresa un correo electrónico.', 'Enter an email address.', 'Entrez une adresse e-mail.', 'Digite um endereço de e-mail.')
    : validarCorreo(form.email) ? '' : L('Revisa el correo y su dominio (ej. gmail.com, hotmail.com).', 'Check the email and its domain (e.g. gmail.com).', 'Vérifiez l’e-mail et son domaine.', 'Verifique o e-mail e o domínio.')),
  especialidad: () => (isTrainer.value && !form.especialidad.trim() ? L('Ingresa la especialidad del entrenador.', 'Enter the trainer specialty.', 'Entrez la spécialité.', 'Digite a especialidade.') : ''),
  password: () => {
    if (!needsPassword.value) return '';
    if (!form.password) return L('Ingresa una contraseña.', 'Enter a password.', 'Entrez un mot de passe.', 'Digite uma senha.');
    return form.password.length < 8 ? L(`Faltan ${8 - form.password.length} caracteres (mínimo 8).`, `${8 - form.password.length} more characters needed (min. 8).`, `Encore ${8 - form.password.length} caractères (min. 8).`, `Faltam ${8 - form.password.length} caracteres (mín. 8).`) : '';
  },
  confirmPassword: () => {
    if (!needsPassword.value) return '';
    if (!form.confirmPassword) return L('Confirma la contraseña.', 'Confirm the password.', 'Confirmez le mot de passe.', 'Confirme a senha.');
    return form.confirmPassword !== form.password ? L('Las contraseñas no coinciden.', 'Passwords do not match.', 'Les mots de passe ne correspondent pas.', 'As senhas não coincidem.') : '';
  },
  nombres: () => (form.nombres.trim() ? '' : L('Escribe el nombre.', 'Enter the first name.', 'Entrez le prénom.', 'Digite o nome.')),
  apellidoP: () => (form.apellidoP.trim() ? '' : L('Escribe el apellido paterno.', 'Enter the last name.', 'Entrez le nom.', 'Digite o sobrenome.')),
  celular: () => {
    const n = celularDigitos(form.celular).length;
    return n === 10 ? '' : L(`Debe tener 10 dígitos, sin +52 (${n}/10).`, `Must have 10 digits, without +52 (${n}/10).`, `10 chiffres requis (${n}/10).`, `Deve ter 10 dígitos (${n}/10).`);
  },
  curp: () => curpValidation.value.message,
});

const validateForm = () => {
  if (!v.validateAll()) return warn(L('Revisa los campos marcados en rojo.', 'Check the fields marked in red.', 'Vérifiez les champs en rouge.', 'Verifique os campos em vermelho.'));
  if (!curpValidation.value.valid) return warn(curpValidation.value.message);
  if (!form.nombres.trim() || !form.apellidoP.trim()) {
    return warn(L('Completa los datos personales obligatorios.', 'Complete the required personal information.', 'Complétez les informations personnelles obligatoires.', 'Preencha as informações pessoais obrigatórias.'));
  }
  if (!form.celular.trim()) return warn('El celular es obligatorio.');
  if (!/^[0-9]{10}$/.test(celularDigitos(form.celular))) return warn('El celular debe tener exactamente 10 dígitos, sin +52. Ejemplo: 481 111 1231.');
  if (form.email.trim() && !validarCorreo(form.email)) return warn('Revisa el correo electrónico y su dominio (ej. gmail.com, hotmail.com, outlook.com).');
  if (!form.rol) {
    return warn(L('Selecciona un rol del sistema.', 'Select a system role.', 'Sélectionnez un rôle système.', 'Selecione uma função no sistema.'));
  }
  if (!form.email.trim()) {
    return warn(L('Ingresa un correo electrónico.', 'Enter an email address.', 'Entrez une adresse e-mail.', 'Digite um endereço de e-mail.'));
  }
  if (isTrainer.value && !form.especialidad.trim()) {
    return warn(L('Ingresa la especialidad del entrenador.', 'Enter the trainer specialty.', 'Entrez la spécialité.', 'Digite a especialidade.'));
  }
  if (needsPassword.value) {
    if (!form.password || !form.confirmPassword) {
      return warn(L('Ingresa y confirma la contraseña.', 'Enter and confirm the password.', 'Entrez et confirmez le mot de passe.', 'Digite e confirme a senha.'));
    }
    if (form.password !== form.confirmPassword) {
      return warn(L('Las contraseñas no coinciden.', 'Passwords do not match.', 'Les mots de passe ne correspondent pas.', 'As senhas não coincidem.'));
    }
  }
  if (!isOwner.value && form.sedes.length === 0) {
    return warn(
      L(
        isReception.value ? 'Selecciona la sede de recepción.' : 'Selecciona al menos una sede.',
        isReception.value ? 'Select the reception location.' : 'Select at least one location.',
        isReception.value ? 'Sélectionnez le site de la réception.' : 'Sélectionnez au moins un site.',
        isReception.value ? 'Selecione a unidade da recepção.' : 'Selecione pelo menos uma unidade.'
      )
    );
  }
  if (scheduleMode.value === 'required' && (!form.horaEntrada || !form.horaSalida)) {
    return warn(L('Ingresa la hora de entrada y salida de recepción.', 'Enter check-in and check-out time for reception.', 'Entrez l’horaire de réception.', 'Digite o horário da recepção.'));
  }
  if (showTimes.value && (form.horaEntrada || form.horaSalida) && (!form.horaEntrada || !form.horaSalida)) {
    return warn('Completa ambas horas o deja ambas vacías.');
  }
  return true;
};

/* =========================================================
   GUARDAR REGISTRO
========================================================= */
const resetForm = () => {
  v.reset();
  Object.assign(form, {
    rol: '',
    email: '',
    password: '',
    confirmPassword: '',
    especialidad: '',
    sedes: [],
    curp: '',
    nombres: '',
    apellidoP: '',
    apellidoM: '',
    fechaNacimiento: '',
    celular: '',
    facebook: '',
    instagram: '',
    tiktok: '',
    otrasApps: '',
    tieneHorario: false,
    horaEntrada: '',
    horaSalida: ''
  });
  if (avatarPreview.value && avatarPreview.value.startsWith('blob:')) {
    URL.revokeObjectURL(avatarPreview.value);
  }
  avatarPreview.value = null;
  avatarFile.value = null;
  verPass.value = false;
  isDropdownOpen.value = false;
};

const saveRegistration = async () => {
  if (guardando.value) return;
  if (!validateForm()) return;
  guardando.value = true;
  try {
    const data = {
      rol: form.rol,
      email: correoNormal(form.email),
      ...(needsPassword.value && { password: form.password }),
      sedes: [...form.sedes],
      todasLasSedes: isOwner.value || allSedesSelected.value,
      curp: form.curp.trim().toUpperCase(),
      nombres: nombreTitulo(form.nombres.trim()),
      apellidoP: nombreTitulo(form.apellidoP.trim()),
      apellidoM: nombreTitulo(form.apellidoM.trim()),
      fechaNacimiento: form.fechaNacimiento,
      celular: celularDigitos(form.celular),
      ...(isTrainer.value && {
        especialidad: form.especialidad.trim(),
        facebook: form.facebook.trim(),
        instagram: form.instagram.trim(),
        tiktok: form.tiktok.trim(),
        otrasApps: form.otrasApps.trim()
      }),
      horario: showTimes.value
        ? { entrada: form.horaEntrada, salida: form.horaSalida }
        : null,
      foto: avatarFile.value
    };
    const payload = new FormData();
    for (const [key, value] of Object.entries(data)) {
      if (key === 'foto') {
        if (value) payload.append('foto', value);
      } else if (key === 'sedes') {
        value.forEach(id => payload.append('sedes[]', String(id)));
      } else if (key === 'horario') {
        if (value) payload.append('horario', JSON.stringify(value));
      } else if (value !== null && value !== undefined) {
        payload.append(key, String(value));
      }
    }
    const base = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
    const url = `${base}${base.endsWith('/api') ? '' : '/api'}/personal`;
    const bearer = sessionStorage.getItem('auth_token') || localStorage.getItem('auth_token') || sessionStorage.getItem('token') || localStorage.getItem('token');
    const response = await fetch(url, {
      method: 'POST',
      headers: { Accept: 'application/json', ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}) },
      body: payload
    });
    const type = response.headers.get('content-type') || '';
    if (!type.includes('application/json')) {
      throw new Error(response.status >= 500
        ? `Error interno del servidor (HTTP ${response.status}). Intenta de nuevo en unos minutos.`
        : `El servidor devolvió una respuesta inesperada (HTTP ${response.status}). Revisa VITE_API_URL y /api/personal.`);
    }
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      // Muestra el error real de cada campo (formato o duplicado de correo/CURP, etc.).
      throw new Error(errorDeRespuesta(result, response.status).mensaje);
    }
    toastRef.value?.notify(
      L(
        'Personal registrado correctamente.',
        'Staff member registered successfully.',
        'Personnel enregistré avec succès.',
        'Funcionário registrado com sucesso.'
      ),
      'success'
    );
    resetForm();
  } catch (error) {
    console.error('Error al registrar personal:', error);
    toastRef.value?.notify(mensajeErrorRed(error, 'Error al registrar personal.'), 'error');
  } finally {
    guardando.value = false;
  }
};

/* =========================================================
   CICLO DE VIDA
========================================================= */
onMounted(() => {
  cargarSedes();
  window.addEventListener('idioma-changed', handleLangChange);
  document.addEventListener('click', handleClickOutside);
});

onUnmounted(() => {
  window.removeEventListener('idioma-changed', handleLangChange);
  document.removeEventListener('click', handleClickOutside);
  if (avatarPreview.value && avatarPreview.value.startsWith('blob:')) {
    URL.revokeObjectURL(avatarPreview.value);
  }
});

// Fecha de nacimiento derivada de la CURP (misma regla que el Registro Público)
const fechaDesdeCurpBloqueada = vincularFechaConCurp(() => form.curp, () => form.fechaNacimiento, (v) => { form.fechaNacimiento = v; });
</script>

<style scoped src="./register-base.css"></style>

<style scoped>

.reg-page {
  --accent: var(--color-highlight, #d4d4d4);
  --card: var(--bg-cards, #14161c);
  --text: var(--color-texto-general, #e5e7eb);
  --title: var(--color-titulos, #ffffff);
  --button: var(--color-botones, #d4d4d4);
  --button-text: var(--color-texto-botones, #0a0a0a);
  --muted: color-mix(in srgb, var(--text) 66%, transparent);
  --muted-2: color-mix(in srgb, var(--text) 44%, transparent);
  --line: color-mix(in srgb, var(--text) 11%, transparent);
  --line-strong: color-mix(in srgb, var(--text) 20%, transparent);
  --input-bg: color-mix(in srgb, var(--card) 84%, black);
  --radius: var(--app-border-radius, 16px);
  --ok: var(--ui-success);
  --ok-text: color-mix(in srgb, var(--ui-success) 70%, #fff);
  --bad: var(--ui-danger);
  --warn: var(--ui-warning);
  --warn-text: color-mix(in srgb, var(--ui-warning) 80%, #fff);
}
.reg-page {
  width: 100%;
  padding: 34px clamp(14px, 3vw, 40px) 60px;
  color: var(--text);
  font-family: var(--ff-font-body);
  -webkit-font-smoothing: antialiased;
}
.summary-value { min-width: 0; display: flex; align-items: center; flex-wrap: wrap; gap: 8px; overflow: hidden; color: var(--title); font-size: 0.92rem; font-weight: 600; line-height: 1.25; text-overflow: ellipsis; overflow-wrap: anywhere; }
.credentials-card { z-index: 2; }
.stack { display: flex; flex-direction: column; gap: 20px; }
input:where(:not([type='radio']):not([type='file']):not([type='checkbox'])) {
  width: 100%; height: 48px; min-width: 0; padding: 0 14px; outline: none;
  color: var(--color-texto-input, var(--text)); color-scheme: dark; font-family: var(--ff-font-body); font-size: 0.9rem;
  border: 1.5px solid var(--line-strong); border-radius: 12px; background: var(--input-bg);
  transition: border-color 0.18s ease, box-shadow 0.18s ease;
}
input:not([type='radio']):not([type='checkbox']):hover { border-color: color-mix(in srgb, var(--text) 32%, transparent); }
input:not([type='radio']):not([type='checkbox']):focus { border-color: var(--accent); box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 18%, transparent); }
input.uppercase { text-transform: uppercase; letter-spacing: 0.5px; }
.control-icon { position: absolute; left: 14px; z-index: 2; color: var(--muted-2); font-size: 0.95rem; pointer-events: none; transition: color 0.18s ease; }
.control:focus-within .control-icon { color: var(--accent); }
.control.has-action input { padding-right: 46px; }
.control-action { position: absolute; z-index: 2; right: 6px; width: 36px; height: 36px; display: grid; place-items: center; padding: 0; cursor: pointer; color: var(--muted); font-size: 1rem; border: 0; border-radius: 9px; background: transparent; transition: color 0.16s ease, background 0.16s ease; }
.control-action:hover { color: var(--text); background: color-mix(in srgb, var(--text) 8%, transparent); }
/* Repetida aquí para conservar la prioridad original sobre las reglas anteriores */
.control.ok .control-icon { color: var(--ok); }

.control.ok input:not(:focus) { border-color: color-mix(in srgb, var(--ok) 45%, var(--line-strong)); }
.control.bad .control-icon { color: var(--bad); }
.control.bad input:not(:focus) { border-color: color-mix(in srgb, var(--bad) 55%, var(--line-strong)); }
.badge.opt { color: var(--muted); background: color-mix(in srgb, var(--text) 9%, transparent); }
/* Repetida aquí para conservar la prioridad original sobre las reglas anteriores */
.badge.required { color: var(--warn-text); background: color-mix(in srgb, var(--ui-warning) 12%, transparent); }

.card-head > .badge { flex-shrink: 0; }
.field-hint { display: flex; align-items: flex-start; gap: 7px; margin: 0; color: var(--muted-2); font-size: 0.74rem; line-height: 1.45; }
.field-hint i { flex-shrink: 0; margin-top: 1px; }
/* Repetida aquí para conservar la prioridad original sobre las reglas anteriores */
.note i { flex-shrink: 0; margin-top: 2px; }

.note.info { padding: 12px 14px; color: var(--muted); border: 1px solid color-mix(in srgb, var(--accent) 24%, transparent); border-radius: 10px; background: color-mix(in srgb, var(--accent) 6%, transparent); }
.note.ok { color: var(--ok-text); }
.note.bad { color: color-mix(in srgb, var(--ui-danger) 65%, #fff); }
/* =========================================================
   ROL (tarjetas seleccionables)
========================================================= */
.role-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.role-tile { position: relative; min-width: 0; min-height: 76px; display: flex; align-items: center; gap: 14px; padding: 13px 16px; cursor: pointer; text-align: left; color: var(--text); font-family: inherit; border: 1.5px solid var(--line-strong); border-radius: 14px; background: var(--input-bg); transition: border-color 0.18s ease, background 0.18s ease, box-shadow 0.18s ease, transform 0.18s ease; }
.role-tile:hover { border-color: color-mix(in srgb, var(--accent) 55%, var(--line-strong)); transform: translateY(-1px); }
.role-tile:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.role-tile.active { border-color: var(--accent); background: color-mix(in srgb, var(--accent) 10%, var(--input-bg)); box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 16%, transparent); }
.role-icon { width: 44px; height: 44px; flex-shrink: 0; display: grid; place-items: center; color: var(--muted); font-size: 1.25rem; border-radius: 12px; background: color-mix(in srgb, var(--text) 7%, transparent); transition: transform 0.18s ease, opacity 0.18s ease, background-color 0.18s ease, border-color 0.18s ease, color 0.18s ease, box-shadow 0.18s ease; }
.role-tile.active .role-icon { color: var(--accent); background: color-mix(in srgb, var(--accent) 16%, transparent); }
.role-text { min-width: 0; flex: 1; display: grid; gap: 3px; }
.role-text strong { color: var(--title); font-size: 0.92rem; font-weight: 700; line-height: 1.2; }
.role-text small { color: var(--muted); font-size: 0.72rem; line-height: 1.35; }
.role-check { position: absolute; top: 9px; right: 9px; width: 18px; height: 18px; display: grid; place-items: center; color: var(--card); font-size: 0.7rem; border-radius: 50%; background: var(--accent); opacity: 0; transform: scale(0.6); transition: opacity 0.18s ease, transform 0.18s ease; }
.role-tile.active .role-check { opacity: 1; transform: scale(1); }
/* =========================================================
   SEDES
========================================================= */
.sedes-static { display: flex; align-items: center; gap: 14px; padding: 14px 16px; border: 1.5px dashed color-mix(in srgb, var(--ok) 40%, var(--line-strong)); border-radius: 14px; background: color-mix(in srgb, var(--ok) 6%, var(--input-bg)); }
.sedes-static-icon { width: 40px; height: 40px; flex-shrink: 0; display: grid; place-items: center; color: var(--ok); font-size: 1.15rem; border-radius: 11px; background: color-mix(in srgb, var(--ui-success) 13%, transparent); }
.sedes-static-text { min-width: 0; flex: 1; display: grid; gap: 2px; }
.sedes-static-text strong { color: var(--title); font-size: 0.9rem; font-weight: 700; }
.sedes-static-text small { color: var(--muted); font-size: 0.76rem; }
.sedes-static-lock { color: var(--muted-2); font-size: 1rem; }
.ff-trigger:hover:not(:disabled) { border-color: color-mix(in srgb, var(--accent) 55%, transparent); }
.ff-trigger:disabled { cursor: not-allowed; opacity: 0.6; }
/* Repetida aquí para conservar la prioridad original sobre las reglas anteriores */
.ff-select.open .ff-trigger, .ff-trigger:focus-visible { outline: none; border-color: var(--accent); box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 20%, transparent); }

.ff-trigger-value { flex: 1; min-width: 0; display: flex; align-items: center; gap: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ff-trigger-value.placeholder { color: var(--muted-2); }
/* Repetida aquí para conservar la prioridad original sobre las reglas anteriores */
.ff-trigger-value strong { min-width: 0; overflow: hidden; color: var(--title); font-weight: 600; text-overflow: ellipsis; white-space: nowrap; }

.ff-menu li { display: flex; align-items: center; gap: 12px; padding: 12px; cursor: pointer; color: var(--text); font-size: 0.88rem; font-weight: 500; border-radius: 10px; transition: background 0.14s ease; }
.ff-menu li.select-all { margin-bottom: 4px; font-weight: 700; border-bottom: 1px solid var(--line); border-radius: 10px 10px 4px 4px; }
/* Repetida aquí para conservar la prioridad original sobre las reglas anteriores */
.ff-menu li.ff-empty { justify-content: center; gap: 8px; padding: 18px 12px; color: var(--muted); font-size: 0.8rem; cursor: default; }

.opt-box { width: 22px; height: 22px; flex-shrink: 0; display: grid; place-items: center; color: var(--button-text); font-size: 0.85rem; border: 2px solid var(--line-strong); border-radius: 7px; transition: transform 0.16s ease, opacity 0.16s ease, background-color 0.16s ease, border-color 0.16s ease, color 0.16s ease, box-shadow 0.16s ease; }
.opt-box.radio { border-radius: 50%; }
.ff-menu li.selected .opt-box { border-color: var(--accent); background: var(--accent); }
.ff-menu li.selected .opt-box.radio { background: transparent; }
.radio-dot { width: 10px; height: 10px; border-radius: 50%; background: var(--accent); }
/* =========================================================
   INTERRUPTOR (horario opcional)
========================================================= */
.switch-row { display: flex; align-items: center; gap: 16px; padding: 14px 16px; cursor: pointer; border: 1.5px solid var(--line-strong); border-radius: 14px; background: var(--input-bg); transition: border-color 0.18s ease, background 0.18s ease; }
.switch-row:hover { border-color: color-mix(in srgb, var(--accent) 55%, transparent); }
.switch-row:has(input:checked) { border-color: var(--accent); background: color-mix(in srgb, var(--accent) 8%, var(--input-bg)); }
.switch { position: relative; flex-shrink: 0; }
.switch input { position: absolute; width: 1px; height: 1px; margin: 0; opacity: 0; }
.switch-track { position: relative; display: block; width: 48px; height: 28px; border: 1px solid var(--line-strong); border-radius: 999px; background: color-mix(in srgb, var(--text) 14%, transparent); transition: background 0.2s ease, border-color 0.2s ease; }
.switch-track::before { content: ''; position: absolute; top: 3px; left: 3px; width: 20px; height: 20px; border-radius: 50%; background: #fff; box-shadow: 0 2px 6px rgba(0, 0, 0, 0.4); transition: transform 0.2s ease; }
.switch input:checked + .switch-track { border-color: transparent; background: var(--accent); }
.switch input:checked + .switch-track::before { transform: translateX(20px); }
.switch input:focus-visible + .switch-track { outline: 2px solid var(--accent); outline-offset: 2px; }
.switch-copy { min-width: 0; display: grid; gap: 3px; }
.switch-copy strong { color: var(--title); font-size: 0.9rem; font-weight: 700; }
.switch-copy small { color: var(--muted); font-size: 0.76rem; line-height: 1.4; }
.btn:focus-visible, .control-action:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
@media (max-width: 650px) {
  .reg-page { padding: 14px 12px calc(34px + env(safe-area-inset-bottom, 0px)); }
  .card { padding: 20px 16px 22px; }
  .card-head { flex-wrap: wrap; }
  .card-head .grow { flex-basis: calc(100% - 70px); }
  .card-head > .badge { margin-left: 58px; }
  .grid-3, .grid-2, .role-grid { grid-template-columns: minmax(0, 1fr); }
  input:where(:not([type='radio']):not([type='file']):not([type='checkbox'])) { font-size: 1rem; }
  .reg-footer { flex-direction: column-reverse; align-items: stretch; }
  .footer-actions { flex-direction: column-reverse; align-items: stretch; }
  .save-btn { min-width: 0; width: 100%; }
  .switch-row { align-items: flex-start; }
}
@media (max-width: 420px) {
  .main-title { font-size: 1.6rem; }
}
.curp-lookup{display:inline-flex;margin-top:7px;font-size:0.75rem;color:var(--color-highlight,#d4d4d4);text-decoration:underline;text-underline-offset:3px}

/* Formularios más claros: cada bloque empieza por su título y sus campos, sin adornos. */
.card.card { box-shadow: none; }
.card-head.card-head { margin-bottom: 16px; padding-bottom: 0; border-bottom: 0; }
.card-head .card-icon, .block-head .card-icon { display: none; }
.card-head .card-title { font-size: 1.25rem; letter-spacing: 0; text-transform: none; }
.card-head .card-desc { font-size: .88rem; }
@media (max-width: 640px) {
  /* Nombre a lo ancho; los dos apellidos comparten línea */
  .grid-3.grid-3 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .grid-3.grid-3 > * { grid-column: 1 / -1; }
  .grid-3.grid-3 > :nth-child(2), .grid-3.grid-3 > :nth-child(3) { grid-column: auto; }
}
@media (max-width: 640px) {
  .role-grid.role-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
  .role-grid .role-tile.role-tile { flex-direction: column; align-items: flex-start; gap: 8px; min-width: 0; padding: 14px; }
}
</style>