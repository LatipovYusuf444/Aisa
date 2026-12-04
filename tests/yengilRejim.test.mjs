// 04.12.2026: mijozning eski kompyuterida (i5-2400, Intel HD 2000) sayt qotardi — Performance: Rendering 41,6 s. Sabab backdrop-filter:
// GPU bloklangan Chrome blur'ni protsessorda har kadrda hisoblaydi. Asosiy rejimda ko'rinmaydigan blur'lar olib tashlandi (Shisha rejimida
// qoladi), zaif kompyuterda "yengil rejim" barcha backdrop-filter'ni o'chiradi.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { yengilRejimKerakmi } from '../src/lib/yengilRejim.ts';

const oqi = (yol) => readFileSync(new URL(`../${yol}`, import.meta.url), 'utf8');

test('yengil rejim: qo\'lda tanlov ustun; GPU\'siz chizish, <= 4 yadro yoki <= 4 GB — yoqiladi', () => {
  // Mijoz kompyuteri: 4 yadro, 8 GB.
  assert.equal(yengilRejimKerakmi({ yadrolar: 4, xotira: 8 }), true);
  assert.equal(yengilRejimKerakmi({ yadrolar: 12, xotira: 8, grafika: 'ANGLE (NVIDIA GeForce RTX 3060)' }), false);
  assert.equal(yengilRejimKerakmi({ yadrolar: 12, xotira: 2 }), true);
  assert.equal(yengilRejimKerakmi({ yadrolar: 8, grafika: 'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)' }), true);
  assert.equal(yengilRejimKerakmi({ yadrolar: 8, grafika: 'Microsoft Basic Render Driver' }), true);
  assert.equal(yengilRejimKerakmi({ yadrolar: 8, grafika: null }), true, 'WebGL umuman yo\'q — GPU tezlatish o\'chiq');
  assert.equal(yengilRejimKerakmi({ yadrolar: 8, grafika: undefined }), false, 'aniqlanmadi — tegilmaydi');
  assert.equal(yengilRejimKerakmi({ yadrolar: 4, saqlangan: '0' }), false, 'qo\'lda o\'chirilgan');
  assert.equal(yengilRejimKerakmi({ yadrolar: 16, saqlangan: '1' }), true, 'qo\'lda yoqilgan');
  assert.equal(yengilRejimKerakmi({}), false);
});

