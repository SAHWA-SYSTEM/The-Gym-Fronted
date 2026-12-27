// Casos del lint de diseño (npm run test:diseno). No se llama *.test.mjs para que Vitest no lo recoja: usa node:test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { contarColores, choquesTailwind, extraerCss } from './lint-diseno.mjs';

const vue = (plantilla, css) => `<template>\n${plantilla}\n</template>\n<script setup lang="ts"></script>\n<style scoped>\n${css}\n</style>\n`;
const choques = (plantilla, css) => { const t = vue(plantilla, css); return choquesTailwind(t, extraerCss(t, true)); };

test('cuenta colores a mano y no los respaldos de var() ni negro/blanco puros', () => {
  assert.equal(contarColores('.a { color: #f87171; background: rgba(248, 113, 113, .1); }'), 2);
  assert.equal(contarColores('.a { color: var(--ui-danger, #f87171); background: var(--x, rgba(1,2,3,.4)); }'), 0);
  assert.equal(contarColores('.a { box-shadow: 0 4px 8px rgba(0, 0, 0, .3); color: #fff; border-color: #000000; }'), 0);
  assert.equal(contarColores('.a { color: hsl(10 50% 50%); }'), 1);
});

test('ignora colores en comentarios y fuera de <style>', () => {
  const t = vue('<div style="color: #123456"></div>', '/* #abcdef */ .a { color: var(--ui-text); }');
  assert.equal(contarColores(extraerCss(t, true)), 0);
});

test('detecta el caso real de Agenda: clase "fixed" propia sin position', () => {
  assert.deepEqual(choques('<span class="tag fixed">Fijo</span>', '.tag.fixed { color: red; }'), [{ clase: 'fixed', propiedad: 'position' }]);
});

test('también en :class con cadenas literales', () => {
  assert.equal(choques(`<i :class="['ico', ok ? 'hidden' : '']"></i>`, '.ico.hidden { opacity: 0; }').length, 1);
});

test('sin choque si otra clase del elemento fija la propiedad', () => {
  assert.deepEqual(choques('<button class="ca-btn block"></button>', '.ca-btn { display: inline-flex; } .ca-btn.block { width: 100%; }'), []);
});

test('sin choque si la clase se usa como utilidad de Tailwind (sin reglas propias)', () => {
  assert.deepEqual(choques('<div class="grid gap-2"></div>', '.otra { color: var(--ui-text); }'), []);
});

test('sin choque si su propia regla fija la propiedad', () => {
  assert.deepEqual(choques('<div class="sticky"></div>', '.sticky { position: sticky; top: 0; }'), []);
});
