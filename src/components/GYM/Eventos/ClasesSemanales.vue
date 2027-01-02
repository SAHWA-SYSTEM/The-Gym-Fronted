<template>
  <component :is="HeadingComponent">
    <NotificationSystem ref="toastRef" />

    <main class="cs-page">
      <div class="cs-wrap">
        <!-- ===================== ENCABEZADO ===================== -->
        <FfEncabezado
          icono="clases"
          :ruta="tx('Agenda / Clases', 'Schedule / Classes')"
          :titulo="tx('Clases', 'Weekly')"
          :acento="tx('semanales', 'classes')"
          :detalle="tx('Cada clase se repite cada semana; solo los lugares fijos se conservan.', 'Each class repeats weekly; only fixed seats are kept.')"
        >
          <div class="top-controls">
            <FfSelector v-if="sedes.length > 1" v-model="sede" class="branch-select" :opciones="sedes.map((s) => ({ valor: s.id, texto: s.nombre }))" :etiqueta="tx('Sucursal', 'Branch')" />
            <div class="week-nav">
              <button type="button" :aria-label="tx('Semana anterior', 'Previous week')" @click="moverSemana(-1)"><i class="bi bi-chevron-left"></i></button>
              <button type="button" class="today" @click="irHoy">{{ rangoTexto || tx('Esta semana', 'This week') }}</button>
              <button type="button" :aria-label="tx('Semana siguiente', 'Next week')" @click="moverSemana(1)"><i class="bi bi-chevron-right"></i></button>
            </div>
          </div>
        </FfEncabezado>

        <!-- Sin sucursales: no hay agenda que mostrar; se explica qué hacer en lugar de un selector vacío. -->
        <div v-if="sinSedes" class="cs-panel">
          <EstadoVista
            estado="vacio"
            :titulo="tx('Aún no hay sucursales registradas.', 'No branches registered yet.')"
            :detalle="roleKey === 'GYM_ACCOUNT'
              ? tx('Las clases se organizan por sucursal. Registra tu primera sede en el Perfil del gimnasio.', 'Classes are organized by branch. Register your first branch in the gym Profile.')
              : tx('Pide al dueño del gimnasio que registre la sucursal o te asigne a una.', 'Ask the gym owner to register the branch or assign you to one.')"
          >
            <FfButton v-if="roleKey === 'GYM_ACCOUNT'" :to="{ name: 'profile' }">{{ tx('Ir al Perfil del gimnasio', 'Go to gym Profile') }}</FfButton>
          </EstadoVista>
        </div>

        <template v-else>
        <div class="bar">
          <FfTabs
            :model-value="vista"
            :etiqueta="tx('Vista de la agenda', 'Schedule view')"
            :pestanas="[
              { valor: 'lista', texto: tx('Lista de lugares', 'Seat list'), icono: 'bi-people' },
              { valor: 'corte', texto: tx('Corte por clase', 'Cash-up by class'), icono: 'bi-cash-stack' },
            ]"
            class="cs-tabs"
            @update:model-value="(v) => (v === 'corte' ? abrirCorte() : (vista = 'lista'))"
          />
          <FfButton v-if="puedeEditarClases" class="add" @click="abrirClase()">
            <template #icono><i class="bi bi-plus-lg" aria-hidden="true"></i></template>
            {{ tx('Nueva clase', 'New class') }}
          </FfButton>
        </div>

        <FfAlert v-if="error" tono="peligro" :titulo="tx('No se pudo cargar la agenda', 'Could not load the schedule')" class="cs-alert">
          {{ error }}
          <template #acciones><FfButton variante="secundario" tamano="sm" @click="reintentar">{{ tx('Reintentar', 'Retry') }}</FfButton></template>
        </FfAlert>

        <!-- KPIs: durante la carga (cambio de sede o semana) conservan su lugar con un esqueleto, sin mostrar ceros falsos. -->
        <FfResumen v-if="resumen.length" :datos="resumen" :cargando="cargandoVista" class="cs-resumen" />

        <!-- ===================== LISTA ===================== -->
        <section v-if="vista === 'lista'">
          <div v-if="cargando && !dias.length" class="days" aria-hidden="true">
            <span v-for="n in 7" :key="n" class="day day-skel"></span>
          </div>
          <div v-else ref="diasRef" class="days" role="tablist">
            <button v-for="d in dias" :key="d.dia" type="button" class="day" :class="{ active: d.dia === diaSel, today: d.fecha === hoy }" @click="diaSel = d.dia">
              <span class="day-name">{{ NOMBRE_DIA[d.dia]!.slice(0, 3) }}</span>
              <strong>{{ d.fecha.slice(8) }}</strong>
              <em>{{ d.clases.length ? d.clases.length + (d.clases.length === 1 ? tx(' clase', ' class') : tx(' clases', ' classes')) : tx('Sin clases', 'No classes') }}</em>
            </button>
          </div>

          <div v-if="cargando" class="class-list" role="status" :aria-label="tx('Cargando clases…', 'Loading classes…')">
            <div v-for="n in 3" :key="n" class="cls cls-skel"></div>
          </div>
          <!-- Semana sin ninguna clase: primer uso de la sucursal. Explica que las clases se repiten cada semana. -->
          <div v-else-if="semanaVacia && !error" class="cs-panel">
            <EstadoVista
              estado="vacio"
              :titulo="tx('Esta sucursal aún no tiene clases.', 'This branch has no classes yet.')"
              :detalle="puedeEditarClases
                ? tx('Crea una clase con su día, horario, coach y cupo: se repite cada semana y aquí verás quién se anota en cada lugar.', 'Create a class with its day, time, coach and capacity: it repeats every week and you will see who books each seat here.')
                : tx('Cuando la gerencia cree las clases, aquí podrás anotar a los clientes en cada lugar.', 'Once management creates classes, you can book clients into each seat here.')"
            >
              <FfButton v-if="puedeEditarClases" @click="abrirClase()">
                <template #icono><i class="bi bi-plus-lg" aria-hidden="true"></i></template>
                {{ tx('Crear la primera clase', 'Create the first class') }}
              </FfButton>
            </EstadoVista>
          </div>
          <div v-else-if="!clasesDelDia.length" class="empty">
            <i class="bi bi-calendar-x"></i>
            <p>{{ tx('No hay clases este día.', 'No classes on this day.') }}</p>
            <button v-if="puedeEditarClases" type="button" class="btn btn-soft" @click="abrirClase()"><i class="bi bi-plus-lg"></i> {{ tx('Crear clase', 'Create class') }}</button>
          </div>

          <div v-else class="class-list">
            <article v-for="c in clasesDelDia" :key="c.id" class="cls" :class="[turno(c.inicio).clase, { open: estaAbierta(c.id) }]">
              <div class="cls-row">
                <div class="cls-time">
                  <strong>{{ hora12(c.inicio) }}</strong>
                  <span>{{ tx('a', 'to') }} {{ hora12(c.fin) }}</span>
                  <em><i class="bi" :class="turno(c.inicio).icon"></i> {{ turno(c.inicio).nombre }}</em>
                </div>

                <div class="cls-info">
                  <h3 :title="c.nombre">{{ c.nombre }}</h3>
                  <p class="cls-coach"><span class="coach-av" aria-hidden="true">{{ iniciales(c.instructor) }}</span><span>{{ c.instructor || tx('Sin instructor', 'No instructor') }}</span></p>
                  <div class="cap">
                    <div class="cap-bar"><i :style="{ width: porcentaje(c) + '%' }"></i></div>
                    <span class="cap-txt"><b>{{ c.ocupados }}</b>/{{ c.capacidad }}</span>
                    <span class="cap-free" :class="{ full: !primerLibre(c) }">{{ primerLibre(c) ? (c.capacidad - c.ocupados) + tx(' libres', ' free') : tx('Llena', 'Full') }}</span>
                  </div>
                  <div v-if="c.fijos || repetidas.has(c.id) || c.en_espera" class="cls-flags">
                    <span v-if="c.fijos" class="tag fijo"><i class="bi bi-pin-angle-fill"></i> {{ c.fijos }} {{ c.fijos === 1 ? tx('fijo', 'fixed') : tx('fijos', 'fixed') }}</span>
                    <span v-if="repetidas.has(c.id)" class="tag warn"><i class="bi bi-exclamation-triangle"></i> {{ tx('Horario encimado', 'Overlapping time') }}</span>
                    <span v-if="c.en_espera" class="tag espera" :title="tx('Socios que se anotaron a la lista de espera desde su app; al liberarse un lugar se avisa al primero.', 'Members on the waitlist from their app; when a seat opens the first one is notified.')">
                      <i class="bi bi-hourglass-split"></i> {{ c.en_espera }} {{ tx('en lista de espera', 'on waitlist') }}
                    </span>
                  </div>
                </div>

                <div class="cls-actions">
                  <button v-if="primerLibre(c) && diaActual!.fecha >= hoy" type="button" class="btn btn-primary sm" @click="abrirReserva(c, diaActual!.fecha)">
                    <i class="bi bi-person-plus"></i><span>{{ tx('Anotar', 'Book') }}</span>
                  </button>
                  <span v-else-if="diaActual!.fecha >= hoy" class="cls-llena" role="note">
                    <i class="bi bi-lock"></i>
                    {{ tx('Clase llena: libera un lugar o sube el cupo para anotar.', 'Class full: free a seat or raise capacity to book.') }}
                  </span>
                  <button type="button" class="btn btn-ghost sm" :aria-expanded="estaAbierta(c.id)" @click="alternarLugares(c.id)">
                    <i class="bi" :class="estaAbierta(c.id) ? 'bi-chevron-up' : 'bi-people'"></i><span>{{ estaAbierta(c.id) ? tx('Ocultar', 'Hide') : tx('Lista', 'List') }}</span>
                  </button>
                  <template v-if="puedeEditarClases">
                    <button type="button" class="icon-btn" :title="tx('Editar clase', 'Edit class')" :aria-label="tx('Editar clase', 'Edit class')" @click="abrirClase(c)"><i class="bi bi-pencil"></i></button>
                    <button type="button" class="icon-btn danger" :title="tx('Eliminar clase', 'Delete class')" :aria-label="tx('Eliminar clase', 'Delete class')" @click="pedirEliminarClase(c)"><i class="bi bi-trash"></i></button>
                  </template>
                </div>
              </div>

              <div v-if="estaAbierta(c.id)" class="cls-body">
                <ol v-if="ocupadosDe(c).length" class="seats">
                  <li v-for="x in ocupadosDe(c)" :key="x.id">
                    <button type="button" class="seat" @click="abrirDetalle(c, x)">
                      <span class="seat-n">{{ x.posicion ? pad(x.posicion) : '+' }}</span>
                      <span class="seat-main">
                        <strong>{{ x.nombre }}</strong>
                        <span class="seat-meta">
                          <span v-if="nombrePaq(x)" class="tag">{{ nombrePaq(x) }}</span>
                          <span v-if="x.fija" class="tag fijo"><i class="bi bi-pin-angle-fill"></i> {{ tx('Fijo', 'Fixed') }}</span>
                          <span v-if="x.asistio" class="tag ok"><i class="bi bi-check-lg"></i> {{ tx('Asistió', 'Attended') }}</span>
                        </span>
                      </span>
                      <span class="seat-pay" :class="estadoPago(x).clase">{{ estadoPago(x).texto }}</span>
                    </button>
                  </li>
                </ol>
                <p v-else class="seats-empty">{{ tx('Nadie anotado todavía.', 'Nobody booked yet.') }}</p>
                <div v-if="libresDe(c).length" class="free">
                  <span class="free-label">{{ tx('Lugares libres', 'Free seats') }}</span>
                  <div class="free-grid">
                    <button v-for="n in libresDe(c)" :key="n" type="button" class="free-seat" :disabled="diaActual!.fecha < hoy"
                      :title="tx(`Anotar en el lugar ${n}`, `Book seat ${n}`)" @click="abrirReserva(c, diaActual!.fecha)">{{ pad(n) }}</button>
                  </div>
                </div>
              </div>
            </article>
          </div>
        </section>

        <!-- ===================== CORTE ===================== -->
        <section v-else>
          <div v-if="cargandoCorte" class="empty"><i class="bi bi-arrow-repeat spin"></i><p>{{ tx('Calculando corte…', 'Calculating cash-up…') }}</p></div>
          <template v-else-if="corte">
            <div v-if="paquetes.length" class="legend">
              <div v-if="leyendaTarifas.length" class="legend-group">
                <span class="legend-title">{{ tx('Tarifas', 'Rates') }}</span>
                <span v-for="p in leyendaTarifas" :key="p.ID_Precio" class="legend-chip"><b v-if="p.Codigo_Paquete">{{ p.Codigo_Paquete }}</b>{{ p.Nombre_Paquete }}<em>{{ money(p.Precio) }}</em></span>
              </div>
              <div v-if="leyendaPromos.length" class="legend-group">
                <span class="legend-title">{{ tx('Promociones', 'Promotions') }}</span>
                <span v-for="p in leyendaPromos" :key="p.ID_Precio" class="legend-chip"><b v-if="p.Codigo_Paquete">{{ p.Codigo_Paquete }}</b>{{ p.Nombre_Paquete }}<em>{{ money(p.Precio) }}</em></span>
              </div>
              <p class="legend-note">{{ tx('Método de pago: EF efectivo · TR transferencia · TJ tarjeta · OT otro', 'Payment method: EF cash · TR transfer · TJ card · OT other') }}</p>
            </div>

            <div v-if="!corte.dias.length" class="empty"><i class="bi bi-receipt"></i><p>{{ tx('Sin reservas registradas esta semana.', 'No bookings recorded this week.') }}</p></div>

            <div v-for="d in corte.dias" :key="d.fecha" class="rep-day">
              <h2 class="day-title">{{ NOMBRE_DIA[d.dia] }} {{ corta(d.fecha) }} <em>{{ money(d.total_dia) }}</em></h2>
              <div class="rep-grid">
                <article v-for="c in d.clases" :key="c.id" class="rep">
                  <header class="rep-head">
                    <div>
                      <strong class="rep-time">{{ hora12(c.hora) }}</strong>
                      <p><i class="bi bi-person-circle"></i> {{ c.instructor }} · {{ c.clase }}</p>
                    </div>
                    <div class="rep-total">
                      <strong>{{ money(c.caja.total) }}</strong>
                      <small>{{ c.personas }} {{ tx('de', 'of') }} {{ c.capacidad }} {{ tx('personas', 'people') }}</small>
                    </div>
                  </header>

                  <div class="rep-list">
                    <div class="rep-cols"><span>#</span><span>{{ tx('Nombre', 'Name') }}</span><span>{{ tx('Paquete', 'Package') }}</span><span>{{ tx('Mét.', 'Meth.') }}</span><span class="end">{{ tx('Importe', 'Amount') }}</span></div>
                    <div v-for="x in personasOrdenadas(c)" :key="x.id" class="rep-row">
                      <span class="rep-n">{{ x.posicion ? pad(x.posicion) : '+' }}</span>
                      <span class="rep-name">
                        {{ x.nombre }}
                        <i v-if="x.fija" class="bi bi-pin-angle-fill pin" :title="tx('Lugar fijo', 'Fixed seat')"></i>
                        <i v-if="x.asistio" class="bi bi-check-circle-fill okc" :title="tx('Asistió', 'Attended')"></i>
                      </span>
                      <span class="rep-pkg"><span v-if="nombrePaq(x)" class="tag">{{ nombrePaq(x) }}</span></span>
                      <span class="rep-met">{{ metodoCorto(x) }}</span>
                      <span class="rep-amt" :class="{ member: x.membresia && !x.monto }">{{ montoCorte(x) }}</span>
                    </div>
                    <p v-if="c.capacidad - c.personas > 0" class="rep-free">{{ c.capacidad - c.personas }} {{ c.capacidad - c.personas === 1 ? tx('lugar libre', 'free seat') : tx('lugares libres', 'free seats') }}</p>
                  </div>

                  <div v-if="c.cobros_por_paquete.length" class="rep-sum">
                    <span class="rep-label">{{ tx('Cobrado por paquete', 'Collected by package') }}</span>
                    <div v-for="p in c.cobros_por_paquete" :key="p.codigo" class="sum-line">
                      <span class="tag">{{ p.codigo === 'SIN' ? tx('Sin paquete', 'No package') : p.codigo }}</span>
                      <small>{{ p.cobradas }} {{ tx('de', 'of') }} {{ p.personas }} {{ p.personas === 1 ? tx('persona', 'person') : tx('personas', 'people') }}</small>
                      <b>{{ money(p.total) }}</b>
                    </div>
                  </div>

                  <div class="rep-cash">
                    <div><small>{{ tx('Efectivo', 'Cash') }}</small><strong>{{ money(c.caja.efectivo) }}</strong></div>
                    <div><small>{{ tx('Otros métodos', 'Other methods') }}</small><strong>{{ money(c.caja.otros_metodos) }}</strong></div>
                    <div class="grand"><small>{{ tx('Corte de la clase', 'Class cash-up') }}</small><strong>{{ money(c.caja.total) }}</strong></div>
                  </div>

                  <div v-if="c.membresias_fijas.length" class="rep-members">
                    <span class="rep-label"><i class="bi bi-patch-check-fill"></i> {{ tx('Con membresía · no suman a la caja', 'With membership · not added to cash') }}</span>
                    <div v-for="m in c.membresias_fijas" :key="m.codigo" class="member-block">
                      <div class="sum-line">
                        <span class="tag fijo">{{ m.codigo === 'SIN' ? m.paquete : m.codigo }}</span>
                        <small>{{ m.paquete }} · {{ m.personas }} {{ m.personas === 1 ? tx('persona', 'person') : tx('personas', 'people') }}</small>
                        <b class="soft">{{ money(m.precio_tarifa) }}</b>
                      </div>
                      <p class="member-names">{{ m.nombres.join(' · ') }}</p>
                    </div>
                  </div>
                </article>
              </div>
            </div>
          </template>
        </section>
        </template>
      </div>
    </main>

    <!-- ===================== MODAL RESERVA ===================== -->
    <Teleport to="body"><transition name="pop">
      <div v-if="modalReserva" class="overlay ff-layer" @click.self="cerrarModales">
        <form class="dialog" role="dialog" aria-modal="true" :aria-label="tx('Anotar en clase', 'Add to class')" @submit.prevent="guardarReserva">
          <header class="dialog-head">
            <span class="head-icon"><i class="bi bi-person-plus"></i></span>
            <div>
              <h2>{{ tx('Anotar en clase', 'Add to class') }}</h2>
              <p>{{ modalReserva.clase.nombre }} · {{ hora12(modalReserva.clase.inicio) }} · {{ corta(modalReserva.fecha) }}</p>
            </div>
            <button type="button" class="dialog-x" :aria-label="tx('Cerrar', 'Close')" @click="cerrarModales"><i class="bi bi-x-lg"></i></button>
          </header>

          <div class="dialog-body">
            <div class="field" data-fito="persona" :data-etiqueta="tx('Persona', 'Person')" v-if="!form.cliente_id">
              <label for="cs-persona">{{ tx('Persona', 'Person') }}</label>
              <div class="control">
                <i class="bi bi-search"></i>
                <input id="cs-persona" v-model="busqueda" type="search" :placeholder="tx('Buscar cliente o escribir nombre', 'Search a client or type a name')" autocomplete="off" @input="buscar" />
              </div>
              <ul v-if="resultados.length" class="results">
                <li v-for="r in resultados" :key="r.id">
                  <button type="button" @click="elegirCliente(r)">
                    <span class="avatar">{{ iniciales(r.nombre) }}</span>
                    <span class="opt-name">{{ r.nombre }}</span>
                    <i class="bi bi-chevron-right"></i>
                  </button>
                </li>
              </ul>
              <p v-if="buscando" class="muted">{{ tx('Buscando…', 'Searching…') }}</p>
              <p v-else-if="esNuevo" class="note info compact"><i class="bi bi-person-badge"></i><span><strong>{{ busqueda.trim() }}</strong> {{ tx('se anotará como visita sin cuenta.', 'will be added as a walk-in without an account.') }}</span></p>
            </div>

            <div v-else class="person">
              <span class="avatar lg">{{ iniciales(form.nombre) }}</span>
              <div>
                <strong>{{ form.nombre }}</strong>
                <small>{{ tx('Cliente registrado', 'Registered client') }}<template v-if="ficha?.estatus"> · {{ ficha.estatus }}</template></small>
              </div>
              <button type="button" class="link" @click="quitarCliente">{{ tx('Cambiar', 'Change') }}</button>
            </div>

            <template v-if="form.cliente_id || esNuevo">
              <!-- paquete propio del cliente -->
              <div v-if="paqueteDelCliente && !otroPaquete" class="field">
                <span class="label">{{ tx('Su paquete', 'Their package') }}</span>
                <div class="package locked">
                  <i class="bi bi-patch-check-fill"></i>
                  <div>
                    <strong>{{ nombrePaquete(paqueteDelCliente) }}</strong>
                    <small>{{ paqueteDelCliente.Periodo }}<template v-if="ficha?.vence"> · {{ tx('vence', 'expires') }} {{ ficha.vence }}</template></small>
                  </div>
                  <em>{{ money(paqueteDelCliente.Precio) }}</em>
                </div>
                <button v-if="paquetesVisita.length" type="button" class="link left" @click="usarVisita">{{ tx('Cobrar como visita en su lugar', 'Charge as a visit instead') }}</button>
              </div>

              <!-- nuevo: solo visitas / sin paquete detectado -->
              <div v-else class="field">
                <span class="label">{{ form.cliente_id && !otroPaquete ? tx('Paquete', 'Package') : tx('Paquete de visita', 'Visit package') }}</span>
                <p v-if="cargandoFichas && form.cliente_id" class="muted">{{ tx('Consultando su paquete…', 'Checking their package…') }}</p>
                <template v-else>
                  <p v-if="form.cliente_id && !paqueteDelCliente" class="note warn compact">
                    <i class="bi bi-info-circle"></i><span>{{ tx('No encontré el paquete de este cliente. Elígelo manualmente.', 'Could not find this client\'s package. Choose it manually.') }}</span>
                  </p>
                  <div v-if="opcionesPaquete.length" class="options" role="radiogroup">
                    <button v-for="p in opcionesPaquete" :key="p.ID_Precio" type="button" role="radio" class="package"
                      :class="{ active: form.precio_id === p.ID_Precio }" :aria-checked="form.precio_id === p.ID_Precio" @click="elegirPaquete(p.ID_Precio)">
                      <i class="bi" :class="form.precio_id === p.ID_Precio ? 'bi-record-circle-fill' : 'bi-circle'"></i>
                      <div><strong>{{ nombrePaquete(p) }}</strong><small>{{ p.Periodo }}</small></div>
                      <em>{{ money(p.Precio) }}</em>
                    </button>
                  </div>
                  <p v-else class="note warn compact"><i class="bi bi-inbox"></i><span>{{ tx('No hay paquetes de visita (periodo Diario) dados de alta.', 'No visit packages (Daily period) have been set up.') }}</span></p>
                  <button v-if="otroPaquete && paqueteDelCliente" type="button" class="link left" @click="usarSuPaquete">{{ tx('Volver a su paquete', 'Back to their package') }}</button>
                </template>
              </div>

              <p v-if="membresiaVencida" class="note warn compact">
                <i class="bi bi-exclamation-triangle"></i><span>{{ tx('Su membresía está', 'Their membership is') }} {{ ficha?.estatus?.toLowerCase() }}. {{ tx('Revisa su pago antes de anotarlo.', 'Check their payment before adding them.') }}</span>
              </p>
            </template>

            <template v-if="paqueteSel && !paqueteSel.Reserva_Fija">
              <div class="field">
                <span class="label">{{ tx('Método de pago', 'Payment method') }}</span>
                <div class="methods" role="radiogroup">
                  <button v-for="m in METODOS" :key="m.value" type="button" role="radio" class="method"
                    :class="{ active: form.metodo === m.value }" :aria-checked="form.metodo === m.value" @click="form.metodo = m.value">
                    <i class="bi" :class="m.icon"></i>{{ m.label }}
                  </button>
                </div>
              </div>
              <div class="field">
                <label for="cs-monto">{{ tx('Importe recibido', 'Amount received') }}</label>
                <div class="control"><i class="bi bi-currency-dollar"></i><input id="cs-monto" v-model.number="form.monto" type="number" inputmode="decimal" min="0" step="0.01" /></div>
              </div>
              <div v-if="form.metodo === 'Transferencia' && form.monto > 0" class="field">
                <label for="cs-folio">{{ tx('Folio de transferencia', 'Transfer reference') }}</label>
                <div class="control"><i class="bi bi-hash"></i><input id="cs-folio" v-model.trim="form.folio" maxlength="120" /></div>
              </div>
            </template>
            <p v-else-if="paqueteSel" class="note info compact"><i class="bi bi-shield-check"></i><span>{{ tx('Membresía con lugar fijo: la clase ya está cubierta, no se cobra aquí.', 'Membership with a fixed seat: the class is already covered, no charge here.') }}</span></p>

            <label v-if="paqueteSel?.Reserva_Fija && form.cliente_id" class="check">
              <input v-model="form.fija" type="checkbox" /> {{ tx('Lugar fijo todas las semanas', 'Fixed seat every week') }}
            </label>
          </div>

          <footer class="dialog-foot">
            <button type="button" class="btn btn-ghost" @click="cerrarModales">{{ tx('Cancelar', 'Cancel') }}</button>
            <button type="submit" class="btn btn-primary" :disabled="guardando || !puedeAnotar">{{ guardando ? tx('Guardando…', 'Saving…') : tx('Anotar', 'Add') }}</button>
          </footer>
        </form>
      </div>
    </transition></Teleport>

    <!-- ===================== MODAL DETALLE ===================== -->
    <Teleport to="body"><transition name="pop">
      <div v-if="detalle" class="overlay ff-layer" @click.self="cerrarModales">
        <div class="dialog" role="dialog" aria-modal="true" :aria-label="detalle.reserva.nombre">
          <header class="dialog-head">
            <span class="avatar lg">{{ iniciales(detalle.reserva.nombre) }}</span>
            <div>
              <h2>{{ detalle.reserva.nombre }}</h2>
              <p>{{ hora12(detalle.clase.inicio) }} · {{ corta(detalle.fecha) }} · {{ tx('lugar', 'seat') }} {{ detalle.reserva.posicion ?? '—' }}</p>
            </div>
            <button type="button" class="dialog-x" :aria-label="tx('Cerrar', 'Close')" @click="cerrarModales"><i class="bi bi-x-lg"></i></button>
          </header>
          <div class="dialog-body">
            <p v-if="etiqueta(detalle.reserva)">{{ tx('Paquete', 'Package') }}: <span class="badge">{{ etiqueta(detalle.reserva) }}</span><span v-if="detalle.reserva.fija"> · {{ tx('lugar fijo', 'fixed seat') }}</span></p>
            <p v-if="detalle.reserva.monto">{{ tx('Pagó', 'Paid') }} {{ money(detalle.reserva.monto) }} ({{ detalle.reserva.metodo }})</p>
            <p v-else-if="detalle.reserva.membresia">{{ tx('Cubierta por membresía.', 'Covered by membership.') }}</p>
            <p v-else>{{ tx('Sin cobro registrado.', 'No payment recorded.') }}</p>
            <button type="button" class="btn btn-primary" :disabled="guardando" @click="marcarAsistencia(!detalle.reserva.asistio)">
              <i class="bi bi-check2-circle"></i> {{ detalle.reserva.asistio ? tx('Quitar asistencia', 'Remove attendance') : tx('Marcar asistencia', 'Mark attendance') }}
            </button>
            <button v-if="!detalle.reserva.monto" type="button" class="btn btn-danger-soft" @click="pedirQuitar(false)">{{ tx('Quitar de esta clase', 'Remove from this class') }}</button>
            <button v-if="detalle.reserva.fija && !detalle.reserva.monto" type="button" class="btn btn-danger-soft" @click="pedirQuitar(true)">{{ tx('Quitar lugar fijo (todas las semanas)', 'Remove fixed seat (every week)') }}</button>
          </div>
        </div>
      </div>
    </transition></Teleport>

    <!-- ===================== MODAL CLASE ===================== -->
    <Teleport to="body"><transition name="pop">
      <div v-if="modalClase" class="overlay ff-layer" @click.self="cerrarModales">
        <form class="dialog" role="dialog" aria-modal="true" :aria-label="modalClase.id ? tx('Editar clase', 'Edit class') : tx('Nueva clase', 'New class')" @submit.prevent="guardarClase">
          <header class="dialog-head">
            <span class="head-icon"><i class="bi bi-calendar-plus"></i></span>
            <div>
              <h2>{{ modalClase.id ? tx('Editar clase', 'Edit class') : tx('Nueva clase', 'New class') }}</h2>
              <p>{{ tx('Se repite cada semana', 'Repeats every week') }}</p>
            </div>
            <button type="button" class="dialog-x" :aria-label="tx('Cerrar', 'Close')" @click="cerrarModales"><i class="bi bi-x-lg"></i></button>
          </header>

          <div class="dialog-body">
            <div class="two">
              <div class="field"><label for="fc-nombre">{{ tx('Nombre', 'Name') }}</label><div class="control"><i class="bi bi-lightning-charge"></i><input id="fc-nombre" v-model="fc.nombre" required maxlength="150" placeholder="Sculpt" /></div></div>
              <SelectorInstructor v-model="fc.instructor" v-model:instructor-id="fc.instructor_id" :sede-id="sede || null" />
            </div>
            <div class="three">
              <div v-for="h in HORAS_CAMPOS" :key="h.campo" class="field" data-fito="hora" :data-etiqueta="h.label" :data-valor="fc[h.campo]" @fito-poner="(e: Event) => horaDictada(h.campo, (e as CustomEvent<string>).detail)">
                <span class="label">{{ h.label }}</span>
                <button type="button" class="picker-btn" :class="{ open: abierto === h.campo }" :aria-expanded="abierto === h.campo" @click="alternarPanel(h.campo)">
                  <i class="bi bi-clock"></i> {{ hora12(fc[h.campo]) }}
                </button>
              </div>
              <div class="field"><label for="fc-cupo">{{ tx('Cupo', 'Capacity') }}</label><input id="fc-cupo" v-model.number="fc.capacidad" type="number" inputmode="numeric" min="1" max="200" required /></div>
            </div>

            <div v-if="abierto === 'inicio' || abierto === 'fin'" class="time-panel">
              <header>
                <strong>{{ abierto === 'inicio' ? tx('Hora de inicio', 'Start time') : tx('Hora de fin', 'End time') }}: {{ hora12(fc[abierto]) }}</strong>
                <div class="ampm">
                  <button v-for="x in ['AM', 'PM']" :key="x" type="button" :class="{ on: partes.ampm === x }" @click="ponerHora({ ampm: x })">{{ x }}</button>
                </div>
              </header>
              <span class="label">{{ tx('Hora', 'Hour') }}</span>
              <div class="grid6">
                <button v-for="n in 12" :key="n" type="button" :class="{ on: partes.h === n }" @click="ponerHora({ h: n })">{{ n }}</button>
              </div>
              <span class="label">{{ tx('Minutos', 'Minutes') }}</span>
              <div class="grid6">
                <button v-for="m in [0, 10, 15, 30, 40, 45]" :key="m" type="button" :class="{ on: partes.m === m }" @click="ponerHora({ m })">:{{ pad(m) }}</button>
              </div>
              <button type="button" class="btn btn-soft" @click="abierto = ''">{{ tx('Listo', 'Done') }}</button>
            </div>

            <div v-if="!modalClase.id" class="field">
              <span class="label">{{ tx('Días', 'Days') }}</span>
              <button type="button" class="picker-btn" :class="{ open: abierto === 'repetir' }" :aria-expanded="abierto === 'repetir'" @click="alternarPanel('repetir')">
                <i class="bi bi-arrow-repeat"></i> {{ REPETIR.find((o) => o.value === fc.repetir)?.label }}
                <i class="bi bi-chevron-down end"></i>
              </button>
              <ul v-if="abierto === 'repetir'" class="menu">
                <li v-for="o in REPETIR" :key="o.value">
                  <button type="button" :class="{ on: fc.repetir === o.value }" @click="elegirRepetir(o.value)">
                    {{ o.label }} <i v-if="fc.repetir === o.value" class="bi bi-check-lg"></i>
                  </button>
                </li>
              </ul>
            </div>

            <div class="chips" data-fito="dias" :data-etiqueta="tx('Días', 'Days')" :data-valor="diasElegidos.join(',')" @fito-poner="(e: Event) => diasDictados((e as CustomEvent<number[]>).detail)">
              <button v-for="(n, k) in NOMBRE_DIA" :key="k" type="button" class="chip" :class="{ on: diasElegidos.includes(String(k)) }"
                :disabled="!modalClase.id && !['uno', 'varios'].includes(fc.repetir)" :aria-pressed="diasElegidos.includes(String(k))" :title="n" @click="tocarDia(String(k))">
                {{ n.slice(0, 3) }}
              </button>
            </div>

            <div class="field"><label for="fc-ubic">{{ tx('Ubicación / sala', 'Location / room') }} <span class="opt">{{ tx('(opcional)', '(optional)') }}</span></label><div class="control"><i class="bi bi-geo-alt"></i><input id="fc-ubic" v-model="fc.ubicacion" maxlength="180" :placeholder="tx('Salón 2', 'Room 2')" /></div></div>
            <div class="field"><label for="fc-desc">{{ tx('Descripción', 'Description') }} <span class="opt">{{ tx('(opcional)', '(optional)') }}</span></label><textarea id="fc-desc" v-model="fc.descripcion" maxlength="1000" rows="2" :placeholder="tx('Qué se trabaja, qué traer, nivel recomendado…', 'What you train, what to bring, recommended level…')"></textarea></div>

            <!-- Medios: mismo flujo y límites que Eventos (/gym/agenda/media) -->
            <div class="field">
              <span class="label">{{ tx('Imágenes y video', 'Images and video') }} <span class="opt">{{ tx('(hasta 3 imágenes de 3 MB y 1 video de 15 MB)', '(up to 3 images of 3 MB and 1 video of 15 MB)') }}</span></span>
              <div class="media-grid">
                <figure v-for="(img, i) in fc.imagenes" :key="img.url" class="media-thumb">
                  <img :src="img.vista" :alt="`${tx('Imagen', 'Image')} ${i + 1}`" />
                  <button type="button" class="media-x" :aria-label="`${tx('Quitar imagen', 'Remove image')} ${i + 1}`" :disabled="!!subiendo" @click="quitarImagen(i)"><i class="bi bi-x-lg"></i></button>
                </figure>
                <figure v-if="fc.video" class="media-thumb video">
                  <video :src="fc.video.vista" muted playsinline preload="metadata"></video>
                  <span class="media-tag"><i class="bi bi-camera-video"></i> Video</span>
                  <button type="button" class="media-x" :aria-label="tx('Quitar video', 'Remove video')" :disabled="!!subiendo" @click="quitarVideo"><i class="bi bi-x-lg"></i></button>
                </figure>
                <label v-if="fc.imagenes.length < 3" class="media-add" :class="{ busy: subiendo }">
                  <input type="file" accept="image/jpeg,image/png,image/webp" :disabled="!!subiendo" @change="elegirArchivo($event, 'image')" />
                  <i class="bi bi-image"></i><span>{{ subiendo === 'image' ? tx('Subiendo…', 'Uploading…') : tx('Agregar imagen', 'Add image') }}</span>
                </label>
                <label v-if="!fc.video" class="media-add" :class="{ busy: subiendo }">
                  <input type="file" accept="video/mp4,video/webm" :disabled="!!subiendo" @change="elegirArchivo($event, 'video')" />
                  <i class="bi bi-camera-video"></i><span>{{ subiendo === 'video' ? tx('Subiendo…', 'Uploading…') : tx('Agregar video', 'Add video') }}</span>
                </label>
              </div>
            </div>

            <p v-if="errorHorario" class="note bad compact" role="alert"><i class="bi bi-clock-history"></i><span>{{ errorHorario }}</span></p>
          </div>

          <footer class="dialog-foot">
            <button type="button" class="btn btn-ghost" @click="cerrarModales">{{ tx('Cancelar', 'Cancel') }}</button>
            <button type="submit" class="btn btn-primary" :disabled="guardando || !!subiendo || !!errorHorario">{{ guardando ? tx('Guardando…', 'Saving…') : subiendo ? tx('Subiendo archivo…', 'Uploading file…') : tx('Guardar', 'Save') }}</button>
          </footer>
        </form>
      </div>
    </transition></Teleport>

    <!-- ===================== CONFIRMACIÓN ===================== -->
    <Teleport to="body"><transition name="pop">
      <div v-if="confirmacion" class="overlay top ff-layer" @click.self="confirmacion = null">
        <div class="dialog small" role="alertdialog" aria-modal="true" :aria-label="confirmacion.titulo">
          <div class="dialog-body center">
            <span class="warn-icon"><i class="bi bi-exclamation-triangle"></i></span>
            <h2>{{ confirmacion.titulo }}</h2>
            <p class="muted">{{ confirmacion.texto }}</p>
          </div>
          <footer class="dialog-foot">
            <button type="button" class="btn btn-ghost" @click="confirmacion = null">{{ tx('Cancelar', 'Cancel') }}</button>
            <button type="button" class="btn btn-danger" :disabled="guardando" @click="confirmar">{{ guardando ? tx('Procesando...', 'Processing...') : tx('Confirmar', 'Confirm') }}</button>
          </footer>
        </div>
      </div>
    </transition></Teleport>
  </component>
