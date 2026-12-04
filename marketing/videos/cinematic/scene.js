// QSHIFT cinematic scenes (Three.js). Bundled into scene.bundle.js by build.sh.
// Everything is a pure function of the shot name and its local time, so frames are reproducible.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import logoUrl from './logo-512.png';

const LIME = new THREE.Color(0x9ef43a);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const P = (t, s, d) => clamp((t - s) / d);
const inOut = p => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
const outCubic = p => 1 - Math.pow(1 - p, 3);
const lerp = (a, b, p) => a + (b - a) * p;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Procedural textures (canvas, so they never taint WebGL).
function stoneCanvas(size, seed, base, spread, tiles = 0) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const img = g.createImageData(size, size);
  const r = rng(seed);
  const octave = grid => {
    const val = Array.from({ length: grid * grid }, () => r());
    return (x, y) => {
      const gx = (x / size) * grid, gy = (y / size) * grid, x0 = Math.floor(gx) % grid, y0 = Math.floor(gy) % grid;
      const fx = gx - Math.floor(gx), fy = gy - Math.floor(gy), x1 = (x0 + 1) % grid, y1 = (y0 + 1) % grid;
      const a = val[y0 * grid + x0], b = val[y0 * grid + x1], cc = val[y1 * grid + x0], d = val[y1 * grid + x1];
      const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
      return lerp(lerp(a, b, sx), lerp(cc, d, sx), sy);
    };
  };
  const o1 = octave(6), o2 = octave(18), o3 = octave(54);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const n = 0.55 * o1(x, y) + 0.3 * o2(x, y) + 0.15 * o3(x, y);
    let v = base + spread * (n - 0.5) * 1.6 + spread * 0.08 * (r() - 0.5);
    if (tiles) {
      const tx = (x % (size / tiles)), ty = (y % (size / tiles));
      if (tx < 3 || ty < 3) v *= 0.45;
    }
    const i = (y * size + x) * 4;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = clamp(v, 0, 1) * 255;
    img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return c;
}
function dotSprite() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.35, 'rgba(255,255,255,.55)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  return t;
}
const glow = k => new THREE.MeshBasicMaterial({ color: LIME.clone().multiplyScalar(k), toneMapped: false, fog: true });

