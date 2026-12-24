// The Kraken's arms (Caribbean Sea's win animation): pictures of tentacles that truly bend. Each picture is cut into a ribbon along the
// middle line traced below, and the ribbon is laid along any other line. One small WebGL drawing for each layer.
// Points from foot to tip in the 1024 x 1536 picture: x, y, and how far the ribbon reaches to the left and to the right of its way.
const LINE = {
  reach: [[520, 1510, 312, 312], [500, 1350, 250, 250], [500, 1200, 250, 292], [532, 1050, 275, 294], [535, 900, 200, 292], [500, 750, 205, 278], [455, 600, 170, 276], [425, 470, 150, 252], [425, 350, 150, 240], [468, 245, 125, 195], [555, 150, 100, 160], [660, 95, 66, 170], [770, 95, 55, 135], [870, 150, 62, 92], [925, 230, 42, 56], [930, 300, 34, 42], [905, 355, 32, 32], [872, 376, 20, 20], [842, 370, 12, 12]],
  whip: [[537, 1520, 155, 155], [540, 1350, 130, 125], [572, 1200, 125, 140], [598, 1050, 90, 116], [572, 930, 95, 112], [510, 800, 95, 108], [472, 700, 80, 90], [520, 590, 90, 82], [600, 490, 85, 78], [634, 400, 78, 60], [616, 290, 76, 54], [577, 180, 72, 46], [520, 95, 64, 36], [440, 45, 46, 30], [375, 45, 34, 26], [336, 80, 22, 20], [343, 112, 10, 10]],
  back: [[512, 1520, 258, 258], [496, 1350, 215, 220], [500, 1200, 225, 215], [545, 1070, 225, 235], [625, 910, 205, 200], [688, 740, 250, 165], [692, 600, 220, 150], [638, 450, 220, 150], [588, 330, 180, 128], [560, 220, 150, 115], [605, 128, 105, 85], [700, 92, 78, 74], [805, 100, 74, 60], [883, 180, 55, 42], [880, 265, 52, 38], [825, 305, 36, 32], [774, 280, 28, 22], [780, 238, 20, 18], [815, 230, 10, 10]],
  coil: [[580, 1520, 242, 238], [625, 1380, 190, 175], [630, 1280, 160, 150], [540, 1165, 145, 140], [430, 1070, 145, 130], [415, 980, 130, 105], [485, 890, 115, 115], [605, 830, 110, 115], [700, 750, 110, 105], [700, 670, 110, 100], [635, 590, 110, 100], [525, 500, 110, 95], [462, 420, 90, 75], [495, 325, 90, 85], [575, 232, 65, 60], [632, 160, 40, 38], [645, 110, 28, 26], [625, 60, 20, 18], [590, 14, 8, 8]],
};
const N = 64, LEN = {}, cut = {};
function ribbon(name) {
  if (cut[name]) return cut[name];
  const P = LINE[name], fine = [];
  for (let i = 0; i < P.length - 1; i++) for (let k = 0; k < 16; k++) { const s = k / 16, a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)]; fine.push(b.map((_, j) => j > 1 ? b[j] + (c[j] - b[j]) * s : .5 * (2 * b[j] + (c[j] - a[j]) * s + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * s * s + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * s ** 3))); }
  fine.push(P.at(-1)); const run = [0]; for (let i = 1; i < fine.length; i++) run.push(run[i - 1] + Math.hypot(fine[i][0] - fine[i - 1][0], fine[i][1] - fine[i - 1][1]));
  const total = LEN[name] = run.at(-1), pts = []; for (let n = 0, i = 0; n <= N; n++) { const at = total * n / N; while (i < run.length - 2 && run[i + 1] < at) i++; const s = (at - run[i]) / (run[i + 1] - run[i]); pts.push(fine[i].map((v, j) => v + (fine[i + 1][j] - v) * s)); }
  let last = 0; return cut[name] = pts.map(([x, y, l, r], n) => { const a = pts[Math.max(0, n - 1)], b = pts[Math.min(N, n + 1)]; let t = Math.atan2(b[0] - a[0], a[1] - b[1]); while (t - last > Math.PI) t -= 2 * Math.PI; while (t - last < -Math.PI) t += 2 * Math.PI; last = t; const cx = Math.cos(t), sy = Math.sin(t); return { t, l: l / total, r: r / total, u: [(x - cx * l) / 1024, (y - sy * l) / 1536, (x + cx * r) / 1024, (y + sy * r) / 1536] }; });
}
export const bones = (name) => ribbon(name).map((p) => p.t); // which way the picture itself runs, in radians from straight up