</template>

<script setup lang="ts">
import FfSelector from '@/components/ui/FfSelector.vue';
import { ahoraLocal, monedaActual, regionActual } from '@/utils/region';
import FfResumen from '@/components/ui/FfResumen.vue';
import FfEncabezado from '@/components/ui/FfEncabezado.vue';
import SelectorInstructor from '@/components/GYM/Eventos/SelectorInstructor.vue';
import { textoSeguro } from '@/utils/erroresApi';
import { ref, reactive, computed, watch, nextTick, onMounted, onUnmounted, defineAsyncComponent } from 'vue';
import { useRoute } from 'vue-router';
import NotificationSystem from '@/components/Modals/NotificationSystem.vue';
import EstadoVista from '@/components/ui/EstadoVista.vue';
import FfAlert from '@/components/ui/FfAlert.vue';
import FfButton from '@/components/ui/FfButton.vue';
import FfTabs from '@/components/ui/FfTabs.vue';
import { useUiLang } from '@/composables/useUiLang';

type RoleKey = 'GYM_ACCOUNT' | 'GYM_ADMIN' | 'GYM_MANAGER' | 'GYM_RECEPCIONIST';
const HEADINGS: Record<RoleKey, ReturnType<typeof defineAsyncComponent>> = {
  GYM_ACCOUNT: defineAsyncComponent(() => import('@/components/GYM_ACCOUNT/HeadingGYM_ACCOUNT.vue')),
  GYM_ADMIN: defineAsyncComponent(() => import('@/components/GYM_ADMIN/HeadingGYM_ADMIN.vue')),
  GYM_MANAGER: defineAsyncComponent(() => import('@/components/GYM_MANAGER/HeadingGYM_MANAGER.vue')),
  GYM_RECEPCIONIST: defineAsyncComponent(() => import('@/components/GYM_RECEPCIONIST/HeadingGYM_RECEPCIONIST.vue')),
};
const route = useRoute();
const roleKey = computed<RoleKey>(() => {
  const r = String(route?.meta?.allowedRole || sessionStorage.getItem('user_role') || 'GYM_ACCOUNT').trim();
  return (r in HEADINGS ? r : 'GYM_ACCOUNT') as RoleKey;
});
const HeadingComponent = computed(() => HEADINGS[roleKey.value]);
const puedeEditarClases = computed(() => roleKey.value !== 'GYM_RECEPCIONIST');

