// What decides each map: node maps.mjs <seed> <seconds> - strong games against itself, counted (for js/coach-tips.js).
import * as E from '../../js/engine.js';import { MAP_LIST } from '../../js/maps.js';import { search, decide, toAction } from '../../js/bot-mind.js';import { load, judge2 } from '../../js/bot-eye.js';import { NET } from '../../js/bot-net.js';
load(NET);const [,,k,secs]=process.argv,end=Date.now()+secs*1000,R={};let i=+k*100000;
while(Date.now()<end){const m=MAP_LIST[i%MAP_LIST.length];let s=E.newGame({mapId:m.id,seed:i,first:(i/11|0)%2?'red':'blue'});i++;const first={},hold={},opens=[],early={red:0,blue:0},tc={red:0,blue:0};let snap=null,g=0;
while(s.phase!=='over'&&g++<400){const c=s.current,new_=!s.pending;const l=search(s,{budgetMs:1e6,maxSims:300,plies:1,eye:judge2});let a=toAction(s,s.turn<=8&&Math.random()<.25?(l[1]||l[0]).a:decide(l));if(s.pending?.kind==='retreat'&&s.log.filter(e=>e.turn===s.turn&&e.kind==='retreat').length>2)a={type:'choose',skip:true};
if(new_&&tc[c]<4){tc[c]++;if(a.type==='draw')early[c]++}if(a.node&&a.id&&!first[c])first[c]=[E.typeOf(a.id),a.node];s=E.apply(s,a);if(!snap&&s.turn>=14)snap=Object.fromEntries(Object.keys(s.stacks).map(n=>[n,E.topOf(s,n)?.[0]]))}
if(s.phase!=='over')continue;const r=R[m.id]??={n:0,hq:0,medals:0,stuck:0,turns:0,early:0,first:{},base:{}};r.n++;r[s.reason]=(r[s.reason]||0)+1;r.turns+=s.turn;r.early+=early.red+early.blue;for(const c of['red','blue'])if(first[c]){const q=r.first[first[c][0]]??=[0,0];q[1]++;if(s.winner===c)q[0]++}
for(const n in snap||{}){if(!snap[n])continue;const q=r.base[n]??=[0,0,0,0],red=snap[n]==='r';q[red?1:3]++;if((s.winner==='red')===red)q[red?0:2]++}}
console.log(JSON.stringify(R));
