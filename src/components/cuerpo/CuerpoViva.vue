<script setup lang="ts">
/** Escáner 3D de la complexión del socio: gira al arrastrar, muestra sus medidas y compara cómo empezó con cómo está ahora. */
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { tx } from '@/composables/useUiLang';
import { cargar, hayWebGL } from '@/components/mascota/escena';
import { liberar } from '@/components/mascota/modelo';
import AvatarCuerpo from '@/components/AvatarCuerpo.vue';
import { formar } from './figura';
import { cargarFigura, crearCuerpo, grasaDe, personaDe, type Cuerpo, type DatosCuerpo, type Medidas, type Zona } from './modelo';

const props = defineProps<{ ahora: DatosCuerpo; inicio?: DatosCuerpo | null; /** Últimas medidas en cm. */ medidas?: Medidas; /** Sin el texto de ayuda de abajo. */ sinNota?: boolean }>();
const vista = ref<'inicio' | 'ahora'>('ahora');
const datos = computed(() => (vista.value === 'inicio' && props.inicio ? props.inicio : props.ahora));
const persona = computed(() => personaDe(datos.value, vista.value === 'ahora' ? props.medidas : undefined));
const completo = computed(() => !!(props.ahora.peso && props.ahora.estatura) || !!props.ahora.grasa);
const grasa = computed(() => grasaDe(datos.value));
const imc = computed(() => (datos.value.peso && datos.value.estatura ? datos.value.peso / datos.value.estatura ** 2 : null));

const NOMBRES: Record<Zona, [string, string]> = { pecho: ['Pecho', 'Chest'], cintura: ['Cintura', 'Waist'], cadera: ['Cadera', 'Hips'], brazo: ['Brazo', 'Arm'], pierna: ['Pierna', 'Thigh'] };
/** Etiquetas junto a cada cinta: solo las medidas que el socio guardó, y solo en la vista de ahora. */
const etiquetas = computed(() => (Object.keys(NOMBRES) as Zona[]).filter((k) => vista.value === 'ahora' && props.medidas?.[k]).map((k) => ({ id: k, nombre: tx(...NOMBRES[k]), valor: props.medidas![k]! })));
const alturas = ref<Partial<Record<Zona, number>>>({});

const host = ref<HTMLElement | null>(null);
const estado = ref<'cargando' | '3d' | 'dibujo'>(hayWebGL() ? 'cargando' : 'dibujo');
let fuera = false, soltar = () => {}, rehacer = (_rayo?: boolean) => {};

