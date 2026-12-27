// Formulario del perfil del propietario (AccountProfile): estado inicial y tipo compartido con sus secciones.
import { reactive } from 'vue';
import type { Dia, Horario } from './weeklyShifts';

export const crearFormPerfil = () => reactive({
  nombreGimnasio: '',
  nombrePropietario: '',
  celularPropietario: '',
  entidad: '',
  municipio: '',
  cp: '',
  status: 'activo',
  colonia: '',
  calle: '',
  otrasCalles: '',
  numExt: '',
  numInt: '',
  selectedDays: [] as Dia[],
  precioMes: '',
  precioSem: '',
  email: '',
  password: '',
  confirmPassword: '',
  passwordActual: '',
  membresiaActual: 'Cuenta SAHWA',
  tipoMembresia: 'pro',
  descripcionGimnasio: '',
  nuevaAmenidadTexto: '',
  amenidades: [] as { id: number; nombre: string }[],
  horariosCompletos: {
    'Lun': { activo: false, turnos: [{ abierto: '09:00', cerrado: '18:00' }] },
    'Mar': { activo: false, turnos: [{ abierto: '09:00', cerrado: '18:00' }] },
    'Mié': { activo: false, turnos: [{ abierto: '09:00', cerrado: '18:00' }] },
    'Jue': { activo: false, turnos: [{ abierto: '09:00', cerrado: '18:00' }] },
    'Vie': { activo: false, turnos: [{ abierto: '09:00', cerrado: '18:00' }] },
    'Sáb': { activo: false, turnos: [{ abierto: '09:00', cerrado: '18:00' }] },
    'Dom': { activo: false, turnos: [{ abierto: '09:00', cerrado: '18:00' }] }
  } as Record<Dia, Horario>,
  latitud: '',
  longitud: '',
  mapZoomLevel: 15
});

export type PerfilForm = ReturnType<typeof crearFormPerfil>;

/** Parte de useLiveValidation que usan las secciones (solo los campos que pintan cada una). */
export type CamposValidados<K extends string> = {
  bind: (campo: K) => Record<string, unknown>;
  error: (campo: K) => string;
};
