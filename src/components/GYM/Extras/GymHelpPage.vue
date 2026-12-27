<script setup lang="ts">
/**
 * Ayuda del panel (Propietario, Admin, Gerente y Recepción): preguntas frecuentes con acceso directo a la pantalla
 * que las resuelve y el mapa de secciones. Solo aparecen las pantallas que el rol tiene en sus rutas.
 */
import { computed, defineAsyncComponent, ref } from 'vue';
import { useRoute } from 'vue-router';
import EstadoVista from '@/components/ui/EstadoVista.vue';
import FfButton from '@/components/ui/FfButton.vue';
import FfEncabezado from '@/components/ui/FfEncabezado.vue';
import { buildShellNav, type ShellLink } from '@/components/GYM/Shell/shellNav';
import { openOnboarding } from '@/composables/useOnboarding';
import { tx } from '@/composables/useUiLang';

type Rol = 'GYM_ACCOUNT' | 'GYM_ADMIN' | 'GYM_MANAGER' | 'GYM_RECEPCIONIST';
const HEADINGS: Record<Rol, ReturnType<typeof defineAsyncComponent>> = {
  GYM_ACCOUNT: defineAsyncComponent(() => import('@/components/GYM_ACCOUNT/HeadingGYM_ACCOUNT.vue')),
  GYM_ADMIN: defineAsyncComponent(() => import('@/components/GYM_ADMIN/HeadingGYM_ADMIN.vue')),
  GYM_MANAGER: defineAsyncComponent(() => import('@/components/GYM_MANAGER/HeadingGYM_MANAGER.vue')),
  GYM_RECEPCIONIST: defineAsyncComponent(() => import('@/components/GYM_RECEPCIONIST/HeadingGYM_RECEPCIONIST.vue')),
};
const route = useRoute();
const rol = computed<Rol>(() => {
  const r = String(route.meta.allowedRole || sessionStorage.getItem('user_role') || 'GYM_ACCOUNT').trim();
  return (r in HEADINGS ? r : 'GYM_ACCOUNT') as Rol;
});

