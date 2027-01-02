// node mt.mjs seedbase seconds A B : same deal played twice with seats swapped
import * as E from '../../js/engine.js';import { MAP_LIST } from '../../js/maps.js';
const M=await import(process.env.MIND||'../../js/bot-mind.js');const {search,decide,toAction,glance}=M;import { toSim } from '../../js/bot-sim.js';
const [,,base,secs,A,B]=process.argv,P=[JSON.parse(A),JSON.parse(B)],end=Date.now()+secs*1000;
import fs from 'fs';const nets={};const Eyes={};for(const o of P)if(o.net){const Eye=await import('../../js/bot-eye.js?'+o.net);const j=JSON.parse(fs.readFileSync(o.net));Eye.load({h:j.h,a:Float32Array.from(j.a),b:Float32Array.from(j.b),...(j.n&&{n:Float32Array.from(j.n),s:Float32Array.from(j.s)})});o.eye=Eye.judge2}
const pick=(s,o)=>{if(o.glance){const x=toSim(s),mv=x.moves(),g=glance(x,mv);let b=0,bv=-1e9;g.forEach((v,j)=>{const q=v>40?1e6:v-o.glance*Math.log(-Math.log(Math.random()));if(q>bv){bv=q;b=j}});return toAction(s,mv[b])}return toAction(s,decide(search(s,{budgetMs:o.ms||1e6,...(o.ms?{maxSims:1e6}:{}),...o})))};
let w=0,n=0,i=+base;outer:while(Date.now()<end){const m=process.env.ONLY?MAP_LIST.find(m=>m.id===process.env.ONLY):MAP_LIST[i%MAP_LIST.length];let r=0;for(const sw of[0,1]){let s=E.newGame({mapId:m.id,seed:9e5+i,first:i%2?'red':'blue'});let gd=0;while(gd++<400&&s.phase!=='over'){if(Date.now()>end+4000)break outer;s=E.apply(s,pick(s,P[(s.current==='red'?0:1)^sw]))}if(((s.winner==='red'?0:1)^sw)===0)r++}w+=r;n+=2;i++}
console.log(w,n);
