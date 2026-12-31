// The gold ring of the Shire: it rises out of a burrow, tumbles slowly towards you, top over bottom, until it fills the
// screen, and tumbles back down to where the jewel is on the chest. A real solid ring, drawn by the graphics chip.
import { sfx } from './sfx.js';

const LONG = 4300, PI = Math.PI;
const VERT = 'attribute vec2 p;varying vec2 v;void main(){v=p;gl_Position=vec4(p,0.,1.);}';
const FRAG = `precision highp float;varying vec2 v;uniform float turn,lean,px;
const float R=.788,A=.1,B=.17,D=4.6;
float ring(vec3 p){vec2 q=vec2(length(p.xy)-R,p.z),r=vec2(A,B);float a=length(q/r),b=length(q/(r*r));return b<1e-4?-A:a*(a-1.)/b;}
vec3 room(vec3 d){
  vec3 c=mix(vec3(.05,.025,.012),vec3(.30,.22,.16),smoothstep(-.9,1.,d.y));
  c+=vec3(1.7,1.6,1.45)*smoothstep(.62,.86,dot(d,normalize(vec3(-.45,.75,.6))));
  c+=vec3(2.6,2.5,2.3)*smoothstep(.93,.975,dot(d,normalize(vec3(-.35,.5,.95))));
  c+=vec3(.95,.8,.6)*smoothstep(.7,.95,dot(d,normalize(vec3(.95,.15,.35))));
  c+=vec3(.75,.42,.2)*smoothstep(.55,.95,dot(d,normalize(vec3(.2,-.85,.45))));
  c*=1.-.55*smoothstep(.12,.0,abs(d.y+.12))*step(0.,d.z);
  return c;}
void main(){
  float ca=cos(turn),sa=sin(turn),cb=cos(lean),sb=sin(lean);
  mat3 m=mat3(1.,0.,0.,0.,ca,sa,0.,-sa,ca)*mat3(cb,0.,-sb,0.,1.,0.,sb,0.,cb);
  vec3 o=vec3(0.,0.,D),d=normalize(vec3(v*1.25,-D)),lo=o*m,ld=d*m;
  float b=dot(lo,ld),h=b*b-dot(lo,lo)+1.0;if(h<0.){gl_FragColor=vec4(0.);return;}
  float t=-b-sqrt(h),end=-b+sqrt(h),near=1.,s=1.;bool hit=false;
  for(int i=0;i<72;i++){s=ring(lo+ld*t);if(s<near)near=s;if(s<.0007){hit=true;break;}t+=s*.8;if(t>end)break;}
  float cover=hit?1.:1.-smoothstep(0.,px*1.5,near);if(cover<=0.){gl_FragColor=vec4(0.);return;}
  if(!hit){t=-b-sqrt(h);float bt=t,bs=1.;for(int i=0;i<48;i++){s=ring(lo+ld*t);if(s<bs){bs=s;bt=t;}t+=max(s*.8,.004);if(t>end)break;}t=bt;}
  vec3 p=lo+ld*t;vec2 e=vec2(.0012,0.);
  vec3 n=normalize(vec3(ring(p+e.xyy)-ring(p-e.xyy),ring(p+e.yxy)-ring(p-e.yxy),ring(p+e.yyx)-ring(p-e.yyx)));
  vec3 r=reflect(ld,n);float u=.05,seen=1.;
  for(int i=0;i<22;i++){float k=ring(p+n*.004+r*u);if(k<.002){seen=0.;break;}u+=max(k,.012);if(u>2.)break;}
  vec3 wn=m*n,wr=m*r;float f=pow(1.-clamp(dot(wn,-d),0.,1.),5.);
  vec3 gold=vec3(1.,.56,.09),tint=mix(gold,vec3(1.,.9,.6),f);
  vec3 back=m*(p+r*u);vec3 c=seen>.5?room(wr)*tint:gold*gold*(.22+.3*smoothstep(-.8,.8,back.y));
  c+=gold*(.07+.26*max(0.,dot(wn,normalize(vec3(-.4,.75,.6)))));
  c=1.-exp(-c*1.55);c=pow(clamp(c,0.,1.),vec3(1./2.2));
  gl_FragColor=vec4(c*cover,cover);}`;

