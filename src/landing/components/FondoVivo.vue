<script setup lang="ts">
// Fondo animado de la landing y de las pantallas de acceso: listones de luz morados y rosas que ondulan despacio.
// - Un solo lienzo fijo detrás de toda la página (antes cada sección animaba sus propias manchas, rejillas y desenfoques).
// - Se dibuja a baja resolución y a 30 cuadros por segundo: la luz es difusa, así que no se nota y casi no gasta.
// - Se detiene con la pestaña oculta; con "reducir movimiento" queda un solo cuadro fijo.
// - Sin WebGL queda el degradado del CSS.
import { onBeforeUnmount, onMounted, ref } from 'vue'

const lienzo = ref<HTMLCanvasElement | null>(null)
let limpiar: (() => void) | null = null

const VERT = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}'
const FRAG = `precision highp float;
uniform vec2 r;uniform float t;uniform vec3 base,a,b;
float ruido(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
// Un listón: borde nítido por abajo y luz que se desvanece hacia arriba, con hebras finas.
float liston(vec2 u,float y0,float f,float amp,float v,float s,float largo){
  float y=y0+sin(u.x*f+t*v+s)*amp+sin(u.x*f*2.3-t*v*.7+s*2.)*amp*.35;
  float d=u.y-y;
  float hebra=.72+.28*sin(u.x*26.+sin(u.x*7.+s)*3.+t*v*2.+s);
  return smoothstep(-.012,.02,d)*exp(-max(d,0.)*largo)*hebra;
}
void main(){
  vec2 u=gl_FragCoord.xy/r;float k=r.x/r.y;u.x=(u.x-.5)*min(k,1.9)+.5;
  vec2 q=u;q.y+=(u.x-.5)*.28;
  vec3 c=base;
  c+=a*.30*liston(q,.52,2.1,.10,.22,0.,3.2);
  c+=mix(a,b,.75)*.26*liston(q,.30,2.7,.08,.27,2.1,4.4);
  c+=mix(a,b,.25)*.24*liston(q,.10,1.7,.09,.18,4.4,3.);
  c+=b*.10*exp(-7.*length(u-vec2(.85+.05*sin(t*.2),.12)));
  c+=(ruido(gl_FragCoord.xy)-.5)/255.;
  gl_FragColor=vec4(c,1.);
}`

onMounted(() => {
  const cv = lienzo.value
  const gl = cv?.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' })
  if (!cv || !gl) return
  const sombra = (tipo: number, src: string) => {
    const s = gl.createShader(tipo)!
    gl.shaderSource(s, src); gl.compileShader(s)
    return s
  }
  const prog = gl.createProgram()!
  gl.attachShader(prog, sombra(gl.VERTEX_SHADER, VERT))
  gl.attachShader(prog, sombra(gl.FRAGMENT_SHADER, FRAG))
  gl.linkProgram(prog)
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return
  gl.useProgram(prog)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  const punto = gl.getAttribLocation(prog, 'p')
  gl.enableVertexAttribArray(punto)
  gl.vertexAttribPointer(punto, 2, gl.FLOAT, false, 0, 0)

  // Colores desde los tokens del sitio.
  const css = getComputedStyle(cv)
  const pincel = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
  const color = (token: string, f = 1) => {
    pincel.fillStyle = css.getPropertyValue(token).trim() || '#000'
    pincel.fillRect(0, 0, 1, 1)
    const d = pincel.getImageData(0, 0, 1, 1).data
    return [d[0]! / 255 * f, d[1]! / 255 * f, d[2]! / 255 * f] as const
  }
  const u = (n: string) => gl.getUniformLocation(prog, n)
  const uR = u('r'), uT = u('t')
  gl.uniform3f(u('base'), ...color('--ff-bg', 0.72))
  gl.uniform3f(u('a'), ...color('--ff-primary'))
  gl.uniform3f(u('b'), ...color('--ff-accent'))

  const quieto = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  let raf = 0, previo = -100, reloj = 14
  const dibujar = () => { gl.uniform1f(uT, reloj); gl.drawArrays(gl.TRIANGLES, 0, 3) }
  const medir = () => {
    const w = cv.clientWidth || 1, h = cv.clientHeight || 1, f = Math.min(1, 720 / Math.max(w, h))
    cv.width = Math.round(w * f); cv.height = Math.round(h * f)
    gl.viewport(0, 0, cv.width, cv.height)
    gl.uniform2f(uR, cv.width, cv.height)
    dibujar()
  }
  const cuadro = (ms: number) => {
    raf = requestAnimationFrame(cuadro)
    const dt = ms - previo
    if (dt < 31) return
    previo = ms
    reloj += Math.min(dt, 60) / 1000
    dibujar()
  }
  const correr = () => {
    cancelAnimationFrame(raf)
    if (!quieto && !document.hidden) raf = requestAnimationFrame(cuadro)
  }
  const perdido = () => { limpiar?.(); cv.style.display = 'none' } // queda el degradado del CSS
  const obs = new ResizeObserver(medir)
  obs.observe(cv)
  document.addEventListener('visibilitychange', correr)
  cv.addEventListener('webglcontextlost', perdido)
  limpiar = () => {
    limpiar = null
    cancelAnimationFrame(raf)
    obs.disconnect()
    document.removeEventListener('visibilitychange', correr)
    cv.removeEventListener('webglcontextlost', perdido)
  }
  correr()
})
onBeforeUnmount(() => {
  const gl = lienzo.value?.getContext('webgl')
  limpiar?.()
  gl?.getExtension('WEBGL_lose_context')?.loseContext()
})
</script>

<template><div class="fondo-vivo" aria-hidden="true"><canvas ref="lienzo"></canvas></div></template>

<style scoped>
.fondo-vivo {
  position: fixed; left: 0; top: 0; width: 100%; height: 100vh; height: 100lvh; z-index: -10; pointer-events: none;
  background:
    radial-gradient(80% 60% at 80% 10%, color-mix(in srgb, var(--ff-primary) 26%, transparent), transparent 70%),
    radial-gradient(70% 50% at 15% 90%, color-mix(in srgb, var(--ff-accent) 16%, transparent), transparent 70%),
    var(--ff-bg);
}
canvas { width: 100%; height: 100%; display: block; }
</style>
