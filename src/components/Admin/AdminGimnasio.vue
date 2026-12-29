<script setup lang="ts">
/** Ficha de un gimnasio: su mensualidad, sus pagos y lo que se puede hacer con la cuenta. Todo lo decide y lo comprueba el servidor. */
import { computed, reactive, ref } from 'vue';
import EstadoVista from '@/components/ui/EstadoVista.vue';
import FfButton from '@/components/ui/FfButton.vue';
import FfDialogo from '@/components/ui/FfDialogo.vue';
import FfField from '@/components/ui/FfField.vue';
import FfOpciones from '@/components/ui/FfOpciones.vue';
import FfSelector from '@/components/ui/FfSelector.vue';
import AdminIcono, { type NombreIcono } from './AdminIcono.vue';
import AdminMarca from './AdminMarca.vue';
import { PLANES } from '@/landing/planes';
import { esPermanente, etiqueta, fecha, nombreEstado, nombreMetodo, nombrePlan, pedir, pesos, queda, recordatorio, tonoEstado, vencimiento, type Ficha, type Gym, type Metodo, type Movimiento, type Pago } from './adminApi';
import { tx } from '@/composables/useUiLang';
import { ErrorPeticionApi, nuevaClaveIdempotencia } from '@/utils/apiCliente';
import { textoSeguro } from '@/utils/erroresApi';
import { emitirNotificacion } from '@/utils/notificacionesBus';

const props = defineProps<{ gym: Gym; cobrar: boolean }>();
const emit = defineEmits<{ cambio: []; cerrar: [] }>();
type Modo = 'ver' | 'pago' | 'editar' | 'activar' | 'pausar' | 'bloquear' | 'eliminar' | 'borrar' | 'anular';

const g = ref<Gym>(props.gym), pagos = ref<Pago[]>([]), movimientos = ref<Movimiento[]>([]), cargando = ref(true), fallo = ref('');
const modo = ref<Modo>('ver'), anulado = ref<Pago | null>(null);
const hoy = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const f = reactive({ plan: '', meses: '1', monto: '' as string | number | null, metodo: 'Transferencia' as Metodo, pagado: '', hasta: '' as string | null, motivo: '', nombre: '', clave: '', ref: '', guardando: false, error: '', campos: {} as Record<string, string> });

function poner(d: Ficha) { g.value = d.gimnasio; pagos.value = d.pagos; movimientos.value = d.movimientos; }
async function cargar() {
  cargando.value = true; fallo.value = '';
  try { poner(await pedir<Ficha>(`gimnasios/${props.gym.id}`)); } catch (e) { fallo.value = textoSeguro(e, tx('No se pudo cargar este gimnasio.', 'This gym could not be loaded.')); } finally { cargando.value = false; }
}
void cargar();

const precio = (plan: string, meses: string) => (PLANES.find((p) => p.id === plan)?.precio ?? 0) * (esPermanente(plan) ? 1 : Number(meses));
function ir(m: Modo) {
  // De prueba se pasa al primer plan de pago; los demás siguen con el suyo.
  const plan = m === 'pago' && g.value.plan === 'prueba' ? 'basica' : g.value.plan;
  Object.assign(f, { plan, meses: '1', monto: precio(plan, '1'), pagado: hoy(), hasta: g.value.vigente_hasta ?? '', motivo: '', nombre: '', clave: '', ref: nuevaClaveIdempotencia(), error: '', campos: {} });
  modo.value = m;
}
if (props.cobrar) ir('pago');
const cambiarPlan = (p: string) => { f.plan = p; f.monto = precio(p, f.meses); };
const cambiarMeses = (m: string) => { f.meses = m; f.monto = precio(f.plan, m); };

const MESES = computed(() => ['1', '3', '6', '12'].map((valor) => ({ valor, texto: valor === '1' ? tx('1 mes', '1 month') : tx(`${valor} meses`, `${valor} months`) })));
const METODOS = computed(() => (['Transferencia', 'Efectivo', 'Tarjeta', 'Otro'] as Metodo[]).map((valor) => ({ valor, texto: nombreMetodo(valor) })));
const planes = (conPrueba: boolean) => PLANES.filter((p) => conPrueba || p.tipo !== 'prueba').map((p) => ({ valor: p.id, texto: p.nombre() }));

