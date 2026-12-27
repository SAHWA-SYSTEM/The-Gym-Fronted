/**
 * Oído y voz del teléfono en la app de Android (plugin propio SahwaVoz): el WebView no trae Web Speech. En la web,
 * en iOS y en una app instalada antes de este plugin no existe, y se usa lo que tenga el navegador.
 */
import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';

export interface VozTelefono { id: string; lang: string; calidad: number; red: boolean }
interface SahwaVoz {
  voces(o: { idioma: string }): Promise<{ voces: VozTelefono[] }>;
  hablar(o: { texto: string; idioma: string; voz?: string; ritmo: number; tono: number }): Promise<void>;
  callar(): Promise<void>;
  escuchar(o: { idioma: string }): Promise<{ texto: string }>;
  terminar(): Promise<void>;
  descartar(): Promise<void>;
  addListener(evento: 'parcial', f: (e: { texto: string }) => void): Promise<PluginListenerHandle>;
}
export const VozNativa = registerPlugin<SahwaVoz>('SahwaVoz');
export const hayVozNativa = () => Capacitor.getPlatform() === 'android' && Capacitor.isPluginAvailable('SahwaVoz');

/** El dictado del teléfono con la misma forma que SpeechRecognition, para que useDictado no distinga uno de otro. */
export class ReconocedorNativo {
  lang = 'es-MX';
  interimResults = true;
  continuous = false;
  maxAlternatives = 1;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null = null;
  onerror: ((e: { error: string }) => void) | null = null;
  onend: (() => void) | null = null;

  private readonly voz: Pick<SahwaVoz, 'escuchar' | 'terminar' | 'descartar' | 'addListener'>;
  constructor(voz: ReconocedorNativo['voz'] = VozNativa) { this.voz = voz; }

  start() { void this.oir(); }
  stop() { void this.voz.terminar(); }
  abort() { void this.voz.descartar(); }

  private async oir() {
    const oido = (texto: string) => { if (texto) this.onresult?.({ results: [[{ transcript: texto }]] }); };
    let escucha: PluginListenerHandle | undefined;
    try {
      escucha = await this.voz.addListener('parcial', (e) => oido(e.texto));
      oido((await this.voz.escuchar({ idioma: this.lang })).texto);
    } catch (e) {
      this.onerror?.({ error: String((e as { code?: string }).code ?? 'error') });
    } finally {
      void escucha?.remove();
      this.onend?.();
    }
  }
}