interface Reserva { id: number; posicion: number | null; cliente_id: number | null; nombre: string; paquete: string | null; paquete_nombre?: string | null; fija: boolean; membresia: boolean; pagado: boolean; asistio: boolean; monto: number | null; metodo: string | null }
interface Clase { id: number; nombre: string; instructor: string; instructor_id?: number | null; inicio: string; fin: string; capacidad: number; ocupados: number; fijos: number; en_espera?: number; reservas: Reserva[]; ubicacion?: string; descripcion?: string; imagenes?: string[]; imagenes_vista?: (string | null)[]; video_url?: string; video_vista?: string | null }
interface Medio { url: string; vista: string }
interface Dia { dia: string; fecha: string; clases: Clase[] }
interface Paquete { ID_Precio: number; Nombre_Paquete: string; Precio: number | string; Periodo: string; Codigo_Paquete: string | null; Reserva_Fija: boolean }
interface Ficha { idCliente: number; idInscripto: number; nombre: string; idPrecio: number; paquete: string; periodo: string; precio: number; estatus: string; vence: string }

const { lang: uiLang, tx } = useUiLang();
const DIAS_ES: Record<string, string> = { monday: 'Lunes', tuesday: 'Martes', wednesday: 'Miércoles', thursday: 'Jueves', friday: 'Viernes', saturday: 'Sábado', sunday: 'Domingo' };
const DIAS_EN: Record<string, string> = { monday: 'Monday', tuesday: 'Tuesday', wednesday: 'Wednesday', thursday: 'Thursday', friday: 'Friday', saturday: 'Saturday', sunday: 'Sunday' };
// Objeto reactivo: se traduce en sitio al cambiar el idioma (ES/EN).
const NOMBRE_DIA = reactive<Record<string, string>>({ ...DIAS_ES });
const SEMANA = Object.keys(NOMBRE_DIA);
const METODOS = reactive([
  { value: 'Efectivo', es: 'Efectivo', en: 'Cash', label: 'Efectivo', icon: 'bi-cash-coin' },
  { value: 'Transferencia', es: 'Transferencia', en: 'Transfer', label: 'Transferencia', icon: 'bi-bank' },
  { value: 'Tarjeta', es: 'Tarjeta', en: 'Card', label: 'Tarjeta', icon: 'bi-credit-card' },
  { value: 'Otro', es: 'Otro', en: 'Other', label: 'Otro', icon: 'bi-three-dots' },
]);