const ACCION = computed(() => ({
  activar: g.value.estado === 'Eliminado'
    ? { boton: tx('Recuperar gimnasio', 'Restore gym'), texto: tx('Sale de la papelera con todos sus datos. Si su mensualidad ya venció, entra cuando registres su pago.', 'It leaves the trash with all its data. If its fee has expired, it gets in once you record a payment.'), peligro: false }
    : { boton: tx('Activar gimnasio', 'Activate gym'), texto: g.value.estado === 'Pausado' ? tx('Vuelve a entrar y se le devuelven los días que estuvo en pausa.', 'It gets back in, with the paused days given back.') : tx('Todo su equipo y sus socios vuelven a entrar.', 'All its staff and members get back in.'), peligro: false },
  pausar: { boton: tx('Pausar gimnasio', 'Pause gym'), texto: tx('Nadie del gimnasio entra mientras dure la pausa. Los días que le quedan no se pierden.', 'Nobody from the gym gets in during the pause. Its remaining days are not lost.'), peligro: false },
  bloquear: { boton: tx('Bloquear gimnasio', 'Block gym'), texto: tx('Nadie del gimnasio entra hasta que lo actives, y sus días siguen corriendo. Sus datos se conservan.', 'Nobody from the gym gets in until you activate it, and its days keep running. Its data is kept.'), peligro: true },
  eliminar: { boton: tx('Mandar a la papelera', 'Move to trash'), texto: tx('Se cierran sus sesiones y deja de aparecer en la lista. Puedes recuperarlo desde la papelera cuando quieras.', 'Its sessions are closed and it leaves the list. You can restore it from the trash at any time.'), peligro: true },
  borrar: { boton: tx('Borrar para siempre', 'Delete forever'), texto: tx('Se borran sus sucursales, socios, pagos y fotos. No se puede deshacer. En tu panel solo queda lo que te pagó.', 'Its branches, members, payments and photos are deleted. This cannot be undone. Only what it paid you stays in your panel.'), peligro: true },
}));
const accion = computed(() => (modo.value in ACCION.value ? ACCION.value[modo.value as keyof typeof ACCION.value] : null));
const listo = computed(() => modo.value === 'pago' || (Boolean(f.clave) && (modo.value !== 'borrar' || Boolean(f.nombre.trim()))));

async function guardar() {
  if (f.guardando || !listo.value) return;
  f.guardando = true; f.error = ''; f.campos = {};
  const u = `gimnasios/${g.value.id}`, m = modo.value, password_actual = f.clave;
  try {
    const d = await (m === 'pago' ? pedir<Ficha & { message: string }>(`${u}/pagos`, { body: { ref: f.ref, plan: f.plan, meses: Number(f.meses), monto: Number(f.monto), metodo: f.metodo, pagado_en: f.pagado, nota: f.motivo } })
      : m === 'editar' ? pedir<Ficha & { message: string }>(u, { method: 'PATCH', body: { plan: f.plan, vigente_hasta: f.hasta, motivo: f.motivo, password_actual } })
        : m === 'anular' ? pedir<Ficha & { message: string }>(`${u}/pagos/${anulado.value!.id}/anular`, { body: { password_actual } })
          : m === 'borrar' ? pedir<{ message: string }>(u, { method: 'DELETE', body: { nombre: f.nombre, password_actual } })
            : pedir<Ficha & { message: string }>(`${u}/estado`, { body: { accion: m, motivo: f.motivo, password_actual } }));
    emitirNotificacion(d.message, 'success');
    emit('cambio');
    if ('pagos' in d) { poner(d as Ficha & { message: string }); modo.value = 'ver'; } else emit('cerrar');
  } catch (e) {
    if (e instanceof ErrorPeticionApi) f.campos = e.campos;
    if (!Object.keys(f.campos).length) f.error = textoSeguro(e, tx('No se pudo guardar el cambio.', 'The change could not be saved.'));
  } finally { f.guardando = false; f.clave = ''; }
}

/** Lo que se puede hacer con la cuenta según cómo está. */
const acciones = computed(() => {
  const e = g.value.estado, l: { modo: Modo; icono: NombreIcono; texto: string; peligro?: boolean }[] = [];
  if (e !== 'Activo' && e !== 'Vencido') l.push({ modo: 'activar', icono: 'activar', texto: e === 'Eliminado' ? tx('Recuperar', 'Restore') : tx('Activar', 'Activate') });
  if (e === 'Eliminado') return l;
  l.push({ modo: 'editar', icono: 'editar', texto: tx('Cambiar plan o fecha', 'Change plan or date') });
  if (e !== 'Pausado') l.push({ modo: 'pausar', icono: 'pausar', texto: tx('Pausar', 'Pause') });
  if (e !== 'Suspendido') l.push({ modo: 'bloquear', icono: 'bloquear', texto: tx('Bloquear', 'Block'), peligro: true });
  l.push({ modo: 'eliminar', icono: 'eliminar', texto: tx('Eliminar', 'Delete'), peligro: true });
  return l;
});
const primerVivo = computed(() => pagos.value.find((p) => !p.anulado)?.id);
const deQueAQue = (m: Movimiento) => Object.entries(m.cambios).map(([k, [a, b]]) => (k === 'estado' ? `${nombreEstado(a ?? '')} → ${nombreEstado(b ?? '')}` : k === 'plan' ? `${nombrePlan(a ?? '')} → ${nombrePlan(b ?? '')}` : `${tx('Vigencia', 'Valid until')}: ${fecha(a)} → ${fecha(b)}`)).join(' · ');
/** Los motivos que pone el servidor solo se traducen aquí; los escritos a mano se ven tal cual. */
const motivoDe = (m: string) => (m === 'Pago registrado' ? tx('Pago registrado', 'Payment recorded') : m === 'Pago anulado' ? tx('Pago anulado', 'Payment voided') : m);
</script>