test('asosiy oyna, navbar pardasi va mobil dock: asosiy rejimda backdrop-filter yo\'q, Shisha rejimida xiralik saqlangan', () => {
  const asosiy = oqi('src/Components/layout/AsosiyPanel.tsx');
  assert.match(asosiy, /className="app-main-surface [^"]*"/);
  assert.doesNotMatch(asosiy.match(/className="app-main-surface [^"]*"/)[0], /backdrop-blur/);
  assert.match(asosiy.match(/className="app-main-surface [^"]*"/)[0], / shisha-xira-xl /, 'Shisha rejimida avvalgi 24px xiralik');
  assert.doesNotMatch(oqi('src/Pages/Admin/AdminLayout.tsx'), /app-main-surface[^"]*backdrop-blur/);
  const navbar = oqi('src/Components/layout/YuqoriPanel.tsx');
  assert.match(navbar, /data-navbar-parda=""\s+className="[^"]*from-white\/95 via-white\/80[^"]*"/);
  assert.doesNotMatch(navbar, /backdrop-blur/);
  const dock = oqi('src/Components/layout/mobile.css').match(/\.mobile-dock \{[^}]*\}/)[0];
  assert.doesNotMatch(dock, /backdrop-filter:/);

  const css = oqi('src/index.css');
  const blok = css.slice(css.indexOf('/* SHISHA-MAVZU:BOSHI */'), css.indexOf('/* SHISHA-MAVZU:OXIRI */'));
  assert.match(blok, /\.app-main-surface \{[^}]*backdrop-filter: var\(--s-blur-oyna\);/);
  assert.match(blok, /\.mobile-dock \{[^}]*backdrop-filter: var\(--s-blur\);/);
  assert.match(blok, /\[data-navbar-parda\] \{\s*backdrop-filter: blur\(12px\);\s*--tw-gradient-from: rgb\(20 17 15 \/ 0\.45\);/);
  for (const [klass, px] of [['shisha-xira', 8], ['shisha-xira-md', 12], ['shisha-xira-xl', 24]]) {
    assert.match(blok, new RegExp(`\\[data-shisha-sahifa\\] \\.${klass} \\{ backdrop-filter: blur\\(${px}px\\);`));
  }
  assert.equal(blok, oqi('src/index.css').slice(css.indexOf('/* SHISHA-MAVZU:BOSHI */'), css.indexOf('/* SHISHA-MAVZU:OXIRI */')));
  assert.match(oqi('scripts/shisha-mavzu/shablon.css'), /\.shisha-xira-xl \{ backdrop-filter: blur\(24px\);/, 'shablonda ham (generator qayta yozsa yo\'qolmasin)');
});

test('yengil rejim CSS: hamma backdrop-filter o\'chadi (!important), animatsiyalarga tegilmaydi; main.tsx render\'dan oldin aniqlaydi', () => {
  const css = oqi('src/index.css');
  const oxiri = css.slice(css.indexOf('/* SHISHA-MAVZU:OXIRI */'));
  assert.match(oxiri, /html\.yengil-rejim \*,\s*html\.yengil-rejim \*::before,\s*html\.yengil-rejim \*::after \{\s*backdrop-filter: none !important;\s*\}/);
  // Prefikssiz yoziladi: lightningcss ikkalasi bo'lsa faqat -webkit- ni qoldiradi (Chrome uni bilmaydi) — o'zi prefiks qo'shadi.
  assert.doesNotMatch(oxiri, /-webkit-backdrop-filter/);
  assert.match(oxiri, /@media \(prefers-reduced-transparency: reduce\)/);
  assert.doesNotMatch(oxiri.slice(oxiri.indexOf('Yengil rejim')), /animation: none|transition-duration: 0s/, 'aylanuvchi yuklanish belgilari to\'xtamasin');
  const main = oqi('src/main.tsx');
  assert.ok(main.indexOf('yengilRejimniOrnatish();') > 0 && main.indexOf('yengilRejimniOrnatish();') < main.indexOf('ReactDOM.createRoot'));
  assert.match(oqi('src/Components/theme/ThemeProvider.tsx'), /classList\.contains\("yengil-rejim"\)/);
});

test('himoya: fon >= 92% bo\'lgan elementga Tailwind backdrop-blur qo\'yilmaydi (asosiy rejimda ko\'rinmaydi, zaif kompyuterni qotiradi)', () => {
  const fayllar = [];
  const yur = (papka) => {
    for (const nom of readdirSync(papka)) {
      const yol = join(papka, nom);
      if (statSync(yol).isDirectory()) yur(yol);
      else if (/\.tsx$/.test(nom)) fayllar.push(yol);
    }
  };
  yur(fileURLToPath(new URL('../src', import.meta.url)));
  assert.ok(fayllar.length > 300, `tsx fayllar: ${fayllar.length}`);
  const xatolar = [];
  for (const fayl of fayllar) {
    if (/Demo3DSex/.test(fayl)) continue;
    for (const qator of readFileSync(fayl, 'utf8').split('\n')) {
      for (const satr of qator.match(/"[^"\n]*"|`[^`\n]*`/g) ?? []) {
        if (!/(?<![\w-])backdrop-blur/.test(satr)) continue;
        const fonlar = satr.slice(1, -1).split(/\s+/).filter((t) => /^bg-/.test(t) && !/^bg-(linear|gradient)/.test(t));
        const toliq = fonlar.length > 0 && fonlar.every((t) => { const a = t.match(/\/(\d+)$/); return a ? Number(a[1]) >= 92 : !t.includes('[rgba'); });
        if (toliq) xatolar.push(`${fayl}: ${satr.slice(0, 90)}`);
      }
      // backdrop-filter ichidagi absolute bolalar uchun joylashuv asosi va alohida qatlam edi: blur'siz ham shunday qolsin
      // (sticky/fixed o'zi shunday; qolganlarida isolate + relative/absolute).
      for (const satr of qator.match(/"[^"\n]*"|`[^`\n]*`/g) ?? []) {
        if (!/(?<![\w-])shisha-xira/.test(satr)) continue;
        const t = satr.slice(1, -1).split(/\s+/);
        // Asosiy oyna — index.css dagi transform (fixed bolalar uchun ham); bitta so'zli satr — izohdagi klass nomi.
        if (t.includes('sticky') || t.includes('fixed') || t.includes('app-main-surface') || t.length === 1) continue;
        if (!t.includes('isolate') || !t.some((x) => x === 'relative' || x === 'absolute')) xatolar.push(`isolate yo'q — ${fayl}: ${satr.slice(0, 90)}`);
      }
    }
  }
  assert.deepEqual(xatolar, []);
  // Asosiy oyna: fixed/absolute bolalar unga bog'liq qoladi (blur'siz ham) — 2D identik transform.
  const css = oqi('src/index.css');
  assert.match(css.slice(css.indexOf('/* SHISHA-MAVZU:OXIRI */')), /\n\.app-main-surface \{ transform: translate\(0, 0\); \}/);
});
