import { writeFileSync, mkdirSync } from 'node:fs';
// dS2 hyperboloid -x0^2+x1^2+x2^2=1 (x3=0 cross-section of dS3), isometric. render (x1, x0, x2); x0 vertical.
const T=6, c=Math.cos(Math.PI/6), s=Math.sin(Math.PI/6);
const iso=(x1,x0,x2)=>({X:(x1-x2)*c, Y:(-x0+(x1+x2)*s), depth:x1+x0+x2});
const psiMax=t=>Math.acos(Math.tanh(Math.abs(t)));
const ORANGE='#ff8c42', TEAL='#2bb3a3', GRAY='#586074';
const zone=(phi,t)=>{const psi=Math.acos(Math.cos(phi)),pm=psiMax(t);return psi<pm?ORANGE:(psi<Math.PI-pm?TEAL:GRAY);};
const meridAt=sg=>{const mu=Math.sqrt(Math.max(0,2*Math.exp(-2*sg)-1)),chi=-Math.atan(mu),e=Math.exp(-sg);
  return [(1/Math.SQRT2)*(Math.sinh(chi)+mu*Math.cosh(chi)),(1/Math.SQRT2)*(Math.cosh(chi)+mu*Math.sinh(chi)),e];};

const circles=[]; const M=90;
for(let k=0;k<=24;k++){const t=-T+2*T*k/24,R=Math.sqrt(1+t*t);
  for(let j=0;j<M;j++){const p1=2*Math.PI*j/M,p2=2*Math.PI*(j+1)/M;
    const A=iso(R*Math.cos(p1),t,R*Math.sin(p1)),B=iso(R*Math.cos(p2),t,R*Math.sin(p2));
    circles.push({A,B,color:zone((p1+p2)/2,t),w:1.5,o:(zone((p1+p2)/2,t)===ORANGE?0.95:0.5),depth:(A.depth+B.depth)/2});}}
circles.sort((u,v)=>u.depth-v.depth);

const lines=[]; // worldlines (on top of circles)
for(let i=0;i<120;i++){const t1=-T+2*T*i/120,t2=-T+2*T*(i+1)/120;
  lines.push({A:iso(Math.sqrt(1+t1*t1),t1,0),B:iso(Math.sqrt(1+t2*t2),t2,0),color:'#ff3b30',w:2.6,o:1});
  lines.push({A:iso(-Math.sqrt(1+t1*t1),t1,0),B:iso(-Math.sqrt(1+t2*t2),t2,0),color:'#8892a6',w:1.8,o:1});}

const merid=[]; let prev=null; // pseudosphere meridian (on very top)
for(let sg=0.5*Math.log(2);sg>-2.7;sg-=0.01){const p=meridAt(sg); if(p[0]>T)break; const P=iso(p[1],p[0],p[2]); if(prev)merid.push({A:prev,B:P,color:'#ffe066',w:4,o:1}); prev=P;}
const rm=meridAt(0.5*Math.log(2)),hm=meridAt(0); const rim=iso(rm[1],rm[0],rm[2]), hor=iso(hm[1],hm[0],hm[2]);

const allpts=[...circles,...lines,...merid].flatMap(g=>[g.A,g.B]).concat([rim,hor]);
const xs=allpts.map(p=>p.X),ys=allpts.map(p=>p.Y);
const minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys);
const Wc=760,Hc=900,mg=60,topPad=165;
const sc=Math.min((Wc-2*mg)/(maxX-minX),(Hc-topPad-mg)/(maxY-minY));
const tx=X=>mg+(X-minX)*sc, ty=Y=>topPad+(Y-minY)*sc;
const seg=g=>`<line x1="${tx(g.A.X).toFixed(1)}" y1="${ty(g.A.Y).toFixed(1)}" x2="${tx(g.B.X).toFixed(1)}" y2="${ty(g.B.Y).toFixed(1)}" stroke="${g.color}" stroke-width="${g.w}" stroke-opacity="${g.o}" stroke-linecap="round"/>`;
const dot=(p,col,lab)=>`<circle cx="${tx(p.X).toFixed(1)}" cy="${ty(p.Y).toFixed(1)}" r="6" fill="${col}" stroke="#0b0e14" stroke-width="1.5"/><text x="${(tx(p.X)+11).toFixed(1)}" y="${(ty(p.Y)+4).toFixed(1)}" fill="#e8edf6" font-size="13">${lab}</text>`;
const key=(x,y,col,txt,sw='rect')=> (sw==='rect'?`<rect x="${x}" y="${y-11}" width="14" height="14" fill="${col}"/>`:`<line x1="${x}" y1="${y-4}" x2="${x+16}" y2="${y-4}" stroke="${col}" stroke-width="3"/>`)+`<text x="${x+22}" y="${y}" fill="#cdd6e4" font-size="12.5">${txt}</text>`;
const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${Wc}" height="${Hc}" font-family="ui-monospace,monospace">
<rect width="${Wc}" height="${Hc}" fill="#0b0e14"/>
<text x="${Wc/2}" y="26" fill="#e8edf6" font-size="16" text-anchor="middle">dS₃ cross-section (x₃=0) = dS₂ hyperboloid — static patch vs. the whole space</text>
<text x="${Wc/2}" y="45" fill="#9fb0c8" font-size="12" text-anchor="middle">time x₀ vertical · spatial spheres = horizontal circles (radius cosh τ) · the waist is the throat</text>
${key(22,74,ORANGE,'static patch (s&lt;\u03c1): a polar cap \u2014 a hemisphere at the throat, never a whole sphere')}
${key(22,96,TEAL,'equatorial band (s&gt;\u03c1): the LARGE circles, behind the horizon; widens as spheres expand')}
${key(22,118,GRAY,'antipodal observer\u2019s cap')}
${key(22,140,'#ff3b30','observer worldline','line')}${key(230,140,'#ffe066','pseudosphere meridian','line')}
${circles.filter(g=>g.color!==ORANGE).map(seg).join('')}${circles.filter(g=>g.color===ORANGE).map(seg).join('')}
${lines.map(seg).join('')}
${merid.map(seg).join('')}
${dot(rim,'#ffe066','rim (in static cap)')}
${dot(hor,'#ff6b6b','crosses horizon → enters the band')}
<text x="${tx(iso(0,T,0).X).toFixed(1)}" y="${(ty(iso(0,T,0).Y)-10).toFixed(1)}" fill="#9fb0c8" font-size="12" text-anchor="middle">↑ x₀  (→ ℐ⁺)</text>
</svg>`;
mkdirSync('figures',{recursive:true}); writeFileSync('figures/desitter-hyperboloid.svg',svg);
console.log("wrote figures/desitter-hyperboloid.svg");
