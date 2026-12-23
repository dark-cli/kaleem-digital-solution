// The full-body bear, alive. Each pose is ONE picture, bent smoothly like a puppet: a fine WebGL mesh turns
// the head about the neck, lifts the chest and the crossed arms, moves the writing paw, while the feet stay planted, so there are no cut
// layers and no seams. As the half-body bear does (AnimatedBear), his eyes follow the mouse, on the same springs, and a
// click makes him laugh: his calm face, his laugh and his eyes are small pictures of their own, laid over his face in the
// fragment shader (faces-<pose>.webp, made by scripts/full-bear-faces.py from the approved art).
// The page's <img> stays (its words for a screen reader, and the picture until the first frame, without WebGL2, or with
// reduced motion). Off screen nothing is drawn.
// Every place below is in the 1800 px picture's own pixels, y down.

import { Anim } from './AnimatedBear/motion'

const PAD = { x: 0.08, top: 0.07, bottom: 0.02 } // room round the picture for his moves
const COLS = 72
const ROWS = 96

const VERTEX_HEAD = `#version 300 es
in vec2 a; uniform vec2 size; uniform vec2 pad0; uniform vec2 pad1;
uniform float breath, head, headX, arms, lean, hop; uniform vec2 pen; out vec2 p;
vec2 turn(vec2 v, vec2 c, float d){ float r=radians(d), s=sin(r), k=cos(r); v-=c; return c+vec2(k*v.x-s*v.y, s*v.x+k*v.y); }
float up(float a,float b,float v){ return smoothstep(a,b,v); }
void main(){ p=a*size; vec2 v=p;`

// the whole body, after its parts: the chest fills, the shoulders rise, the weight shifts; the feet never move
const VERTEX_FOOT = `
  float h=1.-up(700.,1690.,p.y);
  v.x+=(v.x-size.x*.5)*.011*breath*up(330.,620.,p.y)*(1.-up(900.,1350.,p.y));
  v.y-=(5.*breath+hop)*h;
  v.x+=lean*pow(clamp((1700.-p.y)/1700.,0.,1.),1.5);
  vec2 c=(v/size+pad0)/(1.+pad0+pad1);
  gl_Position=vec4(c.x*2.-1., 1.-c.y*2., 0., 1.); }`

const POSES = {
  // the old pose, arms crossed: the half-body bear with legs
  own: {
    size: [834, 1800],
    vertex: `
  float hw=(1.-up(200.,400.,p.y))*up(215.,268.,p.x)*(1.-up(620.,740.,p.x));
  v=turn(v,vec2(440.,330.),head*hw); v.x+=headX*hw;
  v.y-=arms*up(420.,560.,p.y)*(1.-up(760.,900.,p.y));`,
    faces: [240, 20],
    eyes: [[365, 126], [467, 115]],
    reach: [9, 5],
    lenses: [[333, 113, 62, 56], [493, 108, 68, 52]],
    pose: standing,
  },
  clipboard: {
    size: [839, 1800],
    vertex: `
  float hw=(1.-up(200.,390.,p.y))*up(225.,300.,p.x)*(1.-up(620.,740.,p.x));
  v=turn(v,vec2(440.,330.),head*hw); v.x+=headX*hw;
  float w=(1.-up(60.,170.,distance(p,vec2(205.,275.))))*(1.-up(318.,346.,p.y));
  v+=pen*w;`,
    faces: [260, 60],
    eyes: [[362, 144], [466, 134]],
    reach: [6, 3],
    lenses: [[332, 141, 58, 50], [486, 134, 58, 54]],
    pose: writing,
  },
}

const FRAGMENT = `#version 300 es
precision highp float; in vec2 p; out vec4 o; uniform sampler2D art; uniform vec2 size;
uniform vec4 eyes; uniform float lid, calm; uniform sampler2D faces; uniform vec2 origin, look; uniform vec4 lensA, lensB; uniform float glint;
// a face's cell (360 x 280, side by side), and an eye's (60 wide, its middle at 30, 60)
vec4 face(float cell){ vec2 d=p-origin; if(d.x<1.||d.y<1.||d.x>359.||d.y>279.) return vec4(0.); return texture(faces,(d+vec2(cell*360.,0.))/vec2(840.,280.)); }
vec4 eye(vec2 c, float n){ vec2 d=p-c-look; d.y/=lid; if(abs(d.x)>28.||abs(d.y)>40.) return vec4(0.); return texture(faces,(d+vec2(750.+60.*n,60.))/vec2(840.,280.)); }
void lay(vec4 f, float a){ o.rgb=o.rgb*(1.-f.a*a)+f.rgb*a; }
float lens(vec4 e){ vec2 d=(p-e.xy)/e.zw; return 1.-smoothstep(.85,1.05,dot(d,d)); }
void main(){
  o=texture(art,p/size); lay(face(0.),calm); lay(face(1.),1.-calm);
  float glass=max(lens(lensA),lens(lensB))*smoothstep(.12,.3,o.b-o.r)*smoothstep(.55,.7,o.g);
  lay(eye(eyes.xy,0.),calm*glass); lay(eye(eyes.zw,1.),calm*glass);
  float band=1.-smoothstep(10.,26.,abs(p.x+.45*p.y-glint));
  o.rgb+=(o.a-o.rgb)*glass*band*.6; }`

