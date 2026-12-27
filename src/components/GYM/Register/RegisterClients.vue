<template>
  <component :is="HeadingComponent">
    <NotificationSystem ref="toastRef" />
    <!-- =====================================================
         MODAL: QR DE ACCESO (tras registrar)
    ====================================================== -->
    <Teleport to="body"><div v-if="qrModal" class="overlay ff-layer" @click.self="cerrarQR">
      <section class="dialog qr-dialog" role="dialog" aria-modal="true" :aria-label="tx('Código QR del socio', 'Member QR code')">
        <button type="button" class="dialog-close" @click="cerrarQR" aria-label="Cerrar"><i class="bi bi-x-lg"></i></button>
        <span class="dialog-icon" :class="qrPagoConfirmado ? 'ok' : 'warn'">
          <i class="bi" :class="qrPagoConfirmado ? 'bi-check-circle-fill' : 'bi-hourglass-split'"></i>
        </span>
        <h2>{{ txt('Inscripción registrada', 'Enrollment registered') }}</h2>
        <p class="dialog-sub">{{ txt('Cliente', 'Client') }} #{{ qrModal.ID_Cliente }} · {{ txt('Inscripción', 'Enrollment') }} #{{ qrModal.ID_Inscripto }}</p>
        <p v-if="qrFolio" class="dialog-folio">{{ txt('Folio', 'Reference') }}: <strong>{{ qrFolio }}</strong></p>
        <p class="dialog-status" :class="{ ok: qrPagoConfirmado }">
          {{ qrPagoConfirmado
            ? txt('Pago confirmado · Membresía activa.', 'Payment confirmed · Membership active.')
            : txt('Pendiente de pago · El QR no habilita el acceso hasta activar la membresía.', 'Payment pending · The QR will not grant access until the membership is active.') }}
        </p>
        <p v-if="qrCargando" class="dialog-muted">{{ txt('Cargando código QR...', 'Loading QR code...') }}</p>
        <p v-else-if="qrError" class="dialog-error">{{ qrError }}</p>
        <img v-else-if="qrUrl" :src="qrUrl" :alt="txt('Código QR de inscripción', 'Enrollment QR code')" class="qr-image" />
        <!-- Enrolamiento biométrico en el mismo flujo del alta: rostro con la cámara y huella con el lector.
             Nunca bloquea: si no hay cámara o lector, queda "Pendiente" y se hace después desde la ficha. -->
        <BiometriaSocioPanel class="qr-bio" :id-inscripto="Number(qrModal.ID_Inscripto)" :nombre="qrModal.nombre || ''" :abrir-rostro="qrModal.abrirRostro === true" />
        <div class="dialog-actions">
          <button type="button" class="btn btn-primary" @click="descargarQR" :disabled="!qrModal || qrCargando">
            <i class="bi bi-download"></i> {{ txt('Descargar PNG', 'Download PNG') }}
          </button>
          <button v-if="qrPagoConfirmado && ultimoPago" type="button" class="btn btn-soft" @click="verReciboDesdeQR">
            <i class="bi bi-receipt"></i> {{ txt('Ver recibo', 'View receipt') }}
          </button>
          <button type="button" class="btn btn-ghost" @click="cerrarQR">{{ txt('Cerrar', 'Close') }}</button>
        </div>
      </section>
    </div></Teleport>
    <!-- =====================================================
         MODAL: COBRO CON STRIPE (QR de pago)
    ====================================================== -->
    <Teleport to="body"><div v-if="stripeQR" class="overlay ff-layer" @click.self="ocultarStripe">
      <section class="dialog stripe-dialog" role="dialog" aria-modal="true" :aria-label="tx('Cobro con tarjeta', 'Card payment')">
        <button type="button" class="dialog-close" @click="ocultarStripe" aria-label="Cerrar"><i class="bi bi-x-lg"></i></button>
        <span class="dialog-icon stripe"><i class="bi bi-credit-card-2-front-fill"></i></span>
        <h2>{{ txt('Cobro con tarjeta', 'Card payment') }}</h2>
        <p class="dialog-sub">{{ stripeQR.cliente }} · {{ stripeQR.plan }}</p>
        <div class="stripe-qr-frame"><img :src="stripeQR.qr_data_url" :alt="txt('QR de pago Stripe', 'Stripe payment QR')" /></div>
        <p class="scan-hint"><i class="bi bi-qr-code-scan"></i> {{ txt('Pídele al cliente que escanee el código', 'Ask the client to scan the code') }}</p>
        <div class="stripe-amount">
          <span>{{ txt('MONTO A COBRAR', 'AMOUNT DUE') }}</span>
          <strong>${{ formatoMoneda(stripeQR.monto) }} <small>MXN</small></strong>
        </div>
        <span class="state-pill" :class="{ paid: String(stripeEstado).startsWith('Pagado') }">
          <i></i>{{ txt('Estado del pago:', 'Payment status:') }} {{ stripeEstado }}
        </span>
        <div class="dialog-actions">
          <button type="button" class="btn btn-primary" @click="consultarEstadoStripe(false)">
            <i class="bi bi-arrow-repeat"></i> {{ txt('Comprobar pago', 'Check payment') }}
          </button>
          <a class="btn btn-soft" :href="stripeQR.checkout_url" target="_blank" rel="noopener noreferrer">
            <i class="bi bi-box-arrow-up-right"></i> {{ txt('Abrir enlace de pago', 'Open payment link') }}
          </a>
        </div>
        <button type="button" class="link-btn" @click="ocultarStripe">{{ txt('Ocultar QR (no cancela el pago)', 'Hide QR (does not cancel payment)') }}</button>
      </section>
    </div></Teleport>
    <main class="reg-page">
      <FfEncabezado
        class="reg-enc"
        icono="usuarios"
        volver
        :ruta="txt('Todos los clientes', 'All clients')"
        :titulo="txt('Registrar', 'Register')"
        :acento="txt('cliente', 'client')"
        :detalle="txt('Captura sus datos, elige su membresía y listo.', 'Enter their details, choose a membership and you are done.')"
        @volver="$router.push(`/${roleKey}/view-clients`)"
      />
      <div class="reg-layout">
        <!-- =====================================================
             PERFIL
        ====================================================== -->
        <aside class="profile-card" id="tutorial-step-0">
          <div class="avatar-wrap">
            <div class="avatar-ring">
              <div class="avatar-circle" role="button" tabindex="0"
                @click="openPhotoOptions" @keydown.enter="openPhotoOptions" @keydown.space.prevent="openPhotoOptions">
                <img v-if="avatarPreview" :src="avatarPreview" :alt="t('altPreview')" class="avatar-img" />
                <i v-else class="bi bi-person-fill avatar-default"></i>
                <div class="avatar-overlay">
                  <i class="bi bi-camera-fill"></i>
                  <span>{{ txt('Cambiar foto', 'Change photo') }}</span>
                </div>
              </div>
            </div>
            <button type="button" class="avatar-action" @click="openPhotoOptions" :title="t('titleAvatar')">
              <i class="bi bi-camera-fill"></i>
            </button>
          </div>
          <p class="profile-hint">{{ txt('Toma una foto o selecciona una desde tu dispositivo.', 'Take a photo or select one from your device.') }}</p>
          <div class="bio-opciones">
            <label class="bio-opcion">
              <input v-model="escanearRostroAlTerminar" type="checkbox" :disabled="!hayCamara" />
              <span>
                <strong>{{ txt('Escanear rostro al terminar', 'Scan face when done') }}</strong>
                <small>{{ hayCamara
                  ? txt('Con el consentimiento del socio, para entrar con el escáner facial.', 'With the member’s consent, for face check-in.')
                  : txt('Este equipo no tiene cámara disponible; podrás hacerlo después desde su ficha.', 'No camera on this device; you can do it later from their file.') }}</small>
              </span>
            </label>
            <p class="bio-opcion-nota"><i class="bi bi-fingerprint"></i> {{ txt('La huella se vincula con el lector al terminar o queda “Pendiente de huella”, sin detener el alta.', 'The fingerprint is linked with the reader when done, or left “Fingerprint pending” without blocking the sign-up.') }}</p>
          </div>
          <ul class="profile-summary">
            <li class="summary-row">
              <span class="summary-ico"><i class="bi bi-person"></i></span>
              <span class="summary-body">
                <span class="summary-label">{{ txt('Cliente', 'Client') }}</span>
                <strong class="summary-value" :class="{ empty: !clientName }">{{ clientName || txt('Nuevo cliente', 'New client') }}</strong>
              </span>
            </li>
            <li class="summary-row">
              <span class="summary-ico"><i class="bi bi-tag"></i></span>
              <span class="summary-body">
                <span class="summary-label">{{ txt('Membresía', 'Membership') }}</span>
                <strong class="summary-value">
                  <span class="plan-chip">{{ periodoLabel }}</span>
                  <span v-if="tarifaSeleccionada" class="summary-price">{{ formatoPrecio(tarifaSeleccionada.Precio) }}</span>
                </strong>
              </span>
            </li>
            <li class="summary-row">
              <span class="summary-ico"><i class="bi bi-calendar-event"></i></span>
              <span class="summary-body">
                <span class="summary-label">{{ t('enrollmentDate') }}</span>
                <strong class="summary-value" :class="{ empty: !form.fechaInscripcion }">{{ fechaVista(form.fechaInscripcion) }}</strong>
              </span>
            </li>
            <li class="summary-row">
              <span class="summary-ico ok"><i class="bi bi-calendar-check"></i></span>
              <span class="summary-body">
                <span class="summary-label">{{ t('dueDate') }}</span>
                <strong class="summary-value" :class="{ empty: !form.fechaCorte }">{{ fechaVista(form.fechaCorte) }}</strong>
              </span>
            </li>
          </ul>
        </aside>
        <!-- =====================================================
             FORMULARIOS
        ====================================================== -->
        <div class="forms-col">
          <!-- DATOS PERSONALES -->
          <section class="card" id="tutorial-step-1">
            <header class="card-head">
              <span class="card-icon"><i class="bi bi-person-vcard"></i></span>
              <div>
                <h3 class="card-title">{{ t('personalData') }}</h3>
                <p class="card-desc">{{ txt('Información básica del cliente', 'Basic client information') }}</p>
              </div>
            </header>
            <div class="grid grid-3">
              <div class="field">
                <label>{{ t('names') }} <span class="req">*</span></label>
                <input type="text" v-model="form.nombres" v-bind="v.bind('nombres')" @input="normalizarCampo('nombres')" :placeholder="t('placeholderName')" autocomplete="given-name" />
                <small v-if="v.error('nombres')" class="lv-msg">{{ v.error('nombres') }}</small>
              </div>
              <div class="field">
                <label>{{ t('lastNameP') }} <span class="req">*</span></label>
                <input type="text" v-model="form.apellidoP" v-bind="v.bind('apellidoP')" @input="normalizarCampo('apellidoP')" :placeholder="t('placeholderLastNameP')" autocomplete="family-name" />
                <small v-if="v.error('apellidoP')" class="lv-msg">{{ v.error('apellidoP') }}</small>
              </div>
              <div class="field">
                <label>{{ t('lastNameM') }} <span class="req">*</span></label>
                <input type="text" v-model="form.apellidoM" @input="normalizarCampo('apellidoM')" :placeholder="t('placeholderLastNameM')" />
              </div>
              <div class="field">
                <label for="cliente-curp">{{ txt('CURP', 'CURP') }} <span class="req">*</span></label>
                <div class="control has-icon" :class="{ ok: form.curp && curpValidation.valid, bad: !!v.error('curp') }">
                  <i class="bi control-icon" :class="curpValidation.valid && form.curp ? 'bi-patch-check' : 'bi-person-vcard'"></i>
                  <input id="cliente-curp" type="text" v-model="form.curp" @input="form.curp = String($event.target.value || '').toUpperCase()" placeholder="ABCD010101HDFXXX00" maxlength="18" autocomplete="off" autocapitalize="characters" style="text-transform:uppercase" required v-bind="v.bind('curp')" />
                </div>
                <small v-if="v.error('curp')" class="curp-feedback">{{ v.error('curp') }}</small>
                <small v-if="erroresServidor.curp" class="curp-feedback" role="alert">{{ erroresServidor.curp }}</small>
                <small v-if="form.curp && curpValidation.valid && !erroresServidor.curp" class="curp-feedback curp-valid">{{ txt('CURP con formato y dígito verificador válidos.', 'CURP format and check digit are valid.') }}</small>
                <a class="curp-lookup" href="https://www.gob.mx/curp/" target="_blank" rel="noopener noreferrer"><i class="bi bi-box-arrow-up-right"></i> {{ txt('¿No sabes tu CURP? Búscala aquí', 'Don’t know your CURP? Look it up here') }}</a>
              </div>
              <div class="field">
                <label>{{ t('birthDate') }} <span class="req">*</span></label>
                <input type="date" v-model="form.fechaNacimiento" :readonly="fechaDesdeCurpBloqueada" :aria-readonly="fechaDesdeCurpBloqueada" :title="fechaDesdeCurpBloqueada ? 'Calculada automáticamente desde la CURP' : ''" />
                <small v-if="fechaDesdeCurpBloqueada" style="display:block;margin-top:4px;font-size:0.6875rem;opacity:.75">{{ $tx('Calculada automáticamente desde la CURP', 'Automatically calculated from the CURP') }}</small>
              </div>
              <div class="field">
                <label>{{ t('cellphone') }}</label>
                <div class="control has-icon">
                  <i class="bi bi-telephone control-icon"></i>
                  <input type="tel" :value="form.celular" @input="actualizarCelular" @paste="pegarCelular" @keydown="bloquearPrefijoCelular"
                    v-bind="v.bind('celular')" placeholder="481 111 1231" inputmode="tel" autocomplete="tel-national" maxlength="12" aria-describedby="cliente-cel-hint" />
                </div>
                <small v-if="v.error('celular')" class="lv-msg">{{ v.error('celular') }}</small>
                <small v-else id="cliente-cel-hint" class="lv-hint">{{ txt('10 dígitos, sin +52.', '10 digits, without +52.') }}</small>
                <small v-if="erroresServidor.celular" class="curp-feedback" role="alert">{{ erroresServidor.celular }}</small>
              </div>
              <div class="field">
                <label>{{ t('email') }} <span class="req">*</span></label>
                <div class="control has-icon">
                  <i class="bi bi-envelope control-icon"></i>
                  <input type="email" inputmode="email" autocapitalize="off" spellcheck="false" v-model="form.email" v-bind="v.bind('email')" @blur="normalizarCorreo" placeholder="ejemplo@gmail.com" autocomplete="email" />
                </div>
                <small v-if="v.error('email')" class="lv-msg">{{ v.error('email') }}</small>
                <small v-if="erroresServidor.email" class="curp-feedback" role="alert">{{ erroresServidor.email }}</small>
              </div>
            </div>
          </section>
          <!-- REGISTRO FÍSICO -->
          <section class="card" id="tutorial-step-2">
            <header class="card-head">
              <span class="card-icon"><i class="bi bi-activity"></i></span>
              <div>
                <h3 class="card-title">{{ t('physicalRecord') }}</h3>
                <p class="card-desc">{{ txt('Medidas físicas iniciales', 'Initial physical measurements') }}</p>
              </div>
            </header>
            <div class="grid grid-2">
              <div class="field">
                <label>{{ t('weight') }}</label>
                <div class="control has-icon has-suffix">
                  <i class="bi bi-speedometer2 control-icon"></i>
                  <input type="text" inputmode="decimal" maxlength="5" v-model="form.peso" @input="form.peso = limitarMedidaRegistro($event.target.value, true)" placeholder="70" />
                  <span class="control-suffix">kg</span>
                </div>
              </div>
              <div class="field">
                <label>{{ t('height') }}</label>
                <div class="control has-icon has-suffix">
                  <i class="bi bi-rulers control-icon"></i>
                  <input type="text" inputmode="numeric" maxlength="3" v-model="form.altura" @input="form.altura = limitarMedidaRegistro($event.target.value)" placeholder="175" />
                  <span class="control-suffix">cm</span>
                </div>
              </div>
            </div>
          </section>
          <!-- =====================================================
               MEMBRESÍA + PAGO INICIAL
          ====================================================== -->
          <section class="card membership-card" id="tutorial-step-3">
            <header class="card-head">
              <span class="card-icon"><i class="bi bi-award"></i></span>
              <div class="grow">
                <h3 class="card-title">{{ t('membershipData') }}</h3>
                <p class="card-desc">{{ txt('Selecciona el periodo, las fechas y el pago inicial del cliente.', 'Select the membership period, dates and initial payment.') }}</p>
              </div>
              <div class="head-actions">
                <button type="button" class="icon-btn" :title="t('titleCut')" :aria-label="t('titleCut')" @click="activeModal = 'corte'"><i class="bi bi-calendar3"></i></button>
                <button type="button" class="icon-btn" :title="t('titleHelp')" @click="activeModal = 'help'"><i class="bi bi-question-circle"></i></button>
              </div>
            </header>
            <!-- PERIODO -->
            <div class="field">
              <label>{{ txt('Periodo de membresía', 'Membership period') }}</label>
              <div class="segmented" role="radiogroup" :style="{ '--i': periodoIndex, '--n': periodos.length }">
                <span class="segmented-thumb"></span>
                <button v-for="p in periodos" :key="p.key" type="button" role="radio" class="segment"
                  :class="{ active: form.tipoMembresia === p.key }" :aria-checked="form.tipoMembresia === p.key"
                  @click="form.tipoMembresia = p.key">
                  <i class="bi" :class="p.icon"></i><span>{{ p.label }}</span>
                </button>
              </div>
            </div>
            <!-- TARIFA -->
            <div class="field">
              <label id="tarifa-label">{{ txt('Tarifa de inscripción', 'Enrollment rate') }} <span class="req">*</span></label>
              <div class="ff-select" :class="{ open: openSelect === 'tarifa' }">
                <button type="button" class="ff-trigger" aria-haspopup="listbox" aria-labelledby="tarifa-label"
                  :aria-expanded="openSelect === 'tarifa'" @click="toggleSelect('tarifa')" @keydown.esc="openSelect = ''">
                  <span class="ff-trigger-icon"><i class="bi bi-credit-card-2-front"></i></span>
                  <span class="ff-trigger-value" :class="{ placeholder: !tarifaSeleccionada }">
                    <template v-if="tarifaSeleccionada">
                      <strong>{{ tarifaSeleccionada.Nombre_Paquete }}</strong>
                      <em>{{ formatoPrecio(tarifaSeleccionada.Precio) }}</em>
                    </template>
                    <template v-else>{{ txt('Selecciona una tarifa', 'Select a rate') }}</template>
                  </span>
                  <i class="bi bi-chevron-down ff-chevron"></i>
                </button>
                <transition name="dd">
                  <ul v-if="openSelect === 'tarifa'" class="ff-menu" role="listbox" aria-labelledby="tarifa-label">
                    <li v-if="!tarifasFiltradas.length" class="ff-empty">
                      <i class="bi bi-inbox"></i>
                      {{ txt('No hay tarifas disponibles para este periodo.', 'No rates available for this period.') }}
                    </li>
                    <li v-for="p in tarifasFiltradas" :key="p.ID_Precio" role="option"
                      :aria-selected="String(p.ID_Precio) === String(idPrecio)"
                      :class="{ selected: String(p.ID_Precio) === String(idPrecio) }" @click="elegirTarifa(p)">
                      <span class="opt-name">{{ p.Nombre_Paquete }}</span>
                      <span class="opt-price">{{ formatoPrecio(p.Precio) }}</span>
                      <i v-if="String(p.ID_Precio) === String(idPrecio)" class="bi bi-check-lg opt-check"></i>
                    </li>
                  </ul>
                </transition>
              </div>
            </div>
            <!-- FECHAS -->
            <div class="grid grid-2">
              <div class="field">
                <label>{{ t('enrollmentDate') }}</label>
                <div class="control has-icon">
                  <i class="bi bi-calendar-event control-icon"></i>
                  <input type="date" v-model="form.fechaInscripcion" :max="fechaLocal()" />
                </div>
              </div>
              <div class="field">
                <label>{{ t('dueDate') }} <span class="badge auto">{{ txt('AUTOMÁTICA', 'AUTOMATIC') }}</span></label>
                <div class="control has-icon locked ok">
                  <i class="bi bi-calendar-check control-icon"></i>
                  <input type="date" v-model="form.fechaCorte" readonly />
                </div>
              </div>
            </div>
            <!-- DÍA DE CORTE FIJO -->
            <div v-if="diasCorteDisponibles.length > 1" class="field">
              <label id="corte-label">{{ txt('Día de corte fijo', 'Fixed billing day') }}</label>
              <div class="ff-select" :class="{ open: openSelect === 'corte' }">
                <button type="button" class="ff-trigger" aria-haspopup="listbox" aria-labelledby="corte-label"
                  :aria-expanded="openSelect === 'corte'" @click="toggleSelect('corte')" @keydown.esc="openSelect = ''">
                  <span class="ff-trigger-icon"><i class="bi bi-scissors"></i></span>
                  <span class="ff-trigger-value">
                    <strong>{{ txt('Día', 'Day') }} {{ diaCorteElegido }}</strong>
                    <em class="plain">{{ txt('mes siguiente', 'next month') }}</em>
                  </span>
                  <i class="bi bi-chevron-down ff-chevron"></i>
                </button>
                <transition name="dd">
                  <ul v-if="openSelect === 'corte'" class="ff-menu" role="listbox" aria-labelledby="corte-label">
                    <li v-for="d in diasCorteDisponibles" :key="d" role="option" :aria-selected="d === diaCorteElegido"
                      :class="{ selected: d === diaCorteElegido }" @click="elegirDiaCorte(d)">
                      <span class="opt-name">{{ txt('Día', 'Day') }} {{ d }}</span>
                      <span class="opt-hint">{{ txt('mes siguiente', 'next month') }}</span>
                      <i v-if="d === diaCorteElegido" class="bi bi-check-lg opt-check"></i>
                    </li>
                  </ul>
                </transition>
              </div>
            </div>
            <!-- ---------------- PAGO INICIAL ---------------- -->
            <div class="payment-block">
              <div class="block-head">
                <span class="block-icon"><i class="bi bi-wallet2"></i></span>
                <div>
                  <h4>{{ txt('Pago inicial', 'Initial payment') }}</h4>
                  <p>{{ txt('Cobra la primera membresía para completar el registro.', 'Charge the first membership to complete the registration.') }}</p>
                </div>
              </div>
              <div class="total-box">
                <span>{{ txt('Total de membresía', 'Membership total') }}</span>
                <strong>{{ formatoPrecio(tarifaSeleccionada?.Precio) }}</strong>
              </div>
              <!-- MÉTODO DE PAGO (igual que en Pagos) -->
              <div class="field">
                <label>{{ txt('Método de pago', 'Payment method') }} <span class="req">*</span></label>
                <div class="method-grid" role="radiogroup" :aria-label="txt('Método de pago', 'Payment method')">
                  <button v-for="m in metodos" :key="m.value" type="button" role="radio" class="method-tile"
                    :class="{ active: metodoPagoRegistro === m.value }" :aria-checked="metodoPagoRegistro === m.value"
                    @click="metodoPagoRegistro = m.value">
                    <span class="method-icon"><i class="bi" :class="m.icon"></i></span>
                    <span class="method-text"><strong>{{ m.label }}</strong><small>{{ m.hint }}</small></span>
                    <span class="method-check"><i class="bi bi-check-lg"></i></span>
                  </button>
                </div>
              </div>
              <div class="field">
                <label for="folio-registro">
                  {{ txt('Folio / referencia', 'Reference / folio') }}
                  <span v-if="metodoPagoRegistro" class="badge" :class="folioAutomatico ? 'auto' : 'required'">
                    {{ folioAutomatico ? txt('AUTOMÁTICO', 'AUTOMATIC') : txt('OBLIGATORIO', 'REQUIRED') }}
                  </span>
                </label>
                <div class="control has-icon" :class="{ locked: folioAutomatico || !metodoPagoRegistro }">
                  <i class="bi control-icon" :class="folioAutomatico || !metodoPagoRegistro ? 'bi-lock' : 'bi-hash'"></i>
                  <input id="folio-registro" v-model.trim="referenciaPagoRegistro" maxlength="120"
                    :disabled="folioAutomatico || !metodoPagoRegistro" :placeholder="folioPlaceholder" />
                </div>
                <p v-if="folioAyuda" class="note info"><i class="bi bi-info-circle"></i><span>{{ folioAyuda }}</span></p>
              </div>
              <!-- STRIPE -->
              <div v-if="metodoPagoRegistro === 'Tarjeta'" class="stripe-box">
                <div class="stripe-head">
                  <span class="stripe-icon"><i class="bi bi-credit-card-2-front-fill"></i></span>
                  <div class="stripe-head-text">
                    <strong>{{ txt('Cobro con tarjeta mediante Stripe', 'Card payment via Stripe') }}</strong>
                    <span class="stripe-status" :class="stripeCuenta?.charges_enabled ? 'ok' : 'warn'">
                      <i></i>{{ stripeCuenta?.charges_enabled ? txt('Cuenta lista para cobrar.', 'Account ready for payments.') : txt('Cuenta no habilitada', 'Account not enabled') }}
                    </span>
                  </div>
                  <button type="button" class="btn btn-ghost sm" @click="consultarStripeCuenta(false)">
                    <i class="bi bi-arrow-repeat"></i> {{ txt('Actualizar estado de cuenta', 'Refresh account status') }}
                  </button>
                </div>
                <template v-if="!stripeCuenta?.charges_enabled && esPropietario">
                  <p class="stripe-hint">{{ txt('Conecta y habilita la cuenta Stripe del gimnasio antes de cobrar.', 'Connect and enable the gym Stripe account before charging.') }}</p>
                  <button type="button" class="btn btn-primary sm" :disabled="stripeLoading" @click="conectarStripe">
                    <i class="bi bi-link-45deg"></i> {{ txt('Conectar cuenta Stripe', 'Connect Stripe account') }}
                  </button>
                </template>
                <p v-else-if="!stripeCuenta?.charges_enabled" class="stripe-hint">
                  {{ txt('El propietario del gimnasio debe conectar y habilitar la cuenta Stripe para cobrar con tarjeta.', 'The gym owner must connect and enable the Stripe account to accept card payments.') }}
                </p>
                <p v-else class="stripe-hint">
                  <i class="bi bi-qr-code"></i>
                  {{ txt('Al registrar se generará un QR de cobro para que el cliente pague con su tarjeta.', 'When you register, a payment QR will be generated for the client to pay by card.') }}
                </p>
              </div>
              <p class="note muted">
                <i class="bi bi-shield-check"></i>
                <span>{{ txt('El acceso solo se habilitará cuando el servidor confirme el pago.', 'Access will only be enabled after the server confirms payment.') }}</span>
              </p>
            </div>
          </section>
          <!-- GUARDAR -->
          <div class="reg-footer">
            <div class="req-hint"><span class="req">*</span> {{ txt('Campos obligatorios', 'Required fields') }}</div>
            <div class="footer-actions">
              <button type="button" class="btn btn-soft receipt-btn" :class="{ ready: ultimoPago }" @click="downloadReceipt">
                <i class="bi bi-receipt"></i>
                <span>{{ txt('Recibo del último pago', 'Last payment receipt') }}</span>
                <em v-if="ultimoPago"><i></i>{{ txt('Disponible', 'Ready') }}</em>
              </button>
              <button type="button" class="btn btn-primary save-btn" @click="saveRegistration" :disabled="guardando || stripeLoading">
                <i class="bi" :class="guardando || stripeLoading ? 'bi-arrow-repeat spin' : (usaStripe ? 'bi-qr-code' : 'bi-floppy')"></i>
                {{ textoGuardar }}
              </button>
            </div>
          </div>
        </div>
      </div>
    </main>
    <!-- =====================================================
         MODALES EXISTENTES
    ====================================================== -->
    <Teleport to="body"><transition name="pop">
      <div v-if="activeModal === 'corte'" class="modal-wrapper ff-layer" @click.self="activeModal = null">
        <CutoffDates role="dialog" aria-modal="true" :aria-label="tx('Fechas de corte', 'Cutoff dates')" @close="activeModal = null" />
      </div>
    </transition></Teleport>
    <Teleport to="body"><transition name="pop">
      <div v-if="activeModal === 'help'" class="modal-wrapper ff-layer" @click.self="activeModal = null">
        <Help role="dialog" aria-modal="true" :aria-label="tx('Ayuda', 'Help')" @close="activeModal = null" />
      </div>
    </transition></Teleport>
    <!-- RECIBO -->
    <ReciboPago :visible="reciboVisible" :pago="ultimoPago" :locale="reciboLocale" @close="reciboVisible = false" @notify="handleReciboNotify" />
    <GymPhotoCapture
      v-model:open="showPhotoOptions"
      :lang="currentLang"
      :eyebrow="txt('Fotografía', 'Photo')"
      :title="txt('Agregar fotografía', 'Add photo')"
      :subtitle="txt('Selecciona cómo quieres agregar la imagen.', 'Choose how you want to add the image.')"
      :camera-title="txt('Tomar fotografía', 'Take photo')"
      file-prefix="cliente"
      :max-bytes="3 * 1024 * 1024"
      @picked="onPhotoPicked"
      @notify="(message, type) => toastRef?.notify(message, type)"
    />
  </component>