// One layer: canvas shows the box [x, y, w, h] of the board. draw(list): { name, pts: [[x, y, front?]] (N + 1 of them), size, floor, side }
export function layer(canvas, box, px, pics) {
  canvas.width = Math.round(box[2] * px); canvas.height = Math.round(box[3] * px);
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: true }); if (!gl) return null;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; }, prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, 'attribute vec4 p;varying vec2 u;varying vec2 q;uniform vec4 b;void main(){u=p.zw;q=p.xy;gl_Position=vec4((p.x-b.x)/b.z*2.-1.,1.-(p.y-b.y)/b.w*2.,0.,1.);}'));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, 'precision highp float;varying vec2 u;varying vec2 q;uniform sampler2D t;uniform vec4 r;void main(){float d=(q.x-r.x)/r.y,e=abs(d)<1.2?r.z*(1.-sqrt(max(0.,1.-d*d))):0.;gl_FragColor=texture2D(t,u)*(1.-smoothstep(r.w-e-5.,r.w-e,q.y));}'));
  gl.linkProgram(prog); gl.useProgram(prog); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.enableVertexAttribArray(0); gl.bindAttribLocation(prog, 0, 'p'); gl.linkProgram(prog); gl.useProgram(prog); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
  gl.uniform4f(gl.getUniformLocation(prog, 'b'), ...box); const foot = gl.getUniformLocation(prog, 'r'); gl.viewport(0, 0, canvas.width, canvas.height); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.enable(gl.SCISSOR_TEST);
  const tex = {}, data = new Float32Array(N * 24), k = canvas.height / box[3];
  const load = (name) => { if (tex[name]) return true; const im = pics(name); if (!im?.complete || !im.naturalWidth) return false; tex[name] = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex[name]); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); for (const [a, b] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, a, b); return true; };
  return { load, draw(list, front) {
    gl.scissor(0, 0, canvas.width, canvas.height); gl.clear(gl.COLOR_BUFFER_BIT);
    for (const { name, pts, size, floor, side, round } of list) {
      if (!load(name)) continue; const R = ribbon(name), V = []; let n = 0;
      for (let i = 0; i <= N; i++) { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(N, i + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / d * side, ny = (b[0] - a[0]) / d * side, q = R[i], [x, y] = pts[i]; V.push([x - nx * q.l * size, y - ny * q.l * size, q.u[0], q.u[1], x + nx * q.r * size, y + ny * q.r * size, q.u[2], q.u[3]]); }
      for (let i = 0; i < N; i++) { if (pts[i][2] !== undefined && pts[i][2] !== front) continue; const a = V[i], b = V[i + 1]; for (const [v, o] of [[a, 0], [a, 4], [b, 0], [b, 0], [a, 4], [b, 4]]) { data[n++] = v[o]; data[n++] = v[o + 1]; data[n++] = v[o + 2]; data[n++] = v[o + 3]; } }
      if (!n) continue; const cutAt = Math.max(0, Math.round((box[1] + box[3] - floor) * k)); gl.scissor(0, cutAt, canvas.width, canvas.height - cutAt); // nothing shows below its own waterline
      gl.uniform4f(foot, ...(round || [-9999, 1, 0]), floor); // and its foot is round
      gl.bindTexture(gl.TEXTURE_2D, tex[name]); gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, n), gl.DYNAMIC_DRAW); gl.drawArrays(gl.TRIANGLES, 0, n / 4);
    }
  }, end() { gl.getExtension('WEBGL_lose_context')?.loseContext(); } };
}
export const JOINTS = N;

// Its shadow deep under the water, seen from above: a body with eight arms, drawn small and softened by scaling it down and up again.
// pose: size (length of an arm), head (the way it swims, radians), open (0 = arms trail behind, 1 = spread all round), t (ms)
export function shade(canvas, w, h, flat = .66) {
  const X = 168, Y = Math.round(X * h / w), tiny = (k) => { const c = document.createElement('canvas'); c.width = Math.round(X / k); c.height = Math.round(Y / k); return c; }, A = tiny(1), B = tiny(1.6), C = tiny(2.7), a = A.getContext('2d'), b = B.getContext('2d'), c = C.getContext('2d'), o = canvas.getContext('2d'); canvas.width = X; canvas.height = Y;
  return ({ size, head, open, t }) => {
    const k = X / w, L = size * k; a.setTransform(1, 0, 0, 1, 0, 0); a.clearRect(0, 0, X, Y); a.setTransform(1, 0, 0, flat, X / 2, Y / 2); a.fillStyle = '#04203f'; a.beginPath();
    for (let i = 0; i < 8; i++) { // every arm sways in its own time
      const side = i - 3.5, long = L * (.86 + .14 * Math.sin(i * 2.4)), beat = t / (330 + i * 23) + i * 1.9, P = [], n = 22; let ang = head + Math.PI + side * (.235 + (Math.PI / 4 - .235) * open), x = Math.cos(ang) * L * .1, y = Math.sin(ang) * L * .1;
      for (let j = 0; j <= n; j++) { const u = j / n, q = ang + (.3 + .5 * open) * u * Math.sin(beat - u * 4.2) + open * (i % 2 ? 1 : -1) * .95 * u * u, r = L * ((.052 + .02 * open) * (1 - u) ** .8 + .012); P.push([x, y, -Math.sin(q) * r, Math.cos(q) * r]); x += Math.cos(q) * long / n; y += Math.sin(q) * long / n; }
      P.forEach(([px, py, nx, ny], j) => a[j ? 'lineTo' : 'moveTo'](px + nx, py + ny)); P.reverse().forEach(([px, py, nx, ny]) => a.lineTo(px - nx, py - ny)); a.closePath();
    }
    a.fill(); const puff = 1 + .07 * Math.sin(t / 260); a.save(); a.rotate(head); a.beginPath(); a.moveTo(-L * .2, 0); a.bezierCurveTo(-L * .2, -L * .2 * puff, L * .1, -L * .27 * puff, L * .52, 0); a.bezierCurveTo(L * .1, L * .27 * puff, -L * .2, L * .2 * puff, -L * .2, 0); a.fill(); a.restore();
    b.clearRect(0, 0, B.width, B.height); b.drawImage(A, 0, 0, B.width, B.height); c.clearRect(0, 0, C.width, C.height); c.drawImage(B, 0, 0, C.width, C.height);
    o.clearRect(0, 0, X, Y); o.globalAlpha = .75; o.drawImage(C, 0, 0, X, Y); o.globalAlpha = .6; o.drawImage(B, 0, 0, X, Y);
  };
}