interface Pregunta { tema: string; ruta: string; q: [string, string]; a: [string, string]; ir: [string, string] }
const TEMAS: Array<{ id: string; es: string; en: string }> = [
  { id: 'cobros', es: 'Cobros', en: 'Payments' },
  { id: 'clientes', es: 'Clientes', en: 'Clients' },
  { id: 'equipo', es: 'Personal', en: 'Staff' },
  { id: 'agenda', es: 'Agenda', en: 'Schedule' },
  { id: 'cuenta', es: 'Mi cuenta', en: 'My account' },
];
const PREGUNTAS: Pregunta[] = [
  { tema: 'cobros', ruta: 'payments', q: ['¿Cómo le cobro a un cliente?', 'How do I charge a client?'], a: ['En Pagos busca al cliente por nombre, código QR, rostro o huella. Toca Cobrar, elige la tarifa y la forma de pago, y confirma. Al terminar puedes imprimir o descargar el recibo.', 'In Payments, find the client by name, QR code, face or fingerprint. Tap Charge, choose the plan and payment method, and confirm. You can then print or download the receipt.'], ir: ['Ir a Pagos', 'Go to Payments'] },
  { tema: 'cobros', ruta: 'debtors', q: ['¿Dónde veo quién me debe?', 'Where can I see who owes money?'], a: ['En Reportes, abre Deudores. Verás el adeudo de cada cliente y podrás filtrarlo por estado o por tarifa.', 'In Reports, open Debtors. You will see what each client owes and can filter by status or plan.'], ir: ['Ver deudores', 'View debtors'] },
  { tema: 'cobros', ruta: 'pricing', q: ['¿Cómo cambio un precio o creo una promoción?', 'How do I change a price or create a promotion?'], a: ['En Administración, abre Precios y promociones. Los precios son de cada sede; ahí mismo puedes copiarlos a las demás.', 'In Administration, open Pricing & promos. Prices belong to each branch; you can copy them to the others from there.'], ir: ['Abrir precios', 'Open pricing'] },
  { tema: 'cobros', ruta: 'cutoff-dates', q: ['¿Qué es la fecha de corte?', 'What is the cutoff date?'], a: ['Es el día en que vence el pago del cliente. Si no la configuras, se usa el día en que se inscribió. En Fechas de corte puedes definir periodos y su día de corte.', 'It is the day the client’s payment is due. If you do not set one, the enrollment day is used. In Cutoff dates you can define periods and their cutoff day.'], ir: ['Ver fechas de corte', 'View cutoff dates'] },
  { tema: 'cobros', ruta: 'fees', q: ['¿Cómo pongo multas o días de tolerancia?', 'How do I set late fees or grace days?'], a: ['En Administración, abre Multas y recargos. Define los días de gracia, el monto de cada multa y qué pasa con quien no paga.', 'In Administration, open Fees & surcharges. Set the grace days, the amount of each fee and what happens to those who do not pay.'], ir: ['Abrir multas', 'Open late fees'] },
  { tema: 'cobros', ruta: 'pos', q: ['¿Cómo vendo un producto?', 'How do I sell a product?'], a: ['En Punto de venta toca los productos para agregarlos y presiona Cobrar. El inventario se descuenta solo.', 'In Point of sale, tap products to add them and press Charge. Stock is updated automatically.'], ir: ['Abrir punto de venta', 'Open point of sale'] },
  { tema: 'clientes', ruta: 'register-clients', q: ['¿Cómo registro a un cliente nuevo?', 'How do I register a new client?'], a: ['Captura sus datos, elige su membresía y guarda. Al terminar se genera su código QR; el rostro o la huella se pueden registrar en ese momento o después.', 'Enter their details, choose a membership and save. Their QR code is then created; face or fingerprint can be added right away or later.'], ir: ['Registrar cliente', 'Register client'] },
  { tema: 'clientes', ruta: 'view-clients', q: ['¿Cómo le doy otra vez su código QR?', 'How do I give a client their QR code again?'], a: ['En Clientes, búscalo y toca Credencial. Puedes descargarla o imprimirla.', 'In Clients, find them and tap Badge. You can download or print it.'], ir: ['Ver clientes', 'View clients'] },
  { tema: 'clientes', ruta: 'renewals', q: ['Retiré a un cliente, ¿se perdieron sus datos?', 'I removed a client, is their data lost?'], a: ['No. Sus datos, pagos e historial se conservan. Puedes reactivarlo desde Renovaciones.', 'No. Their data, payments and history are kept. You can reactivate them from Renewals.'], ir: ['Ver renovaciones', 'View renewals'] },
  { tema: 'clientes', ruta: 'attendance', q: ['¿Dónde veo las asistencias?', 'Where do I see attendance?'], a: ['En Reportes, abre Asistencias. Elige el mes y busca al cliente para ver los días que vino.', 'In Reports, open Attendance. Pick the month and find the client to see the days they came.'], ir: ['Ver asistencias', 'View attendance'] },
  { tema: 'equipo', ruta: 'register-staff', q: ['¿Cómo agrego a alguien a mi equipo?', 'How do I add someone to my team?'], a: ['Elige su puesto, escribe su correo y contraseña, y marca las sedes donde trabaja. Con eso ya puede entrar al sistema.', 'Choose their role, enter their email and password, and select the branches where they work. They can then sign in.'], ir: ['Registrar personal', 'Register staff'] },
  { tema: 'equipo', ruta: 'audit-log', q: ['¿Cómo sé quién hizo un cambio?', 'How do I know who made a change?'], a: ['En Reportes, abre Auditoría. Muestra qué hizo cada persona, en qué sede y a qué hora.', 'In Reports, open Audit log. It shows what each person did, at which branch and when.'], ir: ['Ver auditoría', 'View audit log'] },
  { tema: 'agenda', ruta: 'gym-hours', q: ['¿Cómo cambio el horario del gimnasio?', 'How do I change the gym hours?'], a: ['En Agenda, abre Horario. Activa los días que abres, pon la hora y guarda. También puedes agregar cierres especiales.', 'In Schedule, open the hours screen. Turn on the days you open, set the times and save. You can also add special closures.'], ir: ['Abrir horario', 'Open hours'] },
  { tema: 'agenda', ruta: 'weekly-classes', q: ['¿Cómo creo una clase y anoto gente?', 'How do I create a class and add people?'], a: ['En Clases y reservas toca Nueva clase. Cada clase se repite cada semana; usa Anotar para apartar un lugar.', 'In Classes & bookings tap New class. Each class repeats weekly; use the add button to hold a spot.'], ir: ['Ver clases', 'View classes'] },
  { tema: 'cuenta', ruta: 'settings', q: ['¿Cómo cambio los colores o el tamaño de letra?', 'How do I change colors or text size?'], a: ['En Configuración elige un tema, el tamaño de la interfaz y las notificaciones. Toca Guardar para conservarlo.', 'In Settings choose a theme, the interface size and notifications. Tap Save to keep it.'], ir: ['Abrir configuración', 'Open settings'] },
  { tema: 'cuenta', ruta: 'profile', q: ['¿Cómo cambio mi contraseña?', 'How do I change my password?'], a: ['En tu perfil busca la sección de seguridad. Ahí cambias la contraseña y activas la verificación en dos pasos.', 'In your profile, find the security section. You can change your password and turn on two-step verification there.'], ir: ['Ir a mi perfil', 'Go to my profile'] },
];

