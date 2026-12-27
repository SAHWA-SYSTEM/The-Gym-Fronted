// Canales de notificación de Android (APK de Capacitor) para el push nativo
// (@capacitor/push-notifications + FCM, ver src/native/pushNativo.ts).
//
// En Android el sonido es del canal y no se puede cambiar después de crearlo; por eso hay un
// canal por tono ("SAHWA · Moneda", …) y no por tipo. El backend elige el canal según el
// tono que el usuario asignó a ese tipo (App\Support\TonosNotificacion::canalAndroid) y lo
// manda en el payload como `androidChannel` (en FCM: android.notification.channel_id).
//
// Los WAV viven en android/app/src/main/res/raw/ff_<tono>.wav y se generan con
// `npm run tonos:generar` a partir de src/data/tonosNotificacion.json.
import { Capacitor, registerPlugin } from '@capacitor/core';
import { TONOS, tonoParaTipo, type IdTono, type PreferenciasSonido } from '@/utils/sonidosNotificacion';

export interface CanalAndroid {
  id: string;
  name: string;
  description: string;
  importance: 1 | 2 | 3 | 4 | 5;
  visibility?: -1 | 0 | 1;
  sound?: string;
  vibration?: boolean;
  lights?: boolean;
  lightColor?: string;
}

/** Mismo criterio que el backend: 'ff_tono_<id>', y 'ff_silencio' sin sonido. */
export const canalDeTono = (tono: IdTono | null): string => (tono && tono !== 'silencio' ? `ff_tono_${tono}` : 'ff_silencio');

/** Canal que corresponde a un tipo de aviso con las preferencias dadas (o las activas). */
export const canalParaTipo = (tipo: string, prefs?: PreferenciasSonido): string => canalDeTono(tonoParaTipo(tipo, prefs));

export const CANALES_ANDROID: CanalAndroid[] = [
  ...TONOS.filter((t) => t.id !== 'silencio').map<CanalAndroid>((t) => ({
    id: canalDeTono(t.id),
    name: `SAHWA · ${t.es}`,
    description: `Avisos de SAHWA con el tono "${t.es}".`,
    importance: 4,
    visibility: 1,
    sound: `ff_${t.id}.wav`,
    vibration: true,
    lights: true,
    lightColor: '#FF6A00',
  })),
  {
    id: 'ff_silencio',
    name: 'SAHWA · Sin sonido',
    description: 'Avisos de SAHWA sin sonido.',
    importance: 2,
    visibility: 1,
    vibration: false,
  },
];

// Mismo nombre que registra @capacitor/push-notifications en el lado nativo. Sin el plugin
// instalado, isPluginAvailable() es false y no se llama a nada.
interface PushNativo { createChannel(canal: CanalAndroid): Promise<void> }
const PushNotifications = registerPlugin<PushNativo>('PushNotifications');

let canalesCreados = false;

/** Crea (o actualiza el nombre de) los canales en el APK. En web no hace nada. */
export const registrarCanalesAndroid = async (): Promise<void> => {
  if (canalesCreados) return;
  if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'android') return;
  if (!Capacitor.isPluginAvailable('PushNotifications')) return;
  canalesCreados = true;
  for (const canal of CANALES_ANDROID) {
    try {
      await PushNotifications.createChannel(canal);
    } catch {
      // Un canal que falla no impide crear los demás.
    }
  }
};
