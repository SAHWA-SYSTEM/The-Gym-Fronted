<script setup lang="ts">
// Fondo animado de la landing y de las pantallas de acceso: listones de luz que ondulan despacio, con polvo fino
// en el aire. Se inclinan un poco hacia el puntero y, con `atenuar`, bajan de intensidad al leer la página.
// Con `tono` (dos colores `--ld-*`) la luz se vuelve de color y pasa despacio de un par al siguiente.
// - Un solo lienzo fijo detrás de toda la página (antes cada sección animaba sus propias manchas, rejillas y desenfoques).
// - Se dibuja a baja resolución y a 30 cuadros por segundo: la luz es difusa, así que no se nota y casi no gasta.
// - Se detiene con la pestaña oculta; con "reducir movimiento" queda un solo cuadro fijo.
// - Sin WebGL queda el degradado del CSS.
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'

const props = defineProps<{ atenuar?: boolean; tono?: readonly [string, string] }>()
const lienzo = ref<HTMLCanvasElement | null>(null)
let limpiar: (() => void) | null = null
let pintar: (() => void) | null = null
watch(() => props.tono, () => pintar?.())

const VERT = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}'
const FRAG = `precision highp float;
uniform vec2 r,m;uniform float t,s,l,k0;uniform vec3 base,a,b;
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
  vec2 q=u;q.x+=m.x*.03;q.y+=(u.x-.5)*(.28+m.x*.07)+m.y*.03+s*.16;
  q.x+=.05*sin(q.y*3.+t*.12+s);
  vec3 c=base;
  c+=a*.10*liston(q*vec2(.8,1.)+vec2(m.x*.02,0.),.74,1.4,.07,.12,1.3,2.2);
  c+=a*.30*liston(q,.52,2.1,.10,.22,0.,3.2);
  c+=mix(a,b,.75)*.26*liston(q,.30,2.7,.08,.27,2.1,4.4);
  c+=mix(a,b,.25)*.24*liston(q,.10,1.7,.09,.18,4.4,3.);
  c+=b*.10*exp(-7.*length(u-vec2(.85+.05*sin(t*.2),.12)));
  // Filo brillante sobre el primer listón y un velo que respira.
  float y=.52+sin(q.x*2.1+t*.22)*.10+sin(q.x*4.83-t*.154)*.035;
  c+=a*.20*exp(-abs(q.y-y)*150.)*(.35+.65*smoothstep(.2,1.,sin(q.x*3.-t*.35)*.5+.5));
  c*=.9+.1*sin(t*.3+q.x*2.);
  // Polvo: puntos muy tenues que suben despacio.
  for(int i=0;i<2;i++){float e=float(i)*9.+17.;vec2 g=u*e-vec2(sin(t*.1+float(i))*.6,t*(.12+.08*float(i)))+m*.25*float(i+1);vec2 n=floor(g),f=fract(g)-.5;float z=ruido(n);f+=(vec2(ruido(n+3.1),ruido(n+7.7))-.5)*.7;c+=a*step(.86,z)*.34*smoothstep(.055,.0,length(f))*(.4+.6*sin(t*(.5+z)+z*40.));}
  // De color: dos luces grandes que se pasean por los lados y dejan el centro tranquilo para leer.
  if(k0>0.){vec2 p=gl_FragCoord.xy/r-.5;p.x*=min(k,2.1);float an=min(k,2.1)*.5;
    float o=.09*sin(p.y*5.+t*.21+s)+.06*sin(p.x*4.-t*.17);
    float g1=exp(-2.5*length((p-vec2(an*.92+.08*sin(t*.13+s*.7),.30+.16*sin(t*.11+s*.9))+o)*vec2(1.,1.15)));
    float g2=exp(-2.7*length((p-vec2(-an*.95+.07*cos(t*.12+s*.6),-.34+.15*cos(t*.10+s*.8))-o)*vec2(1.,1.1)));
    float g3=exp(-3.4*length(p-vec2(an*.2*sin(t*.07+s),-.62)));
    vec3 d=base+a*.62*g1+b*.56*g2+mix(a,b,.5)*.2*g3;
    d+=(c-base)*.16;c=mix(c,d,k0);}
  c=mix(base,c,l);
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
  const uR = u('r'), uT = u('t'), uM = u('m'), uS = u('s'), uL = u('l'), uA = u('a'), uB = u('b')
  gl.uniform3f(u('base'), ...color('--ff-bg', 0.72))
  gl.uniform1f(u('k0'), props.tono ? 1 : 0)
  const par = () => props.tono ? [...color(`--ld-${props.tono[0]}`), ...color(`--ld-${props.tono[1]}`)] : [...color('--ff-primary'), ...color('--ff-accent')]
  let meta2 = par()
  const luces = [...meta2]

  const quieto = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  let raf = 0, previo = -100, reloj = 14
  const meta = { x: 0, y: 0 }, mano = { x: 0, y: 0 }
  let luz = 1, viaje = window.scrollY / window.innerHeight
  const mover = (e: PointerEvent) => { if (e.pointerType === 'mouse') { meta.x = e.clientX / window.innerWidth * 2 - 1; meta.y = 1 - e.clientY / window.innerHeight * 2 } }
  const dibujar = () => {
    mano.x += (meta.x - mano.x) * 0.05; mano.y += (meta.y - mano.y) * 0.05
    const v = window.scrollY / window.innerHeight
    viaje += (v - viaje) * 0.12
    luces.forEach((x, i) => { luces[i] = quieto ? meta2[i]! : x + (meta2[i]! - x) * 0.045 })
    gl.uniform3f(uA, luces[0]!, luces[1]!, luces[2]!); gl.uniform3f(uB, luces[3]!, luces[4]!, luces[5]!)
    luz += ((props.atenuar ? Math.max(props.tono ? 0.62 : 0.42, 1 - v * 0.7) : 1) - luz) * 0.1
    gl.uniform2f(uM, mano.x, mano.y); gl.uniform1f(uS, viaje); gl.uniform1f(uL, luz)
    gl.uniform1f(uT, reloj); gl.drawArrays(gl.TRIANGLES, 0, 3) }
  const medir = () => {
    const w = cv.clientWidth || 1, h = cv.clientHeight || 1, f = Math.min(1, 720 / Math.max(w, h))
    cv.width = Math.round(w * f); cv.height = Math.round(h * f)
    gl.viewport(0, 0, cv.width, cv.height)
    gl.uniform2f(uR, cv.width, cv.height)
    dibujar()
  }
  pintar = () => { meta2 = par(); if (quieto) dibujar() }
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
  if (!quieto) window.addEventListener('pointermove', mover, { passive: true })
  document.addEventListener('visibilitychange', correr)
  cv.addEventListener('webglcontextlost', perdido)
  limpiar = () => {
    limpiar = pintar = null
    cancelAnimationFrame(raf)
    obs.disconnect()
    window.removeEventListener('pointermove', mover)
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
