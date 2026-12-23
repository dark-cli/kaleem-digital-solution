// The icon pattern alive (the owner, 2026-12-23: a shader wherever the pattern is): it drifts, a soft wave of light passes
// over it, the icons near the finger or the mouse light up, grow and lean away, and a tap sends a ring of light out. One
// small WebGL2 shader for each .brochure-pattern on the page. The icons are the brand's own SVG tile, drawn once at the
// screen's own sharpness; the dots between them are worked out in the shader. It draws only while it is on the screen.
// With reduced motion, no WebGL2, or its context lost, the CSS pattern under it stays (bear-demo.css .brochure-pattern).
const TILE = '/bear-demo/pattern-icons.svg'
const DRIFT = 4.6 // CSS px a second, each way

const VERTEX = `#version 300 es
in vec2 at; void main() { gl_Position = vec4(at, 0., 1.); }`
const FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 size;      // the canvas, in CSS px
uniform float dpr, tile, time;
uniform vec2 drift;
uniform vec3 hand;      // the finger or mouse: x, y, how much it is there
uniform vec3 ring;      // the last tap: x, y, seconds since
uniform sampler2D icons;
out vec4 color;
// the light on a place: the wave crossing it, the hand, the tap's ring
float wave(vec2 p) {
  float along = dot(p, normalize(vec2(1., .55))) / 900. - time * .11 + sin(p.y / 260. + time * .25) * .05;
  return exp(-pow((fract(along) - .5) / .15, 2.));
}
float near(vec2 p) { return hand.z * exp(-dot(p - hand.xy, p - hand.xy) / 11000.); }
float ringed(vec2 p) {
  float d = distance(p, ring.xy) - ring.z * 420.;
  return exp(-d * d / 1800.) * max(0., 1. - ring.z / 1.5);
}
void main() {
  vec2 p = vec2(gl_FragCoord.x, size.y * dpr - gl_FragCoord.y) / dpr;
  float cell = tile / 3.;
  vec2 q = p - drift, id = floor(q / cell), local = q - (id + .5) * cell, middle = p - local;
  // one light for a whole icon, so it lights up as a thing and not as a stain
  float hot = near(middle), rung = ringed(middle), light = clamp(wave(middle) * .85 + hot + rung * .9, 0., 1.);
  vec2 away = middle - hand.xy;
  local -= away / max(length(away), 1.) * hot * cell * .13;
  local /= 1. + .22 * hot + .16 * rung;
  float drawn = 0.;
  if (max(abs(local.x), abs(local.y)) < cell * .5) drawn = textureLod(icons, ((id + .5) * cell + local) / tile, .5).a;
  vec2 corner = q - floor(q / cell + .5) * cell;
  float dot_ = (1. - smoothstep(-.6, .6, length(corner) * dpr - tile * .0108 * dpr)) * .59;
  float dotLight = clamp(wave(p) * .85 + near(p) + ringed(p), 0., 1.);
  float a = max(drawn * mix(.28, .92, light), dot_ * mix(.28, 1., dotLight));
  vec3 tone = mix(vec3(1.), vec3(.561, .827, 1.), light * .75);
  color = vec4(tone * a, a);
}`

let tilePicture = null
/** The tile's icons as a picture of the given size (the dots left out: the shader draws them) */
function icons(px) {
  tilePicture ??= fetch(TILE).then((r) => { if (!r.ok) throw new Error(`pattern: ${r.status}`); return r.text() })
  return tilePicture.then(async (svg) => {
    const only = svg.replace(/<circle[^>]*r="2\.6"[^>]*\/>/g, '').replace(/width="240" height="240"/, `width="${px}" height="${px}"`)
    const url = URL.createObjectURL(new Blob([only], { type: 'image/svg+xml' }))
    try {
      const img = new Image()
      img.src = url
      await img.decode()
      const c = Object.assign(document.createElement('canvas'), { width: px, height: px })
      c.getContext('2d').drawImage(img, 0, 0, px, px)
      return c
    } finally { URL.revokeObjectURL(url) }
  })
}

/** Brings one .brochure-pattern alive; returns how to end it */
export function alive(el) {
  if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {}
  const canvas = document.createElement('canvas')
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' })
  if (!gl) return () => {}
  const world = el.closest('.brochure-world') ?? el.parentElement
  const cleaning = new AbortController(), { signal } = cleaning
  const program = gl.createProgram()
  for (const [kind, text] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
    const s = gl.createShader(kind)
    gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(program, s)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { console.warn('pattern:', gl.getProgramInfoLog(program)); return () => {} }
  gl.useProgram(program)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  const at = gl.getAttribLocation(program, 'at')
  gl.enableVertexAttribArray(at)
  gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0)
  const u = Object.fromEntries(['size', 'dpr', 'tile', 'time', 'drift', 'hand', 'ring'].map((n) => [n, gl.getUniformLocation(program, n)]))

  // the screen's own sharpness (the owner saw the old picture's softness on his phone)
  let dpr = Math.min(devicePixelRatio || 1, 3)
  const tile = parseFloat(getComputedStyle(el.querySelector('i')).backgroundSize) || 220
  let frame = 0, seen = false, ready = false, ended = false, last = 0, time = 4, late = 0
  const hand = { x: 0, y: 0, tx: 0, ty: 0, on: 0, want: 0 }, ring = { x: 0, y: 0, t: 9 }

  const fit = () => {
    const w = Math.round(el.clientWidth * dpr), h = Math.round(el.clientHeight * dpr)
    if (!w || !h || (canvas.width === w && canvas.height === h)) return
    canvas.width = w; canvas.height = h
    gl.viewport(0, 0, w, h)
    if (ready) paint()
  }
  function paint() {
    gl.uniform2f(u.size, canvas.width / dpr, canvas.height / dpr)
    gl.uniform1f(u.dpr, dpr); gl.uniform1f(u.tile, tile); gl.uniform1f(u.time, time)
    gl.uniform2f(u.drift, (time * DRIFT) % tile, (time * DRIFT) % tile)
    gl.uniform3f(u.hand, hand.x, hand.y, hand.on); gl.uniform3f(u.ring, ring.x, ring.y, ring.t)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
  const tick = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now; time += dt; ring.t += dt
    const near = 1 - Math.exp(-dt * 10), fade = 1 - Math.exp(-dt * (hand.want ? 9 : 3))
    hand.x += (hand.tx - hand.x) * near; hand.y += (hand.ty - hand.y) * near; hand.on += (hand.want - hand.on) * fade
    paint()
    frame = requestAnimationFrame(tick)
    // a device that can't keep up draws it less finely, then has the plain pattern back
    late = late * 0.95 + (dt > 0.03 ? 0.05 : 0)
    if (late > 0.6) {
      late = 0
      if (dpr > 1) { dpr = Math.max(1, dpr / 1.75); fit() } else end()
    }
  }
  const go = () => {
    const should = seen && ready && !ended && !document.hidden
    if (should && !frame) { last = performance.now(); frame = requestAnimationFrame(tick) }
    if (!should && frame) { cancelAnimationFrame(frame); frame = 0 }
  }
  const point = (e) => {
    const box = el.getBoundingClientRect()
    hand.tx = e.clientX - box.left; hand.ty = e.clientY - box.top
    if (hand.on < 0.02) { hand.x = hand.tx; hand.y = hand.ty }
    hand.want = 1
  }
  const leave = () => { hand.want = 0 }
  world.addEventListener('pointermove', point, { passive: true, signal })
  world.addEventListener('pointerdown', (e) => { point(e); Object.assign(ring, { x: hand.tx, y: hand.ty, t: 0 }) }, { passive: true, signal })
  world.addEventListener('pointerleave', leave, { signal })
  world.addEventListener('pointercancel', leave, { signal })
  world.addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') leave() }, { signal })
  document.addEventListener('visibilitychange', go, { signal })
  const looking = new IntersectionObserver(([e]) => { seen = e.isIntersecting; go() })
  const sizing = new ResizeObserver(fit)

  const end = () => {
    if (ended) return
    ended = true
    go()
    cleaning.abort(); looking.disconnect(); sizing.disconnect()
    delete el.dataset.shader
    canvas.remove()
    gl.getExtension('WEBGL_lose_context')?.loseContext()
  }
  canvas.addEventListener('webglcontextlost', end, { signal })

  icons(Math.min(2048, Math.round(tile * dpr * 2))).then((picture) => {
    if (ended) return
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    gl.generateMipmap(gl.TEXTURE_2D)
    ready = true
    el.append(canvas)
    fit(); paint()
    el.dataset.shader = ''
    sizing.observe(el); looking.observe(el)
  }).catch((e) => { console.warn(e); end() })
  return end
}
