<script setup>
import { onMounted } from 'vue'

onMounted(() => {
  if (window.location.hash) {
    history.replaceState(null, '', window.location.pathname)
  }
})
</script>

<template>
  <main class="cc-wrap">
    <section class="cc-card">
      <header class="cc-head">
        <div class="cc-badge">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
        </div>
        <p class="cc-eyebrow">SEGURIDAD DE TU CUENTA</p>
        <h1 class="cc-title">Recuperación segura</h1>
      </header>

      <div class="cc-body">
        <p class="cc-text">Por tu seguridad, SAHWA ya no envía contraseñas en enlaces ni correos. Solicita un enlace temporal para crear tu propia contraseña.</p>
        <router-link class="cc-btn" to="/recover-password">
          <span>Restablecer contraseña</span>
        </router-link>
        <router-link class="cc-btn cc-sec" to="/login">
          <span>Ir a iniciar sesión</span>
        </router-link>
      </div>
    </section>
  </main>
</template>

<style scoped>
/* Cubre toda la pantalla sin depender de estilos globales (#app, body, etc.) */
.cc-wrap {
  position: fixed;
  inset: 0;
  z-index: 1;
  overflow-y: auto;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px 16px;
  box-sizing: border-box;
  background: var(--ff-papel-2);
  font-family: var(--ff-font-body);
}
.cc-wrap *, .cc-wrap *::before, .cc-wrap *::after { box-sizing: border-box; }

.cc-card {
  width: 100%;
  max-width: 460px;
  margin: auto;
  background: #fff;
  border-radius: 24px;
  overflow: hidden;
  box-shadow: 0 12px 40px rgba(0, 0, 0, 0.16);
}

.cc-head {
  padding: 34px 24px 28px;
  text-align: center;
  background: linear-gradient(135deg, var(--ff-surface) 0%, color-mix(in srgb, var(--ff-text-2) 30%, var(--ff-surface)) 100%);
  border-bottom: 5px solid var(--ff-accent);
}
.cc-badge {
  width: 56px; height: 56px;
  margin: 0 auto 16px;
  display: flex; align-items: center; justify-content: center;
  border-radius: 16px;
  background: var(--ff-accent);
  color: var(--ui-on-primary, #0a0a0a);
}
.cc-eyebrow { margin: 0 0 8px; color: color-mix(in srgb, var(--ff-accent) 40%, #fff); font-size: 0.6875rem; letter-spacing: 3px; font-weight: 700; }
.cc-title { margin: 0; color: #fff; font-size: 1.625rem; line-height: 1.2; font-weight: 800; }

.cc-body { padding: 28px 26px 30px; }
.cc-text { margin: 0 0 20px; color: var(--ff-text-3); font-size: 0.9375rem; line-height: 1.6; text-align: center; }

.cc-clave {
  padding: 20px 14px;
  background: var(--ff-papel-2);
  border: 2px dashed var(--ff-accent);
  border-radius: 14px;
  text-align: center;
  font-family: 'Courier New', Courier, monospace;
  font-size: 1.375rem;
  font-weight: 700;
  letter-spacing: 1px;
  color: var(--ff-tinta);
  word-break: break-all;
  user-select: all;
  -webkit-user-select: all;
}

.cc-btn {
  width: 100%;
  margin-top: 14px;
  padding: 15px 20px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  border: 2px solid transparent;
  border-radius: 12px;
  background: var(--ff-accent);
  color: var(--ui-on-primary, #0a0a0a);
  font: inherit;
  font-size: 1rem;
  font-weight: 700;
  text-decoration: none;
  cursor: pointer;
  transition: background .2s, transform .1s;
}
.cc-btn:hover { background: var(--ff-accent); }
.cc-btn:active { transform: scale(.98); }
.cc-btn.cc-ok, .cc-btn.cc-ok:hover { background: color-mix(in srgb, var(--ff-success) 75%, #000); }

.cc-sec { background: #fff; color: color-mix(in srgb, var(--ff-accent) 80%, #000); border-color: color-mix(in srgb, var(--ff-accent) 30%, #fff); }
.cc-sec:hover { background: var(--ff-papel-2); }

.cc-error { margin: 12px 0 0; color: color-mix(in srgb, var(--ff-danger) 60%, #000); font-size: 0.8125rem; line-height: 1.5; text-align: center; }

.cc-note {
  margin-top: 22px;
  padding: 14px 16px;
  display: flex;
  gap: 10px;
  align-items: flex-start;
  background: var(--ff-papel-2);
  border-left: 4px solid var(--ff-warning);
  border-radius: 8px;
  color: color-mix(in srgb, var(--ff-warning) 65%, #000);
  font-size: 0.7812rem;
  line-height: 1.6;
}
.cc-note svg { flex: 0 0 18px; margin-top: 1px; }
</style>