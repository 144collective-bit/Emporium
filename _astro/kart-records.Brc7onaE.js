import{o as e}from"./vehicleids.HRMbwaPX.js";import{c as t,r as n,s as r}from"./kartcircuit.CcVmLiUp.js";import{n as i,t as a}from"./kart-cups.BHyJgD3I.js";import{Sn as o,dn as s}from"./tycoon.9xV2RgSD.js";import{a as c,i as l,o as u}from"./ui.DBGpOf18.js";var d=(e=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${e}</svg>`)(`<path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H5.5a2.5 2.5 0 0 0 2.5 4M16 6h2.5a2.5 2.5 0 0 1-2.5 4M12 13v4M9 20h6l-.5-3h-5z"/>`),f=e=>e===1?`st`:e===2?`nd`:e===3?`rd`:`th`,p=e=>`${e}${f(e)}`,m=e=>{let r=e===`riverside`||e===`riverside-reverse`?{name:t,reverse:e===`riverside-reverse`}:n[e];return`${c(r.name.replace(` · reverse`,``))}${r.reverse?`<i class="kart-rev">rev</i>`:``}`},h=`<span class="race-none">No time yet</span>`;function g(e){let t=i.filter(t=>e.karts.trophies[t]);return t.length?t.map(t=>`<span class="kart-trophy is-${e.karts.trophies[t]}">${d}${c(a[t].name)} ${p(e.karts.trophies[t])}</span>`).join(``):`<span class="race-none">None yet</span>`}function _(e){let t=e.counters;return`  <div><dt>Kart races</dt><dd>${u.format(t.kartRaces)}</dd></div>
  <div><dt>Podiums</dt><dd>${u.format(t.podiums)}</dd></div>
  <div><dt>Wins</dt><dd>${u.format(t.kartWins)}</dd></div>
  <div><dt>Clean laps</dt><dd>${u.format(t.cleanLaps)}</dd></div>
  <div><dt>Overtakes</dt><dd>${u.format(t.overtakes)}</dd></div>`}function v(t){let n=e.filter(e=>s(t,e)).length,i=e=>{let n=t.karts.records[o(e,`sport`)];return n===void 0?h:l(n.lap)};return`<p class="kart-records-head">Best laps · Sport class</p>
<dl class="race-meta kart-records">
${r.map(e=>`  <div class="kart-record-time"><dt>${m(e)}</dt><dd>${i(e)}</dd></div>`).join(`
`)}
  <div class="kart-record-wide"><dt>Trophies</dt><dd class="kart-trophies">${g(t)}</dd></div>
${_(t)}
  <div><dt>Karts</dt><dd>${n} of ${e.length}</dd></div>
</dl>`}export{v as a,g as c,m as i,d as n,f as o,_ as r,p as s,h as t};