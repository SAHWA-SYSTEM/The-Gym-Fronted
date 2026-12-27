<template>
<div class="ff-auth" :class="isResetMode ? 'luz-coral' : 'luz-rosa'">
<FondoVivo :tono="isResetMode ? ['coral', 'sol'] : ['rosa', 'azul']" />
<!-- HEADER -->
<header class="topbar">
<router-link :to="{name:'home'}" class="brand" :aria-label="tx('SAHWA - Inicio', 'SAHWA - Home')">
<img src="../../assets/logo-sahwa.svg" alt="SAHWA" class="brand-logo">
<span>SAHWA</span>
</router-link>
<LangSwitch class="auth-lang" />
<router-link :to="{name:'login'}" class="back-link" :aria-label="tx('Volver al inicio de sesión', 'Back to sign in')">
<svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
<path d="m14.5 17-5-5 5-5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
</svg>
<span>{{ tx('Volver a iniciar sesión', 'Back to sign in') }}</span>
</router-link>
</header>
<main class="auth-main">
<div class="auth-layout con-foto">
<!-- PANEL IZQUIERDO -->
<section class="auth-aside">
<Transition name="foto-cambio"><img :key="String(isResetMode)" class="auth-foto" :src="isResetMode ? fotoCodigo : fotoCandado" alt="" width="1600" height="2000" fetchpriority="high"></Transition>
<div class="aside-content">
<h1>
{{ isResetMode ? tx('Seis dígitos', 'Six digits') : tx('Vuelve a entrenar', 'Get back to training') }}
<span>{{ isResetMode ? tx('y estás dentro.', 'and you are in.') : tx('sin contratiempos.', 'without setbacks.') }}</span>
</h1>
<p class="aside-description">
{{ isResetMode ? tx('Elige una nueva contraseña segura para tu cuenta de SAHWA. Todas tus sesiones anteriores se cerrarán automáticamente.', 'Choose a new secure password for your SAHWA account. All your previous sessions will be closed automatically.') : tx('Introduce el correo de tu cuenta de SAHWA. Si está registrado, enviaremos un código de un solo uso para restablecer tu contraseña.', 'Enter your SAHWA account email. If it is registered, we will send a one-time code to reset your password.') }}
</p>
<div class="steps">
<div class="step">
<div class="step-number">1</div>
<div>
<strong>{{ tx('Verifica tus datos', 'Verify your details') }}</strong>
<span>{{ tx('Ingresa el correo registrado de tu cuenta.', 'Enter your account\'s registered email.') }}</span>
</div>
</div>
<div class="step">
<div class="step-number">2</div>
<div>
<strong>{{ tx('Copia el código', 'Copy the code') }}</strong>
<span>{{ tx('Revisa tu correo: el código es válido por 30 minutos.', 'Check your email: the code is valid for 30 minutes.') }}</span>
</div>
</div>
<div class="step">
<div class="step-number">3</div>
<div>
<strong>{{ tx('Crea tu nueva contraseña', 'Create your new password') }}</strong>
<span>{{ tx('Define una contraseña nueva e inicia sesión de nuevo.', 'Set a new password and sign in again.') }}</span>
</div>
</div>
</div>
</div>
</section>
<!-- FORMULARIO -->
<section class="auth-panel">
<div class="form-container">
<ol class="avance" :aria-label="tx('Paso {n} de 2', 'Step {n} of 2').replace('{n}', isResetMode ? '2' : '1')"><li class="hecho">{{ tx('Correo', 'Email') }}</li><li :class="{ hecho: isResetMode }">{{ tx('Código', 'Code') }}</li></ol>
<div class="form-header">
<h2 v-if="isResetMode">{{ tx('Restablecer', 'Reset') }} <span>{{ tx('contraseña', 'password') }}</span></h2>
<h2 v-else>{{ tx('Recuperar', 'Recover') }} <span>{{ tx('acceso', 'access') }}</span></h2>
<p>{{ isResetMode ? tx('Escribe el código de 6 dígitos que te enviamos por correo y elige tu nueva contraseña.', 'Enter the 6-digit code we emailed you and choose your new password.') : tx('Ingresa el correo registrado para recibir tu código de recuperación.', 'Enter your registered email to receive your recovery code.') }}</p>
</div>
<form v-if="!isResetMode" class="auth-form" @submit.prevent="handleRecovery">
<!-- CORREO -->
<div class="input-group">
<label for="email">{{ tx('Correo electrónico', 'Email') }}</label>
<div class="input-wrapper">
<svg class="input-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
<rect x="3" y="5" width="18" height="14" rx="3" stroke="currentColor" stroke-width="1.7"/>
<path d="m4 7 8 6 8-6" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>
</svg>
<input
id="email"
v-model="email"
type="email"
autocomplete="email"
maxlength="255"
placeholder="usuario@ejemplo.com"
:disabled="isLoading"
required
@input="clearMessages"
>
</div>
</div>
<!-- ERROR -->
<div v-if="errorMessage" class="alert alert-error" role="alert">
<svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
<circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="1.7"/>
<path d="M12 7.8v5.4M12 16.5h.01" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>
</svg>
<span>{{errorMessage}}</span>
</div>
<!-- BOTÓN -->
<button type="submit" class="auth-submit" :disabled="isLoading">
<span v-if="isLoading" class="button-state">
<span class="spinner"></span>
{{ tx('Enviando código', 'Sending code') }}
</span>
<span v-else class="button-state">
{{ tx('Enviar código', 'Send code') }}
<svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
<path d="M5 12h14M14 7l5 5-5 5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
</svg>
</span>
</button>
<!-- VOLVER -->
<div class="auth-alt">
<span>{{ tx('¿Ya te llegó?', 'Already got it?') }}</span>
<button type="button" class="link-btn" @click="irAlCodigo">{{ tx('Tengo un código', 'I have a code') }}</button>
</div>
<div class="auth-alt">
<span>{{ tx('¿Ya la recordaste?', 'Remembered it?') }}</span>
<router-link :to="{name:'login'}">{{ tx('Iniciar sesión', 'Sign in') }}</router-link>
</div>
</form>

