import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const manba = (yol) => readFileSync(new URL(`../${yol}`, import.meta.url), 'utf8');

test('zavod bonusi: forma currency yuboradi (UZS | USD), tanlov faqat ikki valyuta rejimida, null yuborilmaydi', () => {
  const forma = manba('src/Pages/KassaUchot/ZavodBonusiModal.tsx');
  assert.match(forma, /const tanlanganValyuta: Valyuta = yagonaValyuta \?\? valyuta;/);
  assert.match(forma, /currency: tanlanganValyuta,/);
  assert.match(forma, /\{!yagonaValyuta && \(/);
  assert.match(forma, /kasr=\{korinadiganValyuta === "USD" \? 2 : 0\}/);
  assert.match(forma, /currency: \{ maydonlar: \["currency"\], kodlar: \["currency"\]/);
  assert.match(manba('src/types/zavodBonusi.ts'), /currency\?: "UZS" \| "USD";/);
});

test('zavod bonusi: ro\'yxat summasi bonus valyutasida, jami valyutalar bo\'yicha alohida (eski bonus — so\'m)', () => {
  const yordam = manba('src/Pages/KassaUchot/yordamchilar.ts');
  assert.match(yordam, /return bonus\.currency === "USD" \? "USD" : "UZS";/);
  assert.match(yordam, /export function valyutalarJamiMatni/);
  const royxat = manba('src/Pages/KassaUchot/ZavodBonusi.tsx');
  assert.match(royxat, /kassaSummasi\(Number\(b\.amount \?\? 0\), bonusValyutasi\(b\)\)/);
  assert.match(royxat, /jami\[kod\] = \(jami\[kod\] \?\? 0\) \+ Number\(bonus\.amount \?\? 0\);/);
  assert.doesNotMatch(royxat, /summaFormat\(/);
});
