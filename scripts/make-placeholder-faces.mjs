// One-off: draws the placeholder faces in src/assets/faces/placeholder/ (PROJECT.md §5.3).
// node scripts/make-placeholder-faces.mjs src/assets/faces/placeholder
import { writeFileSync } from 'node:fs';
const out = process.argv[2];
const ink = '#4A3A50', skin = '#F8CDAA', hair = '#7A5236', mouthRed = '#B83A4B';
const M = 369; // mouth line (0.72 × 512)
const E = 246; // eye line (0.48 × 512)
const eyesDot = `<circle cx="196" cy="${E}" r="20" fill="${ink}"/><circle cx="316" cy="${E}" r="20" fill="${ink}"/><circle cx="203" cy="${E-8}" r="7" fill="#fff"/><circle cx="323" cy="${E-8}" r="7" fill="#fff"/>`;
const eyesBig = `<circle cx="196" cy="${E}" r="26" fill="${ink}"/><circle cx="316" cy="${E}" r="26" fill="${ink}"/><circle cx="205" cy="${E-10}" r="10" fill="#fff"/><circle cx="325" cy="${E-10}" r="10" fill="#fff"/><circle cx="188" cy="${E+9}" r="4" fill="#fff"/><circle cx="308" cy="${E+9}" r="4" fill="#fff"/>`;
const stroke = `fill="none" stroke="${ink}" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"`;
const eyesHappy = `<path d="M170 ${E+8} Q196 ${E-24} 222 ${E+8}" ${stroke}/><path d="M290 ${E+8} Q316 ${E-24} 342 ${E+8}" ${stroke}/>`;
const eyesSquint = `<path d="M176 ${E-18} L214 ${E} L176 ${E+18}" ${stroke}/><path d="M336 ${E-18} L298 ${E} L336 ${E+18}" ${stroke}/>`;
const eyesClosed = `<path d="M172 ${E} Q196 ${E+20} 220 ${E}" ${stroke}/><path d="M292 ${E} Q316 ${E+20} 340 ${E}" ${stroke}/>`;
const browsUp = `<path d="M170 ${E-50} Q196 ${E-66} 222 ${E-52}" ${stroke}/><path d="M290 ${E-52} Q316 ${E-66} 342 ${E-50}" ${stroke}/>`;
const browsWorried = `<path d="M172 ${E-38} L222 ${E-54}" ${stroke}/><path d="M290 ${E-54} L340 ${E-38}" ${stroke}/>`;
const lineMouth = (d) => `<path d="${d}" ${stroke}/>`;
const faces = {
  neutral: eyesDot + lineMouth(`M222 ${M-4} Q256 ${M+12} 290 ${M-4}`),
  happy: eyesDot + `<path d="M206 ${M-10} Q256 ${M+44} 306 ${M-10} Q256 ${M+6} 206 ${M-10} Z" fill="${mouthRed}" stroke="${ink}" stroke-width="11" stroke-linejoin="round"/>`,
  excited: eyesBig + `<path d="M200 ${M-12} Q256 ${M+52} 312 ${M-12} Q256 ${M+8} 200 ${M-12} Z" fill="${mouthRed}" stroke="${ink}" stroke-width="11" stroke-linejoin="round"/>`,
  surprised: browsUp + eyesBig + `<ellipse cx="256" cy="${M}" rx="20" ry="16" fill="${mouthRed}" stroke="${ink}" stroke-width="11"/>`,
  giggle: eyesHappy + `<path d="M210 ${M-8} Q256 ${M+40} 302 ${M-8} Q256 ${M+6} 210 ${M-8} Z" fill="${mouthRed}" stroke="${ink}" stroke-width="11" stroke-linejoin="round"/>`,
  yuck: eyesSquint + lineMouth(`M214 ${M} q10.5 -14 21 0 t21 0 t21 0 t21 0`),
  worried: browsWorried + eyesDot + lineMouth(`M226 ${M+6} Q256 ${M-10} 286 ${M+6}`),
  sleepy: eyesClosed + lineMouth(`M232 ${M} L280 ${M}`) + `<text x="372" y="150" font-family="sans-serif" font-weight="700" font-size="56" fill="${ink}" opacity="0.6">z</text>`,
};
for (const [name, features] of Object.entries(faces)) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <!-- Drawn placeholder face "${name}" (PROJECT.md §5.3). Same framing as the photos: head
       from y 14 to 490, mouth line at 0.72 (y ${M}), eye line at 0.48 (y ${E}). -->
  <ellipse cx="256" cy="252" rx="158" ry="238" fill="${skin}"/>
  <path d="M100 214 C92 70 190 10 256 12 C322 10 420 70 412 214 C398 168 366 142 326 146 C296 118 232 112 198 140 C158 136 116 160 100 214 Z" fill="${hair}"/>
  ${features}
</svg>
`;
  writeFileSync(`${out}/${name}.svg`, svg);
}
