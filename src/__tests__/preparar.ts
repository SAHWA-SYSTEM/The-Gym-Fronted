// Las pruebas revisan los textos en español: el navegador simulado debe pedir ese idioma.
Object.defineProperty(window.navigator, 'languages', { value: ['es-MX', 'es'], configurable: true });