<template>
  <FfDialogo :titulo="g.nombre" :subtitulo="[g.propietario, g.correo, g.celular].filter(Boolean).join(' · ')" ancho="lg" :ocupado="f.guardando" @cerrar="emit('cerrar')">
    <form v-if="modo !== 'ver'" id="ag-form" class="ag" @submit.prevent="guardar">
      <template v-if="modo === 'pago'">
        <h3>{{ tx('Registrar pago', 'Record payment') }}</h3>
        <p class="ag-info">{{ tx('Los meses se suman desde el día en que vence, o desde hoy si ya venció. La cuenta queda activa.', 'Months are added from the expiry date, or from today if it already expired. The account becomes active.') }}</p>
        <FfSelector :model-value="f.plan" :opciones="planes(false)" :etiqueta="tx('Plan', 'Plan')" con-etiqueta @update:model-value="cambiarPlan" />
        <FfOpciones v-if="!esPermanente(f.plan)" :model-value="f.meses" :etiqueta="tx('Meses que paga', 'Months paid')" :opciones="MESES" :columnas="4" @update:model-value="cambiarMeses" />
        <div class="ag-dos">
          <FfField v-model="f.monto" type="number" inputmode="decimal" min="0" step="0.01" prefix="$" suffix="MXN" :label="tx('Cuánto pagó', 'Amount paid')" :error="f.campos.monto" required />
          <FfField v-model="f.pagado" type="date" :max="hoy()" :label="tx('Día del pago', 'Payment date')" :error="f.campos.pagado_en" required />
        </div>
        <FfOpciones v-model="f.metodo" :etiqueta="tx('Forma de pago', 'Payment method')" :opciones="METODOS" :columnas="4" />
        <FfField v-model="f.motivo" :maxlength="200" :label="tx('Nota (opcional)', 'Note (optional)')" :error="f.campos.nota" />
      </template>
      <template v-else-if="modo === 'editar'">
        <h3>{{ tx('Cambiar plan o fecha', 'Change plan or date') }}</h3>
        <p class="ag-info">{{ tx('Úsalo para dar días de cortesía o corregir un dato. Si te pagó, mejor registra el pago.', 'Use it to give free days or fix a mistake. If they paid you, record the payment instead.') }}</p>
        <div class="ag-dos">
          <FfSelector v-model="f.plan" :opciones="planes(true)" :etiqueta="tx('Plan', 'Plan')" con-etiqueta />
          <FfField v-model="f.hasta" type="date" :label="tx('Vigente hasta (vacío: sin límite)', 'Valid until (empty: no limit)')" :error="f.campos.vigente_hasta" />
        </div>
        <FfField v-model="f.motivo" :maxlength="200" :label="tx('Motivo (opcional)', 'Reason (optional)')" :error="f.campos.motivo" />
      </template>
      <template v-else-if="modo === 'anular' && anulado">
        <h3>{{ tx('Anular pago', 'Void payment') }}</h3>
        <p class="ag-info">{{ pesos(anulado.monto) }} · {{ fecha(anulado.pagado_en) }}. {{ tx('Deja de contar y la cuenta regresa a la fecha que tenía antes.', 'It stops counting and the account goes back to its previous date.') }}</p>
      </template>
      <template v-else-if="accion">
        <h3>{{ accion.boton }}</h3>
        <p class="ag-info">{{ accion.texto }}</p>
        <FfField v-if="modo === 'borrar'" v-model="f.nombre" autocomplete="off" :label="`${tx('Para confirmar, escribe', 'To confirm, type')}: ${g.nombre}`" :error="f.campos.nombre" />
        <FfField v-else v-model="f.motivo" :maxlength="200" :label="modo === 'activar' ? tx('Motivo (opcional)', 'Reason (optional)') : tx('Motivo (lo verá el propietario)', 'Reason (the owner will see it)')" :error="f.campos.motivo" />
      </template>
      <FfField v-if="modo !== 'pago'" v-model="f.clave" type="password" autocomplete="current-password" :label="tx('Tu contraseña, para confirmar', 'Your password, to confirm')" :error="f.campos.password_actual" />
      <p v-if="f.error" class="ag-error" role="alert">{{ f.error }}</p>
    </form>

    <EstadoVista v-else-if="fallo" estado="error" :detalle="fallo" @reintentar="cargar" />
    <div v-else class="ag">
      <section class="ag-cobro" :style="{ '--tono': `var(--ui-${tonoEstado(g)})` }">
        <AdminMarca :id="g.id" :nombre="g.nombre" />
        <div><span class="ag-etq">{{ etiqueta(g) }}</span><strong>{{ vencimiento(g) }}</strong><small v-if="g.vigente_hasta">{{ fecha(g.vigente_hasta) }}</small></div>
        <span class="ag-barra" aria-hidden="true"><i :style="{ '--v': queda(g) }"></i></span>
        <dl>
          <div><dt>{{ tx('Plan', 'Plan') }}</dt><dd>{{ nombrePlan(g.plan) }}</dd></div>
          <div><dt>{{ tx('Sucursales', 'Branches') }}</dt><dd>{{ g.sedes }}</dd></div>
          <div><dt>{{ tx('Socios', 'Members') }}</dt><dd>{{ g.socios }}</dd></div>
          <div><dt>{{ tx('Se registró el', 'Signed up on') }}</dt><dd>{{ fecha(g.creado_en) }}</dd></div>
          <div><dt>{{ tx('Último movimiento', 'Last activity') }}</dt><dd>{{ g.ultimo_uso ? fecha(g.ultimo_uso) : tx('Todavía no la usa.', 'Not used yet.') }}</dd></div>
        </dl>
      </section>
      <p v-if="g.motivo && !['Activo', 'Vencido'].includes(g.estado)" class="ag-info">{{ tx('Motivo', 'Reason') }}: {{ g.motivo }}</p>

      <div class="ag-acciones">
        <a v-if="recordatorio(g)" class="wa" :href="recordatorio(g)" target="_blank" rel="noopener noreferrer"><AdminIcono nombre="whatsapp" />{{ tx('Recordar por WhatsApp', 'Remind on WhatsApp') }}</a>
        <button v-for="a in acciones" :key="a.modo" type="button" :class="{ peligro: a.peligro }" @click="ir(a.modo)"><AdminIcono :nombre="a.icono" />{{ a.texto }}</button>
      </div>

      <section>
        <h3>{{ tx('Pagos', 'Payments') }}</h3>
        <EstadoVista v-if="cargando" estado="cargando" compacto />
        <p v-else-if="!pagos.length" class="ag-info">{{ tx('Todavía no registras ningún pago de este gimnasio.', 'You have not recorded any payment from this gym yet.') }}</p>
        <ul v-else class="ag-lista">
          <li v-for="p in pagos" :key="p.id" :class="{ anulado: p.anulado }">
            <span><b>{{ pesos(p.monto) }}</b> · {{ nombrePlan(p.plan) }}<small>{{ [fecha(p.pagado_en), nombreMetodo(p.metodo), p.nota].filter(Boolean).join(' · ') }}</small></span>
            <span>{{ p.anulado ? tx('Anulado', 'Voided') : p.hasta ? `${tx('Cubre hasta', 'Covers until')} ${fecha(p.hasta)}` : tx('Sin fecha límite', 'No end date') }}</span>
            <FfButton v-if="p.id === primerVivo && g.estado !== 'Eliminado'" variante="enlace" tamano="sm" @click="anulado = p; ir('anular')">{{ tx('Anular', 'Void') }}</FfButton>
          </li>
        </ul>
      </section>
      <section v-if="movimientos.length">
        <h3>{{ tx('Cambios anteriores', 'Previous changes') }}</h3>
        <ul class="ag-lista"><li v-for="m in movimientos" :key="m.id"><span>{{ deQueAQue(m) }}<small>{{ [fecha(m.creado_en), m.actor, motivoDe(m.motivo)].filter(Boolean).join(' · ') }}</small></span></li></ul>
      </section>
    </div>

    <template #pie>
      <template v-if="modo === 'ver'">
        <FfButton v-if="g.estado === 'Eliminado'" variante="peligro" @click="ir('borrar')">{{ tx('Borrar para siempre', 'Delete forever') }}</FfButton>
        <FfButton v-else @click="ir('pago')">{{ tx('Registrar pago', 'Record payment') }}</FfButton>
      </template>
      <template v-else>
        <FfButton variante="secundario" :disabled="f.guardando" @click="modo = 'ver'">{{ tx('Volver', 'Back') }}</FfButton>
        <FfButton type="submit" form="ag-form" :variante="accion?.peligro || modo === 'anular' ? 'peligro' : 'primario'" :cargando="f.guardando" :disabled="!listo">{{ modo === 'pago' ? tx('Guardar pago', 'Save payment') : modo === 'anular' ? tx('Anular pago', 'Void payment') : accion ? accion.boton : tx('Guardar cambios', 'Save changes') }}</FfButton>
      </template>
    </template>
  </FfDialogo>
