import {mkdirSync,writeFileSync} from 'node:fs';
mkdirSync('public',{recursive:true});
let seed=42;function rnd(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}
let seats='',city='',lights='',grass='';
for(let i=0;i<85;i++){let x=i*19,h=12+rnd()*63;city+=`<rect x="${x}" y="${209-h}" width="${10+rnd()*18}" height="${h}" fill="#243d53"/>`}
for(let row=0;row<13;row++)for(let i=0;i<170;i++){
 let x=i*9-30,y=183+row*4.4+30*Math.sin(Math.PI*x/1500);
 let colors=['#72919a','#45606d','#97a7a5','#d9a666','#3a5263','#7892a3','#bdd3bf'];
 seats+=`<rect x="${x}" y="${y}" width="${3+rnd()*3}" height="2.1" rx="1" fill="${colors[Math.floor(rnd()*colors.length)]}" opacity=".74"/>`;
}
for(let i=0;i<14;i++){let x=i*110;grass+=`<path d="M${720+(x-720)*.40} 264 L${x-150} 480 L${x-40} 480 L${720+(x+110-720)*.40} 264Z" fill="#8ab659" opacity=".17"/>`}
for(const x of [115,1270]){
 lights+=`<g><path d="M${x+25} 201 L${x+38} 58 L${x+48} 58 L${x+42} 201" fill="#344c60" stroke="#678397" stroke-width="2"/><path d="M${x-9} 49 l81 -8 5 28 -83 10z" fill="#a5c2c9" stroke="#425b6c" stroke-width="4"/>`;
 for(let j=0;j<12;j++)lights+=`<circle cx="${x+1+(j%6)*12}" cy="${52+Math.floor(j/6)*10-(j%6)*1.2}" r="4.2" fill="#fff4ce" filter="url(#glow)"/>`;
 lights+=`</g>`;
}
const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1440 480" preserveAspectRatio="none">
<defs>
<linearGradient id="sky" x2="0" y2="1"><stop stop-color="#101e35"/><stop offset=".68" stop-color="#52687b"/><stop offset="1" stop-color="#d09c78"/></linearGradient>
<linearGradient id="field" x2=".15" y2="1"><stop stop-color="#527d43"/><stop offset="1" stop-color="#214b38"/></linearGradient>
<linearGradient id="stands" x2="0" y2="1"><stop stop-color="#263c51"/><stop offset="1" stop-color="#182e3c"/></linearGradient>
<radialGradient id="vignette"><stop offset=".48" stop-color="#0b1425" stop-opacity="0"/><stop offset="1" stop-color="#0b1425" stop-opacity=".42"/></radialGradient>
<filter id="glow" x="-200%" y="-200%" width="500%" height="500%"><feGaussianBlur stdDeviation="3" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
<radialGradient id="halo"><stop stop-color="#fbe9b5" stop-opacity=".37"/><stop offset="1" stop-color="#fbe9b5" stop-opacity="0"/></radialGradient>
<clipPath id="standclip"><path d="M0 163 Q720 246 1440 163 L1440 257 Q720 302 0 257Z"/></clipPath>
</defs>
<path fill="url(#sky)" d="M0 0h1440v480H0z"/>
<circle cx="1050" cy="82" r="94" fill="url(#halo)"/><circle cx="1050" cy="82" r="15" fill="#dfba96" opacity=".65"/>
<g opacity=".8">${city}</g>
<path d="M0 136 Q720 218 1440 136 L1440 265 Q720 310 0 265Z" fill="url(#stands)"/>
<g clip-path="url(#standclip)">${seats}</g>
<path d="M0 151 Q720 225 1440 151" fill="none" stroke="#8395a0" stroke-width="6"/>
<path d="M0 143 Q720 217 1440 143" fill="none" stroke="#344c60" stroke-width="9"/>
<path d="M0 257 Q720 290 1440 257 L1440 480H0Z" fill="url(#field)"/>
<g>${grass}</g>
<ellipse cx="720" cy="361" rx="635" ry="104" fill="none" stroke="#d0d8aa" stroke-width="2" opacity=".55"/>
<path d="M690 282 L750 282 L787 444 L653 444Z" fill="#ae9867" stroke="#c5af7c" stroke-width="2"/>
<g stroke="#ede1be" stroke-width="2" opacity=".9"><path d="M686 298h68 M665 420h110"/><path d="M711 299v-12m8 12v-12m8 12v-12 M703 421v-17m16 17v-17m16 17v-17"/></g>
<g>${lights}</g>
<path d="M150 64 L420 258 L78 258Z M1310 64 L1430 258 L1040 258Z" fill="#fff0c6" opacity=".035"/>
<path fill="url(#vignette)" d="M0 0h1440v480H0z"/>
</svg>`;
writeFileSync('public/stadium.svg',svg);