<form v-else class="auth-form" @submit.prevent="handleResetPassword">
<div v-if="avisoCodigo" class="alert alert-success" role="status">
<svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
<circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="1.7"/>
<path d="m8 12 2.6 2.6 5.4-5.4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
</svg>
<span>{{avisoCodigo}}</span>
</div>
<div class="input-group">
<label for="reset-email">{{ tx('Correo electrónico', 'Email') }}</label>
<div class="input-wrapper">
<svg class="input-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
<rect x="3" y="5" width="18" height="14" rx="3" stroke="currentColor" stroke-width="1.7"/>
<path d="m4 7 8 6 8-6" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>
</svg>
<input
id="reset-email"
v-model="email"
type="email"
autocomplete="username"
maxlength="255"
placeholder="usuario@ejemplo.com"
:disabled="isLoading || isSuccess"
required
@input="clearMessages"
>
</div>
</div>
<div class="input-group">
<label for="reset-code">{{ tx('Código de 6 dígitos', '6-digit code') }}</label>
<div class="codigo" :class="{ lleno: digitos.length === 6 }">
<input
id="reset-code"
v-model="codigo"
type="text"
inputmode="numeric"
autocomplete="one-time-code"
maxlength="12"
:disabled="isLoading || isSuccess"
required
@input="alEscribirCodigo"
>
<span v-for="n in 6" :key="n" aria-hidden="true" :class="{ turno: digitos.length === n - 1 }">{{ digitos[n - 1] }}</span>
</div>
</div>
<div class="input-group">
<label for="new-password">{{ tx('Nueva contraseña', 'New password') }}</label>
<div class="input-wrapper">
<svg class="input-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
<rect x="5" y="10" width="14" height="10" rx="2.5" stroke="currentColor" stroke-width="1.7"/>
<path d="M8.5 10V7.5a3.5 3.5 0 0 1 7 0V10" stroke="currentColor" stroke-width="1.7"/>
</svg>
<input
id="new-password"
v-model="newPassword"
type="password"
autocomplete="new-password"
minlength="8"
maxlength="128"
:placeholder="tx('Mínimo 8 caracteres', 'At least 8 characters')"
:disabled="isLoading || isSuccess"
required
@input="clearMessages"
>
</div>
</div>
<div class="input-group">
<label for="confirm-password">{{ tx('Confirmar nueva contraseña', 'Confirm new password') }}</label>
<div class="input-wrapper">
<svg class="input-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
<rect x="5" y="10" width="14" height="10" rx="2.5" stroke="currentColor" stroke-width="1.7"/>
<path d="M8.5 10V7.5a3.5 3.5 0 0 1 7 0V10" stroke="currentColor" stroke-width="1.7"/>
</svg>
<input
id="confirm-password"
v-model="confirmPassword"
type="password"
autocomplete="new-password"
minlength="8"
maxlength="128"
:placeholder="tx('Repite tu nueva contraseña', 'Repeat your new password')"
:disabled="isLoading || isSuccess"
required
@input="clearMessages"
>
</div>
<PasswordRules :password="newPassword" :confirm="confirmPassword" :lang="uiLang" />
</div>
<div v-if="errorMessage" class="alert alert-error" role="alert">
<svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
<circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="1.7"/>
<path d="M12 7.8v5.4M12 16.5h.01" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>
</svg>
<span>{{errorMessage}}</span>
</div>
<div v-if="successMessage" class="alert alert-success" role="status">
<svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
<circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="1.7"/>
<path d="m8 12 2.6 2.6 5.4-5.4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
</svg>
<span>{{successMessage}}</span>
</div>
<button type="submit" class="auth-submit" :disabled="isLoading || isSuccess">
<span v-if="isLoading" class="button-state">
<span class="spinner"></span>
{{ tx('Guardando contraseña', 'Saving password') }}
</span>
<span v-else-if="isSuccess" class="button-state">
{{ tx('Redirigiendo', 'Redirecting') }} ({{countdown}}s)
</span>
<span v-else class="button-state">
{{ tx('Guardar contraseña', 'Save password') }}
<svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
<path d="M5 12h14M14 7l5 5-5 5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
</svg>
</span>
</button>
<div class="auth-alt">
<span>{{ tx('¿No te llegó?', 'Didn\'t get it?') }}</span>
<button type="button" class="link-btn" @click="exitResetMode">{{ tx('Solicitar uno nuevo', 'Request a new one') }}</button>
</div>
</form>
</div>
</section>
</div>
</main>
</div>
</template>
<script setup lang="ts">
import fotoCandado from '@/assets/portada/acceso/recuperar.webp';
import fotoCodigo from '@/assets/portada/acceso/codigo.webp';
import FondoVivo from '@/landing/components/FondoVivo.vue';
import { textoSeguro } from '@/utils/erroresApi';
import {computed,ref,onUnmounted} from 'vue';
import {useRouter} from 'vue-router';
import { tx, uiLang } from '@/composables/useUiLang';
import PasswordRules from '@/components/ui/PasswordRules.vue';
import LangSwitch from '@/components/ui/LangSwitch.vue';
const router=useRouter();
const email=ref('');
const newPassword=ref('');
const confirmPassword=ref('');
const codigo=ref('');
/* false: pedir el código · true: escribirlo y elegir la contraseña nueva */
const isResetMode=ref(false);
const avisoCodigo=ref('');
const errorMessage=ref('');
const successMessage=ref('');
const isLoading=ref(false);
const isSuccess=ref(false);
const countdown=ref(5);
let timer:number|null=null;
let intervalTimer:number|null=null;
const API=String(import.meta.env.VITE_API_URL||'').replace(/\/+$/,'').replace(/\/api$/i,'');
const digitos=computed(()=>codigo.value.replace(/\D/g,''));
const alEscribirCodigo=()=>{codigo.value=digitos.value.slice(0,6);clearMessages();};
const clearMessages=()=>{errorMessage.value='';successMessage.value='';};
const irAlCodigo=()=>{clearMessages();avisoCodigo.value='';isResetMode.value=true;};
const exitResetMode=()=>{
isResetMode.value=false;
codigo.value='';
avisoCodigo.value='';
newPassword.value='';
confirmPassword.value='';
clearMessages();
};
const startRedirect=()=>{
countdown.value=5;
intervalTimer=window.setInterval(()=>{countdown.value=Math.max(0,countdown.value-1);},1000);
timer=window.setTimeout(()=>{void router.push({name:'login'});},5000);
};
const handleRecovery=async()=>{
if(isLoading.value||isSuccess.value)return;
const correo=email.value.trim().toLowerCase();
if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)){errorMessage.value=tx('Introduce un correo electrónico válido.', 'Enter a valid email address.');return;}
isLoading.value=true;clearMessages();
try{
const response=await fetch(`${API}/api/auth/recuperar-acceso`,{method:'POST',headers:{'Content-Type':'application/json','Accept':'application/json'},body:JSON.stringify({email:correo})});
const data=await response.json().catch(()=>({}));
if(!response.ok){if(response.status===429)throw new Error(tx('Demasiados intentos. Inténtalo más tarde.', 'Too many attempts. Try again later.'));if(response.status===503)throw new Error(tx(String(data.message||'El servicio de correo no está respondiendo en este momento. Intenta de nuevo en unos minutos.'), 'The email service is not available right now. Please try again in a few minutes.'));throw new Error(response.status>=500?tx('No se pudo procesar la solicitud. Inténtalo más tarde.', 'Could not process the request. Try again later.'):String(data.message||tx('No se pudo procesar tu solicitud.', 'Could not process your request.')));}
avisoCodigo.value=tx('Si el correo está registrado, te llegará un código en unos minutos. Revisa también spam.', 'If the email is registered, you will get a code in a few minutes. Also check spam.');
codigo.value='';
isResetMode.value=true;
}catch(e:unknown){errorMessage.value=textoSeguro(e, tx('No fue posible conectar con el servidor.', 'Could not connect to the server.'));}
finally{isLoading.value=false;}
};
const handleResetPassword=async()=>{
if(isLoading.value||isSuccess.value)return;
if(digitos.value.length!==6){errorMessage.value=tx('Escribe los 6 dígitos del código que te llegó por correo.', 'Enter the 6 digits of the code we emailed you.');return;}
if(newPassword.value.length<8){errorMessage.value=tx('La nueva contraseña debe tener al menos 8 caracteres.', 'The new password must be at least 8 characters.');return;}
if(newPassword.value!==confirmPassword.value){errorMessage.value=tx('Las contraseñas no coinciden.', 'Passwords do not match.');return;}
isLoading.value=true;clearMessages();
try{
const response=await fetch(`${API}/api/auth/restablecer-acceso`,{
method:'POST',
headers:{'Content-Type':'application/json','Accept':'application/json'},
body:JSON.stringify({
email:email.value.trim().toLowerCase(),
codigo:digitos.value,
password:newPassword.value,
password_confirmation:confirmPassword.value,
}),
});
const data=await response.json().catch(()=>({}));
if(!response.ok){
if(response.status===429)throw new Error(tx('Demasiados intentos. Inténtalo más tarde.', 'Too many attempts. Try again later.'));
throw new Error(response.status>=500?tx('No se pudo actualizar la contraseña. Inténtalo más tarde.', 'Could not update the password. Try again later.'):String(data.message||tx('El código no es correcto o ya venció.', 'The code is incorrect or has expired.')));
}
isSuccess.value=true;
avisoCodigo.value='';
newPassword.value='';
confirmPassword.value='';
successMessage.value=String(data.message||tx('Tu contraseña se actualizó correctamente. Ya puedes iniciar sesión.', 'Your password was updated. You can sign in now.'));
startRedirect();
}catch(e:unknown){errorMessage.value=textoSeguro(e, tx('No fue posible conectar con el servidor.', 'Could not connect to the server.'));}
finally{isLoading.value=false;}
};
onUnmounted(()=>{if(timer!==null)clearTimeout(timer);if(intervalTimer!==null)clearInterval(intervalTimer);});
</script>