</template>

<style scoped>
.ag { display: grid; gap: 18px; }
.ag h3 { margin: 0; color: var(--ui-title); font-size: 1.05rem; font-weight: 600; }
.ag section > h3 { margin-bottom: 8px; }
.ag-info { margin: 0; color: var(--ui-muted); line-height: 1.45; overflow-wrap: anywhere; }
.ag-dos { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); align-items: end; gap: 16px; }
.ag-cobro { display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: center; gap: 16px; padding: 18px; border-radius: var(--ui-radius); background: linear-gradient(120deg, color-mix(in srgb, var(--tono) 20%, transparent), transparent 70%) var(--ui-surface-2); --lado: 68px; }
.ag-cobro > div { display: grid; justify-items: start; gap: 2px; }
.ag-cobro strong { margin-top: 4px; color: var(--ui-title); font-family: var(--ff-font-heading); font-size: 1.6rem; font-weight: 600; line-height: 1.15; }
.ag-cobro small, .ag-cobro dt { color: var(--ui-muted); font-size: 0.85rem; }
.ag-etq { padding: 4px 11px; border-radius: 999px; background: color-mix(in srgb, var(--tono) 20%, transparent); color: color-mix(in srgb, var(--tono) 72%, var(--ui-title)); font-size: 0.82rem; font-weight: 600; }
.ag-barra { grid-column: 1 / -1; height: 7px; overflow: hidden; border-radius: 9px; background: color-mix(in srgb, var(--ui-text) 13%, transparent); }
.ag-barra i { display: block; height: 100%; border-radius: inherit; background: var(--tono); transform: scaleX(var(--v)); transform-origin: left; }
.ag-cobro dl { grid-column: 1 / -1; display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: 12px 16px; margin: 0; }
.ag-cobro dd { margin: 2px 0 0; color: var(--ui-title); font-weight: 600; }
.ag-acciones { display: grid; grid-template-columns: repeat(auto-fit, minmax(128px, 1fr)); gap: 8px; }
.ag-acciones > * { display: grid; align-content: center; justify-items: center; gap: 8px; min-height: 84px; padding: 12px 8px; border: 0; border-radius: var(--ui-radius); background: color-mix(in srgb, var(--ui-text) 7%, transparent); color: var(--ui-title); font: inherit; font-size: 0.88rem; font-weight: 600; line-height: 1.2; text-align: center; text-decoration: none; cursor: pointer; transition: background-color var(--ui-dur) var(--ui-ease); }
.ag-acciones > *:hover { background: color-mix(in srgb, var(--ui-text) 14%, transparent); }
.ag-acciones > *:focus-visible { outline: 2px solid var(--ui-accent); outline-offset: 2px; }
.ag-acciones .wa { background: color-mix(in srgb, var(--ui-success) 15%, transparent); }
.ag-acciones .wa:hover { background: color-mix(in srgb, var(--ui-success) 26%, transparent); }
.ag-acciones .wa svg { color: var(--ui-success); } .ag-acciones .peligro svg { color: var(--ui-danger); }
.ag-error { margin: 0; color: var(--ui-danger); }
.ag-lista { display: grid; margin: 0; padding: 0; list-style: none; }
.ag-lista li { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 4px 16px; padding: 10px 0; border-top: 1px solid var(--ui-border); color: var(--ui-text); overflow-wrap: anywhere; }
.ag-lista small { display: block; color: var(--ui-muted); }
.ag-lista b { color: var(--ui-title); }
.ag-lista .anulado b { text-decoration: line-through; }
@media (max-width: 600px) { .ag-dos { grid-template-columns: minmax(0, 1fr); } .ag-acciones { grid-template-columns: repeat(2, minmax(0, 1fr)); } .ag-acciones > :last-child:nth-child(odd) { grid-column: 1 / -1; } .ag-cobro { padding: 16px 14px; } .ag-cobro dl { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
</style>