onMounted(async () => {
  const h = host.value;
  if (estado.value !== 'cargando' || !h) return;
  try {
    const [[THREE], figura] = await Promise.all([cargar(), cargarFigura()]);
    if (fuera) return;
    const css = getComputedStyle(document.documentElement), color = (v: string, d: string) => { const c = document.createElement('canvas').getContext('2d')!; c.fillStyle = d; c.fillStyle = css.getPropertyValue(v).trim() || d; return String(c.fillStyle); };
    const primario = color('--ui-primary', '#e04a6d'), acento = color('--ui-accent', '#ffb27a'), ligero = innerWidth < 768 || (navigator.hardwareConcurrency ?? 8) <= 4, quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: ligero ? 'low-power' : 'default' }); r.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); r.toneMapping = THREE.NeutralToneMapping; r.shadowMap.enabled = !ligero; r.shadowMap.type = THREE.PCFShadowMap;
    const escena = new THREE.Scene(), camara = new THREE.PerspectiveCamera(24, 1, 0.1, 40);
    h.prepend(r.domElement);
    const giro = new THREE.Group(); escena.add(giro);
    // Base: aros de luz que giran y motas que suben.
    const luz = new THREE.Color(acento), aros = [0.3, 0.37, 0.45].map((radio, i) => { const o = new THREE.Mesh(new THREE.RingGeometry(radio, radio + (i === 1 ? 0.018 : 0.005), 96, 1, 0, i === 1 ? Math.PI * 1.55 : Math.PI * 2), new THREE.MeshBasicMaterial({ color: i === 1 ? primario : luz, transparent: true, opacity: [0.9, 0.95, 0.4][i], side: THREE.DoubleSide, depthWrite: false })); o.rotation.x = -Math.PI / 2; o.position.y = 0.001 * i; escena.add(o); return o; });
    const halo = new THREE.Mesh(new THREE.CircleGeometry(0.3, 64), new THREE.MeshBasicMaterial({ color: primario, transparent: true, opacity: 0.22, depthWrite: false })); halo.rotation.x = -Math.PI / 2; halo.position.y = -0.002; escena.add(halo);
    // Luces de estudio: una principal cálida, relleno suave y dos contraluces con los colores del tema.
    const foco = (c: string, f: number, x: number, y: number, z: number) => { const l = new THREE.DirectionalLight(c, f); l.position.set(x, y, z); escena.add(l); return l; };
    escena.add(new THREE.HemisphereLight('#eef1ff', '#8a7a78', 1.5)); foco(acento, 1.7, -2.6, 1.8, -2.2); foco(primario, 2.2, 2.8, 1.4, -2); foco('#ffffff', 0.5, 2.4, 0.8, 2.6);
    const clave = foco('#fff1e2', 2.5, -1.7, 3.1, 2.9); clave.castShadow = !ligero; clave.shadow.mapSize.set(1024, 1024); clave.shadow.radius = 5; clave.shadow.bias = -0.0006; clave.shadow.normalBias = 0.012; Object.assign(clave.shadow.camera, { left: -0.9, right: 0.9, top: 1.2, bottom: -1.2, near: 1, far: 7 }); clave.target.position.set(0, 0.9, 0); escena.add(clave.target);
    const cuerpo: Cuerpo = crearCuerpo(THREE, figura, primario, acento); giro.add(cuerpo.grupo);
    let angulo = -0.42, meta = -0.42, previo = 0, raf = 0, visible = true, listo = false, arrastre: { x: number; a: number } | null = null, tocado = 0;
    const animar = (t: number, dt: number) => { cuerpo.mover(t, dt); aros[1]!.rotation.z = t * 0.5; };
    const dibujar = () => { giro.rotation.y = angulo; r.render(escena, camara); };
    const marcar = () => { alturas.value = Object.fromEntries(Object.entries(cuerpo.alturas).map(([k, y]) => [k, (1 - new THREE.Vector3(0, y, 0).project(camara).y) * 50])); };
    rehacer = (rayo = false) => { cuerpo.poner(formar(figura, persona.value), persona.value.s, quieto); if (rayo && !quieto) cuerpo.escanear(); listo = true; estado.value = '3d'; marcar(); dibujar(); volver(); };
    const encuadrar = () => {
      const w = h.clientWidth || 1, a = h.clientHeight || 1; r.setSize(w, a, false); camara.aspect = w / a;
      camara.position.set(0, 1.12, Math.max(2.02, 1.02 / camara.aspect) / (2 * Math.tan(THREE.MathUtils.degToRad(12)))); camara.lookAt(0, 0.875, 0); camara.updateProjectionMatrix(); camara.updateMatrixWorld();
      marcar(); dibujar();
    };
    const cuadro = (t: number) => { raf = 0; const dt = Math.min(0.1, (t - previo) / 1000); previo = t; if (!arrastre && !quieto && t - tocado > 2500) meta += dt * 0.35; angulo += (meta - angulo) * (1 - Math.exp(-dt * 9)); if (!quieto) animar(t / 1000, dt); dibujar(); if (alturas.value.pecho === undefined && cuerpo.alturas.pecho) marcar(); pedir(); };
    const pedir = () => { if (!raf && listo && visible && !document.hidden && (!quieto || arrastre || Math.abs(meta - angulo) > 0.002)) raf = requestAnimationFrame(cuadro); };
    const abajo = (e: PointerEvent) => { arrastre = { x: e.clientX, a: meta }; tocado = previo = performance.now(); pedir(); };
    const mueve = (e: PointerEvent) => { if (arrastre) { meta = arrastre.a + (e.clientX - arrastre.x) * 0.012; tocado = performance.now(); } };
    const arriba = () => { arrastre = null; };
    const tecla = (e: KeyboardEvent) => { const d = e.key === 'ArrowLeft' ? -0.5 : e.key === 'ArrowRight' ? 0.5 : 0; if (d) { e.preventDefault(); meta += d; tocado = previo = performance.now(); pedir(); } };
    function volver() { cancelAnimationFrame(raf); raf = 0; previo = performance.now(); pedir(); }
    h.addEventListener('pointerdown', abajo); h.addEventListener('keydown', tecla); addEventListener('pointermove', mueve, { passive: true }); addEventListener('pointerup', arriba); addEventListener('pointercancel', arriba); document.addEventListener('visibilitychange', volver);
    const tam = new ResizeObserver(encuadrar); tam.observe(h);
    const ver = new IntersectionObserver(([e]) => { visible = !!e?.isIntersecting; if (visible) volver(); }); ver.observe(h);
    soltar = () => {
      cancelAnimationFrame(raf); raf = -1; tam.disconnect(); ver.disconnect(); rehacer = () => {};
      h.removeEventListener('pointerdown', abajo); h.removeEventListener('keydown', tecla); removeEventListener('pointermove', mueve); removeEventListener('pointerup', arriba); removeEventListener('pointercancel', arriba); document.removeEventListener('visibilitychange', volver);
      liberar(escena); r.dispose(); r.forceContextLoss(); r.domElement.remove(); soltar = () => {};
    };
    r.domElement.addEventListener('webglcontextlost', () => { if (!fuera) { soltar(); estado.value = 'dibujo'; } });
    encuadrar(); rehacer(true);
  } catch (e) { console.warn('Cuerpo 3D no disponible:', e); soltar(); host.value?.querySelector('canvas')?.remove(); estado.value = 'dibujo'; }
});
watch(() => JSON.stringify(persona.value), () => rehacer(true));
onBeforeUnmount(() => { fuera = true; soltar(); });
</script>