const wave = (t, period) => Math.sin((2 * Math.PI * t) / period)
const ease = (x) => { const c = Math.min(1, Math.max(0, x)); return c * c * (3 - 2 * c) }
/** 0 → 1 → 0 over `length` seconds from `start`, softly in and out */
const bump = (t, start, length, edge = 0.35) => ease((t - start) / edge) * ease((start + length - t) / edge)

/** His eyes shut for a moment, now and then; how open they are */
const lids = (t, moments, round) => 1 - 0.9 * moments.reduce((most, m) => Math.max(most, bump(t % round, m, 0.17, 0.08)), 0)

/** His own stance, arms crossed: he breathes, shifts his weight and blinks; a click: he laughs, with a happy hop. */
function standing(t, laugh) {
  return {
    breath: 1.4 * wave(t, 3.6), arms: 3.5 * wave(t - 0.35, 3.6), head: 1.1 * wave(t, 5.3) + laugh * 3.2 * wave(t, 1.24),
    lean: 8 * wave(t, 6.1), hop: laugh * 16 * Math.abs(wave(t, 0.62)), pen: [0, 0],
    calm: 1 - ease(laugh * 3), lid: lids(t, [1.2, 4.9, 5.2], 7.3), glint: 60 + ((t + 5) % 6.5) * 800,
    rests: [0.7 * Math.sign(wave(t, 7)), 0.2],
  }
}

/** He takes notes: a line written, a pause, a look up; a click: he laughs, his pen still. */
function writing(t, laugh) {
  const at = t % 6.4, writes = bump(at, 0.2, 3.9) * (1 - laugh), looks = Math.max(bump(at, 4.3, 1.9, 0.45), laugh)
  const line = ease((at - 0.2) / 3.6) * writes
  return {
    breath: 1.4 * wave(t, 4), head: 1.2 * wave(t, 5.1) - writes * 2.4 + looks * 4 + laugh * 3 * wave(t, 1.24), arms: 0,
    lean: 9 * wave(t, 6.7), hop: laugh * 14 * Math.abs(wave(t, 0.62)),
    pen: [writes * (-14 + 7 * wave(t, 0.34)) + 22 * line, writes * 6 * wave(t, 0.23)],
    calm: 1 - ease(laugh * 3), lid: lids(t, [1.1, 4.45, 4.75], 6.4), glint: 60 + ((t + 3) % 7) * 800,
    rests: writes > 0.5 ? [-0.8, 1] : [0.3, 0],
  }
}

