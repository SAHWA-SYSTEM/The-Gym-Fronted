/**
 * Cámara en vivo con cambio entre frontal y trasera (teléfono, tableta) o entre webcams (computadora).
 *
 * El botón de cambiar solo se ofrece si el equipo tiene más de una cámara (`hayOtra`). La elegida se recuerda por
 * uso (`clave`), para no volver a cambiarla cada vez. La imagen va como espejo salvo con la cámara trasera.
 */
import { computed, nextTick, ref, type Ref } from 'vue';

export type LadoCamara = 'user' | 'environment';
type Eleccion = { lado: LadoCamara; id: string };

const leer = (clave: string): Eleccion | null => {
  try {
    const v = JSON.parse(localStorage.getItem(`ff-camara-${clave}`) || 'null') as Eleccion | null;
    return v && (v.lado === 'user' || v.lado === 'environment') ? { lado: v.lado, id: String(v.id || '') } : null;
  } catch { return null; }
};
const recordar = (clave: string, e: Eleccion) => {
  try { localStorage.setItem(`ff-camara-${clave}`, JSON.stringify(e)); } catch { /* sin almacenamiento */ }
};

export function useCamara(video: Ref<HTMLVideoElement | null>) {
  const lado = ref<LadoCamara>('user');
  const hayOtra = ref(false);
  const cambiando = ref(false);
  const espejo = computed(() => lado.value === 'user');
  let stream: MediaStream | null = null;
  let turno = 0;
  let clave = 'general';
  let camaras: string[] = [];

  const soltar = () => {
    stream?.getTracks().forEach((t) => t.stop());
    stream = null;
  };
  const cerrar = () => { turno++; soltar(); };

  const poner = async (e: Eleccion): Promise<boolean> => {
    const mio = ++turno;
    // Muchos teléfonos no abren la segunda cámara si la primera sigue encendida.
    soltar();
    const medida = { width: { ideal: 1280 }, height: { ideal: 720 } };
    const pedir = (v: MediaTrackConstraints) => navigator.mediaDevices.getUserMedia({ video: { ...v, ...medida }, audio: false });
    let nuevo: MediaStream;
    try {
      nuevo = await pedir(e.id ? { deviceId: { exact: e.id } } : { facingMode: e.lado });
    } catch (err) {
      // La cámara recordada ya no está conectada: se usa la que corresponda por lado.
      if (!e.id || (err as { name?: string })?.name === 'NotAllowedError') throw err;
      nuevo = await pedir({ facingMode: e.lado });
    }
    if (mio !== turno) { nuevo.getTracks().forEach((t) => t.stop()); return false; }
    stream = nuevo;
    const real = nuevo.getVideoTracks?.()[0]?.getSettings?.() ?? {};
    lado.value = real.facingMode === 'environment' ? 'environment' : real.facingMode === 'user' ? 'user' : e.lado;
    await nextTick();
    if (mio !== turno) return false;
    if (video.value) {
      video.value.srcObject = nuevo;
      await video.value.play().catch(() => {});
    }
    const lista = await navigator.mediaDevices.enumerateDevices?.().catch(() => []) ?? [];
    camaras = lista.filter((d) => d.kind === 'videoinput').map((d) => d.deviceId);
    hayOtra.value = camaras.length > 1;
    return mio === turno;
  };

  /** Abre la cámara (la recordada para este uso o la del lado indicado). Devuelve false si se cerró mientras abría. */
  const abrir = (porDefecto: LadoCamara, uso: string) => {
    clave = uso;
    return poner(leer(uso) ?? { lado: porDefecto, id: '' });
  };

  const cambiar = async () => {
    if (cambiando.value || !stream) return;
    cambiando.value = true;
    const antes = lado.value;
    const real = stream.getVideoTracks()[0]?.getSettings() ?? {};
    // Con lado conocido (teléfono) se alterna frontal/trasera; en computadora se pasa a la siguiente webcam.
    const siguiente: Eleccion = real.facingMode
      ? { lado: antes === 'user' ? 'environment' : 'user', id: '' }
      : { lado: 'user', id: camaras[(camaras.indexOf(real.deviceId || '') + 1) % Math.max(1, camaras.length)] || '' };
    try {
      if (await poner(siguiente)) recordar(clave, siguiente);
    } catch {
      await poner({ lado: antes, id: real.facingMode ? '' : real.deviceId || '' }).catch(() => {});
    } finally {
      cambiando.value = false;
    }
  };

  return { lado, espejo, hayOtra, cambiando, abrir, cambiar, cerrar };
}