</template>

<script setup>
import { traducir } from '@/i18n/traducir';
import { tx } from '@/composables/useUiLang';
import FfEncabezado from '@/components/ui/FfEncabezado.vue';
import { ref, reactive, computed, watch, nextTick, onMounted, onUnmounted, defineAsyncComponent } from 'vue';
import { vincularFechaConCurp } from '@/utils/curp';
import { errorDeRespuesta, mensajeErrorRed, textoSeguro } from '@/utils/erroresApi';
import { useRoute } from 'vue-router';
import CutoffDates from '@/components/GYM/Cutoff/CutoffDates.vue';
import Help from '@/components/GYM/Extras/GymHelp.vue';
import ReciboPago from '@/components/GYM/Payments/ReciboPago.vue';
import NotificationSystem from '@/components/Modals/NotificationSystem.vue';
import { useLiveValidation } from '@/composables/useLiveValidation';
import GymPhotoCapture from '@/components/GYM/Media/GymPhotoCapture.vue';
import { traducciones } from '@/components/GYM/Settings/i18n.js';
import { operacionIdempotente } from '@/utils/apiCliente';
import BiometriaSocioPanel from '@/components/biometria/BiometriaSocioPanel.vue';
import { camaraDisponible } from '@/utils/rostro';
import { obtenerCompartido } from '@/utils/peticionCompartida';