export async function init(canvas, W, H) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(W, H, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x070a0a, 0.016);
  const camera = new THREE.PerspectiveCamera(38, W / H, 0.1, 1200);

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(W, H), 0.55, 0.32, 0.9);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  // Sky: dark dome with a cold-lime glow low on the +z horizon (where the exit leads).
  const glowDir = V(0.15, 0, 1).normalize();
  const sky = new THREE.Mesh(new THREE.SphereGeometry(600, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { gdir: { value: glowDir }, amt: { value: 1 } },
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `uniform vec3 gdir; uniform float amt; varying vec3 vP;
      void main(){ vec3 d = normalize(vP); float h = d.y;
        vec3 zen = vec3(.002,.003,.004); vec3 hor = vec3(.016,.021,.02);
        vec3 c = mix(hor, zen, smoothstep(-.02,.45,h));
        float a = max(0., dot(normalize(vec3(d.x,0.,d.z)), gdir));
        float band = exp(-abs(h-.01)*14.);
        c += vec3(.45,.75,.2) * pow(a,14.) * band * .30 * amt;
        c += vec3(1.,.62,.28) * pow(a,40.) * exp(-abs(h)*50.) * .32 * amt;
        gl_FragColor = vec4(c,1.); }`,
  }));
  scene.add(sky);

  // Stars.
  {
    const r = rng(5), n = 1400, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const th = r() * Math.PI * 2, ph = Math.acos(lerp(1, 0.12, r()));
      pos.set([Math.sin(ph) * Math.cos(th) * 560, Math.cos(ph) * 560, Math.sin(ph) * Math.sin(th) * 560], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    scene.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0xcfd8d2, size: 1.3, sizeAttenuation: false, transparent: true, opacity: 0.55, fog: false })));
  }

  // Ground: soft dunes, flat plaza in the middle.
  {
    const g = new THREE.PlaneGeometry(900, 900, 220, 220);
    g.rotateX(-Math.PI / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), d = Math.hypot(x, z);
      // Flat corridor behind the vault so the exit path stays on the ground all the way out.
      const k = clamp((d - 22) / 30) * (z > 0 ? clamp((Math.abs(x) - 2) / 10) : 1);
      p.setY(i, k * (1.1 * Math.sin(x * 0.045) * Math.cos(z * 0.037) + 0.5 * Math.sin(x * 0.11 + z * 0.07) + 0.25 * Math.sin(z * 0.19)));
    }
    g.computeVertexNormals();
    const tex = new THREE.CanvasTexture(stoneCanvas(512, 3, 0.5, 0.5));
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(60, 60);
    scene.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x1a1d1b, roughness: 0.96, map: tex, bumpMap: tex, bumpScale: 0.6 })));
  }
  // Plaza tiles.
  {
    const tex = new THREE.CanvasTexture(stoneCanvas(1024, 9, 0.62, 0.35, 12));
    tex.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(26, 26), new THREE.MeshStandardMaterial({ color: 0x1c1f1c, roughness: 0.92, metalness: 0, map: tex, bumpMap: tex, bumpScale: 0.8 }));
    m.rotation.x = -Math.PI / 2;
    m.position.y = 0.02;
    scene.add(m);
  }

  // The vault: a monolith, door facing +z.
  const vault = new THREE.Group();
  scene.add(vault);
  {
    const tex = new THREE.CanvasTexture(stoneCanvas(512, 17, 0.55, 0.55));
    tex.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new RoundedBoxGeometry(3.2, 10, 3.2, 4, 0.07), new THREE.MeshStandardMaterial({ color: 0x4d524d, roughness: 0.78, metalness: 0.12, map: tex, bumpMap: tex, bumpScale: 1.6 }));
    m.position.y = 5;
    vault.add(m);
  }
  const seamMat = glow(0);
  const seam = new THREE.Mesh(new THREE.BoxGeometry(0.07, 5.2, 0.04), seamMat);
  seam.position.set(0, 3.1, 1.61);
  vault.add(seam);
  const img = new Image();
  img.src = logoUrl;
  await img.decode();
  const logoTex = new THREE.Texture(img);
  logoTex.colorSpace = THREE.SRGBColorSpace;
  logoTex.needsUpdate = true;
  const logoMat = new THREE.MeshBasicMaterial({ map: logoTex, transparent: true, toneMapped: false, depthWrite: false, fog: true });
  const logo = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 2.0 / 1.145), logoMat);
  logo.position.set(0, 7.5, 1.615);
  vault.add(logo);
  const topMat = glow(0);
  for (const [w, d, x, z] of [[3.2, 0.06, 0, 1.6], [3.2, 0.06, 0, -1.6], [0.06, 3.2, 1.6, 0], [0.06, 3.2, -1.6, 0]]) {
    const e = new THREE.Mesh(new THREE.BoxGeometry(w, 0.05, d), topMat);
    e.position.set(x, 10.01, z);
    vault.add(e);
  }
  const vLight = new THREE.PointLight(0x9ef43a, 0, 0, 2);
  vLight.position.set(0, 4, 3.2);
  scene.add(vLight);

  const hemi = new THREE.HemisphereLight(0x33443e, 0x060606, 1.3);
  scene.add(hemi);
  // Pool of light on the plaza for the top-down shot (sits inside the vault, so it only reaches the ground).
  const aLight = new THREE.PointLight(0xc6ec84, 0, 0, 2);
  aLight.position.set(0, 2.2, 0);
  scene.add(aLight);
  const rim = new THREE.DirectionalLight(0xd8e6b8, 1.8);
  rim.position.copy(glowDir.clone().multiplyScalar(80).add(V(0, 25, 0)));
  scene.add(rim);
  const fill = new THREE.DirectionalLight(0x6f8a9a, 0.25);
  fill.position.set(-40, 20, -30);
  scene.add(fill);

  // Two key beams converging on the door.
  const beamGeo = new THREE.CylinderGeometry(0.03, 0.03, 1, 10);
  const beams = [V(-38, 4.4, 7), V(38, 4.4, 7)].map(a => {
    const mesh = new THREE.Mesh(beamGeo, glow(2));
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 12), glow(5));
    scene.add(mesh, head);
    return { a, mesh, head };
  });
  const beamEnd = V(0, 3.6, 1.65);

  // Exit path to the horizon, ring around the vault.
  const path = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 1), glow(1.6));
  path.rotation.x = -Math.PI / 2;
  scene.add(path);
  const pulses = Array.from({ length: 7 }, () => { const s = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 8), glow(4)); scene.add(s); return s; });
  const ringMat = glow(1.2);
  const ring = new THREE.Mesh(new THREE.RingGeometry(6.2, 6.27, 200), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.04;
  scene.add(ring);

  // Dust.
  const sprite = dotSprite();
  const DN = 1800, dR = rng(77), dust0 = Array.from({ length: DN }, () => [lerp(-45, 45, dR()), dR() * 18, lerp(-45, 45, dR()), dR() * 6.28, 0.4 + dR()]);
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(DN * 3), 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: 0xdfffb8, size: 0.075, map: sprite, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending }));
  scene.add(dust);

  // Quantum field: three layers of points with a two-source interference wave.
  const Q = V(-300, 0, -300);
  const QN = 72, layers = 3, qCount = QN * QN * layers;
  const qGeo = new THREE.BufferGeometry();
  qGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(qCount * 3), 3));
  qGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(qCount * 3), 3));
  const qField = new THREE.Points(qGeo, new THREE.PointsMaterial({ size: 0.13, map: sprite, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  scene.add(qField);

  // The single, fragile key.
  const K = V(260, 2.6, 260);
  const crystal = new THREE.Group();
  const cGeo = new THREE.OctahedronGeometry(0.7, 0);
  const cFaces = new THREE.Mesh(cGeo, new THREE.MeshBasicMaterial({ color: LIME, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
  const cEdges = new THREE.LineSegments(new THREE.EdgesGeometry(cGeo), new THREE.LineBasicMaterial({ color: LIME.clone().multiplyScalar(2), toneMapped: false }));
  const cCore = new THREE.Mesh(new THREE.SphereGeometry(0.16, 20, 14), glow(3));
  crystal.add(cFaces, cEdges, cCore);
  crystal.scale.set(1, 1.6, 1);
  crystal.position.copy(K);
  const shell = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 0), new THREE.MeshBasicMaterial({ color: LIME, wireframe: true, transparent: true, opacity: 0.25, toneMapped: false }));
  shell.scale.set(1, 1.6, 1);
  shell.position.copy(K);
  const kLight = new THREE.PointLight(0x9ef43a, 0, 0, 2);
  kLight.position.copy(K).add(V(0, 0.5, 0));
  const kKey = new THREE.DirectionalLight(0xe8f4d0, 0);
  kKey.position.copy(K).add(V(-6, 8, 4));
  kKey.target.position.copy(K);
  scene.add(crystal, shell, kLight, kKey, kKey.target);

  function setDust(t, center) {
    const a = dustGeo.attributes.position;
    for (let i = 0; i < DN; i++) {
      const [x, y, z, ph, sp] = dust0[i];
      a.setXYZ(i, center.x + x + Math.sin(t * 0.25 + ph) * 0.8, (y + t * 0.18 * sp) % 18, center.z + z + Math.cos(t * 0.21 + ph) * 0.8);
    }
    a.needsUpdate = true;
  }
  function setQuantum(t) {
    const a = qGeo.attributes.position, c = qGeo.attributes.color;
    const s1 = V(Q.x - 9, 0, Q.z - 4), s2 = V(Q.x + 9, 0, Q.z - 4);
    let i = 0;
    for (let l = 0; l < layers; l++) for (let ix = 0; ix < QN; ix++) for (let iz = 0; iz < QN; iz++) {
      const x = Q.x + (ix - QN / 2) * 0.62, z = Q.z + (iz - QN / 2) * 0.62;
      const r1 = Math.hypot(x - s1.x, z - s1.z), r2 = Math.hypot(x - s2.x, z - s2.z);
      const w = Math.sin(r1 * 0.95 - t * 2.4) + Math.sin(r2 * 0.95 - t * 2.4);
      const amp = w / 2;
      a.setXYZ(i, x, 1.2 + l * 1.5 + amp * (0.75 - l * 0.18), z);
      const b = (0.12 + 0.88 * Math.pow(Math.abs(amp), 2)) * (l === 0 ? 1.6 : 0.8);
      c.setXYZ(i, 0.62 * b, 0.96 * b, 0.23 * b + 0.04);
      i++;
    }
    a.needsUpdate = true;
    c.needsUpdate = true;
  }
  function setBeams(p, fade) {
    for (const b of beams) {
      const head = b.a.clone().lerp(beamEnd, p);
      const dir = head.clone().sub(b.a);
      const len = Math.max(dir.length(), 0.001);
      b.mesh.position.copy(b.a).add(head).multiplyScalar(0.5);
      b.mesh.scale.set(1, len, 1);
      b.mesh.quaternion.setFromUnitVectors(V(0, 1, 0), dir.normalize());
      b.head.position.copy(head);
      const vis = p > 0 && fade > 0;
      b.mesh.visible = b.head.visible = vis;
      b.mesh.material.color.copy(LIME).multiplyScalar(2 * fade);
      b.head.material.color.copy(LIME).multiplyScalar(5 * fade);
    }
  }
  function setLit(k) {
    seamMat.color.copy(LIME).multiplyScalar(0.02 + 2.6 * k);
    const L = 0.06 + 1.5 * k;
    logoMat.color.setRGB(L, L, L);
    vLight.intensity = 22 * k;
    topMat.color.copy(LIME).multiplyScalar(1.4 * k);
  }
  function setPath(len, pulsesOn, t) {
    path.visible = len > 0.01;
    path.scale.set(1, len, 1);
    path.position.set(0, 0.035, 1.7 + len / 2);
    pulses.forEach((s, i) => {
      s.visible = pulsesOn && len > 2;
      s.position.set(0, 0.2, 1.7 + ((t * 26 + i * 37) % Math.max(len, 1)));
    });
  }
  function look(pos, target, up = V(0, 1, 0)) {
    camera.position.copy(pos);
    camera.up.copy(up);
    camera.lookAt(target);
  }
  // Slow handheld drift.
  const drift = (t, a = 1) => V(Math.sin(t * 0.7) * 0.05 * a, Math.sin(t * 0.9 + 1) * 0.04 * a, 0);

  const SHOTS = {
    // Wide, the vault far away, silhouetted against the glow.
    dusk(t, d) {
      const p = inOut(P(t, 0, d));
      setLit(0.12); setBeams(0, 0); setPath(0, false, t); ringMat.color.setScalar(0);
      qField.visible = false; crystal.visible = shell.visible = false; kLight.intensity = 0; kKey.intensity = 0;
      setDust(t, V(0, 0, 0));
      look(V(lerp(-17, -13, p), lerp(2.4, 2.9, p), lerp(-46, -37, p)).add(drift(t)), V(0, 5.2, 0));
      camera.fov = 32; bloom.strength = 0.5;
    },
    // Low angle on the cold wall.
    wall(t, d) {
      const p = inOut(P(t, 0, d));
      setLit(0); setBeams(0, 0); setPath(0, false, t); ringMat.color.setScalar(0);
      qField.visible = false; crystal.visible = shell.visible = false; kLight.intensity = 0; kKey.intensity = 0;
      setDust(t + 40, V(0, 0, 0));
      look(V(lerp(4.6, 3.6, p), lerp(0.5, 0.75, p), lerp(7.4, 6.2, p)).add(drift(t, 0.6)), V(-0.4, 8.5, 0));
      camera.fov = 44; bloom.strength = 0.4;
    },
    // Moving over the interference field.
    quantum(t, d) {
      const p = inOut(P(t, 0, d));
      setLit(0); setBeams(0, 0); setPath(0, false, t); ringMat.color.setScalar(0);
      qField.visible = true; crystal.visible = shell.visible = false; kLight.intensity = 0; kKey.intensity = 0;
      setQuantum(t + 3);
      setDust(t, V(Q.x, -30, Q.z));
      look(V(Q.x + lerp(-3, 2, p), lerp(5.2, 4.2, p), Q.z + lerp(17, 11, p)).add(drift(t)), V(Q.x + lerp(-1, 1, p), 1.5, Q.z - 6));
      camera.fov = 40; bloom.strength = 0.75;
    },
    // One fragile key, flickering alone.
    key(t, d) {
      const p = inOut(P(t, 0, d));
      setLit(0); setBeams(0, 0); setPath(0, false, t); ringMat.color.setScalar(0);
      qField.visible = false; crystal.visible = shell.visible = true;
      const r = rng(Math.floor(t * 24) + 11);
      const fl = (0.75 + 0.25 * r()) * (1 - 0.65 * P(t, d * 0.55, d * 0.45) * (r() > 0.4 ? 1 : 0.2));
      cEdges.material.color.copy(LIME).multiplyScalar(0.4 + 1.8 * fl);
      cCore.material.color.copy(LIME).multiplyScalar(0.5 + 3.2 * fl);
      cFaces.material.opacity = 0.05 + 0.14 * fl;
      kLight.intensity = 6 * fl;
      kKey.intensity = 1.6;
      crystal.rotation.y = shell.rotation.y = t * 0.6;
      crystal.position.y = shell.position.y = K.y + Math.sin(t * 1.4) * 0.08;
      setDust(t, K);
      const ang = lerp(0.2, 0.75, p);
      look(V(K.x + Math.sin(ang) * 7.5, K.y + 0.9, K.z + Math.cos(ang) * 7.5), K.clone().add(V(0, 0.4, 0)));
      camera.fov = 34; bloom.strength = 0.7;
    },
    // Hero: two beams meet, the vault ignites.
    ignite(t, d) {
      const p = inOut(P(t, 0, d));
      const bp = outCubic(P(t, 0.25, 1.05));
      const lit = inOut(P(t, 1.25, 0.6));
      setBeams(bp, 1 - P(t, 1.5, 0.5)); setLit(lit); setPath(0, false, t);
      ringMat.color.copy(LIME).multiplyScalar(1.2 * P(t, 1.6, 0.8));
      qField.visible = false; crystal.visible = shell.visible = false; kLight.intensity = 0; kKey.intensity = 0;
      setDust(t + 80, V(0, 0, 0));
      look(V(lerp(-10, -5.5, p), lerp(2.6, 3.7, p), lerp(19, 14.5, p)).add(drift(t)), V(0, lerp(4.6, 5.4, p), 0));
      camera.fov = 38;
      const flash = Math.exp(-Math.pow((t - 1.35) / 0.18, 2));
      bloom.strength = 0.6 + 0.9 * flash;
    },
    // The exit: a path of light runs to the horizon.
    exit(t, d) {
      const p = inOut(P(t, 0, d));
      setLit(1); setBeams(0, 0);
      setPath(2 + 330 * Math.pow(outCubic(P(t, 0.1, 1.5)), 1.4), true, t);
      ringMat.color.copy(LIME).multiplyScalar(0.9);
      qField.visible = false; crystal.visible = shell.visible = false; kLight.intensity = 0; kKey.intensity = 0;
      setDust(t + 120, V(0, 0, 0));
      look(V(lerp(2.6, 1.6, p), lerp(4.2, 3.4, p), lerp(-1.5, 6, p)).add(drift(t, 0.7)), V(0, 0.6, lerp(40, 70, p)));
      camera.fov = 40; bloom.strength = 0.6;
    },
    // Top-down: the vault, its ring and the exit line.
    aerial(t, d) {
      const p = inOut(P(t, 0, d));
      setLit(1); setBeams(0, 0); setPath(330, true, t);
      ringMat.color.copy(LIME).multiplyScalar(1.3);
      qField.visible = false; crystal.visible = shell.visible = false; kLight.intensity = 0; kKey.intensity = 0;
      setDust(t + 160, V(0, 0, 0));
      const a = lerp(-0.35, 0.05, p);
      vLight.intensity = 70; aLight.intensity = 110; hemi.intensity = 3.2; scene.fog.density = 0.007;
      look(V(0.01, lerp(46, 36, p), 0.01), V(0, 0, 0), V(Math.sin(a), 0, -Math.cos(a)));
      camera.fov = 36; bloom.strength = 0.6;
    },
  };

  return {
    draw(name, t, d) {
      aLight.intensity = 0; hemi.intensity = 1.3; scene.fog.density = 0.016;
      SHOTS[name](t, d);
      camera.updateProjectionMatrix();
      composer.render();
    },
  };
}

window.Scene3D = { init };