/* ------- API ------- */
const API = String(import.meta.env.VITE_API_URL || '').replace(/\/+$/, '').replace(/\/api$/i, '');
const token = (): string => {
  for (const store of [sessionStorage, localStorage]) {
    for (const key of ['auth_token', 'token', 'access_token', 'gym_token']) {
      const v = store.getItem(key);
      if (v) return v.replace(/^Bearer\s+/i, '');
    }
  }
  return '';
};
const api = async (method: string, path: string, body?: unknown) => {
  const t = token();
  if (!t) throw new Error(tx('Inicia sesión nuevamente.', 'Please sign in again.'));
  const res = await fetch(`${API}/api/gym/${path}`, {
    method,
    headers: { Accept: 'application/json', Authorization: `Bearer ${t}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
    cache: 'no-store',
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const first = data?.errors ? (Object.values(data.errors)[0] as string[])[0] : '';
    throw new Error(first || data.message || `Error HTTP ${res.status}`);
  }
  return data;
};

/* ------- estado ------- */
const toastRef = ref<{ notify: (m: string, t?: string) => void } | null>(null);
const avisar = (m: string, tipo = 'success') => toastRef.value?.notify(m, tipo);

const sedes = ref<{ id: number; nombre: string }[]>([]);
const sede = ref(0);
const semana = ref('');
const dias = ref<Dia[]>([]);
const paquetes = ref<Paquete[]>([]);
const hoy = ref('');
const rango = reactive({ inicio: '', fin: '' });
const diaSel = ref('monday');
const vista = ref<'lista' | 'corte'>('lista');
const cargando = ref(false);
const cargandoCorte = ref(false);
const error = ref('');
const guardando = ref(false);
const corte = ref<any>(null);

/* ------- formatos ------- */
const diaActual = computed(() => dias.value.find((d) => d.dia === diaSel.value));
const clasesDelDia = computed(() => [...(diaActual.value?.clases ?? [])].sort((a, b) => a.inicio.localeCompare(b.inicio)));
const pad = (n: number) => String(n).padStart(2, '0');
const corta = (f: string) => { const [, m, d] = f.split('-'); return `${d}/${m}`; };
const hora12 = (h: string) => { const [hh, mm] = String(h || '').split(':').map(Number); const s = (hh ?? 0) >= 12 ? 'PM' : 'AM'; return `${((hh ?? 0) % 12) || 12}:${pad(mm ?? 0)} ${s}`; };
const money = (n: number | string | null) => new Intl.NumberFormat(regionActual(), { style: 'currency', currency: monedaActual(), currencyDisplay: 'narrowSymbol' }).format(Number(n) || 0);
const iniciales = (n: string) => n.trim().split(/\s+/).slice(0, 2).map((p) => p[0] ?? '').join('').toUpperCase() || '?';
const nombrePaquete = (p: Paquete) => (p.Codigo_Paquete ? `${p.Codigo_Paquete} · ` : '') + p.Nombre_Paquete;
const rangoTexto = computed(() => (rango.inicio ? `${tx('Semana del', 'Week of')} ${corta(rango.inicio)} ${tx('al', 'to')} ${corta(rango.fin)}` : ''));
const porPosicion = (c: Clase, n: number) => c.reservas.find((r) => r.posicion === n);
const sinPosicion = (c: Clase) => c.reservas.filter((r) => !r.posicion || r.posicion > c.capacidad);

/* ------- presentación ------- */
const turno = (h: string) => {
  const n = Number(String(h).slice(0, 2));
  if (n < 12) return { clase: 'turn-am', nombre: tx('Mañana', 'Morning'), icon: 'bi-sunrise' };
  if (n < 19) return { clase: 'turn-pm', nombre: tx('Tarde', 'Afternoon'), icon: 'bi-sun' };
  return { clase: 'turn-night', nombre: tx('Noche', 'Evening'), icon: 'bi-moon-stars' };
};
const porcentaje = (c: Clase) => Math.min(100, Math.round((c.ocupados / (c.capacidad || 1)) * 100));
const primerLibre = (c: Clase) => c.ocupados < c.capacidad;

// Los lugares se muestran abiertos; el botón sirve para ocultarlos.
const abiertas = reactive<Record<number, boolean>>({});
// Cerradas por defecto (la tarjeta queda compacta); si el día tiene una sola clase se abre sola.
const estaAbierta = (id: number) => abiertas[id] ?? clasesDelDia.value.length === 1;
const alternarLugares = (id: number) => { abiertas[id] = !estaAbierta(id); };
// Anotados en orden de lugar (los que no tienen lugar al final) y lugares libres numerados.
const ocupadosDe = (c: Clase) => [
  ...Array.from({ length: c.capacidad }, (_, i) => porPosicion(c, i + 1)).filter((x): x is NonNullable<typeof x> => !!x),
  ...sinPosicion(c),
];
const libresDe = (c: Clase) => Array.from({ length: c.capacidad }, (_, i) => i + 1).filter((n) => !porPosicion(c, n));

/* ------- datos de cada lugar ------- */
const etiqueta = (r: { paquete?: string | null; paquete_nombre?: string | null }) => r.paquete || r.paquete_nombre || '';
// Nombre de la tarifa o promoción tal como se capturó en Tarifas.
const nombrePaq = (r: { paquete?: string | null; paquete_nombre?: string | null }) => r.paquete_nombre || r.paquete || '';
const METODO_CORTO: Record<string, string> = { Efectivo: 'EF', Transferencia: 'TR', Tarjeta: 'TJ', Otro: 'OT' };
const metodoCorto = (r: { metodo: string | null; monto: number | null }) => (r.monto ? (METODO_CORTO[r.metodo ?? ''] ?? '—') : '');
const estadoPago = (r: Reserva) => {
  if (r.monto) return { texto: `${METODO_CORTO[r.metodo ?? ''] ?? ''} ${money(r.monto)}`.trim(), clase: 'paid' };
  if (r.membresia) return { texto: tx('Membresía', 'Membership'), clase: 'member' };
  return { texto: tx('Sin cobro', 'No charge'), clase: 'none' };
};
const personasOrdenadas = (c: any): any[] => [...(c.personas_lista as any[])].sort((x, y) => (x.posicion ?? 999) - (y.posicion ?? 999));
const montoCorte = (r: { monto: number | null; membresia: boolean }) => (r.monto ? money(r.monto) : r.membresia ? 'Membresía' : '—');
const leyendaTarifas = computed(() => paquetes.value.filter((p) => !esPromo(p)));
const leyendaPromos = computed(() => paquetes.value.filter(esPromo));

// Carga visible de la vista actual: mismos esqueletos en KPIs, días y lista (sin desfase entre ellos).
const cargandoVista = computed(() => (vista.value === 'corte' ? cargandoCorte.value : cargando.value));

const resumen = computed(() => {
  if (vista.value === 'corte') {
    if (!corte.value) return [];
    const clases: any[] = corte.value.dias.flatMap((d: any) => d.clases);
    const suma = (f: (c: any) => number) => clases.reduce((a, c) => a + (Number(f(c)) || 0), 0);
    return [
      { etiqueta: tx('Cobrado en la semana', 'Collected this week'), valor: money(corte.value.total_periodo) },
      { etiqueta: tx('Efectivo', 'Cash'), valor: money(suma((c) => c.caja.efectivo)) },
      { etiqueta: tx('Otros métodos', 'Other methods'), valor: money(suma((c) => c.caja.otros_metodos)) },
      { etiqueta: tx('Asistencias', 'Attendance'), valor: String(suma((c) => c.asistieron)) },
    ];
  }
  const lista = clasesDelDia.value;
  const suma = (f: (c: Clase) => number) => lista.reduce((a, c) => a + f(c), 0);
  if (!sede.value) return [];
  return [
    { etiqueta: tx('Clases del día', 'Classes today'), valor: String(lista.length) },
    { etiqueta: tx('Anotados', 'Booked'), valor: String(suma((c) => c.ocupados)) },
    { etiqueta: tx('Lugares libres', 'Free seats'), valor: String(suma((c) => Math.max(0, c.capacidad - c.ocupados))) },
    { etiqueta: tx('Lugares fijos', 'Fixed seats'), valor: String(suma((c) => c.fijos)) },
  ];
});

const diasRef = ref<HTMLElement | null>(null);
const centrarDia = async () => {
  await nextTick();
  const caja = diasRef.value;
  const activo = caja?.querySelector<HTMLElement>('.day.active');
  if (caja && activo) caja.scrollLeft = activo.offsetLeft - caja.offsetLeft - (caja.clientWidth - activo.clientWidth) / 2;
};
watch([diaSel, diasRef, () => dias.value.length], () => void centrarDia());

/* ------- horarios encimados ------- */
const seEnciman = (aIni: string, aFin: string, bIni: string, bFin: string) => {
  const [a1, a2, b1, b2] = [aIni, aFin, bIni, bFin].map((h) => String(h).slice(0, 5)) as [string, string, string, string];
  return a1 === b1 || (a1 < b2 && b1 < a2);
};
const repetidas = computed(() => {
  const ids = new Set<number>();
  const lista = clasesDelDia.value;
  lista.forEach((a, i) => lista.slice(i + 1).forEach((b) => {
    if (seEnciman(a.inicio, a.fin, b.inicio, b.fin)) { ids.add(a.id); ids.add(b.id); }
  }));
  return ids;
});

/* ------- carga ------- */
const sumarDias = (f: string, n: number) => { const d = new Date(`${f}T12:00:00`); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
const moverSemana = (n: number) => { semana.value = sumarDias(rango.inicio || hoy.value, 7 * n); void recargar(); };
const irHoy = () => { semana.value = ''; void recargar(); };

let versionSemana = 0;
const cargarSemana = async () => {
  if (!sede.value) return;
  const version = ++versionSemana;
  cargando.value = !dias.value.length; error.value = '';
  try {
    const d = await api('GET', `clases-semanales?sede_id=${sede.value}${semana.value ? `&semana=${semana.value}` : ''}`);
    if (version !== versionSemana) return;
    dias.value = d.dias; paquetes.value = d.paquetes; hoy.value = d.hoy;
    rango.inicio = d.semana.inicio; rango.fin = d.semana.fin;
    if (!dias.value.some((x) => x.dia === diaSel.value)) diaSel.value = 'monday';
  } catch (e: any) { if (version === versionSemana) error.value = textoSeguro(e); }
  finally { if (version === versionSemana) cargando.value = false; }
};
const cargarCorte = async () => {
  cargandoCorte.value = true; error.value = '';
  try { corte.value = await api('GET', `clases-semanales/corte?sede_id=${sede.value}&desde=${rango.inicio}&hasta=${rango.fin}`); }
  catch (e: any) { error.value = textoSeguro(e); } finally { cargandoCorte.value = false; }
};
const recargar = async () => { await cargarSemana(); if (vista.value === 'corte') await cargarCorte(); };
const abrirCorte = async () => { vista.value = 'corte'; await cargarCorte(); };

const cargarSedes = async () => {
  try {
    const d = await api('GET', 'sedes');
    sedes.value = (Array.isArray(d) ? d : d.sedes || []).map((x: any) => ({ id: Number(x.ID_Sede ?? x.id), nombre: String(x.Sede_Colonia || x.nombre || `Sede ${x.ID_Sede}`) })).filter((x: any) => x.id > 0);
    const guardada = Number(sessionStorage.getItem('selected_sede_id') || localStorage.getItem('selected_sede_id') || 0);
    sede.value = sedes.value.find((s) => s.id === guardada)?.id ?? sedes.value[0]?.id ?? 0;
    sedesCargadas.value = true;
  } catch (e: any) { error.value = textoSeguro(e); }
};
const reintentar = async () => { if (!sedes.value.length) await cargarSedes(); else await recargar(); };
// Estados vacíos de la agenda (ver plantilla): sin sucursales y semana sin ninguna clase.
const sedesCargadas = ref(false);
const sinSedes = computed(() => sedesCargadas.value && !error.value && !sedes.value.length);
const semanaVacia = computed(() => dias.value.length > 0 && dias.value.every((d) => !d.clases.length));

/* ------- fichas de clientes (para saber su paquete) ------- */
const fichas = ref<Ficha[]>([]);
const cargandoFichas = ref(false);
let versionFichas = 0;
const cargarFichas = async () => {
  const version = ++versionFichas;
  fichas.value = [];
  if (!sede.value) return;
  cargandoFichas.value = true;
  try {
    const res = await api('GET', `clientes?sede_id=${sede.value}`);
    const filas = Array.isArray(res) ? res : res?.data || [];
    if (version !== versionFichas) return;
    fichas.value = filas.map((x: any) => ({
      idCliente: Number(x.ID_Cliente), idInscripto: Number(x.ID_Inscripto),
      nombre: [x.Nombre, x.Apellido_P, x.Apellido_M].filter(Boolean).join(' '),
      idPrecio: Number(x.ID_Precio || 0), paquete: x.Nombre_Paquete || '', periodo: x.Periodo || '', precio: Number(x.Precio || 0),
      estatus: x.Estatus || '', vence: x.Fecha_Vencimiento ? corta(String(x.Fecha_Vencimiento).slice(0, 10)) : '',
    }));
  } catch (e: any) { avisar(textoSeguro(e), 'error'); }
  finally { if (version === versionFichas) cargandoFichas.value = false; }
};

/* ------- reserva ------- */
const modalReserva = ref<{ clase: Clase; fecha: string } | null>(null);
const detalle = ref<{ clase: Clase; reserva: Reserva; fecha: string } | null>(null);
const busqueda = ref('');
const buscando = ref(false);
const resultados = ref<{ id: number; nombre: string }[]>([]);
const otroPaquete = ref(false);
const form = reactive({ cliente_id: 0, nombre: '', precio_id: 0, metodo: 'Efectivo', monto: 0, folio: '', fija: false });

const normal = (s: string) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
const esDiario = (p: Paquete) => normal(p.Periodo) === 'diario';
const esPromo = (p: Paquete) => normal(p.Periodo).startsWith('promo');
const paquetesVisita = computed(() => paquetes.value.filter(esDiario));

// El id se compara junto con el nombre para no tomar el paquete de otra persona.
const ficha = computed<Ficha | null>(() => {
  if (!form.cliente_id) return null;
  const nombre = normal(form.nombre);
  const mismos = fichas.value.filter((f) => normal(f.nombre) === nombre);
  return mismos.find((f) => f.idCliente === form.cliente_id)
    ?? mismos.find((f) => f.idInscripto === form.cliente_id)
    ?? (mismos.length === 1 ? mismos[0]! : null);
});
const paqueteDelCliente = computed<Paquete | null>(() => {
  const f = ficha.value;
  if (!f) return null;
  const porId = paquetes.value.find((p) => p.ID_Precio === f.idPrecio);
  if (porId) return porId;
  const porNombre = paquetes.value.filter((p) => normal(p.Nombre_Paquete) === normal(f.paquete) && normal(p.Periodo) === normal(f.periodo));
  return porNombre.find((p) => Number(p.Precio) === f.precio) ?? (porNombre.length === 1 ? porNombre[0]! : null);
});
const esNuevo = computed(() => !form.cliente_id && busqueda.value.trim().length >= 2 && !buscando.value);
const opcionesPaquete = computed(() => {
  if (!form.cliente_id || otroPaquete.value) return paquetesVisita.value;
  return paquetes.value; // cliente cuyo paquete no se pudo identificar
});
const paqueteSel = computed(() => paquetes.value.find((p) => p.ID_Precio === form.precio_id) || null);
const membresiaVencida = computed(() => ['inactivo', 'pendiente'].includes(normal(ficha.value?.estatus || '')) && !otroPaquete.value);
const puedeAnotar = computed(() => (!!form.cliente_id || esNuevo.value) && !!paqueteSel.value);

const elegirPaquete = (id: number) => {
  form.precio_id = id;
  form.fija = false;
  const p = paquetes.value.find((x) => x.ID_Precio === id);
  form.monto = p && !p.Reserva_Fija && esDiario(p) ? Number(p.Precio) : 0;
};
const limpiarPaquete = () => { form.precio_id = 0; form.monto = 0; form.folio = ''; form.fija = false; };
const autoVisita = () => { if (paquetesVisita.value.length === 1) elegirPaquete(paquetesVisita.value[0]!.ID_Precio); };
const usarVisita = () => { otroPaquete.value = true; limpiarPaquete(); autoVisita(); };
const usarSuPaquete = () => { otroPaquete.value = false; if (paqueteDelCliente.value) elegirPaquete(paqueteDelCliente.value.ID_Precio); };

watch(paqueteDelCliente, (p) => { if (p && !otroPaquete.value) elegirPaquete(p.ID_Precio); });
watch(esNuevo, (nuevo) => { if (nuevo && !form.precio_id) autoVisita(); });

const abrirReserva = (clase: Clase, fecha: string) => {
  clearTimeout(timer); versionBusqueda++;
  Object.assign(form, { cliente_id: 0, nombre: '', precio_id: 0, metodo: 'Efectivo', monto: 0, folio: '', fija: false });
  busqueda.value = ''; resultados.value = []; buscando.value = false; otroPaquete.value = false;
  modalReserva.value = { clase, fecha };
  void cargarFichas();
};
let timer: ReturnType<typeof setTimeout> | undefined;
let versionBusqueda = 0;
const buscar = () => {
  const version = ++versionBusqueda;
  form.cliente_id = 0; form.nombre = ''; otroPaquete.value = false; limpiarPaquete();
  clearTimeout(timer);
  const q = busqueda.value.trim();
  if (q.length < 2) { resultados.value = []; buscando.value = false; return; }
  buscando.value = true;
  timer = setTimeout(async () => {
    let lista: { id: number; nombre: string }[] = [];
    try { lista = await api('GET', `clases-semanales/clientes?sede_id=${sede.value}&q=${encodeURIComponent(q)}`); }
    catch (e: any) { avisar(textoSeguro(e), 'error'); }
    if (version !== versionBusqueda) return;
    resultados.value = lista;
    buscando.value = false;
  }, 250);
};
const elegirCliente = (r: { id: number; nombre: string }) => {
  versionBusqueda++; buscando.value = false;
  limpiarPaquete(); otroPaquete.value = false;
  form.cliente_id = r.id; form.nombre = r.nombre; busqueda.value = r.nombre; resultados.value = [];
  if (paqueteDelCliente.value) elegirPaquete(paqueteDelCliente.value.ID_Precio);
};
const quitarCliente = () => { form.cliente_id = 0; form.nombre = ''; busqueda.value = ''; resultados.value = []; otroPaquete.value = false; limpiarPaquete(); };

const guardarReserva = async () => {
  if (!modalReserva.value || guardando.value) return;
  const p = paqueteSel.value;
  if (!puedeAnotar.value || !p) { avisar(tx('Elige la persona y su paquete.', 'Choose the person and their package.'), 'warning'); return; }
  if (!p.Reserva_Fija && form.metodo === 'Transferencia' && form.monto > 0 && !form.folio) { avisar(tx('Captura el folio de la transferencia.', 'Enter the transfer reference.'), 'warning'); return; }
  guardando.value = true;
  try {
    await api('POST', 'clases-semanales/reservar', {
      sede_id: sede.value, actividad_id: modalReserva.value.clase.id, fecha: modalReserva.value.fecha,
      ...(form.cliente_id ? { cliente_id: form.cliente_id } : { nombre: busqueda.value.trim() }),
      precio_id: form.precio_id,
      ...(!p.Reserva_Fija ? { metodo: form.metodo, monto: Number(form.monto) || 0, ...(form.metodo === 'Transferencia' ? { folio: form.folio } : {}) } : {}),
      fija: form.fija,
    });
    modalReserva.value = null;
    avisar(tx('Lugar registrado.', 'Seat booked.'));
    await recargar();
  } catch (e: any) { avisar(textoSeguro(e), 'error'); } finally { guardando.value = false; }
};

const abrirDetalle = (clase: Clase, reserva: Reserva) => { detalle.value = { clase, reserva, fecha: diaActual.value!.fecha }; };

/* ------- confirmaciones ------- */
const confirmacion = ref<{ titulo: string; texto: string; accion: () => Promise<void> } | null>(null);
const confirmar = async () => {
  if (!confirmacion.value || guardando.value) return;
  guardando.value = true;
  try { await confirmacion.value.accion(); }
  catch (e: any) { avisar(textoSeguro(e), 'error'); }
  finally { guardando.value = false; confirmacion.value = null; }
};
const pedirQuitar = (fija: boolean) => {
  const d = detalle.value;
  if (!d) return;
  confirmacion.value = {
    titulo: fija ? tx('Quitar lugar fijo', 'Remove fixed seat') : tx('Quitar de la clase', 'Remove from class'),
    texto: fija ? tx(`¿Quitar el lugar fijo de ${d.reserva.nombre} en todas las semanas?`, `Remove ${d.reserva.nombre}'s fixed seat for every week?`) : tx(`¿Quitar a ${d.reserva.nombre} de esta clase?`, `Remove ${d.reserva.nombre} from this class?`),
    accion: async () => {
      await api('DELETE', `clases-semanales/reservas/${d.reserva.id}?sede_id=${sede.value}&quitar_fija=${fija ? 1 : 0}`);
      detalle.value = null; avisar(tx('Lugar liberado.', 'Seat released.')); await recargar();
    },
  };
};
const marcarAsistencia = async (v: boolean) => {
  if (!detalle.value || guardando.value) return;
  guardando.value = true;
  try {
    await api('PATCH', `clases-semanales/reservas/${detalle.value.reserva.id}/asistencia`, { sede_id: sede.value, asistio: v });
    if (detalle.value) detalle.value.reserva.asistio = v;
    avisar(v ? tx('Asistencia marcada.', 'Attendance marked.') : tx('Asistencia quitada.', 'Attendance removed.'));
    await recargar();
  } catch (e: any) { avisar(textoSeguro(e), 'error'); } finally { guardando.value = false; }
};

/* ------- clases ------- */
const modalClase = ref<{ id: number | null } | null>(null);
const fc = reactive({ nombre: '', instructor: '', instructor_id: null as number | null, capacidad: 14, inicio: '08:00', fin: '09:00', repetir: 'uno', varios: [] as string[], dia: 'monday',
  ubicacion: '', descripcion: '', imagenes: [] as Medio[], video: null as Medio | null });
const subiendo = ref<'' | 'image' | 'video'>('');
const LIMITE_MEDIO = { image: { bytes: 3 * 1024 * 1024, tipos: ['image/jpeg', 'image/png', 'image/webp'], get txt() { return tx('JPG, PNG o WEBP de hasta 3 MB', 'JPG, PNG or WEBP up to 3 MB'); } },
  video: { bytes: 15 * 1024 * 1024, tipos: ['video/mp4', 'video/webm'], get txt() { return tx('MP4 o WEBM de hasta 15 MB', 'MP4 or WEBM up to 15 MB'); } } } as const;
const subirMedio = async (file: File, tipo: 'image' | 'video'): Promise<Medio> => {
  const t = token();
  if (!t) throw new Error(tx('Inicia sesión nuevamente.', 'Please sign in again.'));
  const body = new FormData();
  body.append('archivo', file); body.append('tipo', tipo); body.append('sede_id', String(sede.value));
  const res = await fetch(`${API}/api/gym/agenda/media`, { method: 'POST', headers: { Accept: 'application/json', Authorization: `Bearer ${t}` }, body });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 413) throw new Error(tx('El archivo supera el límite permitido.', 'The file is over the size limit.'));
    throw new Error(String(data?.errors?.archivo?.[0] || data?.message || `Error HTTP ${res.status}`));
  }
  if (!data.url) throw new Error(tx('No se pudo guardar el archivo.', 'The file could not be saved.'));
  return { url: String(data.url), vista: String(data.url_vista || data.url) };
};
const elegirArchivo = async (e: Event, tipo: 'image' | 'video') => {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file || subiendo.value) return;
  const lim = LIMITE_MEDIO[tipo];
  if (!(lim.tipos as readonly string[]).includes(file.type) || file.size > lim.bytes) { avisar(`${tx('Formato no válido: usa', 'Invalid format: use')} ${lim.txt}.`, 'warning'); return; }
  subiendo.value = tipo;
  try {
    const m = await subirMedio(file, tipo);
    if (tipo === 'image') fc.imagenes = [...fc.imagenes, m].slice(0, 3); else fc.video = m;
  } catch (err: any) { avisar(textoSeguro(err), 'error'); } finally { subiendo.value = ''; }
};
const quitarImagen = (i: number) => { fc.imagenes = fc.imagenes.filter((_, k) => k !== i); };
const quitarVideo = () => { fc.video = null; };