function program(gl, vertex, fragment) {
  const made = gl.createProgram()
  for (const [kind, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(kind)
    gl.shaderSource(shader, source); gl.compileShader(shader); gl.attachShader(made, shader)
  }
  gl.linkProgram(made)
  return gl.getProgramParameter(made, gl.LINK_STATUS) ? made : null
}

/** Bring one <img data-bear-pose> to life; the picture stays as it is when it can't be done. Returns what ends it. */
async function bring(img) {
  const rig = POSES[img.dataset.bearPose]
  img.loading = 'eager'
  const faces = new Image()
  faces.src = `/bear-demo/fullbody/faces-${img.dataset.bearPose}.webp`
  await Promise.all([img.decode(), faces.decode()])
  if (!img.isConnected) return
  const canvas = document.createElement('canvas')
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true })
  const made = gl && program(gl, VERTEX_HEAD + rig.vertex + VERTEX_FOOT, FRAGMENT)
  if (!made) return

  const points = [], cells = []
  for (let y = 0; y <= ROWS; y++) for (let x = 0; x <= COLS; x++) points.push(x / COLS, y / ROWS)
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const i = y * (COLS + 1) + x
    cells.push(i, i + 1, i + COLS + 1, i + 1, i + COLS + 2, i + COLS + 1)
  }
  gl.useProgram(made)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points), gl.STATIC_DRAW)
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(cells), gl.STATIC_DRAW)
  const a = gl.getAttribLocation(made, 'a')
  gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0)
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
  for (const [unit, picture] of [img, faces].entries()) {
    gl.activeTexture(gl.TEXTURE0 + unit)
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture)
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  }
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)

  const at = (name) => gl.getUniformLocation(made, name)
  gl.uniform2f(at('size'), ...rig.size)
  gl.uniform2f(at('pad0'), PAD.x, PAD.top); gl.uniform2f(at('pad1'), PAD.x, PAD.bottom)
  gl.uniform1i(at('art'), 0); gl.uniform1i(at('faces'), 1)
  gl.uniform2f(at('origin'), ...rig.faces); gl.uniform4f(at('eyes'), ...rig.eyes.flat())
  gl.uniform4f(at('lensA'), ...rig.lenses[0]); gl.uniform4f(at('lensB'), ...rig.lenses[1])
  const moves = ['breath', 'head', 'arms', 'lean', 'hop', 'lid', 'calm', 'glint'].map((n) => [n, at(n)])
  const pen = at('pen'), look = at('look'), headX = at('headX'), head = at('head')

  canvas.className = 'bear-alive'
  canvas.setAttribute('aria-hidden', 'true')
  canvas.style.cssText = `inset-inline-start:${-PAD.x * 100}%;top:${-PAD.top * 100}%;width:${(1 + 2 * PAD.x) * 100}%;height:${(1 + PAD.top + PAD.bottom) * 100}%`
  img.parentElement.append(canvas)
  const sized = new ResizeObserver(() => {
    const sharp = Math.min(devicePixelRatio || 1, 2)
    canvas.width = Math.round(canvas.clientWidth * sharp); canvas.height = Math.round(canvas.clientHeight * sharp)
    gl.viewport(0, 0, canvas.width, canvas.height)
  })
  sized.observe(canvas)

  // where the mouse is from his eyes (-1 … 1), or null; his eyes and head go there on the half-body bear's springs
  let mouse = null
  const lookX = new Anim(0), lookY = new Anim(0), turn = new Anim(0)
  const over = new AbortController()
  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return
    const box = img.getBoundingClientRect(), k = box.width / rig.size[0], mid = (n) => (rig.eyes[0][n] + rig.eyes[1][n]) / 2
    const near = (v) => Math.min(1, Math.max(-1, v))
    mouse = [near((e.clientX - box.left - mid(0) * k) / 360), near((e.clientY - box.top - mid(1) * k) / 300)]
  }, { passive: true, signal: over.signal })
  document.documentElement.addEventListener('pointerleave', () => { mouse = null }, { signal: over.signal })

  let clock = 0, last = 0, frame = 0, tap = -9
  const draw = (now) => {
    const step = Math.min(50, now - last); clock += step / 1000; last = now
    const pose = rig.pose(clock, bump(clock, tap, 1.7, 0.2))
    const [x, y] = mouse ?? pose.rests
    lookX.spring(x, 0.75, 260); lookY.spring(y, 0.8, 160); turn.spring(mouse ? x : 0, 0.7, 120)
    for (const one of [lookX, lookY, turn]) one.step(clock * 1000, step)
    for (const [name, where] of moves) gl.uniform1f(where, pose[name])
    gl.uniform2f(pen, ...pose.pen)
    gl.uniform2f(look, lookX.value * rig.reach[0], lookY.value * rig.reach[1])
    gl.uniform1f(headX, turn.value * 9); gl.uniform1f(head, pose.head + turn.value * 3)
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.drawElements(gl.TRIANGLES, cells.length, gl.UNSIGNED_SHORT, 0)
    img.style.opacity = '0'
    frame = requestAnimationFrame(draw)
  }
  const stop = () => { cancelAnimationFrame(frame); frame = 0 }
  const seen = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) stop()
    else if (!frame) { last = performance.now(); frame = requestAnimationFrame(draw) }
  })
  seen.observe(canvas)
  canvas.addEventListener('pointerdown', () => { if (clock - tap > 1.2) tap = clock })
  canvas.addEventListener('webglcontextlost', () => { stop(); seen.disconnect(); canvas.remove(); img.style.opacity = '' })
  return () => { stop(); seen.disconnect(); sized.disconnect(); over.abort(); canvas.remove(); gl.getExtension('WEBGL_lose_context')?.loseContext() }
}

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** One bear that comes and goes (the questions' window): returns what ends him */
export function bringOne(img) {
  let gone = false, end = null
  if (!still()) bring(img).then((e) => { if (gone) e?.(); else end = e }).catch(() => {})
  return () => { gone = true; end?.() }
}

/** The page's own */
export function bringAlive() {
  if (still()) return
  for (const img of document.querySelectorAll('img[data-bear-pose]')) bring(img).catch(() => {})
}