// Clave X-Idempotency-Key: un doble clic o reintento no cobra dos veces (utils/apiCliente).
const opStripe = operacionIdempotente();

const HEADINGS = {
  GYM_ACCOUNT: defineAsyncComponent(() => import('@/components/GYM_ACCOUNT/HeadingGYM_ACCOUNT.vue')),
  GYM_ADMIN: defineAsyncComponent(() => import('@/components/GYM_ADMIN/HeadingGYM_ADMIN.vue')),
  GYM_MANAGER: defineAsyncComponent(() => import('@/components/GYM_MANAGER/HeadingGYM_MANAGER.vue')),
  GYM_RECEPCIONIST: defineAsyncComponent(() => import('@/components/GYM_RECEPCIONIST/HeadingGYM_RECEPCIONIST.vue')),
};

const route = useRoute();
const roleKey = computed(() => {
  const r = String(route?.meta?.allowedRole || sessionStorage.getItem('user_role') || 'GYM_ACCOUNT').trim();
  return HEADINGS[r] ? r : 'GYM_ACCOUNT';
});
const HeadingComponent = computed(() => HEADINGS[roleKey.value]);
// Solo el dueño (GYM_ACCOUNT) vincula la cuenta Stripe; el personal solo cobra con ella.
const esPropietario = computed(() => roleKey.value === 'GYM_ACCOUNT');
// Fechas de corte: CutoffDates decide por rol (Propietario, Admin y Gerente editan; Recepción solo consulta).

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
  return langTable[key] || traducciones.es[key] || key;
};
const txt = (es, en) => (currentLang.value === 'en' ? traducir(es, en) : es);
const handleLangChange = (event) => {
  const nuevo = event?.detail?.idioma || leerIdiomaRol();
  if (nuevo) currentLang.value = nuevo;
};

watch(roleKey, () => {
  currentLang.value = leerIdiomaRol();
});

