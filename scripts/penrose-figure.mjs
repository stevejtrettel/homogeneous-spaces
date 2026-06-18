import { writeFileSync, mkdirSync } from 'node:fs';
// dS2 Penrose diagram of the meridian quotient, with the pseudosphere meridian track.
// Embedding (4.2), rho=1, gauge C=0:
function pt(sg){const mu=Math.sqrt(Math.max(0,2*Math.exp(-2*sg)-1));const chi=-Math.atan(mu);const e=Math.exp(-sg);
  return {x0:(1/Math.SQRT2)*(Math.sinh(chi)+mu*Math.cosh(chi)),x1:(1/Math.SQRT2)*(Math.cosh(chi)+mu*Math.sinh(chi)),s:e};}
function conf(sg){const p=pt(sg);return {psi:Math.atan2(p.s,p.x1), T:Math.atan(p.x0)};} // psi in [0,pi], T in (-pi/2,pi/2)
const SIG_STAR=0.5*Math.log(2);
const M=80, S=500, W=660;                                   // margin, plot size
const X=psi=>M + (psi/Math.PI)*S;
const Y=T=>M + ((Math.PI/2 - T)/Math.PI)*S;                 // T up
const P=(psi,T)=>`${X(psi).toFixed(1)},${Y(T).toFixed(1)}`;
// meridian track (embeddable, spacelike): sigma from rim down past horizon toward I+
let track=[]; for(let sg=SIG_STAR; sg>-4.0001; sg-=0.02){const c=conf(sg);track.push(`${X(c.psi).toFixed(1)},${Y(c.T).toFixed(1)}`);}
const rim=conf(SIG_STAR), hor=conf(0);
const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${W}" font-family="ui-monospace,monospace" font-size="13">
<rect width="${W}" height="${W}" fill="#0b0e14"/>
<!-- observer static patch (left triangle) -->
<polygon points="${P(0,-Math.PI/2)} ${P(0,Math.PI/2)} ${P(Math.PI/2,0)}" fill="#1d4ed8" fill-opacity="0.13"/>
<!-- horizons (diagonals) -->
<line x1="${X(0)}" y1="${Y(Math.PI/2)}" x2="${X(Math.PI)}" y2="${Y(-Math.PI/2)}" stroke="#5b6b8c" stroke-dasharray="6 5"/>
<line x1="${X(0)}" y1="${Y(-Math.PI/2)}" x2="${X(Math.PI)}" y2="${Y(Math.PI/2)}" stroke="#5b6b8c" stroke-dasharray="6 5"/>
<!-- frame: bottom I-, top I+, left observer, right antipode -->
<rect x="${M}" y="${M}" width="${S}" height="${S}" fill="none" stroke="#aab4c8" stroke-width="2"/>
<!-- meridian track -->
<polyline points="${track.join(' ')}" fill="none" stroke="#4aa3ff" stroke-width="3"/>
<!-- markers -->
<circle cx="${X(rim.psi)}" cy="${Y(rim.T)}" r="5" fill="#ffd166"/>
<circle cx="${X(hor.psi)}" cy="${Y(hor.T)}" r="5" fill="#ff6b6b"/>
<!-- labels -->
<text x="${W/2}" y="${M-50}" fill="#e8edf6" text-anchor="middle" font-size="15">dS₂ (meridian quotient): the pseudosphere surface-of-revolution track</text>
<text x="${W/2}" y="${M-30}" fill="#9fb0c8" text-anchor="middle">static chart = shaded patch; surface exits through the horizon to ℐ⁺</text>
<text x="${W/2}" y="${M-12}" fill="#aab4c8" text-anchor="middle">𝓘⁺  (T = +π/2, future infinity)</text>
<text x="${W/2}" y="${M+S+24}" fill="#aab4c8" text-anchor="middle">𝓘⁻  (T = −π/2, past infinity)</text>
<text x="${M-8}" y="${M+S/2}" fill="#aab4c8" text-anchor="end" transform="rotate(-90 ${M-8} ${M+S/2})">observer / axis  (ψ̃=0, s=0)</text>
<text x="${M+S+8}" y="${M+S/2}" fill="#aab4c8" text-anchor="start" transform="rotate(90 ${M+S+8} ${M+S/2})">antipode  (ψ̃=π)</text>
<text x="${X(rim.psi)+10}" y="${Y(rim.T)+4}" fill="#ffd166">rim  σ=½ln2  (turns timelike; true edge)</text>
<text x="${X(hor.psi)+10}" y="${Y(hor.T)+4}" fill="#ff6b6b">horizon  σ=0  (coordinate edge — crossed)</text>
<text x="${X(track.length? conf(-4).psi:0)-6}" y="${Y(conf(-4).T)+18}" fill="#4aa3ff" text-anchor="end">→ ℐ⁺ (flare, σ→−∞)</text>
</svg>`;
mkdirSync('figures',{recursive:true});
writeFileSync('figures/desitter-penrose.svg', svg);
console.log("wrote figures/desitter-penrose.svg");
console.log("rim   (psi,T)=",rim.psi.toFixed(3),rim.T.toFixed(3));
console.log("horiz (psi,T)=",hor.psi.toFixed(3),hor.T.toFixed(3)," (on diagonal psi=pi/2 - T ? ", (Math.PI/2-hor.T).toFixed(3),")");
console.log("flare (psi,T)=",conf(-4).psi.toFixed(3),conf(-4).T.toFixed(3));