const rutaDe = (r: string) => `/${rol.value}/${r}`;
/** Solo lo que el rol tiene en su menú, más lo que todos tienen. */
const suMenu = computed(() => new Set([...['payments', 'settings', 'profile'].map(rutaDe), ...buildShellNav(rol.value).desktop.flatMap((e) => (e.kind === 'group' ? e.group.items.map((i) => i.to) : [e.to]))]));
const tema = ref('');
const busqueda = ref('');
const abierta = ref('');
const limpiar = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const disponibles = computed(() => PREGUNTAS.filter((p) => suMenu.value.has(rutaDe(p.ruta))));
const temas = computed(() => TEMAS.filter((t) => disponibles.value.some((p) => p.tema === t.id)));
const visibles = computed(() => {
  const palabras = limpiar(busqueda.value).split(/\s+/).filter(Boolean);
  return disponibles.value.filter((p) => (!tema.value || p.tema === tema.value) && palabras.every((w) => limpiar(tx(...p.q) + ' ' + tx(...p.a)).includes(w)));
});
const secciones = computed(() => buildShellNav(rol.value).desktop
  .flatMap((e) => (e.kind === 'group' ? [{ id: e.group.id, titulo: tx(e.group.titleEs, e.group.titleEn), enlaces: e.group.items as ShellLink[] }] : [])));
</script>

<template>
  <component :is="HEADINGS[rol]">
    <main class="ay">
      <FfEncabezado
        icono="ayuda"
        :ruta="tx('Mi cuenta / Ayuda', 'My account / Help')"
        :titulo="tx('¿En qué te', 'How can we')"
        :acento="tx('ayudamos?', 'help?')"
        :detalle="tx('Respuestas cortas y el botón que te lleva a la pantalla correcta.', 'Short answers and a button that takes you to the right screen.')"
      >
        <FfButton variante="secundario" @click="openOnboarding()">
          <template #icono><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 21V4M5 4h12l-2.5 4L17 12H5" /></svg></template>
          {{ tx('Ver recorrido', 'Take the tour') }}
        </FfButton>
      </FfEncabezado>

      <label class="ff-field-box ay-buscar">
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7.5" /><path d="m20.5 20.5-4.2-4.2" /></svg>
        <input v-model="busqueda" type="search" :aria-label="tx('Buscar en la ayuda', 'Search help')" :placeholder="tx('Escribe tu duda: cobrar, QR, horario…', 'Type your question: charge, QR, hours…')" />
      </label>

      <div class="ay-cols">
        <section class="ay-preguntas">
          <div class="ay-temas" role="group" :aria-label="tx('Temas', 'Topics')">
            <button type="button" :aria-pressed="!tema" :class="{ activo: !tema }" @click="tema = ''">{{ tx('Todo', 'All') }}</button>
            <button v-for="t in temas" :key="t.id" type="button" :aria-pressed="tema === t.id" :class="{ activo: tema === t.id }" @click="tema = t.id">{{ tx(t.es, t.en) }}</button>
          </div>
          <EstadoVista v-if="!visibles.length" estado="vacio" :titulo="tx('No encontramos esa duda', 'No matching question')" :detalle="tx('Prueba con otra palabra o revisa las secciones.', 'Try another word or check the sections.')" />
          <article v-for="p in visibles" :key="p.ruta + p.q[0]" class="ay-item" :class="{ abierta: abierta === p.q[0] }">
            <h2><button type="button" :aria-expanded="abierta === p.q[0]" @click="abierta = abierta === p.q[0] ? '' : p.q[0]">
              {{ tx(...p.q) }}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
            </button></h2>
            <div v-if="abierta === p.q[0]" class="ay-resp">
              <p>{{ tx(...p.a) }}</p>
              <FfButton :to="rutaDe(p.ruta)" tamano="sm">{{ tx(...p.ir) }}</FfButton>
            </div>
          </article>
        </section>

        <aside class="ay-mapa">
          <h2>{{ tx('Todas las secciones', 'All sections') }}</h2>
          <div v-for="s in secciones" :key="s.id">
            <h3>{{ s.titulo }}</h3>
            <RouterLink v-for="e in s.enlaces" :key="e.to" :to="e.to"><strong>{{ tx(e.es, e.en) }}</strong><small>{{ tx(e.dEs, e.dEn) }}</small></RouterLink>
          </div>
        </aside>
      </div>
    </main>
  </component>
