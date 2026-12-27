<script setup lang="ts">
import '@/assets/design/landing.css'
import FondoVivo from './components/FondoVivo.vue'
import Heading from './components/Heading.vue'
import AboutUs from './components/About-Us.vue'
import Benefits from './components/Benefits.vue'
import FitStatsSection from './components/FitStatsSection.vue'
import Roles from './components/Roles.vue'
import Operation from './components/Operation.vue'
import MonthlyPayments from './components/Monthly-payments.vue'
import Footer from './components/Footer.vue'
</script>

<template>
  <div class="ld">
    <FondoVivo />
    <Heading />
    <main>
      <AboutUs />
      <div class="ld-cuerpo">
        <Benefits />
        <FitStatsSection />
        <Roles />
        <Operation />
        <MonthlyPayments />
      </div>
    </main>
    <Footer />
  </div>
</template>

<style scoped>
/* La luz animada solo se ve en la entrada; después el fondo es negro liso para leer sin esfuerzo. */
.ld-cuerpo { background: var(--ff-bg); }
</style>