const diasElegidos = computed(() => {
  if (modalClase.value?.id || fc.repetir === 'uno') return [fc.dia];
  if (fc.repetir === 'habiles') return SEMANA.slice(0, 5);
  if (fc.repetir === 'sabado') return SEMANA.slice(0, 6);
  if (fc.repetir === 'todos') return SEMANA;
  return fc.varios;
});
const REPETIR = reactive([
  { value: 'uno', es: 'Un solo día', en: 'Single day', label: 'Un solo día' },
  { value: 'habiles', es: 'Lunes a viernes', en: 'Monday to Friday', label: 'Lunes a viernes' },
  { value: 'sabado', es: 'Lunes a sábado', en: 'Monday to Saturday', label: 'Lunes a sábado' },
  { value: 'todos', es: 'Todos los días', en: 'Every day', label: 'Todos los días' },
  { value: 'varios', es: 'Elegir varios días', en: 'Pick several days', label: 'Elegir varios días' },
]);
const HORAS_CAMPOS = reactive([{ campo: 'inicio' as const, es: 'Inicio', en: 'Start', label: 'Inicio' }, { campo: 'fin' as const, es: 'Fin', en: 'End', label: 'Fin' }]);
// Etiquetas de constantes según el idioma activo.
watch(uiLang, (l) => {
  Object.assign(NOMBRE_DIA, l === 'en' ? DIAS_EN : DIAS_ES);
  for (const o of [...METODOS, ...REPETIR, ...HORAS_CAMPOS]) o.label = l === 'en' ? o.en : o.es;
}, { immediate: true });
const abierto = ref<'' | 'inicio' | 'fin' | 'repetir'>('');
const alternarPanel = (k: 'inicio' | 'fin' | 'repetir') => { abierto.value = abierto.value === k ? '' : k; };
const elegirRepetir = (v: string) => {
  fc.repetir = v;
  if (v === 'varios' && !fc.varios.length) fc.varios = [fc.dia];
  abierto.value = '';
};
const tocarDia = (k: string) => {
  if (modalClase.value?.id || fc.repetir === 'uno') fc.dia = k;
  else fc.varios = fc.varios.includes(k) ? fc.varios.filter((d) => d !== k) : [...fc.varios, k];
};
/** Lo que Fito escribe por la persona: la hora y los días de la clase. */
const horaDictada = (campo: 'inicio' | 'fin', hora: string) => {
  fc[campo] = hora;
  const [h = 0, m = 0] = hora.split(':').map(Number);
  if (campo === 'inicio') fc.fin = h < 23 ? `${pad(h + 1)}:${pad(m)}` : '23:59';
};
const diasDictados = (posiciones: number[]) => {
  const elegidos = posiciones.map((i) => SEMANA[i]).filter((d): d is string => Boolean(d));
  if (!elegidos.length) return;
  fc.dia = elegidos[0]!;
  if (modalClase.value?.id) return;
  fc.repetir = elegidos.length === 1 ? 'uno' : 'varios';
  fc.varios = elegidos;
};
const partes = computed(() => {
  const [h = 0, m = 0] = fc[abierto.value === 'fin' ? 'fin' : 'inicio'].split(':').map(Number);
  return { h: h % 12 || 12, m, ampm: h >= 12 ? 'PM' : 'AM' };
});
const ponerHora = (cambio: { h?: number; m?: number; ampm?: string }) => {
  const campo = abierto.value === 'fin' ? 'fin' : 'inicio';
  const v = { ...partes.value, ...cambio };
  const h24 = (v.h % 12) + (v.ampm === 'PM' ? 12 : 0);
  fc[campo] = `${pad(h24)}:${pad(v.m)}`;
  // al mover el inicio, el fin queda una hora después
  if (campo === 'inicio') fc.fin = h24 < 23 ? `${pad(h24 + 1)}:${pad(v.m)}` : '23:59';
};