</template>

<style scoped>
.ay { width: 100%; max-width: 1180px; margin: 0 auto; padding: 28px 32px 56px; display: grid; grid-template-columns: minmax(0, 1fr); gap: 20px; color: var(--ui-text); }
.ay-buscar { display: flex; align-items: center; gap: 12px; min-height: 56px; padding: 0 16px; border: 1px solid var(--ui-border-strong); border-radius: var(--ui-radius); background: var(--ui-surface); }
.ay-buscar:focus-within { border-color: var(--ui-accent); box-shadow: var(--ui-ring); }
.ay-buscar svg { width: 20px; height: 20px; flex: none; fill: none; stroke: var(--ui-muted); stroke-width: 2; stroke-linecap: round; }
.ay .ay-buscar input:not(#ff):not(#emb) { flex: 1; min-width: 0; height: 52px; padding: 0; border: 0; background: transparent; box-shadow: none; outline: none; color: var(--ui-title); font-size: 1rem; }
.ay-cols { display: grid; grid-template-columns: minmax(0, 1.7fr) minmax(0, 1fr); gap: 28px; align-items: start; }
.ay-preguntas { min-width: 0; display: grid; gap: 8px; }
.ay-temas { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 6px; }
.ay-temas button { min-height: 40px; padding: 0 16px; border: 0; border-radius: 999px; background: color-mix(in srgb, var(--ui-text) 8%, transparent); color: var(--ui-text); font: inherit; font-size: 0.86rem; font-weight: 600; cursor: pointer; }
.ay-temas button.activo { background: var(--ui-primary); color: var(--ui-on-primary); }
.ay-item { border-radius: var(--ui-radius-lg); background: var(--ui-surface); }
.ay-item.abierta { box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--ui-accent) 40%, transparent); }
.ay-item h2 { margin: 0; }
.ay-item h2 button { display: flex; align-items: center; justify-content: space-between; gap: 14px; width: 100%; min-height: 58px; padding: 12px 18px; border: 0; border-radius: inherit; background: none; color: var(--ui-title); font-family: var(--ff-font-body); font-size: 0.98rem; font-weight: 600; line-height: 1.35; text-align: left; cursor: pointer; }
.ay-item h2 svg { width: 20px; height: 20px; flex: none; fill: none; stroke: var(--ui-accent); stroke-width: 2.2; stroke-linecap: round; stroke-linejoin: round; transition: transform var(--ui-dur) var(--ui-ease); }
.ay-item.abierta h2 svg { transform: rotate(180deg); }
.ay-resp { padding: 0 18px 18px; }
.ay-resp p { max-width: 62ch; margin: 0 0 14px; font-size: 0.92rem; line-height: 1.6; }
.ay-mapa { min-width: 0; display: grid; gap: 18px; padding: 20px; border-radius: var(--ui-radius-lg); background: color-mix(in srgb, var(--ui-surface) 60%, transparent); }
.ay-mapa h2 { margin: 0; color: var(--ui-title); font-size: 1.1rem; font-weight: 600; }
.ay-mapa h3 { margin: 0 0 4px; color: var(--ui-accent); font-family: var(--ff-font-body); font-size: 0.8rem; font-weight: 600; }
.ay-mapa a { display: grid; gap: 1px; padding: 8px 10px; margin-inline: -10px; border-radius: var(--ui-radius); color: inherit; text-decoration: none; }
.ay-mapa a:hover { background: color-mix(in srgb, var(--ui-text) 8%, transparent); }
.ay-mapa strong { color: var(--ui-title); font-size: 0.9rem; font-weight: 600; }
.ay-mapa small { color: var(--ui-muted); font-size: 0.78rem; }
.ay :is(button, a):focus-visible { outline: 2px solid var(--ui-accent); outline-offset: 2px; }
@media (max-width: 899px) { .ay { padding: 20px 20px 40px; } .ay-cols { grid-template-columns: minmax(0, 1fr); } }
@media (max-width: 640px) {
  .ay { padding: 16px 12px 28px; gap: 14px; }
  .ay-temas { flex-wrap: nowrap; margin-inline: -12px; padding-inline: 12px; overflow-x: auto; scrollbar-width: none; }
  .ay-temas button { flex: none; }
}
</style>
