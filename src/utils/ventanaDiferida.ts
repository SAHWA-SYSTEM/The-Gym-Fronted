/** Ventanas y paneles que no se ven al entrar: su código se descarga aparte, sin retrasar la primera imagen de la pantalla. */
import { defineAsyncComponent, h, type Component } from 'vue';
import EstadoVista from '@/components/ui/EstadoVista.vue';

export const ventanaDiferida = <T extends Component>(cargar: () => Promise<{ default: T }>): T =>
  defineAsyncComponent({ loader: cargar, delay: 150, loadingComponent: { render: () => h(EstadoVista, { estado: 'cargando' }) } }) as unknown as T;
