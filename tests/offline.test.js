import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';

const root = new URL('../', import.meta.url);
test('כל קובץ של המשחק נמצא ברשימת השמירה לעבודה בלי אינטרנט', () => {
  const source = readFileSync(new URL('sw.js', root), 'utf8').split('const FILES')[1].split('];')[0];
  const list = [...source.matchAll(/'([\w./-]+\.\w+)'/g)].map((m) => m[1]);
  assert.ok(list.length > 20);
  for (const f of list) assert.ok(existsSync(new URL(f, root)), `${f} ברשימה אבל לא קיים`);
  for (const dir of ['ui', 'text', 'ai', 'scenarios', 'engine', 'engine/rules', 'assets/fonts', 'assets/icons']) {
    for (const f of readdirSync(new URL(`${dir}/`, root))) {
      if (/\.(js|css|png|woff2)$/.test(f)) assert.ok(list.includes(`${dir}/${f}`), `${dir}/${f} חסר ב-sw.js`);
    }
  }
});