/* =========================================================
   ESTADO GENERAL
========================================================= */
const toastRef = ref(null);
const fechaLocal = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const fechaSolo = (v) => String(v || '').slice(0, 10);
const nombreTitulo = (valor) => String(valor ?? '').toLocaleLowerCase('es-MX').replace(/(^|[\s'-])([\p{L}])/gu, (_, sep, letra) => sep + letra.toLocaleUpperCase('es-MX'));
const limitarMedidaRegistro = (value, decimal = false) => {
  const partes = String(value ?? '').replace(',', '.').replace(/[^0-9.]/g, '').split('.');
  const entero = partes[0].slice(0, 3);
  return decimal && partes.length > 1 ? entero + '.' + (partes[1] ?? '').slice(0, 1) : entero;
};
const medidaRegistroValida = (value, tipo) => {
  if (value === '' || value === null || value === undefined) return true;
  const v = String(value);
  return /^\d{1,3}(?:\.\d)?$/.test(v) && Number(v) > 0 && Number(v) <= (tipo === 'altura' ? 300 : 999.9);
};
const correoNormal = (valor) => String(valor ?? '').trim().toLowerCase();
const validarCorreo = (valor) => {
  const correo = correoNormal(valor);
  if (!/^[a-z0-9.!#$%&'*+\/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/.test(correo)) return false;
  const partes = correo.split('@');
  const dominio = partes[1];
  const errores = ['gmail.con', 'gmial.com', 'gmal.com', 'gmai.com', 'gmail.co', 'gmail.comm', 'hotmail.con', 'hotmial.com', 'hotmail.co', 'outlook.con', 'outlok.com', 'yahoo.con', 'yaho.com', 'icloud.con'];
  if (errores.includes(dominio)) return false;
  const tld = dominio.split('.').at(-1);
  return tld.length >= 2 && tld.length <= 24;
};
const normalizarCampo = (clave) => { form[clave] = nombreTitulo(form[clave]); };
const normalizarCorreo = () => { form.email = correoNormal(form.email); };
const validarCURP = (entrada) => {
  const curp = String(entrada || '').trim().toUpperCase();
  if (!curp) return { valid: false, message: 'La CURP es obligatoria.' };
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
const form = reactive({
  nombres: '',
  curp: '',
  apellidoP: '',
  apellidoM: '',
  fechaNacimiento: '',
  celular: '',
  email: '',
  peso: '',
  altura: '',
  tipoMembresia: 'mes',
  fechaInscripcion: fechaLocal(),
  fechaCorte: ''
});
const activeModal = ref(null);
const guardando = ref(false);
const metodoPagoRegistro = ref('');
const referenciaPagoRegistro = ref('');
const qrPagoConfirmado = ref(false);
const qrFolio = ref('');
const tarifas = ref([]);
const idPrecio = ref('');
const diasCorteDisponibles = ref([]);
const diaCorteElegido = ref(null);
const clientName = computed(() =>
  [form.nombres, form.apellidoP, form.apellidoM].filter(Boolean).join(' ')
);

/* =========================================================
   API
========================================================= */
const base = String(import.meta.env.VITE_API_URL || '').replace(/\/+$/, '').replace(/\/api$/, '');
const gymApi = `${base}/api/gym`;
const clientesApi = `${gymApi}/clientes`;
const sedeActual = () => Number(sessionStorage.getItem('selected_sede_id') || 0);
const authHeaders = () => ({
  Accept: 'application/json',
  Authorization: `Bearer ${sessionStorage.getItem('auth_token') || ''}`
});
const apiRequest = async (path, options = {}) => {
  let response;
  try {
    response = await fetch(`${gymApi}${path}`, {
      ...options,
      headers: { ...authHeaders(), ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...(options.headers || {}) }
    });
  } catch {
    throw new Error('No se pudo conectar con el servidor. Comprueba la conexión.');
  }
  const body = await response.json().catch(() => null);
  if (!response.ok) throw new Error(errorDeRespuesta(body, response.status).mensaje);
  return body;
};

/* =========================================================
   CELULAR
========================================================= */
const soloDigitosCelular = (valor) => String(valor ?? '').replace(/\D/g, '');
const formatearCelular = (valor) => {
  const n = soloDigitosCelular(valor).slice(0, 10);
  if (n.length <= 3) return n;
  if (n.length <= 6) return `${n.slice(0, 3)} ${n.slice(3)}`;
  return `${n.slice(0, 3)} ${n.slice(3, 6)} ${n.slice(6)}`;
};
const errorPrefijoCelular = () =>
  toastRef.value?.notify('No incluyas +52. Ingresa solamente los 10 dígitos de tu celular.', 'warning');
const actualizarCelular = (event) => {
  const texto = String(event.target.value ?? '');
  const numeros = soloDigitosCelular(texto);
  if (texto.includes('+') || numeros.length > 10) {
    errorPrefijoCelular();
    event.target.value = form.celular;
    return;
  }
  form.celular = formatearCelular(texto);
  event.target.value = form.celular;
};
const pegarCelular = (event) => {
  const texto = event.clipboardData?.getData('text') || '';
  if (texto.includes('+') || soloDigitosCelular(texto).length > 10) {
    event.preventDefault();
    errorPrefijoCelular();
  }
};
const bloquearPrefijoCelular = (event) => {
  if (event.key === '+') { event.preventDefault(); errorPrefijoCelular(); }
};
const celularParaGuardar = () => soloDigitosCelular(form.celular);
const celularValido = () => /^\d{10}$/.test(celularParaGuardar());

/* =========================================================
   PERIODOS / MÉTODOS DE PAGO
========================================================= */
const periodos = computed(() => [
  { key: 'mes', label: t('month'), icon: 'bi-calendar-month' },
  { key: 'semana', label: t('week'), icon: 'bi-calendar-week' },
  { key: 'quincena', label: txt('Quincena', 'Fortnight'), icon: 'bi-calendar2-range' },
  { key: 'visita', label: txt('Visita', 'Day visit'), icon: 'bi-door-open' }
]);
const periodoIndex = computed(() => Math.max(0, periodos.value.findIndex((p) => p.key === form.tipoMembresia)));
const periodoLabel = computed(() => periodos.value[periodoIndex.value]?.label || '');
const metodos = computed(() => [
  { value: 'Efectivo', label: txt('Efectivo', 'Cash'), hint: txt('Folio automático', 'Automatic reference'), icon: 'bi-cash-coin' },
  { value: 'Transferencia', label: txt('Transferencia', 'Bank transfer'), hint: txt('Requiere folio', 'Reference required'), icon: 'bi-bank' },
  { value: 'Tarjeta', label: txt('Tarjeta', 'Card'), hint: txt('QR de Stripe', 'Stripe QR'), icon: 'bi-credit-card-2-front' }
]);
const folioAutomatico = computed(() => metodoPagoRegistro.value === 'Efectivo' || metodoPagoRegistro.value === 'Tarjeta');
const usaStripe = computed(() => metodoPagoRegistro.value === 'Tarjeta');
const folioPlaceholder = computed(() => {
  if (metodoPagoRegistro.value === 'Efectivo') return txt('Se asigna al confirmar el pago', 'Assigned when you confirm');
  if (metodoPagoRegistro.value === 'Tarjeta') return txt('Lo asigna Stripe al cobrar', 'Assigned by Stripe on charge');
  if (metodoPagoRegistro.value === 'Transferencia') return txt('Folio o referencia del comprobante', 'Reference from the transfer receipt');
  return txt('Elige primero un método de pago', 'Choose a payment method first');
});
const folioAyuda = computed(() => ({
  Efectivo: txt('El folio real se genera al confirmar el pago y aparecerá en el recibo.', 'The real reference is generated when you confirm the payment and will appear on the receipt.'),
  Tarjeta: txt('El folio se asigna cuando Stripe confirma el cobro y aparecerá en el recibo.', 'The reference is assigned once Stripe confirms the charge and will appear on the receipt.'),
  Transferencia: txt('Captura el folio o número de referencia que aparece en el comprobante de la transferencia.', 'Enter the reference number shown on the transfer receipt.')
})[metodoPagoRegistro.value] || '');
const textoGuardar = computed(() => {
  if (guardando.value || stripeLoading.value) return txt('Guardando...', 'Saving...');
  if (usaStripe.value) return txt('Registrar y generar QR', 'Register and generate QR');
  return txt('Registrar y cobrar', 'Register and charge');
});
watch(metodoPagoRegistro, (metodo) => {
  if (metodo === 'Efectivo' || referenciaPagoRegistro.value.startsWith('OP-')) referenciaPagoRegistro.value = '';
  if (metodo === 'Tarjeta') void consultarStripeCuenta();
});

/* =========================================================
   TARIFAS Y VENCIMIENTO
========================================================= */
const tarifasFiltradas = computed(() => {
  const periodosMap = { mes: 'mensual', semana: 'semanal', quincena: 'quincenal', visita: 'diario' };
  return tarifas.value.filter((p) => String(p.Periodo || '').trim().toLowerCase() === periodosMap[form.tipoMembresia]);
});
const cargarTarifas = async () => {
  idPrecio.value = '';
  tarifas.value = [];
  const sede = sedeActual();
  if (!sede) return;
  try {
    const res = await fetch(`${clientesApi}/tarifas?sede_id=${sede}`, { headers: authHeaders() });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.message || `Error HTTP ${res.status} al consultar tarifas`);
    tarifas.value = Array.isArray(data) ? data : (Array.isArray(data.data) ? data.data : []);
    if (tarifasFiltradas.value.length === 1) idPrecio.value = String(tarifasFiltradas.value[0].ID_Precio);
  } catch (e) {
    toastRef.value?.notify(textoSeguro(e), 'error');
  }
};
let versionCalculo = 0;
const calcularVencimiento = async () => {
  const version = ++versionCalculo;
  form.fechaCorte = '';
  diasCorteDisponibles.value = [];
  if (!idPrecio.value || !sedeActual() || !form.fechaInscripcion) return;
  try {
    const q = new URLSearchParams({
      sede_id: String(sedeActual()),
      id_precio: String(idPrecio.value),
      fechaInscripcion: form.fechaInscripcion
    });
    if (diaCorteElegido.value) q.set('dia_corte_elegido', String(diaCorteElegido.value));
    const res = await fetch(`${clientesApi}/vencimiento?${q}`, { headers: authHeaders() });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(d.message || `HTTP ${res.status}`);
    if (version !== versionCalculo) return;
    form.fechaCorte = d.fecha_vencimiento || '';
    diasCorteDisponibles.value = Array.isArray(d.dias_corte) ? d.dias_corte.map(Number) : [];
    if (diasCorteDisponibles.value.length && !diasCorteDisponibles.value.includes(Number(diaCorteElegido.value))) {
      diaCorteElegido.value = Number(d.dia_corte_elegido || diasCorteDisponibles.value[0]);
    }
  } catch (e) {
    if (version === versionCalculo) toastRef.value?.notify(textoSeguro(e), 'error');
  }
};
watch([idPrecio, () => form.fechaInscripcion, diaCorteElegido], calcularVencimiento);
watch(() => form.tipoMembresia, () => { diaCorteElegido.value = null; });
watch(() => form.fechaInscripcion, () => { diaCorteElegido.value = null; });
watch(() => form.tipoMembresia, () => {
  openSelect.value = '';
  if (!tarifasFiltradas.value.some((p) => String(p.ID_Precio) === idPrecio.value)) idPrecio.value = '';
});

/* =========================================================
   SELECTS PERSONALIZADOS
========================================================= */
const openSelect = ref('');
const toggleSelect = (name) => { openSelect.value = openSelect.value === name ? '' : name; };
const tarifaSeleccionada = computed(
  () => tarifasFiltradas.value.find((p) => String(p.ID_Precio) === String(idPrecio.value)) || null
);
const elegirTarifa = (p) => {
  idPrecio.value = String(p.ID_Precio);
  openSelect.value = '';
};
const elegirDiaCorte = (d) => {
  diaCorteElegido.value = d;
  openSelect.value = '';
};
const formatoPrecio = (value) =>
  new Intl.NumberFormat(currentLang.value === 'en' ? 'en-US' : 'es-MX', {
    style: 'currency', currency: 'MXN', maximumFractionDigits: 2
  }).format(Number(value || 0));
const formatoMoneda = (n) =>
  new Intl.NumberFormat(currentLang.value === 'en' ? 'en-US' : 'es-MX', {
    minimumFractionDigits: 2, maximumFractionDigits: 2
  }).format(Number(n) || 0);
const cerrarSelectsAlClickFuera = (event) => {
  if (!event.target?.closest?.('.ff-select')) openSelect.value = '';
};

/* =========================================================
   QR DE ACCESO
========================================================= */
const qrModal = ref(null);
const hayCamara = camaraDisponible();
const escanearRostroAlTerminar = ref(hayCamara);
const qrUrl = ref('');
const qrError = ref('');
const qrCargando = ref(false);
let qrVersion = 0;
const cerrarQR = () => {
  qrPagoConfirmado.value = false;
  qrFolio.value = '';
  qrVersion++;
  qrModal.value = null;
  qrUrl.value = '';
  qrError.value = '';
  qrCargando.value = false;
};
const mostrarQR = async (registro) => {
  const version = ++qrVersion;
  qrModal.value = registro;
  qrUrl.value = '';
  qrError.value = '';
  qrCargando.value = true;
  try {
    // Compartida: el alta, la confirmación de Stripe y "ocultar Stripe" pueden pedir el mismo QR seguidos.
    const data = await obtenerCompartido(`GET qr:${registro.ID_Inscripto}`, async () => {
      const res = await fetch(`${clientesApi}/${registro.ID_Inscripto}/qr`, { headers: authHeaders() });
      const cuerpo = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(cuerpo.message || 'No se pudo consultar el QR.');
      return cuerpo;
    }, 60000);
    if (version === qrVersion) {
      if (!data.qr_url) throw new Error('El servidor no devolvió la imagen QR.');
      qrUrl.value = data.qr_url;
    }
  } catch (e) {
    if (version === qrVersion) qrError.value = textoSeguro(e, 'No se pudo consultar el QR.');
  } finally {
    if (version === qrVersion) qrCargando.value = false;
  }
};
const descargarQR = async () => {
  if (!qrModal.value) return;
  try {
    const res = await fetch(`${clientesApi}/${qrModal.value.ID_Inscripto}/qr/descargar`, { headers: authHeaders() });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.message || `Error ${res.status}`);
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sahwa-qr-${qrModal.value.ID_Inscripto}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (e) {
    toastRef.value?.notify(textoSeguro(e, 'No se pudo descargar el QR.'), 'error');
  }
};

/* =========================================================
   STRIPE
========================================================= */
const stripeCuenta = ref(null);
const stripeQR = ref(null);
const stripeEstado = ref('');
const stripeLoading = ref(false);
let stripeTimer = null;
const nuevaOperacionId = () =>
  typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `ff${Date.now()}_${Math.random().toString(36).slice(2)}`;
const consultarStripeCuenta = async (silent = true) => {
  try {
    stripeCuenta.value = await apiRequest('/stripe/cuenta');
    return stripeCuenta.value;
  } catch (e) {
    stripeCuenta.value = null;
    if (!silent) toastRef.value?.notify(textoSeguro(e), 'error');
    return null;
  }
};
const conectarStripe = async () => {
  if (!esPropietario.value || stripeLoading.value) return;
  const tab = window.open('about:blank', '_blank');
  stripeLoading.value = true;
  try {
    const data = await apiRequest('/stripe/conectar', { method: 'POST' });
    if (!data?.url || !/^https:\/\/([a-z0-9-]+\.)*stripe\.com\//i.test(data.url)) throw new Error('Stripe no devolvió un enlace seguro de conexión.');
    if (tab) { tab.opener = null; tab.location.replace(data.url); } else window.location.assign(data.url);
    toastRef.value?.notify(txt('Completa la conexión en Stripe y luego actualiza el estado.', 'Finish setup in Stripe and refresh account status.'), 'success');
  } catch (e) {
    if (tab && !tab.closed) tab.close();
    toastRef.value?.notify(textoSeguro(e), 'error');
  } finally {
    stripeLoading.value = false;
  }
};
const detenerStripe = () => {
  if (stripeTimer) { clearInterval(stripeTimer); stripeTimer = null; }
};
const crearStripeQR = async (registro, tarifa, nombre) => {
  if (stripeLoading.value) return false;
  stripeLoading.value = true;
  try {
    const monto = Number(tarifa?.Precio);
    const data = await apiRequest(`/clientes/${registro.ID_Inscripto}/stripe/checkout`, {
      method: 'POST',
      headers: opStripe.cabeceras(),
      body: JSON.stringify({
        sede_id: sedeActual(),
        monto,
        id_precio: null,
        participantes: [registro.ID_Inscripto],
        personas: 1,
        operacion_id: nuevaOperacionId()
      })
    });
    opStripe.renovar(); // cobro hecho: la siguiente operación usa otra clave
    if (!data?.session_id || !data?.qr_data_url || !data?.checkout_url) {
      throw new Error('Stripe no devolvió todos los datos del cobro.');
    }
    ultimoPago.value = null;
    stripeQR.value = {
      ...data,
      monto,
      inscripcionId: registro.ID_Inscripto,
      sedeId: sedeActual(),
      cliente: nombre,
      plan: tarifa?.Nombre_Paquete || '',
      registro
    };
    stripeEstado.value = 'Pendiente';
    detenerStripe();
    stripeTimer = setInterval(() => { if (!document.hidden) void consultarEstadoStripe(true); }, 5000);
    toastRef.value?.notify(txt('QR generado. Esperando la confirmación de Stripe.', 'QR generated. Waiting for Stripe confirmation.'), 'success');
    return true;
  } catch (e) {
    toastRef.value?.notify(textoSeguro(e), 'error');
    return false;
  } finally {
    stripeLoading.value = false;
  }
};
let consultandoEstado = false;
const consultarEstadoStripe = async (silent = false) => {
  if (!stripeQR.value || consultandoEstado) return;
  consultandoEstado = true;
  try {
    const qr = stripeQR.value;
    const data = await apiRequest(`/stripe/checkout/${encodeURIComponent(qr.session_id)}/estado`);
    if (stripeQR.value?.session_id !== qr.session_id) return;
    stripeEstado.value = data.estado || 'Pendiente';
    if (data.estado === 'Pagado') {
      const pagoData = await apiRequest(`/clientes/${qr.inscripcionId}/pagos?sede_id=${encodeURIComponent(qr.sedeId)}`);
      const pago = (Array.isArray(pagoData.pagos) ? pagoData.pagos : []).find((p) => String(p.ID_Pago) === String(data.ID_Pago));
      const folio = pago?.Folio_Referencia || pago?.folio || data.folio || data.Folio_Referencia;
      if (!folio) { stripeEstado.value = 'Pagado · esperando folio'; return; }
      detenerStripe();
      ultimoPago.value = {
        folio,
        fecha: fechaSolo(pago?.Fecha_Pagada || data.fecha || new Date().toISOString()),
        cliente: qr.cliente,
        metodo: 'Stripe',
        monto: Number(pago?.Monto ?? qr.monto),
        concepto: 'monthly',
        plan: qr.plan,
        participantes: [qr.cliente],
        gimnasio: pagoData.gimnasio
      };
      const registro = qr.registro;
      stripeQR.value = null;
      stripeEstado.value = '';
      qrPagoConfirmado.value = true;
      qrFolio.value = folio;
      toastRef.value?.notify(txt('Pago confirmado. Folio y recibo disponibles.', 'Payment confirmed. Receipt ready.'), 'success');
      window.dispatchEvent(new CustomEvent('sahwa:clientes-changed', { detail: { sede_id: sedeActual() } }));
      await mostrarQR(registro);
    } else if (['Fallido', 'Cancelado', 'Expirado'].includes(data.estado)) {
      detenerStripe();
      toastRef.value?.notify(txt('El pago no se completó.', 'Payment was not completed.'), 'error');
    }
  } catch (e) {
    if (!silent) toastRef.value?.notify(textoSeguro(e), 'error');
  } finally {
    consultandoEstado = false;
  }
};
const ocultarStripe = async () => {
  const registro = stripeQR.value?.registro;
  detenerStripe();
  stripeQR.value = null;
  stripeEstado.value = '';
  toastRef.value?.notify(txt('Inscripción pendiente de pago. Puedes confirmarla desde Pagos.', 'Enrollment pending payment. You can confirm it from Payments.'), 'info');
  if (registro?.ID_Inscripto) await mostrarQR(registro);
};

/* =========================================================
   RECIBO
========================================================= */
const ultimoPago = ref(null);
const reciboVisible = ref(false);
const reciboLocale = computed(() => (currentLang.value === 'en' ? 'en-US' : 'es-MX'));
const downloadReceipt = () => {
  if (!ultimoPago.value) {
    toastRef.value?.notify(txt('Primero registra y confirma un pago para generar el recibo.', 'Register and confirm a payment first to generate the receipt.'), 'warning');
    return;
  }
  reciboVisible.value = true;
};
const verReciboDesdeQR = () => {
  cerrarQR();
  reciboVisible.value = true;
};
const handleReciboNotify = (payload) => {
  if (payload) toastRef.value?.notify(payload.message, payload.type);
};

/* =========================================================
   FOTO / GALERÍA
========================================================= */
const MAX_IMAGE_SIZE = 4 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const isValidImage = (file) => !!file && ALLOWED_IMAGE_TYPES.includes(file.type) && file.size <= MAX_IMAGE_SIZE;
const notifyInvalidImage = () => {
  toastRef.value?.notify(txt('Selecciona una imagen de máximo 4 MB.', 'Select an image of up to 4 MB.'), 'warning');
};
const avatarPreview = ref(null);
const avatarFile = ref(null);
const showPhotoOptions = ref(false);
const openPhotoOptions = () => { showPhotoOptions.value = true; };
const setAvatarFile = (file) => {
  if (!file) return;
  if (avatarPreview.value && avatarPreview.value.startsWith('blob:')) URL.revokeObjectURL(avatarPreview.value);
  avatarFile.value = file;
  avatarPreview.value = URL.createObjectURL(file);
};
const onPhotoPicked = (file) => {
  setAvatarFile(file);
  toastRef.value?.notify(txt('Foto agregada correctamente.', 'Photo added successfully.'), 'success');
};
/* =========================================================
   CÁMARA
========================================================= */
// Errores que devuelve el servidor por campo (correo, CURP, celular…), mostrados junto a cada campo.
const erroresServidor = reactive({});
const limpiarErroresServidor = () => { Object.keys(erroresServidor).forEach(k => delete erroresServidor[k]); };
watch(() => form.email, () => { delete erroresServidor.email; });
watch(() => form.curp, () => { delete erroresServidor.curp; });
watch(() => form.celular, () => { delete erroresServidor.celular; });

/* =========================================================
   REGISTRO
========================================================= */
// Validación por campo mientras se escribe: el error aparece bajo el campo al pausar o salir de él.
const v = useLiveValidation({
  nombres: () => (form.nombres.trim() ? '' : txt('Escribe el nombre.', 'Enter the first name.')),
  apellidoP: () => (form.apellidoP.trim() ? '' : txt('Escribe el apellido paterno.', 'Enter the last name.')),
  curp: () => curpValidation.value.message,
  celular: () => {
    if (!form.celular) return '';
    const n = celularParaGuardar().length;
    return n === 10 ? '' : txt(`Debe tener 10 dígitos, sin +52 (${n}/10).`, `Must have 10 digits, without +52 (${n}/10).`);
  },
  email: () => (!String(form.email || '').trim()
    ? txt('Escribe el correo del cliente.', 'Enter the client email.')
    : validarCorreo(form.email) ? '' : txt('Revisa el correo y su dominio (ej. gmail.com, hotmail.com).', 'Check the email and its domain (e.g. gmail.com).')),
});

const saveRegistration = async () => {
  if (guardando.value) return;
  const avisar = (mensaje, tipo = 'warning') => toastRef.value?.notify(mensaje, tipo);
  if (!v.validateAll()) { avisar(txt('Revisa los campos marcados en rojo.', 'Check the fields marked in red.')); return; }
  if (!form.nombres.trim() || !form.apellidoP.trim() || !idPrecio.value) {
    avisar('Nombre, apellido paterno y tarifa son obligatorios.');
    return;
  }
  if (!curpValidation.value.valid) { avisar(curpValidation.value.message); return; }
  if (!medidaRegistroValida(form.peso, 'peso') || !medidaRegistroValida(form.altura, 'altura')) {
    avisar('Peso: máximo 999.9 kg y altura: máximo 300 cm, con 3 dígitos enteros.');
    return;
  }
  if (!validarCorreo(form.email)) {
    avisar(txt('Ingresa un correo válido y verifica su dominio, como gmail.com, hotmail.com u outlook.com.', 'Enter a valid email and check its domain.'));
    return;
  }
  if (form.celular && !celularValido()) { avisar('El celular debe tener exactamente 10 dígitos, sin +52.'); return; }
  if (!sedeActual()) { avisar('Selecciona una sucursal.'); return; }
  if (!tarifaSeleccionada.value) { avisar('La tarifa no coincide con la membresía.'); return; }
  if (!form.fechaInscripcion || !form.fechaCorte) { avisar('Espera a que se calcule la fecha de vencimiento.'); return; }
  if (avatarFile.value && !isValidImage(avatarFile.value)) { notifyInvalidImage(); return; }
  if (!metodoPagoRegistro.value) { avisar('Selecciona el método de pago.'); return; }
  if (!(Number(tarifaSeleccionada.value.Precio) > 0)) { avisar('La tarifa debe tener un precio válido.'); return; }
  if (metodoPagoRegistro.value === 'Transferencia' && !referenciaPagoRegistro.value.trim()) {
    avisar('Ingresa la referencia del pago.');
    return;
  }
  if (usaStripe.value) {
    const cuenta = stripeCuenta.value || (await consultarStripeCuenta());
    if (!cuenta?.charges_enabled) {
      avisar(txt('Conecta y habilita la cuenta Stripe del gimnasio antes de cobrar con tarjeta.', 'Connect and enable the gym Stripe account before charging by card.'));
      return;
    }
  }
  guardando.value = true;
  limpiarErroresServidor();
  try {
    const nombreCliente = clientName.value;
    const tarifa = tarifaSeleccionada.value;
    const metodo = metodoPagoRegistro.value;
    const viaStripe = usaStripe.value;
    const cobrar = !viaStripe;
    const data = new FormData();
    const values = {
      sede_id: sedeActual(),
      id_precio: idPrecio.value,
      nombres: nombreTitulo(form.nombres.trim()),
      curp: form.curp.trim().toUpperCase(),
      apellidoP: nombreTitulo(form.apellidoP.trim()),
      apellidoM: nombreTitulo(form.apellidoM.trim()),
      fechaNacimiento: form.fechaNacimiento,
      celular: celularParaGuardar(),
      email: correoNormal(form.email),
      peso: form.peso,
      altura: form.altura,
      fechaInscripcion: form.fechaInscripcion
    };
    Object.entries(values).forEach(([key, value]) => {
      if (value !== '' && value !== null && value !== undefined) data.append(key, String(value));
    });
    if (avatarFile.value) data.append('foto', avatarFile.value);
    if (diaCorteElegido.value) data.append('dia_corte_elegido', String(diaCorteElegido.value));
    data.append('cobrar_ahora', cobrar ? '1' : '0');
    if (cobrar) {
      data.append('metodo_pago', metodo);
      data.append('referencia_pago', referenciaPagoRegistro.value.trim());
    }
    const res = await fetch(clientesApi, { method: 'POST', headers: authHeaders(), body: data });
    const result = await res.json().catch(() => ({}));
    if (!res.ok) {
      const detalle = errorDeRespuesta(result, res.status);
      Object.assign(erroresServidor, detalle.campos);
      throw new Error(detalle.mensaje);
    }
    const pagoConfirmado = result.pago_confirmado === true && result.membresia_activa === true;
    qrPagoConfirmado.value = cobrar && pagoConfirmado;
    qrFolio.value = result.folio || '';
    if (cobrar && !pagoConfirmado) {
      avisar('Registro recibido, pero el pago y la activación NO están confirmados. Revisa el cliente en cobros antes de intentar otra vez.', 'warning');
    } else if (viaStripe) {
      avisar(txt('Cliente registrado. Escanea el QR para cobrar con tarjeta.', 'Client registered. Scan the QR to charge by card.'), 'success');
    } else {
      avisar(result.message || (pagoConfirmado ? 'Cliente registrado y pago confirmado.' : 'Cliente registrado pendiente de pago.'), 'success');
    }
    if (cobrar && pagoConfirmado) {
      ultimoPago.value = {
        folio: result.folio || result.Folio_Referencia || '',
        fecha: fechaSolo(result.fecha || new Date().toISOString()),
        cliente: nombreCliente,
        metodo,
        monto: Number(result.monto ?? tarifa.Precio),
        concepto: 'monthly',
        plan: result.plan || tarifa.Nombre_Paquete,
        participantes: [nombreCliente],
        gimnasio: result.gimnasio
      };
    }
    v.reset();
    Object.assign(form, {
      nombres: '', curp: '', apellidoP: '', apellidoM: '', fechaNacimiento: '', celular: '', email: '',
      peso: '', altura: '', tipoMembresia: 'mes', fechaInscripcion: fechaLocal(), fechaCorte: ''
    });
    if (avatarPreview.value?.startsWith('blob:')) URL.revokeObjectURL(avatarPreview.value);
    avatarPreview.value = null;
    avatarFile.value = null;
    idPrecio.value = '';
    metodoPagoRegistro.value = '';
    referenciaPagoRegistro.value = '';
    openSelect.value = '';
    window.dispatchEvent(new CustomEvent('sahwa:clientes-changed', { detail: { sede_id: sedeActual() } }));
    if (result.ID_Inscripto) {
      // Datos para el enrolamiento biométrico del diálogo posterior (rostro opcional al terminar).
      result.nombre = nombreCliente;
      result.abrirRostro = escanearRostroAlTerminar.value && hayCamara && !viaStripe;
      if (viaStripe) {
        const ok = await crearStripeQR(result, tarifa, nombreCliente);
        if (!ok) await mostrarQR(result);
      } else {
        await mostrarQR(result);
      }
    }
  } catch (error) {
    avisar(mensajeErrorRed(error, 'No se pudo registrar el cliente.'), 'error');
  } finally {
    guardando.value = false;
  }
};

/* =========================================================
   CICLO DE VIDA
========================================================= */
onMounted(() => {
  if (!form.fechaInscripcion) form.fechaInscripcion = fechaLocal();
  window.addEventListener('idioma-changed', handleLangChange);
  window.addEventListener('sahwa:branch-changed', cargarTarifas);
  document.addEventListener('click', cerrarSelectsAlClickFuera);
  void cargarTarifas();
});
onUnmounted(() => {
  window.removeEventListener('idioma-changed', handleLangChange);
  window.removeEventListener('sahwa:branch-changed', cargarTarifas);
  document.removeEventListener('click', cerrarSelectsAlClickFuera);
  detenerStripe();
  cerrarQR();
  if (avatarPreview.value && avatarPreview.value.startsWith('blob:')) URL.revokeObjectURL(avatarPreview.value);
});
const fechaVista = (v) => {
  if (!v) return '—';
  const [y, m, d] = String(v).slice(0, 10).split('-');
  return y && m && d ? `${d}/${m}/${y}` : String(v);
};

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
  width: 100%;
  padding: 34px clamp(14px, 3vw, 40px) 60px;
  color: var(--text);
  font-family: var(--ff-font-body);
  -webkit-font-smoothing: antialiased;
}
/* Variables para el modal teletransportado a <body> */
.modal-wrapper, .overlay { --accent: var(--color-highlight, #d4d4d4); --card: var(--bg-cards, #14161c); --text: var(--color-texto-general, #e5e7eb); --title: var(--color-titulos, #ffffff); --button: var(--color-botones, #d4d4d4); --button-text: var(--color-texto-botones, #0a0a0a); --muted: color-mix(in srgb, var(--text) 66%, transparent); --muted-2: color-mix(in srgb, var(--text) 44%, transparent); --line: color-mix(in srgb, var(--text) 11%, transparent); --line-strong: color-mix(in srgb, var(--text) 20%, transparent); --input-bg: color-mix(in srgb, var(--card) 84%, black); --radius: var(--app-border-radius, 16px); --ok: var(--ui-success); --ok-text: color-mix(in srgb, var(--ui-success) 70%, #fff); --bad: var(--ui-danger); --warn: var(--ui-warning); --warn-text: color-mix(in srgb, var(--ui-warning) 80%, #fff); }
.summary-value { min-width: 0; display: flex; align-items: center; flex-wrap: wrap; gap: 8px; overflow: hidden; color: var(--title); font-size: 0.92rem; font-weight: 600; line-height: 1.25; text-overflow: ellipsis; }
.summary-price { color: var(--ok); font: 600 0.95rem 'Oswald', sans-serif; letter-spacing: 0.3px; }
.membership-card { z-index: 2; display: flex; flex-direction: column; gap: 22px; }
.membership-card .card-head { margin-bottom: 2px; }
.head-actions { display: flex; gap: 8px; flex-shrink: 0; }
.icon-btn { width: 40px; height: 40px; display: grid; place-items: center; cursor: pointer; color: var(--text); font-size: 1rem; border: 1px solid var(--line-strong); border-radius: 11px; background: color-mix(in srgb, var(--text) 4%, transparent); transition: transform 0.16s ease, opacity 0.16s ease, background-color 0.16s ease, border-color 0.16s ease, color 0.16s ease, box-shadow 0.16s ease; }
.icon-btn:hover { color: var(--button-text); border-color: var(--accent); background: var(--accent); }
input:not([type='radio']):not([type='file']) {
  width: 100%; height: 48px; min-width: 0; padding: 0 14px; outline: none;
  color: var(--color-texto-input, var(--text)); color-scheme: dark; font-family: var(--ff-font-body); font-size: 0.9rem;
  border: 1.5px solid var(--line-strong); border-radius: 12px; background: var(--input-bg);
  transition: border-color 0.18s ease, box-shadow 0.18s ease;
}
input:not([type='radio']):hover { border-color: color-mix(in srgb, var(--text) 32%, transparent); }
input:not([type='radio']):focus { border-color: var(--accent); box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 18%, transparent); }
input[readonly] { cursor: default; }
input:disabled { cursor: not-allowed; }
input[type='number'] { -moz-appearance: textfield; appearance: textfield; }
input[type='number']::-webkit-inner-spin-button, input[type='number']::-webkit-outer-spin-button { margin: 0; -webkit-appearance: none; }
.control-icon { position: absolute; left: 14px; z-index: 2; color: var(--muted-2); font-size: 0.95rem; pointer-events: none; }
/* Repetida aquí para conservar la prioridad original sobre las reglas anteriores */
.control.has-icon input { padding-left: 42px; }

.control-suffix { position: absolute; right: 14px; color: var(--muted); font-size: 0.74rem; font-weight: 600; pointer-events: none; }
.control.has-suffix input { padding-right: 48px; }
.control.locked input { border-style: dashed; background: color-mix(in srgb, var(--text) 3%, var(--input-bg)); }
.control.locked.ok input { border-color: color-mix(in srgb, var(--ok) 38%, var(--line-strong)); }
.control.locked input::placeholder { color: var(--muted); font-style: italic; }
.badge.auto { color: var(--ok-text); background: color-mix(in srgb, var(--ui-success) 12%, transparent); }
/* Repetida aquí para conservar la prioridad original sobre las reglas anteriores */
.badge.required { color: var(--warn-text); background: color-mix(in srgb, var(--ui-warning) 12%, transparent); }

.note.info { padding: 10px 12px; color: var(--muted); border: 1px solid color-mix(in srgb, var(--accent) 24%, transparent); border-radius: 10px; background: color-mix(in srgb, var(--accent) 6%, transparent); }
.note.warn { padding: 10px 12px; color: var(--warn-text); border: 1px solid color-mix(in srgb, var(--ui-warning) 28%, transparent); border-radius: 10px; background: color-mix(in srgb, var(--ui-warning) 7%, transparent); }
.note.muted { color: var(--muted); }
.note.muted i { color: var(--ok); }
.segmented { position: relative; display: grid; grid-template-columns: repeat(var(--n, 4), minmax(0, 1fr)); padding: 4px; border: 1px solid var(--line-strong); border-radius: 14px; background: var(--input-bg); }
.segmented-thumb { position: absolute; top: 4px; bottom: 4px; left: 4px; width: calc((100% - 8px) / var(--n, 4)); border-radius: 10px; background: var(--accent); box-shadow: 0 6px 16px -6px color-mix(in srgb, var(--accent) 70%, transparent); transform: translateX(calc(var(--i, 0) * 100%)); transition: transform 0.28s cubic-bezier(0.4, 0, 0.2, 1); }
.segment { position: relative; z-index: 1; min-width: 0; height: 44px; display: flex; align-items: center; justify-content: center; gap: 8px; padding: 0 8px; cursor: pointer; color: var(--muted); font-family: inherit; font-size: 0.86rem; font-weight: 600; white-space: nowrap; border: 0; border-radius: 10px; background: transparent; transition: color 0.2s ease; }
.segment:hover:not(.active) { color: var(--text); }
.segment.active { color: var(--button-text, #0a0a0a); }
.segment i { font-size: 1rem; }
.segment:focus-visible { outline: 2px solid var(--title); outline-offset: -3px; }
.ff-trigger:hover { border-color: color-mix(in srgb, var(--accent) 55%, transparent); }
/* Repetida aquí para conservar la prioridad original sobre las reglas anteriores */
.ff-select.open .ff-trigger, .ff-trigger:focus-visible { outline: none; border-color: var(--accent); box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 20%, transparent); }

.ff-trigger-value { flex: 1; min-width: 0; display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.ff-trigger-value.placeholder { justify-content: flex-start; color: var(--muted-2); }
.ff-trigger-value em { flex-shrink: 0; color: var(--ok); font: 600 1rem 'Oswald', sans-serif; font-style: normal; letter-spacing: 0.3px; }
.ff-trigger-value em.plain { color: var(--muted); font: 500 0.8rem 'Inter', sans-serif; letter-spacing: 0; }
.ff-menu li { display: flex; align-items: center; gap: 10px; padding: 12px 12px; cursor: pointer; color: var(--text); font-size: 0.88rem; font-weight: 500; border-radius: 10px; transition: background 0.14s ease; }
.opt-price { flex-shrink: 0; color: var(--ok); font: 600 0.95rem 'Oswald', sans-serif; letter-spacing: 0.3px; }
.opt-hint { flex-shrink: 0; color: var(--muted); font-size: 0.76rem; }
.opt-check { flex-shrink: 0; color: var(--accent); font-size: 1rem; }
.payment-block { display: flex; flex-direction: column; gap: 18px; margin-top: 4px; padding-top: 24px; border-top: 1px solid var(--line); }
.block-head { display: flex; align-items: center; gap: 12px; }
.block-icon { width: 38px; height: 38px; flex-shrink: 0; display: grid; place-items: center; color: var(--accent); font-size: 1.05rem; border-radius: 11px; background: color-mix(in srgb, var(--accent) 12%, transparent); }
.block-head h4 { margin: 0; color: var(--title); font-family: var(--ff-font-heading); font-size: 1.02rem; font-weight: 400; letter-spacing: 0.5px; text-transform: uppercase; }
.block-head p { margin: 2px 0 0; color: var(--muted); font-size: 0.76rem; }
.total-box { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 18px 20px; border: 1px solid color-mix(in srgb, var(--accent) 28%, var(--line)); border-radius: 14px; background: linear-gradient(135deg, color-mix(in srgb, var(--accent) 8%, var(--input-bg)), var(--input-bg) 65%); }
.total-box span { color: var(--muted); font-size: 0.86rem; font-weight: 500; }
.total-box strong { color: var(--ok); font: 700 1.7rem 'Oswald', sans-serif; letter-spacing: 0.3px; }
.choice-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.choice { position: relative; min-width: 0; min-height: 68px; display: flex; align-items: center; gap: 14px; padding: 12px 16px; cursor: pointer; border: 1.5px solid var(--line-strong); border-radius: 14px; background: color-mix(in srgb, var(--text) 2%, transparent); transition: border-color 0.18s ease, background 0.18s ease, box-shadow 0.18s ease; }
.choice:hover { border-color: color-mix(in srgb, var(--accent) 55%, transparent); }
.choice.selected { border-color: var(--accent); background: color-mix(in srgb, var(--accent) 10%, transparent); }
.choice.disabled { opacity: 0.45; cursor: not-allowed; }
.choice input { position: absolute; width: 1px; height: 1px; margin: 0; padding: 0; opacity: 0; pointer-events: none; }
.choice:focus-within { box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 22%, transparent); }
.choice-dot { position: relative; width: 22px; height: 22px; flex-shrink: 0; border: 2px solid var(--line-strong); border-radius: 50%; transition: border-color 0.18s ease; }
.choice-dot::after { content: ''; position: absolute; inset: 3px; border-radius: 50%; background: var(--accent); transform: scale(0); transition: transform 0.18s ease; }
.choice.selected .choice-dot { border-color: var(--accent); }
.choice.selected .choice-dot::after { transform: scale(1); }
.choice-text { min-width: 0; flex: 1; display: grid; gap: 2px; }
.choice-text strong { color: var(--title); font-size: 0.86rem; font-weight: 600; line-height: 1.25; }
.choice-text small { color: var(--muted); font-size: 0.72rem; }
.choice-icon { flex-shrink: 0; color: var(--muted-2); font-size: 1.15rem; }
.choice.selected .choice-icon { color: var(--accent); }
.method-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 12px; }
.method-tile { position: relative; min-width: 0; min-height: 66px; display: flex; align-items: center; gap: 12px; padding: 13px 14px; cursor: pointer; text-align: left; color: var(--text); font-family: inherit; border: 1.5px solid var(--line-strong); border-radius: 14px; background: var(--input-bg); transition: border-color 0.18s ease, background 0.18s ease, box-shadow 0.18s ease, transform 0.18s ease; }
.method-tile:hover { border-color: color-mix(in srgb, var(--accent) 55%, var(--line-strong)); transform: translateY(-1px); }
.method-tile:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.method-tile.active { border-color: var(--accent); background: color-mix(in srgb, var(--accent) 10%, var(--input-bg)); box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 16%, transparent); }
.method-icon { width: 40px; height: 40px; flex-shrink: 0; display: grid; place-items: center; color: var(--muted); font-size: 1.15rem; border-radius: 11px; background: color-mix(in srgb, var(--text) 7%, transparent); transition: transform 0.18s ease, opacity 0.18s ease, background-color 0.18s ease, border-color 0.18s ease, color 0.18s ease, box-shadow 0.18s ease; }
.method-tile.active .method-icon { color: var(--accent); background: color-mix(in srgb, var(--accent) 16%, transparent); }
.method-text { min-width: 0; }
.method-text strong { display: block; color: var(--title); font-size: 0.88rem; font-weight: 600; line-height: 1.25; }
.method-text small { display: block; margin-top: 2px; color: var(--muted); font-size: 0.72rem; line-height: 1.3; }
.method-check { position: absolute; top: 8px; right: 8px; width: 18px; height: 18px; display: grid; place-items: center; color: var(--card); font-size: 0.7rem; border-radius: 50%; background: var(--accent); opacity: 0; transform: scale(0.6); transition: opacity 0.18s ease, transform 0.18s ease; }
.method-tile.active .method-check { opacity: 1; transform: scale(1); }
.stripe-box { display: flex; flex-direction: column; gap: 14px; padding: 18px; border: 1px solid color-mix(in srgb, color-mix(in srgb, var(--ui-accent) 70%, #fff) 38%, var(--line)); border-radius: 14px; background: linear-gradient(180deg, color-mix(in srgb, color-mix(in srgb, var(--ui-accent) 70%, #fff) 9%, var(--input-bg)), var(--input-bg)); }
.stripe-head { display: flex; align-items: center; flex-wrap: wrap; gap: 12px; }
.stripe-icon { width: 42px; height: 42px; flex-shrink: 0; display: grid; place-items: center; color: color-mix(in srgb, var(--ui-accent) 35%, #fff); font-size: 1.2rem; border-radius: 11px; background: color-mix(in srgb, color-mix(in srgb, var(--ui-accent) 70%, #fff) 18%, transparent); }
.stripe-head-text { min-width: 0; flex: 1 1 200px; }
.stripe-head-text strong { display: block; color: var(--title); font-size: 0.92rem; }
.stripe-status { display: inline-flex; align-items: center; gap: 6px; margin-top: 3px; font-size: 0.8rem; font-weight: 600; }
.stripe-status i { width: 7px; height: 7px; border-radius: 50%; }
.stripe-status.ok { color: var(--ok-text); }
.stripe-status.ok i { background: var(--ok); box-shadow: 0 0 0 3px color-mix(in srgb, var(--ui-success) 18%, transparent); }
.stripe-status.warn { color: var(--warn-text); }
.stripe-status.warn i { background: var(--warn); box-shadow: 0 0 0 3px color-mix(in srgb, var(--ui-warning) 18%, transparent); }
.stripe-hint { display: flex; align-items: flex-start; gap: 9px; margin: 0; color: var(--muted); font-size: 0.82rem; line-height: 1.5; }
.stripe-hint i { margin-top: 2px; color: var(--accent); }
/* Repetida aquí para conservar la prioridad original sobre las reglas anteriores */
.btn i { font-size: 1rem; }

.btn.sm { min-height: 38px; padding: 0 14px; font-size: 0.78rem; }
.btn-soft { color: var(--accent); border-color: color-mix(in srgb, var(--accent) 45%, transparent); background: color-mix(in srgb, var(--accent) 8%, transparent); }
.btn-soft:hover { border-color: var(--accent); background: color-mix(in srgb, var(--accent) 15%, transparent); }
.link-btn { padding: 8px; cursor: pointer; color: var(--muted); font-family: inherit; font-size: 0.8rem; text-decoration: underline; text-underline-offset: 3px; border: 0; background: transparent; }
.link-btn:hover { color: var(--text); }
.btn:focus-visible, .icon-btn:focus-visible, .link-btn:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.receipt-btn { min-height: 52px; }
.receipt-btn em { display: inline-flex; align-items: center; gap: 5px; padding: 2px 9px; color: var(--ok-text); font-size: 0.68rem; font-style: normal; font-weight: 700; border-radius: 999px; background: color-mix(in srgb, var(--ui-success) 12%, transparent); }
.receipt-btn em i { width: 5px; height: 5px; border-radius: 50%; background: var(--ok); }
.receipt-btn.ready { color: var(--ok-text); border-color: color-mix(in srgb, var(--ui-success) 40%, transparent); background: color-mix(in srgb, var(--ui-success) 7%, transparent); }
.modal-wrapper { position: fixed; z-index: 3000; inset: 0; display: flex; align-items: center; justify-content: center; padding: 18px; background: rgba(0, 0, 0, 0.78); }
.dialog { position: relative; width: min(440px, 100%); max-height: 94vh; overflow-y: auto; padding: 30px 24px 24px; text-align: center; color: var(--text); border: 1px solid var(--line-strong); border-radius: 22px; background: var(--card); box-shadow: 0 30px 80px rgba(0, 0, 0, 0.55); font-family: var(--ff-font-body); }
.dialog h2 { margin: 12px 0 6px; color: var(--title); font-family: var(--ff-font-heading); font-size: 1.5rem; font-weight: 600; letter-spacing: 0.3px; }
.dialog-sub { margin: 0; color: var(--muted); font-size: 0.86rem; }
.dialog-close { position: absolute; top: 12px; right: 12px; width: 36px; height: 36px; display: grid; place-items: center; cursor: pointer; color: var(--muted); border: 1px solid var(--line); border-radius: 10px; background: transparent; }
.dialog-close:hover { color: var(--text); border-color: var(--line-strong); }
.dialog-icon { width: 58px; height: 58px; display: inline-grid; place-items: center; font-size: 1.7rem; border-radius: 18px; }
.dialog-icon.ok { color: var(--ok); background: color-mix(in srgb, var(--ui-success) 12%, transparent); }
.dialog-icon.warn { color: var(--warn); background: color-mix(in srgb, var(--ui-warning) 12%, transparent); }
.dialog-icon.stripe { color: color-mix(in srgb, var(--ui-accent) 35%, #fff); background: color-mix(in srgb, color-mix(in srgb, var(--ui-accent) 70%, #fff) 18%, transparent); }
.dialog-folio { margin: 10px 0 0; color: var(--muted); font-size: 0.84rem; }
.dialog-folio strong { color: var(--title); font-family: var(--ff-font-mono); letter-spacing: 0.5px; }
.dialog-status { margin: 14px 0 0; padding: 10px 14px; color: var(--warn-text); font-size: 0.8rem; line-height: 1.45; border-radius: 10px; background: color-mix(in srgb, var(--ui-warning) 9%, transparent); }
.dialog-status.ok { color: var(--ok-text); background: color-mix(in srgb, var(--ui-success) 9%, transparent); }
.dialog-muted { margin: 16px 0 0; color: var(--muted); font-size: 0.86rem; }
.dialog-error { margin: 16px 0 0; color: color-mix(in srgb, var(--ui-danger) 65%, #fff); font-size: 0.86rem; }
.qr-image { width: min(270px, 100%); aspect-ratio: 1; margin: 16px auto 0; padding: 12px; object-fit: contain; border-radius: 16px; background: #fff; }
.dialog-actions { display: flex; flex-wrap: wrap; justify-content: center; gap: 10px; margin-top: 20px; }
.stripe-qr-frame { width: fit-content; margin: 18px auto 0; padding: 14px; border-radius: 18px; background: #fff; box-shadow: 0 16px 32px -10px rgba(0, 0, 0, 0.6); }
.stripe-qr-frame img { width: 216px; max-width: 100%; display: block; }
.scan-hint { display: inline-flex; align-items: center; gap: 7px; margin: 12px 0 0; color: var(--muted); font-size: 0.78rem; }
.scan-hint i { color: var(--accent); }
.stripe-amount { display: flex; flex-direction: column; gap: 2px; margin-top: 16px; }
.stripe-amount span { color: var(--muted); font-size: 0.7rem; font-weight: 700; letter-spacing: 0.8px; }
.stripe-amount strong { color: var(--title); font-family: var(--ff-font-mono); font-size: 2.1rem; font-weight: 700; letter-spacing: -0.5px; }
.stripe-amount small { color: var(--muted); font-family: var(--ff-font-body); font-size: 0.85rem; font-weight: 600; }
.state-pill { display: inline-flex; align-items: center; gap: 8px; margin-top: 14px; padding: 5px 13px; color: var(--warn-text); font-size: 0.76rem; font-weight: 700; border-radius: 999px; background: color-mix(in srgb, var(--ui-warning) 12%, transparent); }
.state-pill i { width: 7px; height: 7px; border-radius: 50%; background: var(--warn); animation: pulse 1.6s ease-in-out infinite; }
.state-pill.paid { color: var(--ok-text); background: color-mix(in srgb, var(--ui-success) 12%, transparent); }
.state-pill.paid i { background: var(--ok); animation: none; }
@keyframes pulse { 0%, 100% { box-shadow: 0 0 0 0 color-mix(in srgb, var(--ui-warning) 55%, transparent); } 50% { box-shadow: 0 0 0 6px color-mix(in srgb, var(--ui-warning) 0%, transparent); } }
/* Repetida aquí para conservar la prioridad original sobre las reglas anteriores */
.dialog-head p { margin: 5px 0 0; color: var(--muted); font-size: 0.76rem; line-height: 1.5; }

.pop-enter-active, .pop-leave-active { transition: transform 0.25s ease, opacity 0.25s ease, background-color 0.25s ease, border-color 0.25s ease, color 0.25s ease, box-shadow 0.25s ease; }
.pop-enter-from, .pop-leave-to { opacity: 0; transform: scale(0.95); }
@media (max-width: 650px) {
  .reg-page { padding: 14px 12px calc(34px + env(safe-area-inset-bottom, 0px)); }
  .card { padding: 20px 16px 22px; }
  .card-head { flex-wrap: wrap; }
  .membership-card .card-head .grow { flex-basis: calc(100% - 70px); }
  .head-actions { margin-left: auto; }
  .grid-3, .grid-2, .choice-grid { grid-template-columns: minmax(0, 1fr); }
  .segment { flex-direction: column; gap: 3px; height: 54px; font-size: 0.72rem; }
  .segment i { font-size: 1.05rem; }
  .total-box strong { font-size: 1.45rem; }
  .ff-trigger-value { flex-direction: column; align-items: flex-start; gap: 1px; }
  input:not([type='radio']):not([type='file']) { font-size: 1rem; }
  .reg-footer { flex-direction: column-reverse; align-items: stretch; }
  .footer-actions { flex-direction: column-reverse; align-items: stretch; }
  .save-btn { min-width: 0; width: 100%; }
  .receipt-btn { width: 100%; }
}
@media (max-width: 420px) {
  .main-title { font-size: 1.6rem; }
  .dialog-actions .btn { width: 100%; }
}
.curp-lookup { display: inline-flex; gap: 6px; align-items: center; margin-top: 7px; font-size: 0.75rem; color: var(--color-highlight, #d4d4d4); text-decoration: underline; text-underline-offset: 3px; }
.curp-feedback { display: block; margin-top: 5px; font-size: 0.6875rem; color: color-mix(in srgb, var(--ui-danger) 65%, #fff); }
.curp-feedback.curp-valid { color: var(--ui-success); }
.qr-bio { margin: 14px 0 4px; }
.bio-opciones { display: grid; gap: 8px; margin: 4px 0 14px; text-align: left; }
.bio-opcion { display: flex; align-items: flex-start; gap: 10px; padding: 10px 12px; border: 1px solid var(--line, var(--ui-border)); border-radius: 12px; cursor: pointer; }
/* Casilla nativa: anula el estilo de campos de texto de esta pantalla. */
.bio-opciones .bio-opcion input[type='checkbox'] { appearance: none; position: relative; width: 42px; height: 24px; min-width: 42px; margin: 2px 0 0; padding: 0; flex: none; cursor: pointer; border: 0; border-radius: 999px; background: color-mix(in srgb, var(--ui-text) 26%, transparent); box-shadow: none; transition: background-color var(--ui-dur) var(--ui-ease); }
.bio-opciones .bio-opcion input[type='checkbox']::after { content: ''; position: absolute; top: 3px; left: 3px; width: 18px; height: 18px; border-radius: 50%; background: var(--ui-title); transition: transform var(--ui-dur) var(--ui-ease); }
.bio-opciones .bio-opcion input[type='checkbox']:checked { background: var(--ui-primary); }
.bio-opciones .bio-opcion input[type='checkbox']:checked::after { transform: translateX(18px); background: var(--ui-on-primary); }
.bio-opcion > span { flex: 1; min-width: 0; }
.bio-opcion strong { display: block; color: var(--title, var(--ui-title)); font-size: 0.84rem; }
.bio-opcion small { display: block; margin-top: 2px; color: var(--muted, var(--ui-muted)); font-size: 0.74rem; line-height: 1.4; }
.bio-opcion-nota { margin: 0; color: var(--muted, var(--ui-muted)); font-size: 0.74rem; line-height: 1.45; }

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
  #tutorial-step-2 .grid-2, #tutorial-step-3 .grid-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  #tutorial-step-3 .grid-2 .control-icon { display: none; }
  #tutorial-step-3 .grid-2 .control.has-icon input { padding-left: 10px; padding-right: 6px; font-size: .88rem; }
  .method-grid.method-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
  .method-grid.method-grid > button { flex-direction: column; justify-content: flex-start; gap: 6px; min-width: 0; padding: 12px 6px; text-align: center; }
  .method-grid.method-grid > button * { text-align: center; }
}
</style>