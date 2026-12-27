// Traductor global ES/EN registrado en main.ts (app.config.globalProperties.$tx).
export {}

declare module 'vue' {
  interface ComponentCustomProperties {
    $tx: (es: string, en: string) => string
  }
}