const errorHorario = computed(() => {
  if (!modalClase.value) return '';
  if (!fc.inicio || !fc.fin) return '';
  if (fc.fin <= fc.inicio) return tx('La hora de fin debe ser posterior a la de inicio.', 'End time must be after start time.');
  const choques: string[] = [];
  for (const d of dias.value) {
    if (!diasElegidos.value.includes(d.dia)) continue;
    const otra = d.clases.find((c) => c.id !== modalClase.value!.id && seEnciman(fc.inicio, fc.fin, c.inicio, c.fin));
    if (otra) choques.push(`${NOMBRE_DIA[d.dia]} (${otra.nombre}, ${hora12(otra.inicio)})`);
  }
  return choques.length ? `${tx('Ese horario ya está ocupado', 'That time is already taken')}: ${choques.join(', ')}.` : '';
});

const abrirClase = (c?: Clase) => {
  Object.assign(fc, c
    ? { nombre: c.nombre, instructor: c.instructor, instructor_id: c.instructor_id ?? null, capacidad: c.capacidad, inicio: c.inicio.slice(0, 5), fin: c.fin.slice(0, 5),
        ubicacion: c.ubicacion || '', descripcion: c.descripcion || '',
        imagenes: (c.imagenes || []).map((url, i) => ({ url, vista: c.imagenes_vista?.[i] || url })),
        video: c.video_url ? { url: c.video_url, vista: c.video_vista || c.video_url } : null }
    : { nombre: '', instructor: '', instructor_id: null, capacidad: 14, inicio: '08:00', fin: '09:00', ubicacion: '', descripcion: '', imagenes: [], video: null });
  Object.assign(fc, { repetir: 'uno', varios: [], dia: diaSel.value });
  abierto.value = '';
  modalClase.value = { id: c?.id ?? null };
};
const guardarClase = async () => {
  if (!modalClase.value || guardando.value || subiendo.value) return;
  if (!diasElegidos.value.length) { avisar(tx('Elige al menos un día.', 'Choose at least one day.'), 'warning'); return; }
  if (errorHorario.value) { avisar(errorHorario.value, 'warning'); return; }
  guardando.value = true;
  try {
    const base = { sede_id: sede.value, nombre: fc.nombre.trim(), instructor: fc.instructor.trim(), instructor_id: fc.instructor_id, capacidad: fc.capacidad, inicio: fc.inicio, fin: fc.fin,
      ubicacion: fc.ubicacion.trim() || null, descripcion: fc.descripcion.trim() || null,
      imagenes: fc.imagenes.map((m) => m.url), video_url: fc.video?.url || null };
    if (modalClase.value.id) await api('PUT', `clases-semanales/clases/${modalClase.value.id}`, { ...base, dia: fc.dia });
    else await api('POST', 'clases-semanales/clases', { ...base, dias: diasElegidos.value });
    modalClase.value = null; avisar(tx('Clase guardada.', 'Class saved.')); await recargar();
  } catch (e: any) { avisar(textoSeguro(e), 'error'); } finally { guardando.value = false; }
};
const pedirEliminarClase = (c: Clase) => {
  confirmacion.value = {
    titulo: tx('Eliminar clase', 'Delete class'),
    texto: tx(`¿Eliminar "${c.nombre}" de las ${hora12(c.inicio)} (${c.instructor}) todas las semanas?`, `Delete "${c.nombre}" at ${hora12(c.inicio)} (${c.instructor}) for every week?`),
    accion: async () => {
      await api('DELETE', `clases-semanales/clases/${c.id}?sede_id=${sede.value}`);
      avisar(tx('Clase eliminada.', 'Class deleted.')); await recargar();
    },
  };
};

/* ------- ciclo de vida ------- */
const cerrarModales = () => { modalReserva.value = null; detalle.value = null; modalClase.value = null; };
const alPresionarTecla = (e: KeyboardEvent) => {
  if (e.key !== 'Escape') return;
  if (confirmacion.value) confirmacion.value = null; else cerrarModales();
};

watch(sede, () => { semana.value = ''; corte.value = null; dias.value = []; cerrarModales(); void recargar(); });
onMounted(async () => {
  window.addEventListener('keydown', alPresionarTecla);
  diaSel.value = ['sunday', ...SEMANA.slice(0, 6)][ahoraLocal().getDay()]!;
  await cargarSedes();
});
onUnmounted(() => { window.removeEventListener('keydown', alPresionarTecla); clearTimeout(timer); });
</script>