let made = null; // { canvas, gl, at }, kept for the next time
// Gets the drawing ready (once): asked for as soon as a ring may be wanted, so that it starts without a hitch.
export function ringReady() {
  if (made && !made.gl.isContextLost()) return made;
  const canvas = document.createElement('canvas'), gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'high-performance' });
  made = null; if (!gl) return null;
  const prog = gl.createProgram();
  for (const [kind, text] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) { const s = gl.createShader(kind); gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(prog, s); }
  gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.bindAttribLocation(prog, 0, 'p'); gl.vertexAttribPointer(gl.getAttribLocation(prog, 'p'), 2, gl.FLOAT, false, 0, 0); gl.enable(gl.SCISSOR_TEST); gl.clearColor(0, 0, 0, 0);
  const at = Object.fromEntries(['turn', 'lean', 'px'].map((n) => [n, gl.getUniformLocation(prog, n)]));
  return (made = { canvas, gl, at });
}
// One picture of it: middle and half its width in the canvas's own pixels. (The square drawn is 1.25 / .888 times as wide.)
export function drawRing({ canvas, gl, at }, x, y, r, turn, lean = 0) {
  const half = r * 1.408, side = Math.max(2, Math.round(half * 2));
  gl.disable(gl.SCISSOR_TEST); gl.clear(gl.COLOR_BUFFER_BIT); gl.viewport(Math.round(x - half), Math.round(canvas.height - y - half), side, side);
  gl.uniform1f(at.turn, turn); gl.uniform1f(at.lean, lean); gl.uniform1f(at.px, 2.5 / side); gl.drawArrays(gl.TRIANGLES, 0, 3);
}

const ease = (t) => (t = Math.min(1, Math.max(0, t)), t * t * t * (t * (6 * t - 15) + 10));
// game: the element it plays over; from, to: [x, y, half its width] on the screen; done: when it has landed. A tap ends it.
export function flyRing(game, from, to, done) {
  const box = game.getBoundingClientRect(), W = box.width, H = box.height, k = Math.min(2, devicePixelRatio || 1), kit = ringReady();
  const layer = document.createElement('div'); layer.className = 'ring-show'; layer.innerHTML = '<div class="ring-dark"></div><div class="ring-glow"></div>';
  const pic = kit ? kit.canvas : Object.assign(new Image(), { src: 'assets/ui/ring.webp', alt: '' }); pic.className = kit ? '' : 'ring-flat';
  if (kit) { pic.width = Math.round(W * k); pic.height = Math.round(H * k); }
  layer.append(pic); game.append(layer);
  const [dark, glow] = layer.children, big = Math.min(W * .4, H * .25), mid = [W / 2, H * .44], place = ([x, y, r]) => [x - box.x, y - box.y, r], A = place(from), C = place(to);
  let start = 0, over = false;
  const show = (t) => {
    const out = ease(t / .47), back = ease((t - .56) / .44), go = back > 0;
    // it comes nearer and goes away at an even pace, so its size grows by the same part each moment
    const r = go ? big * (C[2] / big) ** back : A[2] * (big / A[2]) ** out, p = go ? back : 1 - out, end = go ? C : A;
    const q = go ? p : p ** 1.5, x = mid[0] + (end[0] - mid[0]) * q + Math.sin(PI * p) * W * .04 * (go ? 1 : -1), y = mid[1] + (end[1] - mid[1]) * q - (go ? Math.sin(PI * p) * H * .03 : 0);
    const turn = 4 * PI * t - .82 * Math.sin(4 * PI * t), lean = .2 * Math.sin(2 * PI * t) * Math.sin(PI * t); // two whole turns, slowest in the middle, flat to you there and when it lands
    if (kit) drawRing(kit, x * k, y * k, r * k, turn, lean);
    else pic.style.transform = `translate(${x - 100}px, ${y - 100}px) scale(${r / 94}) perspective(520px) rotateX(${-turn}rad)`;
    const near = Math.min(1, out) * (1 - back); dark.style.opacity = near; glow.style.opacity = (.25 + .75 * near) * Math.min(1, t * 14) * (1 - back) ** .5; glow.style.transform = `translate(${x}px, ${y}px) scale(${r / 60})`;
  };
  const stop = () => { if (over) return; over = true; layer.remove(); if (kit) kit.gl.clear(kit.gl.COLOR_BUFFER_BIT); done(); };
  layer.addEventListener('pointerdown', () => { if (start && performance.now() - start > 450) stop(); });
  layer.addEventListener('click', (ev) => ev.stopPropagation());
  sfx('lift', { rate: .7 }); sfx('lift', { rate: .85, wait: LONG * .6 });
  const frame = (now) => {
    if (over) return; if (!layer.isConnected || kit?.gl.isContextLost()) return stop();
    start ||= now; const t = (now - start) / LONG; if (t >= 1) return stop();
    show(t); requestAnimationFrame(frame);
  };
  show(0); requestAnimationFrame(frame);
  setTimeout(stop, LONG + 1500); // (a page that was put away draws no frames)
}
