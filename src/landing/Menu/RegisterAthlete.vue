<script setup lang="ts">
import FondoVivo from '@/landing/components/FondoVivo.vue';
import { ref, reactive, computed, nextTick, onMounted, onBeforeUnmount, watch } from 'vue';
import { vincularFechaConCurp } from '@/utils/curp';
import { errorDeRespuesta, mensajeErrorRed, textoSeguro } from '@/utils/erroresApi';
import NoGymModal from './NoGymModal.vue';
import { defineAsyncComponent } from 'vue';
const EnrolamientoPublico = defineAsyncComponent(() => import('@/components/biometria/EnrolamientoPublico.vue'));
import { tx, uiLang } from '@/composables/useUiLang';
import PasswordRules from '@/components/ui/PasswordRules.vue';
import LangSwitch from '@/components/ui/LangSwitch.vue';
import NotificationSystem from '../../components/Modals/NotificationSystem.vue';
import { validateImageFile } from '@/utils/security';
import FfDialogo from '@/components/ui/FfDialogo.vue';
import FfButton from '@/components/ui/FfButton.vue';
import FfField from '@/components/ui/FfField.vue';

type Sucursal = { ID_Gym: number; ID_Sede: number; Nombre_Gym: string; Nombre_Sede: string; Ciudad?: string; Estado?: string; Direccion?: string };
type Tarifa = { ID_Precio: number; Nombre_Paquete: string; Precio: number; Periodo?: string };
type CampoNombre = 'nombres' | 'apellidoP' | 'apellidoM';

const API = String(import.meta.env.VITE_API_URL || '').replace(/\/+$/, '').replace(/\/api$/i, '');
const TERMINOS_VERSION = '1.0', TERMINOS_PDF_URL = '../../docs/terminos-y-condiciones.pdf';

const toastRef = ref<InstanceType<typeof NotificationSystem> | null>(null);
const fileInput = ref<HTMLInputElement | null>(null);
const gymSearchInput = ref<HTMLInputElement | null>(null);
const gymPickerRef = ref<HTMLElement | null>(null);

const foto = ref<File | null>(null);
const previewImage = ref<string | null>(null);
const showPassword = ref(false), showConfirmPassword = ref(false), showNoGymModal = ref(false), aceptaTerminos = ref(false);
const isGymDropdownOpen = ref(false), gymSearch = ref(''), selectedGym = ref<Sucursal | null>(null);
const sucursales = ref<Sucursal[]>([]), tarifas = ref<Tarifa[]>([]), selectedTarifa = ref<number | null>(null);
const loadingGyms = ref(false), loadingTarifas = ref(false), guardando = ref(false);
const mensaje = ref(''), registroExitoso = ref(false), errorSucursales = ref('');
// Token de 30 min solo para el escaneo facial opcional tras registrarse (sin passkeys del teléfono).
const enrolamiento = ref<{ token: string; expira_en?: string | null } | null>(null);

const form = reactive({ nombres: '', apellidoP: '', apellidoM: '', curp: '', fechaNac: '', celular: '', email: '', password: '', confirmPassword: '', peso: '', altura: '' });

const filteredGyms = computed(() => {
  const q = gymSearch.value.trim().toLocaleLowerCase();
  return sucursales.value.filter(s => `${s.Nombre_Gym} ${s.Nombre_Sede} ${s.Ciudad || ''} ${s.Estado || ''}`.toLocaleLowerCase().includes(q));
});
const tarifaElegida = computed(() => tarifas.value.find(p => Number(p.ID_Precio) === selectedTarifa.value) || null);
const notify = (msg: string, type: 'success' | 'warning' | 'error' = 'warning') => { mensaje.value = msg; toastRef.value?.notify(msg, type); };

/* ===== Validación anti-datos falsos y de ejemplo ===== */
const PALABRAS_FALSAS = new Set([
  'test', 'testing', 'prueba', 'pruebas', 'ejemplo', 'ejemplos', 'demo', 'fake', 'falso',
  'asdf', 'asdfg', 'qwer', 'qwerty', 'zxcv', 'xxx', 'xxxx', 'none', 'null', 'na', 'n/a',
  'nombre', 'nombres', 'paterno', 'materno', 'apellido', 'usuario', 'admin', 'cliente',
  'sin nombre', 'desconocido', 'anonimo', 'anónimo', 'abc', 'abcd', 'xyz'
]);
const DOMINIOS_FALSOS = new Set([
  'ejemplo.test', 'ejemplo.com', 'example.com', 'example.org', 'example.net',
  'test.com', 'test.test', 'correo.com', 'mail.test', 'fake.com', 'asdf.com',
  'mailinator.com', 'yopmail.com', 'tempmail.com', '10minutemail.com', 'guerrillamail.com'
]);
const TELEFONOS_FALSOS = new Set([
  '4810000000', '0000000000', '1234567890', '0123456789', '9876543210',
  '1111111111', '2222222222', '3333333333', '4444444444', '5555555555',
  '6666666666', '7777777777', '8888888888', '9999999999', '1231231234', '1234512345'
]);
const CURPS_EJEMPLO = new Set(['LOPL010515HSLPRS09', 'ABCD010101HDFXXX00']);
const CLAVES_FALSAS = new Set([
  'demosahwa2026!', '12345678', '123456789', '1234567890', '00000000',
  '11111111', 'password', 'contrasena', 'contraseña', 'qwertyui', 'abcdefgh', 'admin123'
]);

