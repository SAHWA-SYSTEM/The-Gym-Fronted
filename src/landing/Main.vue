<script setup lang="ts">
import '@/assets/design/landing.css'
import FondoVivo from './components/FondoVivo.vue'
import Heading from './components/Heading.vue'
import AboutUs from './components/About-Us.vue'
import Cinta from './components/Cinta.vue'
import QueEs from './components/QueEs.vue'
import VideoSucursales from './components/VideoSucursales.vue'
import Benefits from './components/Benefits.vue'
import FitStatsSection from './components/FitStatsSection.vue'
import Roles from './components/Roles.vue'
import UnDia from './components/UnDia.vue'
import Seguridad from './components/Seguridad.vue'
import Empezar from './components/Empezar.vue'
import Preguntas from './components/Preguntas.vue'
import Operation from './components/Operation.vue'
import MonthlyPayments from './components/Monthly-payments.vue'
import Footer from './components/Footer.vue'
import { tono, useTonos } from './tono'

useTonos()
</script>

<template>
  <div class="ld">
    <FondoVivo atenuar :tono="tono" />
    <Heading />
    <main>
      <AboutUs />
      <Cinta />
      <QueEs />
      <VideoSucursales />
      <Benefits />
      <Operation />
      <FitStatsSection />
      <Roles />
      <UnDia />
      <Seguridad />
      <Empezar />
      <MonthlyPayments />
      <Preguntas />
    </main>
    <Footer />
  </div>
</template>

