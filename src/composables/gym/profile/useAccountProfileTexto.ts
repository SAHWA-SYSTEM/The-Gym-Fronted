// Textos del perfil del propietario (AccountProfile y sus secciones): i18n.js de Configuración, con
// respaldos propios para que nunca se muestre el nombre crudo de una clave (p. ej. "labelPostalCode").
import { traducir } from '@/i18n/traducir';
import { computed, toValue, type MaybeRefOrGetter } from 'vue';
import { traducciones } from '@/components/GYM/Settings/i18n.js';

/* Si una clave no existe en i18n.js se usa este respaldo en español. */
const FALLBACKS: Record<string, string> = {
  statusActive: 'Activo',
  statusPending: 'Pendiente',
  statusSuspended: 'Suspendido',
  avatarUploadTitle: 'Cambiar fotografía',
  avatarPreviewAlt: 'Foto del gimnasio',
  avatarChangeTitle: 'Cambiar fotografía',
  profileHintText: 'Esta imagen identifica a tu gimnasio dentro de la plataforma.',
  sectionGymInfo: 'Datos del gimnasio',
  labelCoverPhoto: 'Foto de portada',
  coverPreviewAlt: 'Portada del gimnasio',
  coverPlaceholderText: 'Haz clic para seleccionar una imagen',
  labelGymName: 'Nombre del gimnasio',
  labelOwnerPhone: 'Celular del propietario',
  btnAddBranch: 'Agregar sede',
  sectionGymDetailsTitle: 'Acerca del gimnasio',
  labelGymDescription: 'Descripción del gimnasio',
  placeholderGymDescription: 'Describe las instalaciones, servicios y ambiente de tu gimnasio…',
  labelAmenitiesServices: 'Amenidades y servicios',
  placeholderNewAmenity: 'Ej. Zona de crossfit',
  btnAddAmenity: 'Agregar',
  titleRemoveAmenity: 'Quitar amenidad',
  sectionGeographicLocation: 'Ubicación del Establecimiento',
  labelState: 'Entidad Federativa',
  labelMunicipality: 'Municipio / Alcaldía',
  labelNeighborhood: 'Colonia',
  labelPostalCode: 'Código postal',
  labelStreet: 'Calle',
  labelOpenDays: 'Días de servicio',
  labelSchedulesPerDay: 'Horarios por día',
  labelOpens: 'Abre',
  labelCloses: 'Cierra',
  labelMonthlyPrice: 'Precio mensual',
  labelWeeklyPrice: 'Precio semanal',
  labelEmailModifiable: 'Correo de acceso',
  labelNewPassword: 'Nueva contraseña',
  passwordPlaceholder: 'Mínimo 8 caracteres',
  labelConfirmPassword: 'Confirmar contraseña',
  confirmPasswordPlaceholder: 'Repite la contraseña',
  btnSaveDataset: 'Guardar cambios',
  credentialsUpdateModalTitle: 'Actualizar credenciales',
  emailChangeWarningText: 'Cambiaste el correo de acceso. Define una nueva contraseña para continuar; se cerrará tu sesión.',
  newAccessPasswordLabel: 'Nueva contraseña de acceso',
  enterNewPasswordPlaceholder: 'Escribe la nueva contraseña',
  confirmPasswordLabel: 'Confirmar contraseña',
  confirmNewPasswordPlaceholder: 'Repite la nueva contraseña',
  cancelBtn: 'Cancelar',
  confirmChangeBtn: 'Confirmar cambio',
  modalAddSedeTitle: 'Agregar nueva sede',
  passwordWarningMsg: 'Las contraseñas no coinciden o están vacías.',
  emailChangedMsg: 'Correo actualizado. Inicia sesión de nuevo.',
  'Guardado Correctamente': 'Guardado correctamente',
};
const EN_PROFILE: Record<string,string> = {'statusActive': 'Active', 'statusPending': 'Pending', 'statusSuspended': 'Suspended', 'avatarUploadTitle': 'Change photo', 'avatarPreviewAlt': 'Gym photo', 'avatarChangeTitle': 'Change photo', 'profileHintText': 'This image identifies your gym on the platform.', 'sectionGymInfo': 'Gym information', 'labelCoverPhoto': 'Cover photo', 'coverPreviewAlt': 'Gym cover photo', 'coverPlaceholderText': 'Click to select an image', 'labelGymName': 'Gym name', 'btnAddBranch': 'Add branch', 'sectionGymDetailsTitle': 'About the gym', 'labelGymDescription': 'Gym description', 'placeholderGymDescription': 'Describe your gym facilities, services and atmosphere…', 'labelAmenitiesServices': 'Amenities and services', 'placeholderNewAmenity': 'E.g. CrossFit area', 'btnAddAmenity': 'Add', 'titleRemoveAmenity': 'Remove amenity', 'sectionGeographicLocation': 'Business location', 'labelState': 'State', 'labelMunicipality': 'City / Municipality', 'labelNeighborhood': 'Neighborhood', 'labelPostalCode': 'Postal code', 'labelStreet': 'Street', 'labelOpenDays': 'Business days', 'labelSchedulesPerDay': 'Daily opening hours', 'labelOpens': 'Opens', 'labelCloses': 'Closes', 'labelMonthlyPrice': 'Monthly price', 'labelWeeklyPrice': 'Weekly price', 'labelEmailModifiable': 'Login email', 'labelNewPassword': 'New password', 'passwordPlaceholder': 'At least 8 characters', 'labelConfirmPassword': 'Confirm password', 'confirmPasswordPlaceholder': 'Repeat password', 'btnSaveDataset': 'Save changes', 'credentialsUpdateModalTitle': 'Update credentials', 'emailChangeWarningText': 'You changed your login email. Set a new password to continue; you will be signed out.', 'newAccessPasswordLabel': 'New login password', 'enterNewPasswordPlaceholder': 'Enter the new password', 'confirmPasswordLabel': 'Confirm password', 'confirmNewPasswordPlaceholder': 'Repeat the new password', 'cancelBtn': 'Cancel', 'confirmChangeBtn': 'Confirm change', 'modalAddSedeTitle': 'Add a new branch', 'passwordWarningMsg': 'Passwords do not match or are empty.', 'emailChangedMsg': 'Email updated. Please sign in again.', 'Guardado Correctamente': 'Saved successfully', 'profileEyebrow': 'SETTINGS', 'profilePageTitle': 'Gym profile and settings', 'profilePageDescription': 'Manage your gym identity, location, operations and security.', 'gymProfileLabel': 'GYM PROFILE', 'configurationSections': 'SECTIONS', 'changeGymPhoto': 'Change photo', 'branchLabel': 'Branch', 'membershipLabel': 'Membership', 'locationLabel': 'Location', 'sectionGeneralEyebrow': 'GENERAL INFORMATION', 'sectionGeneralDescription': 'The key information that identifies your gym.', 'coverRecommended': 'Recommended: landscape image at least 1200 × 400 px.', 'changeCover': 'Change cover', 'uploadCoverTitle': 'Upload cover photo', 'labelOwnerName': 'Owner name', 'labelOwnerPhone': 'Owner mobile phone', 'branchesTitle': 'Branches', 'branchesHint': 'Add another branch to your gym.', 'detailsEyebrow': 'OVERVIEW', 'detailsDescription': 'Describe your gym and the services available to members.', 'amenitiesDescription': 'Add the amenities and services offered at this branch.', 'locationEyebrow': 'LOCATION', 'locationDescription': 'Set the exact address and position of your gym.', 'btnLocating': 'Locating…', 'btnUseMyLocationShort': 'Use my location', 'labelExteriorNumber': 'Building number', 'labelInteriorNumber': 'Unit / Suite', 'labelReferences': 'Landmarks / Cross streets', 'searchAddressLabel': 'Search address on the map', 'searchAddressPlaceholder': 'E.g. 420 University Avenue', 'searchBtn': 'Search', 'mapLocationTitle': 'Map location', 'mapLocationHint': 'Drag the marker to adjust the exact location.', 'mapResolving': 'Looking up address…', 'mapInteractive': 'Interactive', 'mapStreets': 'Streets', 'mapSatellite': 'Satellite', 'mapZoomIn': 'Zoom in', 'mapZoomOut': 'Zoom out', 'mapCenter': 'Center on branch', 'mapLoading': 'Loading map…', 'operationEyebrow': 'OPERATIONS', 'operationTitle': 'Hours and pricing', 'operationDescription': 'Configure business days, opening hours and prices for this branch.', 'openDaysDescription': 'Select the days your gym operates.', 'scheduleDescription': 'Set the hours for each day. Add a second shift for a midday break.', 'labelClosed': 'Closed', 'securityEyebrow': 'SECURITY', 'sectionAccessAccount': 'Login account', 'securityDescription': 'Manage your login email and account password.', 'securityNoticeTitle': 'Protect access to your gym', 'securityNoticeText': 'If you change the login email, you must confirm a new password.', 'saveChangesTitle': 'Finished setting up your gym?', 'saveChangesDescription': 'Review the information before saving your changes.', 'toastProOnlySede': 'Available for Pro members only', 'toastInvalidCoords': 'Invalid coordinates', 'toastGeoNotSupported': 'Geolocation is not supported by your browser', 'toastLocationUpdated': 'Location detected', 'toastGeoDenied': 'Unable to detect your location', 'toastAddressNotFound': 'Address not found', 'toastAddressSearchError': 'Could not search for the address', 'navGeneral': 'General information', 'navGeneralDesc': 'Profile and branches', 'navDetails': 'About the gym', 'navDetailsDesc': 'Description and amenities', 'navLocation': 'Location', 'navLocationDesc': 'Address and map', 'navOperation': 'Operations', 'navOperationDesc': 'Hours and pricing', 'navPayments': 'Card payments', 'navPlan': 'Your plan', 'navPlanDesc': 'Members and locations', 'navPaymentsDesc': 'Stripe account', 'navBilling': 'Invoicing', 'navBillingDesc': 'Tax details (CFDI)', 'navSecurity': 'Security and access', 'navSecurityDesc': 'Email and password'};

export function useAccountProfileTexto(lang: MaybeRefOrGetter<string>) {
  const idioma = computed(() => toValue(lang) || 'es');
  const t = (key: string) => {
    const dict = traducciones as Record<string, Record<string, string>>;
    const langTable = dict[idioma.value] || dict['es'] || {};
    const fallbackTable = dict['es'] || {};
    return idioma.value === 'en' ? (EN_PROFILE[key] || langTable[key] || fallbackTable[key] || FALLBACKS[key] || key) : (langTable[key] || fallbackTable[key] || FALLBACKS[key] || key);
  };
  // Traducción con texto de respaldo propio
  const tr = (key: string, fallback: string) => {
    const v = (() => {
      const dict = traducciones as Record<string, Record<string, string>>;
      const langTable = dict[idioma.value] || dict['es'] || {};
      const fallbackTable = dict['es'] || {};
      return langTable[key] || fallbackTable[key] || '';
    })();
    return idioma.value === 'en' ? (EN_PROFILE[key] || v || fallback) : (v || fallback);
  };
  // Texto rápido es / en
  const txt = (es: string, en: string) => (idioma.value === 'en' ? traducir(es, en) : es);
  return { t, tr, txt };
}