<style scoped>
@import url('https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.min.css');
* { box-sizing: border-box; }
.cs-page, .overlay {
  --accent: var(--color-highlight, #ffac70);
  --card: var(--bg-cards, #1b1b2b);
  --text: var(--color-texto-general, #e5e7eb);
  --title: var(--color-titulos, #ffffff);
  --button: var(--color-botones, #ffac70);
  --button-text: var(--color-texto-botones, #1b1b2b);
  --muted: color-mix(in srgb, var(--text) 66%, transparent);
  --line: color-mix(in srgb, var(--text) 11%, transparent);
  --line-strong: color-mix(in srgb, var(--text) 20%, transparent);
  --input-bg: color-mix(in srgb, var(--card) 84%, black);
  --radius: var(--app-border-radius, 16px);
  /* Estados del sistema (--ui-*, system.css) y tonos decorativos de la agenda, declarados una sola vez. */
  --ok: var(--ui-success, #34d399);
  --warn: var(--ui-warning, #fbbf24);
  --danger: var(--ui-danger, #f87171);
  --tono-durazno: var(--ui-accent, #d4d4d4);
  --tono-coral: color-mix(in srgb, var(--danger) 55%, var(--tono-durazno));
  color: var(--text);
  font-family: var(--ff-font-body);
}
.muted { margin: 0; color: var(--muted); font-size: .8rem; line-height: 1.5; }
.hl { color: var(--accent); }
.btn { min-height: 46px; display: inline-flex; align-items: center; justify-content: center; gap: 8px; padding: 0 20px; border: 1px solid transparent; border-radius: 12px; cursor: pointer; font: 700 .86rem 'Inter', sans-serif; transition: filter .18s, transform .18s; }
.btn:hover:not(:disabled) { filter: brightness(1.08); transform: translateY(-1px); }
.btn:disabled { opacity: .45; cursor: not-allowed; }
.btn-primary { color: var(--button-text); background: var(--button); }
.btn-soft { color: var(--accent); border-color: color-mix(in srgb, var(--accent) 45%, transparent); background: color-mix(in srgb, var(--accent) 9%, transparent); }
.btn-ghost { color: var(--muted); border-color: var(--line-strong); background: transparent; }
.btn-danger { color: #fff; background: var(--danger); }
.btn-danger-soft { color: color-mix(in srgb, var(--danger) 60%, #fff); border-color: color-mix(in srgb, var(--danger) 40%, transparent); background: color-mix(in srgb, var(--danger) 10%, transparent); }
.link { padding: 0; color: var(--accent); background: none; border: 0; cursor: pointer; font: 600 .8rem 'Inter', sans-serif; text-decoration: underline; text-underline-offset: 3px; }
.link.left { align-self: flex-start; }
button:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.empty { display: flex; flex-direction: column; align-items: center; gap: 12px; margin-top: 16px; padding: 56px 20px; color: var(--muted); border: 1px dashed var(--line-strong); border-radius: var(--radius); }
.empty > i { font-size: 2rem; }
.empty p { margin: 0; }
.icon-actions { display: flex; gap: 6px; }
.icon-btn { width: 36px; height: 36px; display: grid; place-items: center; color: var(--muted); border: 1px solid var(--line); border-radius: 10px; background: transparent; cursor: pointer; }
.icon-btn:hover { color: var(--accent); border-color: var(--accent); }
.icon-btn.danger:hover { color: var(--danger); border-color: var(--danger); }
.badge { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; display: inline-block; padding: 1px 8px; color: var(--button-text); font-size: .68rem; font-weight: 700; border-radius: 99px; background: var(--accent); }
.note { display: flex; align-items: flex-start; gap: 9px; margin: 0 0 14px; padding: 11px 13px; font-size: .82rem; line-height: 1.45; border: 1px solid; border-radius: 11px; }
.note span { flex: 1; }
.note.compact { margin: 0 0 4px; }
.note.info { color: var(--text); border-color: color-mix(in srgb, var(--accent) 30%, transparent); background: color-mix(in srgb, var(--accent) 7%, transparent); }
.note.warn { color: color-mix(in srgb, var(--warn) 80%, #fff); border-color: color-mix(in srgb, var(--warn) 30%, transparent); background: color-mix(in srgb, var(--warn) 8%, transparent); }
.note.bad { color: color-mix(in srgb, var(--danger) 60%, #fff); border-color: color-mix(in srgb, var(--danger) 35%, transparent); background: color-mix(in srgb, var(--danger) 9%, transparent); }
.overlay { position: fixed; inset: 0; z-index: 9000; display: flex; padding: 18px; overflow-y: auto; background: rgba(0,0,0,.76); backdrop-filter: blur(5px); }
.overlay.top { z-index: 9100; }
.dialog { width: min(500px, 100%); max-height: calc(100dvh - 36px); display: flex; flex-direction: column; margin: auto; overflow: hidden; border: 1px solid var(--line-strong); border-radius: 22px; background: var(--card); box-shadow: 0 30px 80px rgba(0,0,0,.55); }
.dialog.small { width: min(400px, 100%); }
.dialog-head { display: flex; align-items: center; gap: 13px; padding: 18px 20px; border-bottom: 1px solid var(--line); }
.dialog-head > div { flex: 1; min-width: 0; }
.dialog h2 { margin: 0; color: var(--title); font: 400 1.2rem/1.2 'Anton', sans-serif; text-transform: uppercase; }
.dialog-head p { margin: 4px 0 0; color: var(--muted); font-size: .78rem; }
.head-icon { width: 44px; height: 44px; flex-shrink: 0; display: grid; place-items: center; color: var(--accent); font-size: 1.2rem; border-radius: 12px; background: color-mix(in srgb, var(--accent) 13%, transparent); }
.dialog-x { width: 36px; height: 36px; flex-shrink: 0; display: grid; place-items: center; color: var(--muted); border: 1px solid var(--line); border-radius: 10px; background: transparent; cursor: pointer; }
.dialog-body { min-height: 0; display: flex; flex-direction: column; gap: 16px; padding: 20px; overflow-y: auto; }
.dialog-body > * { flex-shrink: 0; }
.dialog-body > p:not(.note):not(.muted) { margin: 0; font-size: .88rem; }
.dialog-body.center { align-items: center; text-align: center; }
.dialog-foot { display: flex; justify-content: flex-end; gap: 10px; padding: 14px 20px; border-top: 1px solid var(--line); }
.warn-icon { width: 58px; height: 58px; display: grid; place-items: center; color: var(--danger); font-size: 1.5rem; border-radius: 50%; background: color-mix(in srgb, var(--danger) 12%, transparent); }
.field { min-width: 0; display: flex; flex-direction: column; gap: 8px; }
.field label, .field .label { color: var(--muted); font-size: .78rem; font-weight: 600; }
input:not([type='checkbox']), select { width: 100%; height: 46px; min-width: 0; padding: 0 13px; color: var(--text); color-scheme: dark; font: 500 .9rem 'Inter', sans-serif; border: 1.5px solid var(--line-strong); border-radius: 12px; outline: none; background: var(--input-bg); }
input:not([type='checkbox']):focus, select:focus { border-color: var(--accent); box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 18%, transparent); }
select { padding-right: 38px; appearance: none; -webkit-appearance: none; cursor: pointer; background: var(--input-bg) url("data:image/svg+xml,%3csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23999' stroke-width='2.4'%3e%3cpath d='m6 9 6 6 6-6'/%3e%3c/svg%3e") no-repeat right 13px center / 16px; }
select option { color: var(--text); background: var(--card); }
.control { position: relative; display: flex; align-items: center; }
.control > i { position: absolute; left: 14px; color: var(--muted); pointer-events: none; }
.control input:not([type='checkbox']) { padding-left: 40px; }
.two { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.three { display: grid; grid-template-columns: 1.3fr 1.3fr .8fr; gap: 12px; }
.chips { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 6px; }
.chip { height: 40px; color: var(--muted); border: 1px solid var(--line-strong); border-radius: 10px; background: var(--input-bg); cursor: pointer; font: 600 .76rem 'Inter', sans-serif; }
.chip.on { color: var(--button-text); border-color: transparent; background: var(--accent); }
.chip:disabled { cursor: default; }
.opt { color: var(--muted); font-weight: 400; opacity: .8; }
.field textarea { width: 100%; min-height: 64px; padding: 10px 12px; color: var(--text); border: 1px solid var(--line-strong); border-radius: 12px; background: var(--input-bg); resize: vertical; font: 400 .88rem 'Inter', sans-serif; }
.field textarea:focus { outline: none; border-color: var(--accent); }
.media-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(104px, 1fr)); gap: 10px; }
.media-thumb { position: relative; margin: 0; aspect-ratio: 4 / 3; overflow: hidden; border: 1px solid var(--line-strong); border-radius: 12px; background: var(--input-bg); }
.media-thumb img, .media-thumb video { width: 100%; height: 100%; object-fit: cover; display: block; }
.media-tag { position: absolute; left: 6px; bottom: 6px; padding: 2px 7px; color: #fff; font-size: .68rem; font-weight: 600; border-radius: 6px; background: rgba(0,0,0,.6); }
.media-x { position: absolute; top: 5px; right: 5px; width: 26px; height: 26px; display: grid; place-items: center; color: #fff; border: 0; border-radius: 8px; background: rgba(0,0,0,.6); cursor: pointer; font-size: .72rem; }
.media-x:hover { background: color-mix(in srgb, var(--danger) 80%, #000); }
.media-add { position: relative; aspect-ratio: 4 / 3; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; padding: 8px; color: var(--muted); text-align: center; border: 1.5px dashed var(--line-strong); border-radius: 12px; cursor: pointer; font-size: .74rem; font-weight: 600; transition: border-color .15s, color .15s; }
.media-add i { font-size: 1.2rem; color: var(--accent); }
.media-add:hover { color: var(--text); border-color: var(--accent); }
.media-add.busy { opacity: .6; cursor: progress; }
.media-add input { position: absolute; width: 1px; height: 1px; opacity: 0; pointer-events: none; }
.results { max-height: 220px; margin: 0; padding: 6px; overflow-y: auto; list-style: none; border: 1px solid var(--line-strong); border-radius: 14px; background: var(--input-bg); }
.results button { width: 100%; display: flex; align-items: center; gap: 10px; padding: 8px; color: inherit; text-align: left; border: 0; border-radius: 10px; background: transparent; cursor: pointer; font: 500 .86rem 'Inter', sans-serif; }
.results button span:nth-child(2) { flex: 1; }
.results button:hover { background: color-mix(in srgb, var(--accent) 13%, transparent); }
.avatar { width: 32px; height: 32px; flex-shrink: 0; display: grid; place-items: center; color: var(--accent); font-size: .74rem; font-weight: 700; border-radius: 10px; background: color-mix(in srgb, var(--accent) 16%, transparent); }
.avatar.lg { width: 44px; height: 44px; font-size: .9rem; border-radius: 12px; }
.person { display: flex; align-items: center; gap: 12px; padding: 12px; border: 1px solid var(--line); border-radius: 14px; background: var(--input-bg); }
.person div { flex: 1; min-width: 0; }
.person strong { display: block; color: var(--title); font-size: .92rem; }
.person small { color: var(--muted); font-size: .74rem; }
.options { max-height: 230px; display: grid; gap: 8px; overflow-y: auto; }
.package { width: 100%; display: flex; align-items: center; gap: 12px; padding: 12px 14px; color: inherit; text-align: left; border: 1.5px solid var(--line-strong); border-radius: 14px; background: var(--input-bg); font-family: var(--ff-font-body); }
button.package { cursor: pointer; }
.package > i { color: var(--accent); }
.package div { flex: 1; min-width: 0; }
.package strong { display: block; color: var(--title); font-size: .86rem; }
.package small { color: var(--muted); font-size: .72rem; }
.package em { color: var(--ok); font: 600 1rem 'Oswald', sans-serif; }
.package.active, .package.locked { border-color: var(--accent); background: color-mix(in srgb, var(--accent) 10%, var(--input-bg)); }
.methods { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
.method { height: 46px; display: flex; align-items: center; justify-content: center; gap: 8px; color: var(--muted); border: 1.5px solid var(--line-strong); border-radius: 12px; background: var(--input-bg); cursor: pointer; font: 600 .82rem 'Inter', sans-serif; }
.method.active { color: var(--accent); border-color: var(--accent); background: color-mix(in srgb, var(--accent) 10%, var(--input-bg)); }
.check { display: flex; align-items: center; gap: 9px; font-size: .84rem; cursor: pointer; }
.check input { width: 18px; height: 18px; accent-color: var(--accent); }
.pop-enter-active, .pop-leave-active { transition: opacity .2s; }
.pop-enter-from, .pop-leave-to { opacity: 0; }
.spin { display: inline-block; animation: spin .8s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }
:deep(.notification-container), :deep(.toast-container) { width: calc(100% - 32px) !important; max-width: 480px !important; left: 50% !important; right: auto !important; transform: translateX(-50%) !important; z-index: 9500 !important; }
.chips-row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; min-height: 30px; margin-bottom: 12px; }
.picker-btn { width: 100%; height: 46px; display: flex; align-items: center; gap: 9px; padding: 0 12px; color: var(--text); white-space: nowrap; border: 1.5px solid var(--line-strong); border-radius: 12px; background: var(--input-bg); cursor: pointer; font: 600 .86rem 'Inter', sans-serif; }
.picker-btn > i:first-child { color: var(--accent); }
.picker-btn .end { margin-left: auto; }
.picker-btn.open { border-color: var(--accent); box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 18%, transparent); }
.time-panel { display: flex; flex-direction: column; gap: 10px; padding: 14px; border: 1px solid color-mix(in srgb, var(--accent) 40%, transparent); border-radius: 16px; background: var(--input-bg); }
.time-panel header { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; font-size: .86rem; }
.time-panel .label { color: var(--muted); font-size: .72rem; font-weight: 700; text-transform: uppercase; }
.grid6 { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 6px; }
.grid6 button, .ampm button { min-height: 38px; color: var(--text); border: 1px solid var(--line); border-radius: 10px; background: var(--card); cursor: pointer; font: 600 .82rem 'Inter', sans-serif; }
.ampm { display: flex; gap: 4px; }
.ampm button { min-width: 52px; }
.grid6 button.on, .ampm button.on { color: var(--button-text); border-color: transparent; background: var(--accent); }
.menu { margin: 0; padding: 6px; list-style: none; border: 1px solid var(--line-strong); border-radius: 14px; background: var(--input-bg); }
.menu button { width: 100%; display: flex; justify-content: space-between; padding: 11px 12px; color: var(--text); text-align: left; border: 0; border-radius: 10px; background: transparent; cursor: pointer; font: 500 .86rem 'Inter', sans-serif; }
.menu button:hover, .menu button.on { color: var(--accent); background: color-mix(in srgb, var(--accent) 12%, transparent); }

/* ===== estructura ===== */
.cs-page { width: 100%; padding: 28px clamp(14px, 3vw, 40px) 64px; }
.cs-wrap { max-width: 1240px; margin: 0 auto; }
.top { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 18px; margin-bottom: 20px; }
.eyebrow { color: var(--accent); font-size: .72rem; font-weight: 700; letter-spacing: .14em; }
.top h1 { margin: 6px 0 8px; color: var(--title); font: 400 clamp(2rem, 5vw, 2.9rem)/1.05 'Anton', sans-serif; text-transform: uppercase; }
.top p { max-width: 540px; margin: 0; color: var(--muted); font-size: .86rem; line-height: 1.55; }
.top-controls { display: flex; flex-wrap: wrap; gap: 10px; }
.branch-select { width: auto !important; min-width: 220px; }
.week-nav { display: flex; overflow: hidden; border: 1.5px solid var(--line-strong); border-radius: 12px; background: var(--input-bg); }
.week-nav button { min-width: 46px; height: 46px; padding: 0 14px; color: var(--text); background: transparent; border: 0; cursor: pointer; font: 600 .84rem 'Inter', sans-serif; }
.week-nav button + button { border-left: 1px solid var(--line); }
.week-nav button:hover { background: color-mix(in srgb, var(--accent) 12%, transparent); }
.week-nav .today { min-width: 170px; }
.bar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 16px; }
.cs-panel { margin-top: 16px; border: 1px dashed var(--line-strong); border-radius: var(--radius); }
.cs-alert { margin-bottom: 16px; }
.cls-llena { display: inline-flex; align-items: center; gap: 6px; max-width: 260px; color: var(--muted); font-size: .76rem; line-height: 1.35; }
.tag.espera { color: var(--warn); background: color-mix(in srgb, var(--warn) 12%, transparent); }
.tone-accent { --tone: var(--accent); } .tone-blue { --tone: var(--tono-durazno); } .tone-green { --tone: var(--ok); } .tone-violet { --tone: var(--tono-coral); }

.days { display: grid; grid-template-columns: repeat(7, minmax(64px, 1fr)); gap: 8px; margin-bottom: 18px; overflow-x: auto; scrollbar-width: none; }
.days::-webkit-scrollbar { display: none; }
.day { display: grid; justify-items: center; gap: 2px; padding: 10px 6px; color: var(--text); border: 1px solid var(--line); border-radius: 14px; background: var(--card); cursor: pointer; font-family: var(--ff-font-body); transition: border-color .15s, transform .15s; }
.day:hover { border-color: var(--line-strong); transform: translateY(-1px); }
.day-name { color: var(--muted); font-size: .7rem; font-weight: 700; letter-spacing: .1em; text-transform: uppercase; }
.day strong { color: var(--title); font: 600 1.5rem/1.1 'Oswald', sans-serif; }
.day em { color: var(--muted); font-size: .66rem; font-style: normal; font-weight: 600; }
.day.today .day-name { color: var(--accent); }
.day.active { border-color: var(--accent); background: color-mix(in srgb, var(--accent) 16%, var(--card)); }
.day.active em { color: var(--accent); }

/* ===== tarjeta de clase: fila compacta de agenda + lista desplegable ===== */
.class-list { display: grid; gap: 12px; }
.cls { --tone: var(--accent); position: relative; overflow: hidden; border: 1px solid var(--line); border-radius: calc(var(--radius) + 2px); background: var(--card); box-shadow: 0 16px 36px -28px rgba(0,0,0,.9); transition: border-color .18s, box-shadow .18s; }
.cls::before { content: ''; position: absolute; inset: 0 auto 0 0; width: 4px; background: var(--tone); }
.cls:hover { border-color: var(--line-strong); }
.cls.open { border-color: color-mix(in srgb, var(--tone) 40%, var(--line)); }
.turn-pm { --tone: var(--tono-durazno); } .turn-night { --tone: var(--tono-coral); }
.cls-row { display: grid; grid-template-columns: 112px minmax(0, 1fr) auto; align-items: center; gap: 18px; padding: 16px 18px 16px 22px; }
.cls-time { display: grid; gap: 2px; padding-right: 18px; border-right: 1px solid var(--line); }
.cls-time strong { color: var(--title); font: 600 1.55rem/1 'Oswald', sans-serif; font-variant-numeric: tabular-nums; white-space: nowrap; }
.cls-time span { color: var(--muted); font-size: .76rem; font-weight: 600; white-space: nowrap; }
.cls-time em { display: inline-flex; align-items: center; gap: 5px; margin-top: 4px; color: var(--tone); font-size: .66rem; font-style: normal; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; }
.cls-info { min-width: 0; display: grid; gap: 7px; }
.cls-info h3 { margin: 0; overflow: hidden; color: var(--title); font: 400 1.2rem/1.15 'Anton', sans-serif; letter-spacing: .02em; text-transform: uppercase; text-overflow: ellipsis; white-space: nowrap; }
.day-skel, .cls-skel { background: linear-gradient(90deg, color-mix(in srgb, var(--text) 5%, transparent), color-mix(in srgb, var(--text) 11%, transparent), color-mix(in srgb, var(--text) 5%, transparent)); background-size: 200% 100%; animation: cs-skel 1.2s linear infinite; }
.day-skel { min-height: 84px; }
.cls-skel { min-height: 112px; }
@keyframes cs-skel { to { background-position: -200% 0; } }
@media (prefers-reduced-motion: reduce) { .day-skel, .cls-skel { animation: none; } }
.cls-coach { display: flex; align-items: center; gap: 8px; margin: 0; min-width: 0; color: var(--text); font-size: .82rem; font-weight: 600; }
.cls-coach > span:last-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.coach-av { width: 24px; height: 24px; flex: none; display: grid; place-items: center; color: var(--card); font-size: .6rem; font-weight: 800; border-radius: 50%; background: var(--tone); }
.cap { display: flex; align-items: center; gap: 10px; max-width: 420px; }
.cap-bar { flex: 1; height: 6px; overflow: hidden; border-radius: 99px; background: var(--line-strong); }
.cap-bar i { display: block; height: 100%; border-radius: 99px; background: var(--tone); transition: width .3s; }
.cap-txt { color: var(--muted); font-size: .78rem; font-variant-numeric: tabular-nums; white-space: nowrap; }
.cap-txt b { color: var(--title); font-weight: 700; }
.cap-free { color: var(--ok); font-size: .74rem; font-weight: 700; white-space: nowrap; }
.cap-free.full { color: var(--danger); }
.cls-flags { display: flex; flex-wrap: wrap; gap: 6px; }
.cls-actions { display: flex; align-items: center; gap: 8px; }
.btn.sm { min-height: 38px; padding: 0 14px; font-size: .8rem; border-radius: 10px; }
.cls-body { display: grid; gap: 14px; padding: 4px 18px 18px 22px; border-top: 1px solid var(--line); animation: cls-in .2s ease; }
@keyframes cls-in { from { opacity: 0; transform: translateY(-4px); } }
.seats { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 300px), 1fr)); gap: 8px; margin: 14px 0 0; padding: 0; list-style: none; }
.seats-empty { margin: 14px 0 0; color: var(--muted); font-size: .84rem; }
.seat { width: 100%; min-height: 52px; display: grid; grid-template-columns: 30px minmax(0, 1fr) auto; align-items: center; gap: 10px; padding: 8px 12px; color: var(--text); text-align: left; border: 1px solid color-mix(in srgb, var(--tone) 30%, var(--line)); border-radius: 12px; background: color-mix(in srgb, var(--tone) 7%, var(--input-bg)); cursor: pointer; font-family: var(--ff-font-body); transition: border-color .15s; }
.seat:hover { border-color: var(--tone); }
.seat-n { width: 30px; height: 30px; display: grid; place-items: center; color: var(--card); font-size: .74rem; font-weight: 700; font-variant-numeric: tabular-nums; border-radius: 9px; background: var(--tone); }
.seat-main { min-width: 0; display: flex; flex-direction: column; gap: 3px; }
.seat-main strong { overflow: hidden; color: var(--title); font-size: .88rem; font-weight: 600; text-overflow: ellipsis; white-space: nowrap; }
.seat-meta { display: flex; flex-wrap: wrap; gap: 5px; }
.seat-pay { font-size: .78rem; font-weight: 700; text-align: right; white-space: nowrap; }
.seat-pay.paid { color: var(--ok); } .seat-pay.member { color: var(--tono-coral); } .seat-pay.none { color: var(--warn); font-weight: 600; }
.free { display: grid; gap: 8px; }
.free-label { color: var(--muted); font-size: .66rem; font-weight: 700; letter-spacing: .09em; text-transform: uppercase; }
.free-grid { display: flex; flex-wrap: wrap; gap: 6px; }
.free-seat { min-width: 40px; height: 34px; padding: 0 8px; color: var(--muted); font: 700 .76rem 'Inter', sans-serif; font-variant-numeric: tabular-nums; border: 1px dashed var(--line-strong); border-radius: 9px; background: transparent; cursor: pointer; transition: color .15s, border-color .15s, background .15s; }
.free-seat:hover:not(:disabled) { color: var(--tone); border-color: var(--tone); border-style: solid; background: color-mix(in srgb, var(--tone) 8%, transparent); }
.free-seat:disabled { opacity: .4; cursor: not-allowed; }
.tag { display: inline-flex; align-items: center; gap: 4px; max-width: 100%; padding: 2px 9px; overflow: hidden; color: var(--text); font-size: .68rem; font-weight: 600; text-overflow: ellipsis; white-space: nowrap; border-radius: 99px; background: var(--line-strong); }
/* "fijo", no "fixed": Tailwind genera la utilidad global .fixed { position: fixed } y la etiqueta se salía del flujo. */
.tag.fijo { color: var(--tono-coral); background: color-mix(in srgb, var(--tono-coral) 16%, transparent); }
.tag.ok { color: var(--ok); background: color-mix(in srgb, var(--ok) 14%, transparent); }
.tag.warn { color: color-mix(in srgb, var(--warn) 80%, #fff); background: color-mix(in srgb, var(--warn) 12%, transparent); }

/* ===== corte ===== */
.legend { display: grid; gap: 10px; margin-bottom: 8px; padding: 16px 18px; border: 1px solid var(--line); border-radius: var(--radius); background: var(--card); }
.legend-group { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.legend-title { min-width: 96px; color: var(--accent); font-size: .68rem; font-weight: 700; letter-spacing: .12em; text-transform: uppercase; }
.legend-chip { display: inline-flex; align-items: center; gap: 7px; padding: 5px 12px; font-size: .78rem; font-weight: 600; border-radius: 99px; background: var(--input-bg); border: 1px solid var(--line); }
.legend-chip b { padding: 1px 7px; color: var(--button-text); font-size: .66rem; border-radius: 99px; background: var(--accent); }
.legend-chip em { color: var(--ok); font-style: normal; font-weight: 700; }
.legend-note { margin: 2px 0 0; color: var(--muted); font-size: .74rem; }
.rep-day { margin-top: 26px; }
.day-title { display: flex; align-items: baseline; gap: 12px; margin: 0 0 14px; color: var(--title); font: 600 1.35rem 'Oswald', sans-serif; letter-spacing: .02em; text-transform: uppercase; }
.day-title em { color: var(--ok); font-style: normal; font-size: 1.05rem; }
.rep-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 500px), 1fr)); gap: 16px; align-items: start; }
.rep { overflow: hidden; border: 1px solid var(--line); border-radius: calc(var(--radius) + 2px); background: var(--card); box-shadow: 0 16px 36px -26px rgba(0,0,0,.9); }
.rep-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; padding: 18px 20px; border-bottom: 1px solid var(--line); background: linear-gradient(135deg, color-mix(in srgb, var(--accent) 14%, var(--card)), var(--card)); }
.rep-time { display: block; color: var(--title); font: 600 2rem/1 'Oswald', sans-serif; }
.rep-head p { display: flex; align-items: center; gap: 7px; margin: 6px 0 0; color: var(--muted); font-size: .8rem; }
.rep-head p i { color: var(--accent); }
.rep-total { text-align: right; }
.rep-total strong { display: block; color: var(--ok); font: 600 1.7rem/1 'Oswald', sans-serif; }
.rep-total small { color: var(--muted); font-size: .72rem; }
.rep-list { padding: 6px 20px 4px; }
.rep-cols, .rep-row { display: grid; grid-template-columns: 26px minmax(0, 1.2fr) minmax(0, 1.5fr) 30px 80px; align-items: center; column-gap: 10px; }
.rep-cols { padding: 10px 0 8px; color: var(--muted); font-size: .64rem; font-weight: 700; letter-spacing: .09em; text-transform: uppercase; border-bottom: 1px solid var(--line-strong); }
.rep-cols .end { text-align: right; }
.rep-row { min-height: 46px; border-bottom: 1px solid var(--line); font-size: .86rem; }
.rep-n { color: var(--muted); font-size: .74rem; font-weight: 700; font-variant-numeric: tabular-nums; }
.rep-name { min-width: 0; overflow: hidden; color: var(--title); font-weight: 600; text-overflow: ellipsis; white-space: nowrap; }
.rep-name .pin { margin-left: 5px; color: var(--tono-coral); font-size: .72rem; }
.rep-name .okc { margin-left: 4px; color: var(--ok); font-size: .72rem; }
.rep-pkg { min-width: 0; }
.rep-met { color: var(--muted); font-size: .76rem; font-weight: 700; }
.rep-amt { text-align: right; color: var(--ok); font-weight: 700; font-variant-numeric: tabular-nums; }
.rep-amt.member { color: var(--tono-coral); font-size: .74rem; }
.rep-free { margin: 0; padding: 12px 0 8px; color: var(--muted); font-size: .76rem; font-style: italic; }
.rep-label { display: flex; align-items: center; gap: 7px; margin-bottom: 8px; color: var(--muted); font-size: .66rem; font-weight: 700; letter-spacing: .09em; text-transform: uppercase; }
.rep-sum { padding: 14px 20px 4px; }
.sum-line { display: flex; align-items: center; gap: 10px; padding: 5px 0; }
.sum-line small { flex: 1; min-width: 0; color: var(--muted); font-size: .76rem; }
.sum-line b { color: var(--ok); font-size: .86rem; }
.sum-line b.soft { color: var(--muted); font-weight: 600; }
.rep-cash { display: grid; grid-template-columns: 1fr 1fr 1.3fr; gap: 10px; margin: 14px 20px 0; padding: 14px; border-radius: 14px; background: var(--input-bg); }
.rep-cash small { display: block; color: var(--muted); font-size: .66rem; font-weight: 600; letter-spacing: .05em; text-transform: uppercase; }
.rep-cash strong { color: var(--title); font: 600 1.1rem 'Oswald', sans-serif; }
.rep-cash .grand strong { color: var(--ok); font-size: 1.45rem; }
.rep-members { margin: 14px 20px 20px; padding: 14px; border: 1px dashed color-mix(in srgb, var(--tono-coral) 45%, transparent); border-radius: 14px; background: color-mix(in srgb, var(--tono-coral) 6%, transparent); }
.rep-members .rep-label { color: var(--tono-coral); }
.member-names { margin: 2px 0 6px; color: var(--muted); font-size: .76rem; line-height: 1.5; }
.rep > :last-child:not(.rep-members) { margin-bottom: 20px; }

@media (max-width: 900px) {
  .cls-row { grid-template-columns: 100px minmax(0, 1fr); }
  .cls-actions { grid-column: 1 / -1; justify-content: flex-end; }
}
@media (max-width: 640px) {
  .cs-page { padding: 16px 11px 44px; }
  .top p { display: none; }
  .top-controls, .branch-select, .week-nav { width: 100% !important; }
  .week-nav .today { flex: 1; min-width: 0; }
  .cs-tabs { width: 100%; }
  .cs-tabs :deep(.ff-ui-tabs__tab) { flex: 1; padding: 0 8px; }
  .add { width: 100%; }
  .days { grid-template-columns: repeat(7, 62px); }
  .cls-row { grid-template-columns: 84px minmax(0, 1fr); gap: 12px; padding: 14px 14px 14px 18px; }
  .cls-time { padding-right: 12px; }
  .cls-time strong { font-size: 1.25rem; }
  .cls-actions { grid-column: 1 / -1; }
  .cls-actions .btn { flex: 1; }
  .cls-body { padding: 2px 14px 14px 18px; }
  .seat { padding: 8px 10px; }
  .legend-title { min-width: 100%; }
  .rep-head, .rep-list, .rep-sum { padding-left: 14px; padding-right: 14px; }
  .rep-cash, .rep-members { margin-left: 14px; margin-right: 14px; }
  .rep-cols, .rep-row { grid-template-columns: 24px minmax(0, 1fr) 70px 78px; column-gap: 8px; }
  .rep-cols span:nth-child(4), .rep-row .rep-met { display: none; }
  .rep-cash { grid-template-columns: 1fr 1fr; } .rep-cash .grand { grid-column: 1 / -1; }
  .two { grid-template-columns: minmax(0, 1fr); }
  .overlay { padding: 0; }
  .dialog, .dialog.small { width: 100%; max-height: 90dvh; margin: auto; border-radius: 22px; }
  .dialog-foot .btn { flex: 1; }
  input:not([type='checkbox']), select { font-size: 1rem; }
  .three { grid-template-columns: 1fr 1fr; } .three .field:last-child { grid-column: 1 / -1; }
}
@media (prefers-reduced-motion: reduce) { * { transition: none !important; animation: none !important; } }

/* Agenda del día: una sola lista, con la hora como guía y el cupo a la vista. */
.cs-resumen { margin-bottom: 16px; }
.class-list { gap: 0 !important; overflow: hidden; border: 1px solid var(--line); border-radius: var(--ui-radius-lg); background: var(--card); }
.class-list .cls { border: 0; border-radius: 0; background: transparent; box-shadow: none; }
.class-list .cls + .cls { border-top: 1px solid var(--line); }
.class-list .cls::before { display: none; }
.class-list .cls:hover, .class-list .cls.open { background: color-mix(in srgb, var(--text) 3%, transparent); }
.class-list .cls-info h3 { font: 600 1.2rem/1.25 var(--ff-font-heading); letter-spacing: 0; text-transform: none; white-space: normal; }
.class-list .cls-time em { font-size: .76rem; letter-spacing: 0; text-transform: none; }
.class-list .cls-time span { font-size: .82rem; }
.class-list .cls-coach { font-size: .88rem; }
.class-list .cap-free { font-size: .86rem; }
.days .day-name { font-size: .78rem; letter-spacing: 0; text-transform: capitalize; }
.days .day em { font-size: .74rem; }
@media (max-width: 640px) {
  .bar { gap: 10px; }
  .days { grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 5px; }
  .days .day { padding: 9px 0; border-radius: 12px; }
  .days .day strong { font-size: 1.2rem; }
  .days .day em { max-width: 100%; overflow: hidden; font-size: 0; }
  .days .day em::first-letter { font-size: .74rem; }
}
.ff-enc.ff-enc { margin-bottom: 18px; }
</style>