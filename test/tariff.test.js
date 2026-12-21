const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
function element(){return {style:{},children:[],appendChild(x){this.children.push(x)},insertRow(){const x=element();this.children.push(x);return x},insertCell(){return this.insertRow()},prepend(){}}}
function moduleInstance(){let m; vm.runInNewContext(fs.readFileSync('MMM-OctoGo.js','utf8'),{Module:{register(n,x){m=x}},document:{createElement:element,getElementById(){return null}}});m.config={...m.defaults,displayDays:1};return m;}
function render(entries){const m=moduleInstance(); const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/London',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date()); const reading=(consumption,h)=>({consumption,interval_start:today+'T'+h+':00Z'}); m.snapshot={channels:Object.fromEntries(['electricity','export','gas'].map((k,i)=>[k,{results:entries[i].map(([n,h])=>reading(n,h))}]))};return m.getDom().children[0].children[1].children;}
test('cheap period boundaries',()=>{const m=moduleInstance();assert.equal(m._isInCheapPeriod(new Date('2026-12-21T00:30Z')),true);assert.equal(m._isInCheapPeriod(new Date('2026-12-21T05:30Z')),false)});
test('electricity, export and gas charges',()=>{const r=render([[[2,'01:00'],[3,'12:00']],[[4,'12:00']],[[1,'12:00']]]); const winter=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/London',hour:'2-digit',hourCycle:'h23'}).format(new Date('2026-12-21T01:00Z'));assert.equal(r[2].textContent,'£1.52');assert.equal(r[4].textContent,'£0.60');assert.equal(r[6].textContent,'£1.02')});
test('standing charges without readings',()=>{const r=render([[],[],[]]);assert.equal(r[2].textContent,'£0.55');assert.equal(r[4].textContent,'£0.00');assert.equal(r[6].textContent,'£0.31');assert.equal(r[1].style.color,'#aaa')});
