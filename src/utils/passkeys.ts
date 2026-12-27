/**
 * Passkeys (WebAuthn): huella, rostro o PIN del propio dispositivo. La biometría nunca sale del teléfono;
 * el servidor solo recibe una firma verificable con la clave pública registrada.
 *
 * Requisitos: HTTPS (o localhost) y el dominio configurado en el backend (WEBAUTHN_RP_ID). No funciona dentro
 * de la app nativa (Capacitor sirve la página desde https://localhost, que no coincide con el dominio), así que
 * ahí se ofrece siempre el respaldo con QR o registro manual.
 *
 * El backend (lbuchs/webauthn en modo base64url) manda los campos binarios como cadenas base64url.
 */
import { Capacitor } from '@capacitor/core';
import { apiFetch } from './apiCliente';

export function b64urlABytes(texto: string): Uint8Array<ArrayBuffer> {
  const b64 = texto.replace(/-/g, '+').replace(/_/g, '/');
  const relleno = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
  const bin = atob(relleno);
  const bytes = new Uint8Array(new ArrayBuffer(bin.length));
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

export function bytesAB64url(buffer: ArrayBuffer | ArrayBufferView): string {
  const bytes = buffer instanceof ArrayBuffer ? new Uint8Array(buffer) : new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i] as number);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** El navegador puede usar passkeys aquí (no garantiza que el dispositivo tenga huella o rostro). */
export function passkeysSoportadas(): boolean {
  if (typeof window === 'undefined' || Capacitor.isNativePlatform()) return false;
  return window.isSecureContext && typeof window.PublicKeyCredential === 'function' && !!navigator.credentials;
}

/** Hay lector biométrico o PIN en este dispositivo (Touch ID, Windows Hello, huella de Android…). */
export async function autenticadorDelDispositivo(): Promise<boolean> {
  if (!passkeysSoportadas()) return false;
  try {
    return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

type Descriptor = { type: string; id: string; transports?: string[] };
type OpcionesServidor = { publicKey: Record<string, any> };

function aCreacion(o: OpcionesServidor): CredentialCreationOptions {
  const pk = { ...o.publicKey };
  pk.challenge = b64urlABytes(pk.challenge);
  pk.user = { ...pk.user, id: b64urlABytes(pk.user.id) };
  pk.excludeCredentials = (pk.excludeCredentials || []).map((c: Descriptor) => ({ ...c, id: b64urlABytes(c.id) }));
  return { publicKey: pk as PublicKeyCredentialCreationOptions };
}

function aSolicitud(o: OpcionesServidor): CredentialRequestOptions {
  const pk = { ...o.publicKey };
  pk.challenge = b64urlABytes(pk.challenge);
  pk.allowCredentials = (pk.allowCredentials || []).map((c: Descriptor) => ({ ...c, id: b64urlABytes(c.id) }));
  return { publicKey: pk as PublicKeyCredentialRequestOptions };
}

/** Texto claro para los errores del navegador (cancelado, sin lector, dominio equivocado…). */
export function mensajeErrorPasskey(e: unknown): string {
  const nombre = (e as { name?: string })?.name || '';
  if (nombre === 'NotAllowedError') return 'Se canceló o se agotó el tiempo. Vuelve a intentarlo.';
  if (nombre === 'InvalidStateError') return 'Este dispositivo ya tiene una passkey registrada en tu cuenta.';
  if (nombre === 'NotSupportedError') return 'Este dispositivo no admite passkeys.';
  if (nombre === 'SecurityError') return 'Las passkeys solo funcionan en el sitio oficial con HTTPS.';
  return (e as Error)?.message || 'No se pudo usar la passkey.';
}

/** Pide al dispositivo crear una passkey y la registra en la cuenta. */
/** base: '/api/passkeys/registro' (sesión) o '/api/public/enrolamiento/passkeys' (justo después del registro). */
export async function registrarPasskey(token: string, nombre: string, base = '/api/passkeys/registro'): Promise<void> {
  const opciones = await apiFetch<OpcionesServidor>(`${base}/opciones`, { method: 'POST', token });
  const cred = (await navigator.credentials.create(aCreacion(opciones))) as PublicKeyCredential | null;
  if (!cred) throw new Error('No se creó la passkey.');
  const r = cred.response as AuthenticatorAttestationResponse;
  await apiFetch(base, {
    method: 'POST',
    token,
    body: {
      clientDataJSON: bytesAB64url(r.clientDataJSON),
      attestationObject: bytesAB64url(r.attestationObject),
      nombre,
    },
  });
}

/** Firma un reto con la passkey; devuelve el cuerpo que espera el backend (id + datos firmados). */
export async function firmarConPasskey(opciones: OpcionesServidor): Promise<Record<string, string>> {
  const cred = (await navigator.credentials.get(aSolicitud(opciones))) as PublicKeyCredential | null;
  if (!cred) throw new Error('No se confirmó la identidad.');
  const r = cred.response as AuthenticatorAssertionResponse;
  return {
    id: bytesAB64url(cred.rawId),
    clientDataJSON: bytesAB64url(r.clientDataJSON),
    authenticatorData: bytesAB64url(r.authenticatorData),
    signature: bytesAB64url(r.signature),
  };
}

/** Nombre sugerido para la passkey según el dispositivo. */
export function nombreDispositivo(): string {
  const ua = navigator.userAgent;
  if (/iPhone/i.test(ua)) return 'iPhone';
  if (/iPad/i.test(ua)) return 'iPad';
  if (/Android/i.test(ua)) return 'Teléfono Android';
  if (/Mac OS X/i.test(ua)) return 'Mac';
  if (/Windows/i.test(ua)) return 'PC con Windows';
  return 'Mi dispositivo';
}