const esNombreReal = (valor: string, opcional = false) => {
  const limpio = valor.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
  if (!limpio) return opcional;
  if (limpio.length < 2 || limpio.length > 150) return false;
  if (!/^[\p{L}\s.'’-]+$/u.test(limpio)) return false;
  const lower = limpio.toLocaleLowerCase('es-MX');
  if (PALABRAS_FALSAS.has(lower)) return false;
  if (/(.)\1{2,}/i.test(lower.replace(/\s+/g, ''))) return false;
  return true;
};

const esEdadReal = (fecha: string) => {
  const m = fecha.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return false;
  const nacimiento = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const hoy = new Date();
  let edad = hoy.getFullYear() - nacimiento.getFullYear();
  const mes = hoy.getMonth() - nacimiento.getMonth();
  if (mes < 0 || (mes === 0 && hoy.getDate() < nacimiento.getDate())) edad--;
  return edad >= 12 && edad <= 95;
};

const esCelularReal = (valor: string) => {
  const digits = soloNumeros(valor);
  if (digits.length !== 10) return false;
  if (TELEFONOS_FALSOS.has(digits)) return false;
  if (/^(\d)\1{9}$/.test(digits)) return false;
  if (digits.endsWith('0000000')) return false;
  return true;
};

const esCorreoReal = (correo: string) => {
  const c = correo.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(c)) return false;
  if (c === 'luis.posada@ejemplo.test') return false;
  const [local, dominio] = c.split('@');
  if (!local || !dominio) return false;
  if (DOMINIOS_FALSOS.has(dominio)) return false;
  if (PALABRAS_FALSAS.has(local) && dominio.includes('test')) return false;
  return true;
};

const nombreTitulo = (valor: string) => String(valor ?? '').toLocaleLowerCase('es-MX').replace(/(^|[\s'-])([\p{L}])/gu, (_, separador, letra) => separador + letra.toLocaleUpperCase('es-MX'));
function normalizarCampo(campo: CampoNombre) { form[campo] = nombreTitulo(form[campo]); }
function normalizarCorreo() { form.email = form.email.trim().toLowerCase(); }
function limpiarCurp() { form.curp = String(form.curp).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 18); }


const validarCurp = (valor: string) => {
  const curp = valor.trim().toUpperCase();
  if (curp.length !== 18) return tx('La CURP debe tener exactamente 18 caracteres.', 'The CURP must be exactly 18 characters.');
  if (!/^[A-Z]{4}\d{6}[HM][A-Z]{5}[A-Z0-9]\d$/.test(curp)) return tx('El formato de la CURP no es válido.', 'The CURP format is not valid.');
  if (
    CURPS_EJEMPLO.has(curp) ||
    curp.startsWith('ABCD') ||
    curp.startsWith('AAAA') ||
    curp.startsWith('XXXX') ||
    curp.slice(4, 10) === '010101' ||
    curp.slice(4, 10) === '000000'
  ) {
    return tx('La CURP ingresada es de ejemplo. Escribe tu CURP real.', 'That CURP is a sample. Enter your real CURP.');
  }
  const mes = Number(curp.slice(6, 8)), dia = Number(curp.slice(8, 10));
  if (mes < 1 || mes > 12 || dia < 1 || dia > 31) return tx('La CURP contiene una fecha no válida.', 'The CURP contains an invalid date.');
  return '';
};
const errorCurp = computed(() => form.curp ? validarCurp(form.curp) : '');
// Errores por campo que devuelve el servidor (p. ej. correo o CURP ya registrados).
const erroresServidor = reactive<Record<string, string>>({});
watch(() => form.email, () => { delete erroresServidor.email; });
watch(() => form.curp, () => { delete erroresServidor.curp; });

const soloNumeros = (v: string) => String(v || '').replace(/\D/g, '');
const formatearCelular = (v: string) => {
  const n = soloNumeros(v).slice(0, 10);
  return n.length <= 3 ? n : n.length <= 6 ? `${n.slice(0, 3)} ${n.slice(3)}` : `${n.slice(0, 3)} ${n.slice(3, 6)} ${n.slice(6)}`;
};
function actualizarCelular(event: Event) {
  const input = event.target as HTMLInputElement;
  const raw = input.value;
  if (raw.includes('+') || soloNumeros(raw).length > 10) {
    notify(tx('El celular debe tener 10 dígitos, sin +52.', 'The phone number must have 10 digits, without +52.'), 'warning');
    input.value = form.celular;
    return;
  }
  form.celular = formatearCelular(raw);
  input.value = form.celular;
}
function pegarCelular(event: ClipboardEvent) {
  const valor = event.clipboardData?.getData('text') || '';
  if (valor.includes('+') || soloNumeros(valor).length > 10) {
    event.preventDefault();
    notify(tx('Ingresa solamente 10 dígitos, sin +52.', 'Enter only 10 digits, without +52.'), 'warning');
  }
}
const limitarMedida = (value: string, decimal = false) => {
  const partes = String(value || '').replace(',', '.').replace(/[^0-9.]/g, '').split('.');
  const entero = (partes[0] ?? '').slice(0, 3);
  return decimal && partes.length > 1 ? entero + '.' + (partes[1] || '').slice(0, 1) : entero;
};
function normalizarPeso(event: Event) { form.peso = limitarMedida((event.target as HTMLInputElement).value, true); (event.target as HTMLInputElement).value = form.peso; }
function normalizarAltura(event: Event) { form.altura = limitarMedida((event.target as HTMLInputElement).value); (event.target as HTMLInputElement).value = form.altura; }

// El relleno de ejemplo es una ayuda de desarrollo: nunca en el registro público de producción.
const esDesarrollo = import.meta.env.DEV;
function rellenarEjemplo() {
  // Datos ilustrativos. No son identidad ni contacto de una persona real.
  Object.assign(form, { nombres: 'Luis', apellidoP: 'Posada', apellidoM: 'Lopez', curp: 'LOPL010515HSLPRS09', fechaNac: '2001-05-15', celular: '481 000 0000', email: 'luis.posada@ejemplo.test', password: 'DemoSAHWA2026!', confirmPassword: 'DemoSAHWA2026!', peso: '72.5', altura: '175' });
  notify(tx('Datos de ejemplo cargados solo como guía; sustitúyelos por tus datos reales para registrarte.', 'Sample data loaded as a guide only; replace it with your real data to sign up.'), 'warning');
}

async function jsonGet(url: string) {
  const res = await fetch(`${API}${url}`, { headers: { Accept: 'application/json' } });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.message || tx('No pudimos conectar con el gimnasio. Inténtalo de nuevo en un momento.', 'We could not connect. Please try again in a moment.'));
  return data;
}
async function cargarSucursales() {
  loadingGyms.value = true; errorSucursales.value = '';
  try {
    const data = await jsonGet('/api/public/sucursales');
    sucursales.value = Array.isArray(data) ? data : (Array.isArray(data?.data) ? data.data : []);
  } catch (e) {
    errorSucursales.value = textoSeguro(e, tx('No se pudieron cargar las sucursales.', 'Could not load branches.'));
    notify(errorSucursales.value, 'error');
  } finally {
    loadingGyms.value = false;
  }
}
async function selectGym(gym: Sucursal) {
  selectedGym.value = gym; selectedTarifa.value = null; tarifas.value = []; gymSearch.value = ''; isGymDropdownOpen.value = false; loadingTarifas.value = true;
  try {
    const data = await jsonGet(`/api/public/sucursales/${gym.ID_Sede}/tarifas`);
    tarifas.value = Array.isArray(data) ? data : (data?.data || []);
  } catch (e) {
    notify(textoSeguro(e, tx('No se pudieron cargar las tarifas.', 'Could not load rates.')), 'error');
  } finally {
    loadingTarifas.value = false;
  }
}
function clearGym() { selectedGym.value = null; selectedTarifa.value = null; tarifas.value = []; }
function triggerFileInput() { fileInput.value?.click(); }
async function onFileSelected(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  const check = await validateImageFile(file, { maxBytes: 3 * 1024 * 1024 - 1 });
  if (!check.ok) {
    notify(check.error || tx('La fotografía debe ser JPG, PNG o WebP y pesar menos de 3 MB.', 'The photo must be JPG, PNG or WebP and under 3 MB.'), 'warning');
    input.value = '';
    return;
  }
  if (previewImage.value) URL.revokeObjectURL(previewImage.value);
  foto.value = file;
  previewImage.value = URL.createObjectURL(file);
}
async function onAddGym() {
  showNoGymModal.value = false;
  await nextTick();
  gymPickerRef.value?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  isGymDropdownOpen.value = true;
  gymSearchInput.value?.focus();
}

/* ===== Confirmar el correo: código de 6 dígitos antes de crear la cuenta ===== */
const pideCodigo = ref(false), codigo = ref(''), errorCodigo = ref(''), enviandoCodigo = ref(false), esperaReenvio = ref(0);
let correoConCodigo = '';
let relojReenvio: ReturnType<typeof setInterval> | undefined;
function contarReenvio() {
  clearInterval(relojReenvio);
  esperaReenvio.value = 60;
  relojReenvio = setInterval(() => { if (--esperaReenvio.value <= 0) clearInterval(relojReenvio); }, 1000);
}
onBeforeUnmount(() => clearInterval(relojReenvio));
async function pedirCodigo() {
  if (enviandoCodigo.value) return;
  enviandoCodigo.value = true; errorCodigo.value = '';
  try {
    const res = await fetch(`${API}/api/public/registro/codigo`, { method: 'POST', headers: { Accept: 'application/json', 'Content-Type': 'application/json' }, body: JSON.stringify({ email: form.email }) });
    const data = await res.json().catch(() => ({}));
    if (res.status === 429) throw new Error(tx('Ya pediste varios códigos. Espera unos minutos.', 'You already requested several codes. Wait a few minutes.'));
    if (!res.ok) throw new Error(errorDeRespuesta(data, res.status).mensaje);
    correoConCodigo = form.email; codigo.value = ''; pideCodigo.value = true;
    contarReenvio();
  } catch (e) {
    const texto = mensajeErrorRed(e, tx('No pudimos enviar el código.', 'We could not send the code.'));
    if (pideCodigo.value) errorCodigo.value = texto; else notify(texto, 'error');
  } finally { enviandoCodigo.value = false; }
}
watch(codigo, (v) => { const limpio = String(v ?? '').replace(/\D/g, '').slice(0, 6); if (limpio !== v) codigo.value = limpio; errorCodigo.value = ''; });

async function handleRegisterClick() {
  if (guardando.value) return;
  normalizarCampo('nombres'); normalizarCampo('apellidoP'); normalizarCampo('apellidoM'); normalizarCorreo(); limpiarCurp();

  if (!form.nombres || !form.apellidoP || !form.fechaNac || !form.email || !form.celular) {
    return notify(tx('Completa los datos personales obligatorios.', 'Complete the required personal details.'));
  }
  if (!esNombreReal(form.nombres) || !esNombreReal(form.apellidoP) || !esNombreReal(form.apellidoM, true)) {
    return notify(tx('Ingresa tu nombre y apellidos reales, sin números ni textos de ejemplo.', 'Enter your real first and last names, without numbers or sample text.'));
  }
  if (
    form.nombres.toLowerCase() === 'luis' &&
    form.apellidoP.toLowerCase() === 'posada' &&
    form.apellidoM.toLowerCase() === 'lopez'
  ) {
    return notify(tx('Sustituye los datos de ejemplo por tu nombre real para registrarte.', 'Replace the sample data with your real name to sign up.'));
  }
  if (validarCurp(form.curp)) return notify(validarCurp(form.curp));
  if (!esEdadReal(form.fechaNac)) return notify(tx('Ingresa una fecha de nacimiento real.', 'Enter a real date of birth.'));

  // Comprobar que los 6 dígitos AAMMDD de la CURP coincidan con la fecha de nacimiento
  // Comprobar que los 6 dígitos AAMMDD de la CURP coincidan con la fecha de nacimiento
  const matchFecha = form.fechaNac.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (matchFecha?.[1] && matchFecha[2] && matchFecha[3]) {
    const esperado = matchFecha[1].slice(2) + matchFecha[2] + matchFecha[3];
    if (form.curp.slice(4, 10) !== esperado) {
      return notify(tx('La fecha de tu CURP no coincide con tu fecha de nacimiento.', 'Your CURP date does not match your date of birth.'));
    }
  }

  if (!esCelularReal(form.celular)) {
    return notify(tx('Ingresa un número celular real de 10 dígitos, sin +52 (no se permiten números de ejemplo).', 'Enter a real 10-digit phone number, without +52 (sample numbers are not allowed).'));
  }
  if (!esCorreoReal(form.email)) {
    return notify(tx('Ingresa un correo electrónico real y válido (no se permiten correos de ejemplo).', 'Enter a real, valid email (sample emails are not allowed).'));
  }
  if (form.peso && (!/^\d{1,3}(\.\d)?$/.test(form.peso) || Number(form.peso) <= 0 || Number(form.peso) > 999.9)) {
    return notify(tx('El peso debe ser de máximo 3 dígitos y un decimal.', 'Weight must have at most 3 digits and one decimal.'));
  }
  if (form.altura && (!/^\d{1,3}$/.test(form.altura) || Number(form.altura) < 50 || Number(form.altura) > 300)) {
    return notify(tx('La altura debe estar entre 50 y 300 cm.', 'Height must be between 50 and 300 cm.'));
  }
  if (form.password.length < 8 || CLAVES_FALSAS.has(form.password.toLowerCase())) {
    return notify(tx('Usa una contraseña personal de al menos 8 caracteres (no uses contraseñas de ejemplo).', 'Use a personal password of at least 8 characters (no sample passwords).'));
  }
  if (form.password !== form.confirmPassword) return notify(tx('Las contraseñas no coinciden.', 'Passwords do not match.'));
  if (!selectedGym.value) { showNoGymModal.value = true; return; }
  if (!selectedTarifa.value) return notify(tx('Selecciona una tarifa.', 'Select a rate.'));
  if (!aceptaTerminos.value) return notify(tx('Debes leer y aceptar los Términos y Condiciones para registrarte.', 'You must read and accept the Terms and Conditions to sign up.'));

  // Si cerró la ventana y vuelve con el mismo correo, el código que ya tiene sigue sirviendo.
  mensaje.value = '';
  if (correoConCodigo === form.email) { pideCodigo.value = true; return; }
  await pedirCodigo();
}

async function crearCuenta() {
  if (guardando.value || !selectedGym.value || !selectedTarifa.value) return;
  if (codigo.value.length !== 6) { errorCodigo.value = tx('Escribe los 6 dígitos del código.', 'Enter the 6-digit code.'); return; }
  guardando.value = true; mensaje.value = '';
  Object.keys(erroresServidor).forEach(k => delete erroresServidor[k]);
  try {
    const data = new FormData();
    const fields: Record<string, string | number> = {
      sede_id: selectedGym.value.ID_Sede,
      id_precio: selectedTarifa.value,
      nombres: form.nombres,
      apellidoP: form.apellidoP,
      apellidoM: form.apellidoM,
      curp: form.curp,
      fechaNacimiento: form.fechaNac,
      celular: soloNumeros(form.celular),
      email: form.email,
      codigo: codigo.value,
      password: form.password,
      password_confirmation: form.confirmPassword,
      acepta_terminos: '1',
      terminos_version: TERMINOS_VERSION
    };
    for (const [key, value] of Object.entries(fields)) if (String(value)) data.append(key, String(value));
    if (form.peso) data.append('peso', form.peso);
    if (form.altura) data.append('altura', form.altura);
    if (foto.value) data.append('foto', foto.value);

    const res = await fetch(`${API}/api/public/registro`, { method: 'POST', headers: { Accept: 'application/json' }, body: data });
    const result = await res.json().catch(() => ({}));
    if (res.status === 429) {
      throw new Error(tx('Demasiados intentos de registro. Espera 1 minuto e intenta de nuevo.', 'Too many sign-up attempts. Wait 1 minute and try again.'));
    }
    if (!res.ok) {
      const detalle = errorDeRespuesta(result, res.status);
      if (detalle.campos.codigo) { errorCodigo.value = detalle.campos.codigo; return; }
      Object.assign(erroresServidor, detalle.campos);
      pideCodigo.value = false;
      throw new Error(detalle.mensaje);
    }
    enrolamiento.value = result?.enrolamiento?.token ? result.enrolamiento : null;
    pideCodigo.value = false;
    registroExitoso.value = true;
    notify(result?.message || tx('Registro completado. Te enviamos tu QR al correo; tu membresía está pendiente de activación.', 'Sign-up complete. We emailed your QR; your membership is pending activation.'), 'success');
  } catch (e) {
    notify(mensajeErrorRed(e, tx('No se pudo completar el registro.', 'Sign-up could not be completed.')), 'error');
  } finally {
    guardando.value = false;
  }
}

onMounted(() => { void cargarSucursales(); });
onBeforeUnmount(() => { if (previewImage.value) URL.revokeObjectURL(previewImage.value); });

/* ===== Registro con Google: solo autocompleta nombre, apellidos y correo ===== */
const GOOGLE_CLIENT_ID = String(import.meta.env.VITE_GOOGLE_CLIENT_ID || '');
const googleBtn = ref<HTMLElement | null>(null);
const vieneDeGoogle = ref(false);
const datosRef = ref<HTMLElement | null>(null);
function ponerNombre(nombres: string, apellidos: string) {
  const [paterno = '', ...resto] = apellidos.trim().split(/\s+/);
  form.nombres = nombreTitulo(nombres);
  form.apellidoP = nombreTitulo(paterno);
  form.apellidoM = nombreTitulo(resto.join(' '));
}
function intercambiarNombre() { ponerNombre(`${form.apellidoP} ${form.apellidoM}`.trim(), form.nombres); }
function usarDatosGoogle({ credential }: { credential: string }) {
  try {
    const base64 = (credential.split('.')[1] ?? '').replace(/-/g, '+').replace(/_/g, '/');
    const bytes = Uint8Array.from(atob(base64), c => c.charCodeAt(0));
    const u = JSON.parse(new TextDecoder().decode(bytes));
    let nombres = String(u.given_name || '').trim(), apellidos = String(u.family_name || '').trim();
    const simple = (v: string) => v.normalize('NFD').toLowerCase().replace(/[^a-z]/g, '');
    const correo = simple(String(u.email || '').split('@')[0] ?? '');
    if (nombres && apellidos && correo.startsWith(simple(apellidos))) [nombres, apellidos] = [apellidos, nombres];
    ponerNombre(nombres, apellidos);
    vieneDeGoogle.value = true;
    form.email = String(u.email || '').toLowerCase();
    notify(tx('Datos de Google cargados. Revísalos y completa los que faltan.', 'Google data loaded. Review it and fill in what is missing.'), 'success');
    datosRef.value?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch {
    notify(tx('No se pudieron leer los datos de Google.', 'Could not read Google data.'), 'error');
  }
}
function iniciarGoogle() {
  const google = (window as any).google;
  if (!google || !googleBtn.value) return;
  google.accounts.id.initialize({ client_id: GOOGLE_CLIENT_ID, callback: usarDatosGoogle });
  google.accounts.id.renderButton(googleBtn.value, { theme: 'filled_black', size: 'large', text: 'signup_with', shape: 'pill', width: 280, locale: 'es' });
}
onMounted(() => {
  if (!GOOGLE_CLIENT_ID) return console.warn('Falta VITE_GOOGLE_CLIENT_ID en el archivo .env');
  if ((window as any).google?.accounts) return iniciarGoogle();
  const script = document.createElement('script');
  script.src = 'https://accounts.google.com/gsi/client';
  script.async = true;
  script.onload = iniciarGoogle;
  document.head.appendChild(script);
});

// Fecha de nacimiento derivada de la CURP (regla compartida en utils/curp; se ignoran CURP de ejemplo)
const fechaDesdeCurpBloqueada = vincularFechaConCurp(() => (validarCurp(form.curp) ? '' : form.curp), () => form.fechaNac, (v) => { form.fechaNac = v; });
</script>

<template>
  <div class="ff-auth">
    <FondoVivo />
    <NotificationSystem ref="toastRef" />
    <NoGymModal v-if="showNoGymModal" rol="atleta" @add="onAddGym" @close="showNoGymModal = false" />

    <FfDialogo v-if="pideCodigo" :titulo="tx('Confirma tu correo', 'Confirm your email')" ancho="sm" :ocupado="guardando" @cerrar="pideCodigo = false">
      <form id="form-codigo" class="codigo-form" @submit.prevent="crearCuenta">
        <p>{{ tx('Enviamos un correo a', 'We sent an email to') }} <strong>{{ form.email }}</strong>. {{ tx('Escribe el código de 6 dígitos que trae. Si no lo ves, revisa spam.', 'Enter the 6-digit code it contains. If you cannot see it, check spam.') }}</p>
        <FfField v-model="codigo" :label="tx('Código', 'Code')" inputmode="numeric" autocomplete="one-time-code" :maxlength="6" placeholder="123456" :error="errorCodigo" required />
        <FfButton variante="enlace" tamano="sm" :disabled="esperaReenvio > 0 || enviandoCodigo" @click="pedirCodigo">
          {{ esperaReenvio > 0 ? tx(`Enviar otro código en ${esperaReenvio} s`, `Send another code in ${esperaReenvio} s`) : tx('Enviar otro código', 'Send another code') }}
        </FfButton>
      </form>
      <template #pie>
        <FfButton variante="secundario" :disabled="guardando" @click="pideCodigo = false">{{ tx('Volver', 'Back') }}</FfButton>
        <FfButton type="submit" form="form-codigo" :cargando="guardando" :texto-cargando="tx('Creando...', 'Creating...')">{{ tx('Crear mi cuenta', 'Create my account') }}</FfButton>
      </template>
    </FfDialogo>

    <header class="topbar">
      <router-link :to="{ name: 'home' }" class="brand">
        <img src="../../assets/logo-sahwa.svg" alt="SAHWA" class="brand-logo" />
        <span>SAHWA</span>
      </router-link>
      <LangSwitch class="auth-lang" />
      <router-link :to="{ name: 'login' }" class="back-link" :aria-label="tx('Volver a iniciar sesión', 'Back to sign in')">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5M11 18l-6-6 6-6"/></svg>
        <span>{{ tx('Volver a iniciar sesión', 'Back to sign in') }}</span>
      </router-link>
    </header>

    <main class="auth-main">
      <div class="auth-panel register-card">
        <!-- ===== Encabezado ===== -->
        <div class="header-section">
          <button v-if="esDesarrollo" type="button" class="demo-fill" @click="rellenarEjemplo" :title="tx('Carga datos ficticios solo como guía visual', 'Loads fake data as a visual guide only')">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l1.9 4.6L18.5 9.5l-4.6 1.9L12 16l-1.9-4.6L5.5 9.5l4.6-1.9L12 3z"/><path d="M19 15l.8 1.9 1.9.8-1.9.8L19 20l-.8-1.9-1.9-.8 1.9-.8L19 15z"/></svg>
            <span>{{ tx('Datos de ejemplo', 'Sample data') }}</span>
          </button>
          <h1 class="title">{{ tx('Regístrate a', 'Join') }} <span>SAHWA</span></h1>
          <p class="subtitle">{{ tx('Elige tu sucursal y crea tu cuenta para empezar a entrenar', 'Choose your branch and create your account to start training') }}</p>
        </div>

        <div v-if="registroExitoso" class="success-box" role="status">
          <div class="success-head">
            <span class="success-check" aria-hidden="true">
              <svg viewBox="0 0 24 24"><path d="M5 12.5l4.2 4.2L19 7" /></svg>
            </span>
            <div>
              <h2>{{ tx('Solicitud registrada', 'Request registered') }}</h2>
              <p>{{ mensaje }}</p>
            </div>
          </div>

          <div class="success-qr">
            <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><path d="M14 14h3v3h-3zM20 14v.01M14 20h.01M17 17h4v4h-4" /></svg>
            <p>
              <strong>{{ tx('Tu QR es tu acceso', 'Your QR is your pass') }}</strong>
              <span>{{ tx('Te lo enviamos por correo. Muéstralo en recepción en cuanto activen tu membresía.', 'We emailed it to you. Show it at the front desk once your membership is active.') }}</span>
            </p>
          </div>

          <EnrolamientoPublico v-if="enrolamiento" :token="enrolamiento.token" :expira-en="enrolamiento.expira_en" />

          <router-link class="success-cta" :to="{ name: 'login' }">{{ tx('Ir a iniciar sesión', 'Go to sign in') }}</router-link>
        </div>

        <form v-else @submit.prevent="handleRegisterClick">
          <div class="rg-grid">
            <!-- ===== Fotografía ===== -->
            <div class="form-column area-foto">
              <div class="section-head">
                <h3 class="section-title first">{{ tx('Fotografía', 'Photo') }}</h3>
              </div>
              <div class="upload-container">
                <div class="image-preview" role="button" tabindex="0" :aria-label="tx('Subir fotografía', 'Upload photo')" @click="triggerFileInput" @keydown.enter="triggerFileInput">
                  <img v-if="previewImage" :src="previewImage" class="profile-img" :alt="tx('Vista previa', 'Preview')" />
                  <div v-else class="upload-placeholder">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>
                    <span>{{ tx('Subir foto', 'Upload photo') }}</span>
                  </div>
                </div>
                <input ref="fileInput" type="file" accept="image/jpeg,image/png,image/webp" hidden @change="onFileSelected" />
                <div class="upload-text">
                  <strong>{{ tx('Sube una fotografía reciente', 'Upload a recent photo') }}</strong>
                  <span class="hint">{{ tx('JPG, PNG o WebP, máx. 3 MB', 'JPG, PNG or WebP, max. 3 MB') }}</span>
                  <button type="button" class="upload-btn" @click="triggerFileInput">{{ previewImage ? tx('Cambiar foto', 'Change photo') : tx('Elegir archivo', 'Choose file') }}</button>
                </div>
              </div>
            </div>

            <!-- ===== Datos personales ===== -->
            <div ref="datosRef" class="form-column area-datos">
              <div class="section-head">
                <h3 class="section-title first">{{ tx('Datos personales', 'Personal details') }}</h3>
                <p class="section-sub">{{ tx('Tal como aparecen en tu identificación oficial.', 'As they appear on your official ID.') }}</p>
              </div>
              <button v-if="vieneDeGoogle" type="button" class="swap-name" @click="intercambiarNombre">⇄ {{ tx('¿Nombre y apellidos al revés? Intercambiar', 'Name and last names swapped? Switch them') }}</button>
              <div class="fields">
                <div class="field">
                  <label>{{ tx('Nombre(s)', 'First name(s)') }}</label>
                  <input v-model="form.nombres" @input="normalizarCampo('nombres')" required maxlength="150" :placeholder="tx('Tu(s) nombre(s)', 'Your first name(s)')" />
                </div>
                <div class="field-row">
                  <div class="field">
                    <label>{{ tx('Apellido paterno', 'Paternal last name') }}</label>
                    <input v-model="form.apellidoP" @input="normalizarCampo('apellidoP')" required maxlength="150" :placeholder="tx('Primer apellido', 'First last name')" />
                  </div>
                  <div class="field">
                    <label>{{ tx('Apellido materno', 'Maternal last name') }}</label>
                    <input v-model="form.apellidoM" @input="normalizarCampo('apellidoM')" maxlength="150" :placeholder="tx('Segundo apellido', 'Second last name')" />
                  </div>
                </div>
                <div class="field">
                  <label>CURP</label>
                  <input v-model="form.curp" @input="limpiarCurp()" type="text" maxlength="18" autocomplete="off" autocapitalize="characters" style="text-transform:uppercase" :placeholder="tx('18 caracteres', '18 characters')" required />
                  <div class="field-foot">
                    <small v-if="errorCurp" class="field-note invalid">{{ errorCurp }}</small>
                    <small v-else-if="erroresServidor.curp" class="field-note invalid" role="alert">{{ erroresServidor.curp }}</small>
                    <small v-else-if="form.curp.length === 18" class="field-note">CURP con formato válido (sin consulta oficial).</small>
                    <a class="curp-link" href="https://www.gob.mx/curp/" target="_blank" rel="noopener noreferrer">{{ tx('Consultar mi CURP', 'Look up my CURP') }}</a>
                  </div>
                </div>
                <div class="field-row">
                  <div class="field">
                    <label>{{ tx('Fecha de nacimiento', 'Date of birth') }}</label>
                    <input v-model="form.fechaNac" type="date" required :readonly="fechaDesdeCurpBloqueada" :aria-readonly="fechaDesdeCurpBloqueada" :title="fechaDesdeCurpBloqueada ? 'Calculada automáticamente desde la CURP' : ''" />
                    <small v-if="fechaDesdeCurpBloqueada" class="field-note">{{ tx('Calculada automáticamente desde la CURP', 'Automatically calculated from the CURP') }}</small>
                  </div>
                  <div class="field">
                    <label>{{ tx('Teléfono celular', 'Mobile phone') }}</label>
                    <input :value="form.celular" @input="actualizarCelular" @paste="pegarCelular" @keydown.plus.prevent type="tel" inputmode="numeric" autocomplete="tel-national" :placeholder="tx('10 dígitos sin +52', '10 digits without +52')" required maxlength="12" />
                  </div>
                </div>
                <div class="field-row corta">
                  <div class="field">
                    <label>{{ tx('Peso (kg)', 'Weight (kg)') }} <small>{{ tx('Opcional', 'Optional') }}</small></label>
                    <input v-model="form.peso" @input="normalizarPeso" type="text" inputmode="decimal" maxlength="5" placeholder="72.5" />
                  </div>
                  <div class="field">
                    <label>{{ tx('Altura (cm)', 'Height (cm)') }} <small>{{ tx('Opcional', 'Optional') }}</small></label>
                    <input v-model="form.altura" @input="normalizarAltura" type="text" inputmode="numeric" maxlength="3" placeholder="175" />
                  </div>
                </div>
              </div>
            </div>

            <!-- ===== Cuenta y sucursal ===== -->
            <div class="form-column area-cuenta">
              <div class="section-head">
                <h3 class="section-title first">{{ tx('Cuenta de acceso', 'Account access') }}</h3>
                <p class="section-sub">{{ tx('Con este correo y contraseña iniciarás sesión.', 'You will sign in with this email and password.') }}</p>
              </div>
              <div class="fields">
                <div class="field">
                  <label>{{ tx('Correo electrónico', 'Email') }}</label>
                  <input v-model="form.email" @blur="normalizarCorreo" :placeholder="tx('tu@correo.com', 'you@email.com')" type="email" required maxlength="255" autocomplete="email" :aria-invalid="!!erroresServidor.email" />
                  <small v-if="erroresServidor.email" class="field-note invalid" role="alert">{{ erroresServidor.email }}</small>
                </div>
                <div class="field-row">
                  <div class="field">
                    <label>{{ tx('Contraseña', 'Password') }}</label>
                    <div class="password-field">
                      <input v-model="form.password" :type="showPassword ? 'text' : 'password'" required minlength="8" maxlength="128" autocomplete="new-password" :placeholder="tx('8 o más', '8 or more')" />
                      <button type="button" @click="showPassword = !showPassword">{{ showPassword ? tx('Ocultar', 'Hide') : tx('Ver', 'Show') }}</button>
                    </div>
                    <PasswordRules :password="form.password" :confirm="form.confirmPassword" :lang="uiLang" />
                  </div>
                  <div class="field">
                    <label>{{ tx('Confirmar contraseña', 'Confirm password') }}</label>
                    <div class="password-field">
                      <input v-model="form.confirmPassword" :type="showConfirmPassword ? 'text' : 'password'" required minlength="8" autocomplete="new-password" />
                      <button type="button" @click="showConfirmPassword = !showConfirmPassword">{{ showConfirmPassword ? tx('Ocultar', 'Hide') : tx('Ver', 'Show') }}</button>
                    </div>
                    <!-- Solo cuando ya escribió lo suficiente: no marcar «no coinciden» a la primera letra. -->
                    <small v-if="form.confirmPassword && form.confirmPassword.length >= Math.min(form.password.length, 8)" class="field-note" :class="{ invalid: form.password !== form.confirmPassword }" aria-live="polite">
                      {{ form.password === form.confirmPassword ? tx('✓ Las contraseñas son idénticas', '✓ Passwords match') : tx('✗ Las contraseñas no coinciden', '✗ Passwords do not match') }}
                    </small>
                  </div>
                </div>
              </div>

              <div class="section-head spaced">
                <h3 class="section-title first">{{ tx('Tu sucursal y membresía', 'Your branch and membership') }}</h3>
                <p class="section-sub">{{ tx('Elige dónde entrenarás; el pago se realiza en recepción.', 'Choose where you will train; payment is made at the front desk.') }}</p>
              </div>
              <div ref="gymPickerRef" class="gym-picker">
                <div v-if="!selectedGym" class="field">
                  <label>{{ tx('Buscar sucursal', 'Find branch') }}</label>
                  <input ref="gymSearchInput" v-model="gymSearch" :placeholder="tx('Nombre o ciudad de la sucursal...', 'Branch name or city...')" autocomplete="off" @focus="isGymDropdownOpen = true" />
                </div>
                <div v-if="!selectedGym && isGymDropdownOpen" class="gym-dropdown">
                  <button v-for="gym in filteredGyms" :key="gym.ID_Sede" type="button" class="gym-option" @click="selectGym(gym)">
                    <span>
                      <strong>{{ gym.Nombre_Gym }} — {{ gym.Nombre_Sede }}</strong>
                      <small>{{ gym.Ciudad || '' }} {{ gym.Estado || '' }}</small>
                    </span>
                  </button>
                  <div v-if="loadingGyms" class="gym-empty">{{ tx('Cargando sucursales...', 'Loading branches...') }}</div>
                  <div v-else-if="errorSucursales" class="gym-empty">{{ errorSucursales }} <button type="button" @click="cargarSucursales">{{ tx('Reintentar', 'Retry') }}</button></div>
                  <div v-else-if="!filteredGyms.length" class="gym-empty">{{ tx('No se encontraron sucursales.', 'No branches found.') }}</div>
                </div>
                <div v-if="selectedGym" class="selected-gym">
                  <div>
                    <strong>{{ selectedGym.Nombre_Gym }} — {{ selectedGym.Nombre_Sede }}</strong>
                    <span>{{ selectedGym.Direccion || '' }} · {{ selectedGym.Ciudad || '' }}</span>
                  </div>
                  <button type="button" @click="clearGym">{{ tx('Cambiar', 'Change') }}</button>
                </div>
              </div>

              <div v-if="selectedGym" class="membership">
                <label>{{ tx('Tipo de membresía', 'Membership type') }}</label>
                <p v-if="loadingTarifas" class="membership-note">{{ tx('Cargando tarifas...', 'Loading rates...') }}</p>
                <div v-else class="membership-options">
                  <button v-for="p in tarifas" :key="p.ID_Precio" type="button" class="membership-option" :class="{ active: selectedTarifa === Number(p.ID_Precio) }" @click="selectedTarifa = Number(p.ID_Precio)">
                    <span>
                      <strong>{{ p.Nombre_Paquete }}</strong>
                      <small>{{ p.Periodo || tx('Membresía', 'Membership') }}</small>
                    </span>
                    <b>${{ Number(p.Precio).toFixed(2) }}</b>
                  </button>
                  <p v-if="!tarifas.length" class="membership-note">{{ tx('Esta sucursal no tiene tarifas disponibles.', 'This branch has no rates available.') }}</p>
                </div>
                <p v-if="tarifaElegida" class="membership-note chosen">{{ tx('Seleccionaste', 'You selected') }}: {{ tarifaElegida.Nombre_Paquete }}</p>
              </div>

              <!-- ===== Aceptar y enviar ===== -->
              <div class="actions">
                <p v-if="mensaje" role="alert" class="form-message">{{ mensaje }}</p>
                <div class="actions-main">
                  <label class="terms-check">
                    <input v-model="aceptaTerminos" type="checkbox" />
                    <span>
                      {{ tx('He leído y acepto los', 'I have read and accept the') }}
                      <a :href="TERMINOS_PDF_URL" target="_blank" rel="noopener noreferrer" @click.stop>{{ tx('Términos y Condiciones (PDF)', 'Terms and Conditions (PDF)') }}</a>.
                    </span>
                  </label>
                  <button type="submit" class="auth-submit" :disabled="guardando || enviandoCodigo || loadingTarifas || !selectedGym || !selectedTarifa || !aceptaTerminos">
                    {{ enviandoCodigo ? tx('Enviando código...', 'Sending code...') : guardando ? tx('Registrando...', 'Signing up...') : tx('Registrarme', 'Sign up') }}
                    <svg v-if="!guardando" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>
                  </button>
                </div>
                <!-- ===== Registro con Google ===== -->
                <div v-show="GOOGLE_CLIENT_ID" class="google-box">
                  <span class="google-sep">{{ tx('o', 'or') }}</span>
                  <div ref="googleBtn" class="google-btn"></div>
                </div>
                <p class="auth-alt">{{ tx('¿Ya tienes cuenta?', 'Already have an account?') }} <router-link :to="{ name: 'login' }">{{ tx('Inicia sesión', 'Sign in') }}</router-link></p>
              </div>
            </div>
          </div>
        </form>
      </div>
    </main>
  </div>
</template>

<style scoped>
/* Estructura, fondo, barra, botón principal y enlaces: assets/design/auth.css (.ff-auth).
   Aquí solo lo propio del registro: tarjeta ancha, cuadrícula, foto, sucursal y membresía. */
.ff-auth { --rg-width: 1120px; }
.codigo-form { display: grid; justify-items: start; gap: 14px; }
.codigo-form p { margin: 0; line-height: 1.5; overflow-wrap: anywhere; }
.codigo-form > :nth-child(2) { width: 100%; }
/* Mismo ancho visual que la tarjeta: el logo y "Volver" quedan alineados con sus bordes. */
.ff-auth .topbar { max-width: calc(var(--rg-width) + 2 * var(--ff-gutter)); }
.ff-auth .register-card {
  position: relative;
  max-width: var(--rg-width);
}
@media (min-width: 768px) {
  .ff-auth .register-card { padding: 40px; }
}

/* ---------- Encabezado ---------- */
.header-section { position: relative; display: grid; gap: var(--ff-space-2); margin-bottom: clamp(24px, 3vw, 40px); }
.title { margin: 0; font: 400 clamp(2.4rem, 5vw, 3.8rem) / 1.04 var(--ff-font-display); text-transform: uppercase; }
.title span { color: var(--ff-primary-ink); }
.subtitle { margin: 0; color: var(--ff-text-2); }
.demo-fill {
  position: absolute; right: 0; top: 0;
  display: inline-flex;
  align-items: center;
  gap: var(--ff-space-2);
  min-height: 36px;
  padding: 0 var(--ff-space-3);
  border: 1px dashed var(--ff-border-strong);
  border-radius: var(--ff-radius-pill);
  color: var(--ff-text-3);
  background: transparent;
  font: 600 var(--ff-text-xs) / 1 var(--ff-font-body);
  cursor: pointer;
}
.demo-fill svg { width: 14px; height: 14px; }
.demo-fill:hover { color: var(--ff-text); border-color: var(--ff-primary-ink); }

/* ---------- Cuadrícula ---------- */
.rg-grid { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ff-space-8); align-items: start; }
@media (min-width: 768px) {
  .rg-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    grid-template-areas: "foto cuenta" "datos cuenta";
    grid-template-rows: auto 1fr;
    column-gap: clamp(32px, 5vw, 64px);
    row-gap: var(--ff-space-8);
  }
  .area-foto { grid-area: foto; }
  .area-datos { grid-area: datos; }
  .area-cuenta { grid-area: cuenta; }
}
.form-column { display: grid; gap: 16px; min-width: 0; align-content: start; container-type: inline-size; }
.section-head { display: grid; gap: var(--ff-space-1); }
.section-head.spaced { margin-top: var(--ff-space-6); }
.section-sub { margin: 0; color: var(--ff-text-3); font-size: var(--ff-text-sm); line-height: 1.45; }
.section-title { margin: var(--ff-space-4) 0 0; font-size: 1.25rem; font-weight: 700; letter-spacing: -0.015em; color: var(--ff-text); }
.section-title.first { margin-top: 0; }

/* ---------- Campos ---------- */
.fields { display: grid; gap: 16px; }
.field { display: grid; gap: var(--ff-space-2); min-width: 0; }
.field label { overflow: hidden; font-size: var(--ff-text-sm); font-weight: 600; line-height: 1.3; color: var(--ff-text-2); white-space: nowrap; text-overflow: ellipsis; }
.field label small { margin-left: var(--ff-space-1); font-weight: 500; color: var(--ff-text-3); }
/* Labels de una sola línea: los inputs de cada par quedan exactamente al mismo nivel. */
.field-row { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; align-items: start; }
/* Columna angosta (tablet): los pares pasan a una sola columna para no cortar placeholders. */
@container (max-width: 400px) {
  .field-row:not(.corta) { grid-template-columns: minmax(0, 1fr); }
}
.field input {
  width: 100%;
  height: 50px;
  padding: 0 var(--ff-space-4);
  border: 1px solid var(--ff-border-strong);
  border-radius: var(--ff-radius-md);
  background: var(--ff-bg-raised);
  color: var(--ff-text);
  font: 500 var(--ff-text-base) / 1.4 var(--ff-font-body);
  transition: border-color var(--ff-dur-base) var(--ff-ease-out), box-shadow var(--ff-dur-base) var(--ff-ease-out), background-color var(--ff-dur-base) var(--ff-ease-out);
}
.field input::placeholder { color: var(--ff-text-3); }
.field input:hover { border-color: color-mix(in srgb, color-mix(in srgb, var(--ff-primary) 35%, #fff) 45%, transparent); }
.field input:focus { outline: none; border-color: var(--ff-primary-hover); background: var(--ff-surface); box-shadow: var(--ff-focus-ring); }
.field input[type='date'] { color-scheme: dark; }
.field-foot { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--ff-space-2); }
.field-note { font-size: var(--ff-text-xs); color: var(--ff-success); }
.field-note.invalid { color: var(--ff-danger); }
.curp-link { font-size: var(--ff-text-xs); font-weight: 600; color: var(--ff-primary-ink); text-underline-offset: 3px; }
.curp-link:hover { color: var(--ff-text); }
.swap-name {
  justify-self: start;
  min-height: 36px;
  padding: 0 var(--ff-space-3);
  border: 1px solid var(--ff-border-strong);
  border-radius: var(--ff-radius-pill);
  color: var(--ff-highlight);
  background: color-mix(in srgb, var(--ff-highlight) 8%, transparent);
  font: 600 var(--ff-text-xs) / 1 var(--ff-font-body);
  cursor: pointer;
}

.password-field { position: relative; }
.password-field input { padding-right: 84px; }
.password-field button {
  position: absolute;
  top: 2px;
  right: 2px;
  bottom: 2px;
  min-width: var(--ff-tap);
  padding: 0 var(--ff-space-3);
  border: 0;
  border-radius: var(--ff-radius-sm);
  color: var(--ff-primary-ink);
  background: transparent;
  font: 600 var(--ff-text-sm) / 1 var(--ff-font-body);
  cursor: pointer;
}
.password-field button:hover { color: var(--ff-text); background: rgba(255, 255, 255, 0.06); }
.password-field button:focus-visible { outline: none; box-shadow: var(--ff-focus-ring); }

/* ---------- Fotografía ---------- */
.upload-container {
  display: flex;
  align-items: center;
  gap: var(--ff-space-5);
  padding: var(--ff-space-4) var(--ff-space-5);
  border: 1px dashed var(--ff-border-strong);
  border-radius: var(--ff-radius-lg);
  background: rgba(255, 255, 255, 0.025);
}
.upload-text { display: grid; justify-items: start; gap: var(--ff-space-1); min-width: 0; }
.upload-text strong { font-size: var(--ff-text-sm); font-weight: 600; color: var(--ff-text); }
.hint { color: var(--ff-text-3); font-size: var(--ff-text-xs); }
.upload-btn {
  margin-top: var(--ff-space-2);
  min-height: 34px;
  padding: 0 var(--ff-space-4);
  border: 1px solid var(--ff-border-strong);
  border-radius: var(--ff-radius-pill);
  color: var(--ff-primary-ink);
  background: transparent;
  font: 600 var(--ff-text-xs) / 1 var(--ff-font-body);
  cursor: pointer;
}
.upload-btn:hover { color: var(--ff-text); border-color: var(--ff-primary-ink); }
.upload-btn:focus-visible { outline: none; box-shadow: var(--ff-focus-ring); }
.image-preview {
  display: grid;
  place-items: center;
  flex: none;
  width: 96px;
  height: 96px;
  overflow: hidden;
  border: 1px dashed var(--ff-border-strong);
  border-radius: 50%;
  background: var(--ff-bg-raised);
  cursor: pointer;
  transition: border-color var(--ff-dur-base) var(--ff-ease-out), transform var(--ff-dur-base) var(--ff-ease-out);
}
.image-preview:hover { border-color: var(--ff-primary-ink); transform: scale(1.02); }
.image-preview:focus-visible { outline: none; box-shadow: var(--ff-focus-ring); }
.profile-img { width: 100%; height: 100%; object-fit: cover; }
.upload-placeholder { display: grid; justify-items: center; gap: var(--ff-space-1); color: var(--ff-primary-ink); }
.upload-placeholder svg { width: 24px; height: 24px; }
.upload-placeholder span { font-size: 0.75rem; font-weight: 600; }

/* ---------- Sucursal ---------- */
.gym-picker { position: relative; min-width: 0; }
.gym-dropdown {
  display: grid;
  gap: 2px;
  max-height: 260px;
  margin-top: var(--ff-space-2);
  padding: var(--ff-space-1);
  overflow-y: auto;
  overscroll-behavior: contain;
  border: 1px solid var(--ff-border-strong);
  border-radius: var(--ff-radius-md);
  background: var(--ff-surface-2);
  box-shadow: var(--ff-shadow-md);
}
.gym-option {
  display: flex;
  align-items: center;
  gap: var(--ff-space-3);
  width: 100%;
  min-height: var(--ff-tap);
  padding: var(--ff-space-2) var(--ff-space-3);
  border: 0;
  border-radius: var(--ff-radius-sm);
  color: var(--ff-text);
  background: transparent;
  text-align: left;
  font: inherit;
  cursor: pointer;
}
.gym-option:hover,
.gym-option:focus-visible { outline: none; background: var(--ff-primary-soft); }
.gym-option strong { display: block; font-size: var(--ff-text-sm); font-weight: 600; }
.gym-option small { display: block; font-size: var(--ff-text-xs); color: var(--ff-text-3); }
.gym-empty { padding: var(--ff-space-3); color: var(--ff-text-3); font-size: var(--ff-text-sm); }
.gym-empty button { margin-left: var(--ff-space-2); border: 0; background: none; color: var(--ff-primary-ink); font: inherit; font-weight: 600; cursor: pointer; }
.selected-gym {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--ff-space-3);
  padding: var(--ff-space-3) var(--ff-space-4);
  border: 1px solid color-mix(in srgb, color-mix(in srgb, var(--ff-primary) 75%, #fff) 45%, transparent);
  border-radius: var(--ff-radius-md);
  background: var(--ff-primary-soft);
}
.selected-gym strong { display: block; font-size: var(--ff-text-sm); }
.selected-gym span { display: block; font-size: var(--ff-text-xs); color: var(--ff-text-2); }
.selected-gym button {
  flex: none;
  min-height: 36px;
  padding: 0 var(--ff-space-3);
  border: 1px solid var(--ff-border-strong);
  border-radius: var(--ff-radius-pill);
  color: var(--ff-text);
  background: transparent;
  font: 600 var(--ff-text-xs) / 1 var(--ff-font-body);
  cursor: pointer;
}
.selected-gym button:hover { border-color: var(--ff-primary-ink); }

/* ---------- Membresía ---------- */
.membership { display: grid; gap: var(--ff-space-2); }
.membership > label { font-size: var(--ff-text-sm); font-weight: 600; color: var(--ff-text-2); }
.membership-options { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--ff-space-2); }
.membership-option {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--ff-space-3);
  min-height: 60px;
  padding: var(--ff-space-3) var(--ff-space-4);
  border: 1px solid var(--ff-border);
  border-radius: var(--ff-radius-md);
  color: var(--ff-text);
  background: var(--ff-bg-raised);
  text-align: left;
  font: inherit;
  cursor: pointer;
  transition: border-color var(--ff-dur-base) var(--ff-ease-out), background-color var(--ff-dur-base) var(--ff-ease-out), transform var(--ff-dur-fast) var(--ff-ease-out);
}
.membership-option:hover { border-color: var(--ff-border-strong); transform: translateY(-1px); }
.membership-option:focus-visible { outline: none; box-shadow: var(--ff-focus-ring); }
.membership-option.active { border-color: var(--ff-primary-hover); background: var(--ff-primary-soft); }
.membership-option strong { display: block; font-size: var(--ff-text-sm); font-weight: 600; }
.membership-option small { display: block; font-size: var(--ff-text-xs); color: var(--ff-text-3); }
.membership-option b { font-weight: 700; color: var(--ff-highlight); }
.membership-note { margin: 0; color: var(--ff-text-3); font-size: var(--ff-text-sm); }
.membership-note.chosen { color: var(--ff-success); }

/* ---------- Acciones ---------- */
.actions {
  display: grid;
  gap: var(--ff-space-5);
  width: 100%;
  margin-top: var(--ff-space-4);
  padding-top: var(--ff-space-6);
  border-top: 1px solid var(--ff-border);
}
.actions-main { display: grid; gap: var(--ff-space-5); }
.actions .google-box,
.actions .auth-alt { width: 100%; max-width: 400px; margin-inline: auto; }
.terms-check {
  display: flex;
  align-items: flex-start;
  gap: var(--ff-space-3);
  padding: var(--ff-space-3) var(--ff-space-4);
  border: 1px solid var(--ff-border);
  border-radius: var(--ff-radius-md);
  background: rgba(255, 255, 255, 0.03);
  color: var(--ff-text-2);
  font-size: var(--ff-text-sm);
  line-height: 1.45;
  cursor: pointer;
}
.terms-check input { flex: none; width: 20px; height: 20px; margin-top: 1px; accent-color: var(--ff-primary); }
.terms-check a { color: var(--ff-primary-ink); font-weight: 600; text-underline-offset: 3px; }
.form-message {
  margin: 0;
  padding: var(--ff-space-3) var(--ff-space-4);
  border: 1px solid color-mix(in srgb, var(--ff-danger) 35%, transparent);
  border-radius: var(--ff-radius-md);
  color: color-mix(in srgb, var(--ff-danger) 35%, #fff);
  background: var(--ff-danger-soft);
  font-size: var(--ff-text-sm);
}
.google-box { display: grid; gap: var(--ff-space-3); }
.google-sep { display: flex; align-items: center; gap: var(--ff-space-3); color: var(--ff-text-3); font-size: var(--ff-text-xs); }
.google-sep::before,
.google-sep::after { content: ''; flex: 1; height: 1px; background: var(--ff-border); }
.google-btn { display: flex; justify-content: center; min-height: 40px; color-scheme: light; }

/* ---------- Registro exitoso ---------- */
.success-box {
  display: grid;
  gap: var(--ff-space-4);
  max-width: 560px;
  width: 100%;
  margin: 0 auto;
  padding: var(--ff-space-6);
  border: 1px solid var(--ff-border);
  border-radius: var(--ff-radius-lg);
  background: var(--ff-surface);
  text-align: left;
}
.success-head { display: grid; grid-template-columns: 48px minmax(0, 1fr); align-items: start; gap: var(--ff-space-4); }
.success-check { display: grid; place-items: center; width: 48px; height: 48px; border-radius: 50%; background: var(--ff-success-soft); color: var(--ff-success); }
.success-check svg { width: 26px; height: 26px; fill: none; stroke: currentColor; stroke-width: 2.4; stroke-linecap: round; stroke-linejoin: round; }
.success-head h2 { margin: 0; color: var(--ff-text); font-size: var(--ff-text-xl); font-weight: 800; line-height: var(--ff-leading-tight); }
.success-head p { margin: var(--ff-space-1) 0 0; color: var(--ff-text-2); font-size: var(--ff-text-sm); line-height: 1.5; }
.success-qr {
  display: grid;
  grid-template-columns: 40px minmax(0, 1fr);
  align-items: center;
  gap: var(--ff-space-3);
  padding: var(--ff-space-4);
  border: 1px solid var(--ff-border-strong);
  border-radius: var(--ff-radius-md);
  background: var(--ff-surface-2);
}
.success-qr svg { justify-self: center; width: 26px; height: 26px; fill: none; stroke: var(--ff-primary-ink); stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
.success-qr p { display: grid; gap: 2px; margin: 0; }
.success-qr strong { color: var(--ff-text); font-size: var(--ff-text-base); font-weight: 700; }
.success-qr span { color: var(--ff-text-2); font-size: var(--ff-text-sm); line-height: 1.45; }
.success-cta {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: var(--ff-tap);
  padding: 0 var(--ff-space-6);
  border-radius: var(--ff-radius-md);
  color: var(--ff-on-primary);
  background: var(--ff-primary);
  font-weight: 700;
  text-decoration: none;
}
.success-cta:hover { background: var(--ff-primary-hover); }
.success-cta:focus-visible { outline: none; box-shadow: var(--ff-focus-ring); }
@media (max-width: 480px) {
  .success-box { padding: var(--ff-space-4); }
  .success-head { grid-template-columns: 40px minmax(0, 1fr); gap: var(--ff-space-3); }
  .success-check { width: 40px; height: 40px; }
}

/* ---------- Móvil ---------- */
@media (max-width: 600px) {
  .demo-fill { position: static; justify-self: start; }
  .field-row:not(.corta),
  .membership-options { grid-template-columns: minmax(0, 1fr); }
}
@media (max-width: 380px) {
  .upload-container { flex-direction: column; text-align: center; }
  .upload-text { justify-items: center; }
}
</style>
