// Secciones del perfil del propietario.
import { computed, type Ref } from 'vue';
import { FACTURACION } from '@/config/funciones';
import { useSeccionesPagina } from '@/composables/useSeccionesPagina';

export type NavSection = {
  id: string;
  title: [string, string];
  desc: [string, string];
  icon: string[];
};
export const SECCIONES_PERFIL: NavSection[] = [
  {
    id: 'gym-info',
    title: ['navGeneral', 'Información general'],
    desc: ['navGeneralDesc', 'Perfil y sedes'],
    icon: ['M3 21h18', 'M5 21V7l7-4 7 4v14', 'M9 21v-5h6v5'],
  },
  {
    id: 'gym-details',
    title: ['navDetails', 'Acerca del gimnasio'],
    desc: ['navDetailsDesc', 'Descripción y amenidades'],
    icon: ['M4 5h16', 'M4 12h16', 'M4 19h10'],
  },
  {
    id: 'gym-location',
    title: ['navLocation', 'Ubicación'],
    desc: ['navLocationDesc', 'Dirección y mapa'],
    icon: ['M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0z', 'M12 7a3 3 0 1 0 0 6 3 3 0 0 0 0-6z'],
  },
  {
    id: 'gym-payments',
    title: ['navPayments', 'Cobro con tarjeta'],
    desc: ['navPaymentsDesc', 'Cuenta Stripe'],
    icon: ['M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z', 'M2 10h20'],
  },
  {
    id: 'gym-billing',
    title: ['navBilling', 'Facturación'],
    desc: ['navBillingDesc', 'Datos fiscales (CFDI)'],
    icon: ['M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z', 'M14 2v6h6', 'M8 13h8', 'M8 17h5'],
  },
  {
    id: 'gym-plan',
    title: ['navPlan', 'Tu plan'],
    desc: ['navPlanDesc', 'Socios y sucursales'],
    icon: ['M4 20V10', 'M12 20V4', 'M20 20v-7'],
  },
  {
    id: 'gym-security',
    title: ['navSecurity', 'Seguridad y acceso'],
    desc: ['navSecurityDesc', 'Correo y contraseña'],
    icon: ['M6 10h12a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2z', 'M8 10V7a4 4 0 0 1 8 0v3'],
  },
];

/** Sin su servidor encendido, la sección no aparece ni en el índice. El cobro con tarjeta lo dice el servidor. */
export function useSeccionesPerfil(cobraEnLinea: Ref<boolean>) {
  const visibles = computed(() => SECCIONES_PERFIL.filter((s) => (s.id !== 'gym-payments' || cobraEnLinea.value) && (s.id !== 'gym-billing' || FACTURACION)));
  const { activa: activeSection, ir: scrollToSection } = useSeccionesPagina('gym-info');
  return { sections: visibles, activeSection, scrollToSection };
}