<template>
  <div class="cv">
    <div v-if="inicio" class="cv-vistas" role="group" :aria-label="tx('Momento que se muestra', 'Moment shown')">
      <button type="button" :aria-pressed="vista === 'inicio'" @click="vista = 'inicio'">{{ tx('Al empezar', 'At the start') }}</button>
      <button type="button" :aria-pressed="vista === 'ahora'" @click="vista = 'ahora'">{{ tx('Ahora', 'Now') }}</button>
    </div>
    <AvatarCuerpo v-if="estado === 'dibujo'" :sexo="datos.sexo === 'M' ? 'hombre' : 'mujer'" :imc="imc" :grasa-corporal="grasa?.valor" />
    <div v-else ref="host" class="cv-lienzo" tabindex="0" role="img" :aria-label="tx('Modelo 3D de tu complexión. Gíralo con las flechas.', '3D model of your build. Rotate it with the arrow keys.')">
      <span v-if="estado === 'cargando'" class="cv-carga" aria-hidden="true"></span>
      <template v-if="estado === '3d'"><span v-for="e in etiquetas" :key="e.id" class="cv-medida" :class="{ izq: e.id === 'brazo' || e.id === 'cadera' }" :style="{ top: `${alturas[e.id]}%` }"><small>{{ e.nombre }}</small><b>{{ e.valor }} cm</b></span></template>
    </div>
    <template v-if="!sinNota"><p v-if="!completo">{{ tx('Es una figura de ejemplo. Guarda tu peso y estatura en la calculadora corporal para que se parezca a ti.', 'This is a sample figure. Save your weight and height in the body calculator to make it look like you.') }}</p>
    <p v-else-if="grasa && !grasa.medida">{{ tx(`Grasa estimada con tu IMC: ${grasa.valor.toFixed(0)}%. Regístrala para que el modelo sea más exacto.`, `Body fat estimated from your BMI: ${grasa.valor.toFixed(0)}%. Record it for a more accurate model.`) }}</p>
    <p v-else>{{ tx('Arrastra para girarlo. Es una guía de tu complexión, no una medida médica.', 'Drag to rotate. It is a guide to your build, not a medical measurement.') }}</p></template>
  </div>
</template>

<style scoped>
.cv { min-width: 0; display: grid; gap: 12px; }
.cv-vistas { display: grid; grid-template-columns: 1fr 1fr; gap: 4px; padding: 4px; border-radius: 999px; background: color-mix(in srgb, var(--ui-text) 9%, transparent); }
.cv-vistas button { min-height: 44px; border: 0; border-radius: 999px; background: none; color: var(--ui-text); font: inherit; font-size: 0.9rem; font-weight: 600; cursor: pointer; }
.cv-vistas button[aria-pressed='true'] { background: var(--ui-primary); color: var(--ui-on-primary); }
.cv-lienzo { position: relative; height: clamp(400px, 60vh, 560px); overflow: hidden; border-radius: var(--ui-radius-lg); background: radial-gradient(60% 46% at 50% 92%, color-mix(in srgb, var(--ui-primary) 34%, transparent), transparent 75%), radial-gradient(75% 60% at 50% 38%, color-mix(in srgb, var(--ui-accent) 13%, transparent), transparent 78%), linear-gradient(color-mix(in srgb, var(--ui-text) 5%, transparent) 1px, transparent 1px) 0 0 / 100% 34px, linear-gradient(90deg, color-mix(in srgb, var(--ui-text) 5%, transparent) 1px, transparent 1px) 50% 0 / 34px 100%, color-mix(in srgb, var(--ui-bg) 72%, var(--ui-surface)); cursor: grab; touch-action: pan-y; user-select: none; -webkit-user-select: none; }
.cv-medida { position: absolute; right: 12px; display: grid; justify-items: end; padding-right: 12px; border-right: 2px solid var(--ui-accent); transform: translateY(-50%); pointer-events: none; animation: cv-entra 0.6s var(--ui-ease) backwards; }
.cv-medida.izq { right: auto; left: 12px; justify-items: start; padding: 0 0 0 12px; border: 0; border-left: 2px solid var(--ui-accent); }
.cv-medida small { color: var(--ui-text); font-size: 0.8rem; }
.cv-medida b { color: var(--ui-title); font-family: var(--ff-font-heading); font-size: 1.15rem; font-weight: 600; line-height: 1.1; font-variant-numeric: tabular-nums; }
@keyframes cv-entra { from { opacity: 0; } }
@media (prefers-reduced-motion: reduce) { .cv-medida { animation: none; } }
.cv-lienzo:active { cursor: grabbing; }
.cv-lienzo:focus-visible, .cv button:focus-visible { outline: 2px solid var(--ui-accent); outline-offset: 2px; }
.cv-lienzo :deep(canvas) { display: block; width: 100% !important; height: 100% !important; }
.cv-carga { position: absolute; inset: 0; margin: auto; width: 34px; height: 34px; border: 3px solid color-mix(in srgb, var(--ui-text) 20%, transparent); border-top-color: var(--ui-accent); border-radius: 50%; animation: cv-gira 0.8s linear infinite; }
@keyframes cv-gira { to { transform: rotate(360deg); } }
.cv p { margin: 0; color: var(--ui-muted); font-size: 0.86rem; line-height: 1.45; text-align: center; }
</style>
