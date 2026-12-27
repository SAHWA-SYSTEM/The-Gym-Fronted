# SAHWA

Sistema para gimnasios: membresías, cobros, asistencia, punto de venta, agenda, entrenadores y socios.
Vue 3, TypeScript, Vite, Pinia y Vue Router. Funciona como aplicación instalable (PWA).

## Empezar

```sh
npm install
cp .env.example .env   # y completa los valores
npm run dev
```

## Comandos

| Comando | Qué hace |
| --- | --- |
| `npm run dev` | Servidor de desarrollo |
| `npm run build` | Revisión de tipos y compilación |
| `npx vitest run` | Pruebas |
| `npm run lint:diseno` | Evita colores escritos a mano fuera de los tokens |
| `npm run ui:capturas` | Abre las pantallas con datos de ejemplo y revisa errores, desbordes y textos ilegibles |

## Estructura

| Carpeta | Contenido |
| --- | --- |
| `src/landing` | Portada, acceso y registro |
| `src/components/GYM` | Pantallas compartidas por dueño, administración, gerencia y recepción |
| `src/components/GYM_COACH`, `Member`, `Admin` | Pantallas propias de cada rol |
| `src/components/ui` | Controles comunes: botones, campos, diálogos, idioma, tema |
| `src/assets/design` | Colores, tamaños y estilos base (tokens) |
| `src/i18n` | Idiomas |

Una pantalla que usan varios roles existe **una sola vez**; el rol solo cambia permisos y menú.

## Idiomas

Los textos se escriben en español e inglés: `tx('Guardar', 'Save')`. Portugués y francés están en
`src/i18n/pt.json` y `fr.json`, con el texto en español como clave. Si falta uno, se muestra el inglés.
