import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

const BG_COLOR = 0x050914;
const CORRIDOR_HALF_WIDTH = 3.85;
const RACK_HEIGHT = 4.25;
const RACK_WIDTH = 1.65;
const RACK_DEPTH = 1.35;
const BAY_COUNT = 14;
const BAY_SPACING = 3.2;
const CORRIDOR_LENGTH = BAY_COUNT * BAY_SPACING;
const CAMERA_BASE_Y = 2.05;
const CAMERA_SPEED = 1.35; // calm forward glide (units/sec)
const LEDS_PER_RACK = 18;

// Pre-allocated math helpers for zero-GC render loop
const _color = new THREE.Color();
const _baseColor = new THREE.Color();
const _dummy = new THREE.Object3D();

interface LedMeta {
  bayIndex: number;
  side: -1 | 1;
  localX: number;
  localY: number;
  localZ: number;
  phase: number;
  speed: number;
  mode: number; // 0: pulse, 1: blink, 2: flicker, 3: steady
  baseHex: number;
}

interface RackBay {
  z: number;
  group: THREE.Group;
}

function detectSoftwareGl(): boolean {
  try {
    const probeCanvas = document.createElement("canvas");
    const gl = probeCanvas.getContext("webgl2");
    if (!gl) return true;
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? "");
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function createFloorTextures(maxAnisotropy: number) {
  const size = 512;
  const colorCanvas = document.createElement("canvas");
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext("2d")!;

  // Deep navy raised-floor tile fill
  ctx.fillStyle = "#060c1a";
  ctx.fillRect(0, 0, size, size);

  // Subtle tile inner gradient sheen
  const tileSize = size / 4;
  for (let gx = 0; gx < 4; gx++) {
    for (let gy = 0; gy < 4; gy++) {
      const grad = ctx.createLinearGradient(
        gx * tileSize,
        gy * tileSize,
        (gx + 1) * tileSize,
        (gy + 1) * tileSize
      );
      grad.addColorStop(0, "rgba(18, 36, 68, 0.35)");
      grad.addColorStop(1, "rgba(5, 11, 24, 0.35)");
      ctx.fillStyle = grad;
      ctx.fillRect(gx * tileSize + 2, gy * tileSize + 2, tileSize - 4, tileSize - 4);
    }
  }

  // Fine sub-grid lines
  ctx.strokeStyle = "rgba(34, 211, 238, 0.16)";
  ctx.lineWidth = 1.5;
  for (let i = 0; i <= 4; i++) {
    const p = i * tileSize;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }

  // Major glowing cyan tile cross lines
  ctx.strokeStyle = "rgba(56, 189, 248, 0.42)";
  ctx.lineWidth = 3;
  ctx.strokeRect(1.5, 1.5, size - 3, size - 3);

  // Tiny amber corner node markers
  ctx.fillStyle = "rgba(245, 158, 11, 0.55)";
  const corners = [
    [0, 0],
    [size, 0],
    [0, size],
    [size, size],
    [size / 2, size / 2],
  ];
  for (const [cx, cy] of corners) {
    ctx.fillRect(cx - 4, cy - 4, 8, 8);
  }

  // Roughness map for realistic subtle floor reflections
  const roughCanvas = document.createElement("canvas");
  roughCanvas.width = 256;
  roughCanvas.height = 256;
  const rctx = roughCanvas.getContext("2d")!;
  rctx.fillStyle = "#525252"; // semi-glossy dark server deck tiles
  rctx.fillRect(0, 0, 256, 256);
  rctx.strokeStyle = "#b8b8b8"; // rougher seams
  rctx.lineWidth = 4;
  for (let i = 0; i <= 4; i++) {
    const p = (i * 256) / 4;
    rctx.beginPath();
    rctx.moveTo(p, 0);
    rctx.lineTo(p, 256);
    rctx.stroke();
    rctx.beginPath();
    rctx.moveTo(0, p);
    rctx.lineTo(256, p);
    rctx.stroke();
  }

  const colorMap = new THREE.CanvasTexture(colorCanvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.wrapS = THREE.RepeatWrapping;
  colorMap.wrapT = THREE.RepeatWrapping;
  colorMap.repeat.set(8, 22);
  colorMap.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(8, 22);
  roughnessMap.anisotropy = maxAnisotropy;

  return { colorMap, roughnessMap };
}

function createRackFaceTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const width = 256;
  const height = 512;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#081021";
  ctx.fillRect(0, 0, width, height);

  const units = 12;
  const unitH = height / units;

  for (let u = 0; u < units; u++) {
    const y = u * unitH;
    // Unit chassis plate
    ctx.fillStyle = u % 3 === 0 ? "#0d1a33" : "#0a1428";
    ctx.fillRect(6, y + 3, width - 12, unitH - 6);

    // Subtle hairline top highlight
    ctx.fillStyle = "rgba(125, 211, 252, 0.14)";
    ctx.fillRect(6, y + 3, width - 12, 1.5);

    // Left mounting ear tab
    ctx.fillStyle = "#162647";
    ctx.fillRect(10, y + 8, 12, unitH - 16);
    ctx.fillRect(width - 22, y + 8, 12, unitH - 16);

    // Ventilation louver slats or drive bays
    if (u % 4 === 1) {
      for (let b = 0; b < 4; b++) {
        const bx = 30 + b * 48;
        ctx.fillStyle = "#050b16";
        ctx.fillRect(bx, y + 9, 42, unitH - 18);
        ctx.strokeStyle = "rgba(56, 189, 248, 0.22)";
        ctx.lineWidth = 1;
        ctx.strokeRect(bx, y + 9, 42, unitH - 18);
        // Tiny amber latch accent
        ctx.fillStyle = "rgba(245, 158, 11, 0.5)";
        ctx.fillRect(bx + 4, y + 12, 3, unitH - 24);
      }
    } else {
      ctx.fillStyle = "#040811";
      for (let r = 0; r < 3; r++) {
        ctx.fillRect(32, y + 10 + r * 8, width - 64, 4);
      }
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

export interface ServerRoomController {
  dispose: () => void;
}

export function mountServerRoomScene(
  container: HTMLElement,
  options: {
    reducedMotion: boolean;
    onContextLost?: () => void;
    onContextRestored?: () => void;
  }
): ServerRoomController {
  const isSoftwareGl = detectSoftwareGl();
  let reducedMotion = options.reducedMotion;

  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    powerPreference: "high-performance",
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setClearColor(BG_COLOR, 1);

  const width = Math.max(container.clientWidth, 1);
  const height = Math.max(container.clientHeight, 1);
  renderer.setSize(width, height);
  renderer.domElement.style.display = "block";
  renderer.domElement.style.width = "100%";
  renderer.domElement.style.height = "100%";
  container.appendChild(renderer.domElement);

  const onLost = (e: Event) => {
    e.preventDefault();
    options.onContextLost?.();
  };
  const onRestored = () => {
    options.onContextRestored?.();
  };
  renderer.domElement.addEventListener("webglcontextlost", onLost);
  renderer.domElement.addEventListener("webglcontextrestored", onRestored);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(BG_COLOR);
  scene.fog = new THREE.FogExp2(BG_COLOR, 0.044);

  // Studio PBR environment reflections so brushed dark steel racks shimmer naturally
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envTarget.texture;
  pmremGenerator.dispose();

  const camera = new THREE.PerspectiveCamera(58, width / height, 0.1, 72);
  camera.position.set(0, CAMERA_BASE_Y, 0);
  camera.lookAt(0, CAMERA_BASE_Y - 0.12, -20);

  // Lighting rig: cool cyan sky/floor fill + warm amber key + traveling corridor accents
  const hemiLight = new THREE.HemisphereLight(0x38bdf8, 0x071022, 0.72);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xffcb7d, 0.95);
  keyLight.position.set(6, 12, 8);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0x22d3ee, 0.65);
  rimLight.position.set(-6, 5, -18);
  scene.add(rimLight);

  const cyanPool = new THREE.PointLight(0x22d3ee, 14, 24, 1.7);
  cyanPool.position.set(0, 3.3, -12);
  scene.add(cyanPool);

  const amberPool = new THREE.PointLight(0xf59e0b, 7.5, 18, 1.8);
  amberPool.position.set(0, 3.6, -24);
  scene.add(amberPool);

  // Track disposables cleanly
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const { colorMap: floorColorMap, roughnessMap: floorRoughMap } =
    createFloorTextures(maxAniso);
  const rackFaceMap = createRackFaceTexture(maxAniso);
  textures.push(floorColorMap, floorRoughMap, rackFaceMap);

  // Endless dark navy neon grid floor (centered and follows camera Z with texture scroll)
  const floorGeo = new THREE.PlaneGeometry(34, 92);
  floorGeo.rotateX(-Math.PI / 2);
  const floorMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: floorColorMap,
    roughnessMap: floorRoughMap,
    roughness: 0.55,
    metalness: 0.45,
    envMapIntensity: 0.85,
  });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.position.set(0, 0, -28);
  scene.add(floor);
  geometries.push(floorGeo);
  materials.push(floorMat);

  // Shared materials for composite server racks (varied roughness >= 0.25 & metalness)
  const chassisMat = new THREE.MeshStandardMaterial({
    color: 0x0b1426,
    roughness: 0.46,
    metalness: 0.78,
  });
  const pillarMat = new THREE.MeshStandardMaterial({
    color: 0x162642,
    roughness: 0.22,
    metalness: 0.92,
  });
  const plinthMat = new THREE.MeshStandardMaterial({
    color: 0x070d1a,
    roughness: 0.78,
    metalness: 0.35,
  });
  const faceMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: rackFaceMap,
    roughness: 0.58,
    metalness: 0.52,
  });
  const cyanStripMat = new THREE.MeshStandardMaterial({
    color: 0x22d3ee,
    emissive: 0x06b6d4,
    emissiveIntensity: 1.55,
    roughness: 0.25,
    metalness: 0.1,
  });
  const amberStripMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xd97706,
    emissiveIntensity: 1.35,
    roughness: 0.28,
    metalness: 0.1,
  });
  const gantryMat = new THREE.MeshStandardMaterial({
    color: 0x0d172c,
    roughness: 0.38,
    metalness: 0.84,
  });
  const floorRailMat = new THREE.MeshBasicMaterial({
    color: 0x22d3ee,
    transparent: true,
    opacity: 0.65,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const floorAmberRailMat = new THREE.MeshBasicMaterial({
    color: 0xf59e0b,
    transparent: true,
    opacity: 0.48,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  materials.push(
    chassisMat,
    pillarMat,
    plinthMat,
    faceMat,
    cyanStripMat,
    amberStripMat,
    gantryMat,
    floorRailMat,
    floorAmberRailMat
  );

  // Shared rack geometries
  const plinthGeo = new THREE.BoxGeometry(RACK_DEPTH + 0.12, 0.14, RACK_WIDTH + 0.1);
  const chassisGeo = new THREE.BoxGeometry(RACK_DEPTH, RACK_HEIGHT - 0.3, RACK_WIDTH);
  const capGeo = new THREE.BoxGeometry(RACK_DEPTH + 0.1, 0.16, RACK_WIDTH + 0.08);
  const pillarGeo = new THREE.BoxGeometry(0.11, RACK_HEIGHT - 0.2, 0.11);
  const faceGeo = new THREE.PlaneGeometry(RACK_WIDTH - 0.18, RACK_HEIGHT - 0.44);
  const stripGeo = new THREE.BoxGeometry(0.035, RACK_HEIGHT - 0.42, 0.035);
  const gantryBeamGeo = new THREE.BoxGeometry(CORRIDOR_HALF_WIDTH * 2 + 0.8, 0.22, 0.28);
  const gantryGlowGeo = new THREE.BoxGeometry(CORRIDOR_HALF_WIDTH * 1.45, 0.05, 0.08);
  const riserGeo = new THREE.BoxGeometry(0.18, 0.65, 0.18);
  const railGeo = new THREE.PlaneGeometry(0.06, CORRIDOR_LENGTH + 20);
  railGeo.rotateX(-Math.PI / 2);

  geometries.push(
    plinthGeo,
    chassisGeo,
    capGeo,
    pillarGeo,
    faceGeo,
    stripGeo,
    gantryBeamGeo,
    gantryGlowGeo,
    riserGeo,
    railGeo
  );

  // Floor walkway luminous cyan rails + subtle inner amber guide strips
  for (const side of [-1, 1] as const) {
    const cyanRail = new THREE.Mesh(railGeo, floorRailMat);
    cyanRail.position.set(side * (CORRIDOR_HALF_WIDTH - 0.92), 0.014, -22);
    scene.add(cyanRail);

    const amberRail = new THREE.Mesh(railGeo, floorAmberRailMat);
    amberRail.position.set(side * (CORRIDOR_HALF_WIDTH - 1.16), 0.016, -22);
    scene.add(amberRail);
  }

  // Build composite server rack bays along both sides + overhead cable gantries
  const bays: RackBay[] = [];
  const ledMetas: LedMeta[] = [];
  const rng = seededRandom(4207);

  function addRackSide(bayGroup: THREE.Group, bayIndex: number, side: -1 | 1) {
    const rack = new THREE.Group();
    const xPos = side * CORRIDOR_HALF_WIDTH;
    rack.position.set(xPos, 0, 0);

    // 1. Grounded base plinth (y = 0..0.14)
    const plinth = new THREE.Mesh(plinthGeo, plinthMat);
    plinth.position.y = 0.07;
    rack.add(plinth);

    // 2. Main steel chassis body
    const chassis = new THREE.Mesh(chassisGeo, chassisMat);
    chassis.position.y = 0.14 + (RACK_HEIGHT - 0.3) / 2;
    rack.add(chassis);

    // 3. Top overhanging cap & cable tray
    const cap = new THREE.Mesh(capGeo, pillarMat);
    cap.position.y = RACK_HEIGHT - 0.08;
    rack.add(cap);

    // 4. Anodized front vertical pillars facing the corridor
    const frontX = -side * (RACK_DEPTH / 2 + 0.02);
    for (const pz of [-RACK_WIDTH / 2 + 0.05, RACK_WIDTH / 2 - 0.05]) {
      const pillar = new THREE.Mesh(pillarGeo, pillarMat);
      pillar.position.set(frontX, 0.14 + (RACK_HEIGHT - 0.2) / 2, pz);
      rack.add(pillar);
    }

    // 5. Recessed front blade faceplate facing inward toward corridor center
    const face = new THREE.Mesh(faceGeo, faceMat);
    face.position.set(-side * (RACK_DEPTH / 2 + 0.008), 0.14 + (RACK_HEIGHT - 0.3) / 2, 0);
    face.rotation.y = side === -1 ? Math.PI / 2 : -Math.PI / 2;
    rack.add(face);

    // 6. Vertical edge accent strip (alternating cyan/amber rhythm)
    const useAmber = (bayIndex + (side === 1 ? 1 : 0)) % 4 === 0;
    const strip = new THREE.Mesh(stripGeo, useAmber ? amberStripMat : cyanStripMat);
    strip.position.set(
      -side * (RACK_DEPTH / 2 + 0.06),
      0.14 + (RACK_HEIGHT - 0.3) / 2,
      RACK_WIDTH / 2 - 0.12
    );
    rack.add(strip);

    // 7. Overhead conduit riser linking rack top to gantry
    const riser = new THREE.Mesh(riserGeo, gantryMat);
    riser.position.set(-side * 0.15, RACK_HEIGHT + 0.28, 0);
    rack.add(riser);

    bayGroup.add(rack);

    // Record LED positions on this rack faceplate
    const ledX = xPos - side * (RACK_DEPTH / 2 + 0.032);
    const palette = [0x22d3ee, 0x38bdf8, 0x22d3ee, 0xf59e0b, 0x34d399, 0x7dd3fc];
    for (let i = 0; i < LEDS_PER_RACK; i++) {
      const col = i % 3;
      const row = Math.floor(i / 3);
      const localZ = (col - 1) * 0.44 + (rng() - 0.5) * 0.08;
      const localY = 0.65 + row * 0.56 + (rng() - 0.5) * 0.1;
      ledMetas.push({
        bayIndex,
        side,
        localX: ledX,
        localY,
        localZ,
        phase: rng() * Math.PI * 2,
        speed: 1.4 + rng() * 5.2,
        mode: Math.floor(rng() * 4),
        baseHex: palette[Math.floor(rng() * palette.length)],
      });
    }
  }

  for (let i = 0; i < BAY_COUNT; i++) {
    const bayGroup = new THREE.Group();
    const z = 4 - i * BAY_SPACING;
    bayGroup.position.z = z;

    addRackSide(bayGroup, i, -1);
    addRackSide(bayGroup, i, 1);

    // Overhead gantry arch bridging the aisle
    const beam = new THREE.Mesh(gantryBeamGeo, gantryMat);
    beam.position.set(0, RACK_HEIGHT + 0.62, 0);
    bayGroup.add(beam);

    const glow = new THREE.Mesh(
      gantryGlowGeo,
      i % 3 === 0 ? amberStripMat : cyanStripMat
    );
    glow.position.set(0, RACK_HEIGHT + 0.49, 0);
    bayGroup.add(glow);

    scene.add(bayGroup);
    bays.push({ z, group: bayGroup });
  }

  // Instanced blinking LEDs across all racks (single draw call!)
  const ledGeo = new THREE.BoxGeometry(0.032, 0.045, 0.095);
  const ledMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    toneMapped: false,
  });
  const ledInstanced = new THREE.InstancedMesh(ledGeo, ledMat, ledMetas.length);
  ledInstanced.frustumCulled = false;

  for (let i = 0; i < ledMetas.length; i++) {
    const meta = ledMetas[i];
    _dummy.position.set(meta.localX, meta.localY, bays[meta.bayIndex].z + meta.localZ);
    _dummy.scale.set(1, 1, 1);
    _dummy.rotation.set(0, 0, 0);
    _dummy.updateMatrix();
    ledInstanced.setMatrixAt(i, _dummy.matrix);
    _baseColor.setHex(meta.baseHex);
    ledInstanced.setColorAt(i, _baseColor);
  }
  ledInstanced.instanceMatrix.needsUpdate = true;
  if (ledInstanced.instanceColor) {
    ledInstanced.instanceColor.needsUpdate = true;
  }
  scene.add(ledInstanced);
  geometries.push(ledGeo);
  materials.push(ledMat);

  // Subtle floating ambient particles along the corridor
  const particleCount = isSoftwareGl ? 90 : 180;
  const pPos = new Float32Array(particleCount * 3);
  const pCol = new Float32Array(particleCount * 3);
  for (let i = 0; i < particleCount; i++) {
    pPos[i * 3] = (rng() - 0.5) * (CORRIDOR_HALF_WIDTH * 1.65);
    pPos[i * 3 + 1] = 0.4 + rng() * (RACK_HEIGHT + 0.1);
    pPos[i * 3 + 2] = 4 - rng() * CORRIDOR_LENGTH;
    const isAmber = rng() > 0.72;
    _baseColor.setHex(isAmber ? 0xf59e0b : 0x22d3ee);
    pCol[i * 3] = _baseColor.r;
    pCol[i * 3 + 1] = _baseColor.g;
    pCol[i * 3 + 2] = _baseColor.b;
  }
  const particleGeo = new THREE.BufferGeometry();
  particleGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
  particleGeo.setAttribute("color", new THREE.BufferAttribute(pCol, 3));
  const particleMat = new THREE.PointsMaterial({
    size: 0.055,
    vertexColors: true,
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const particles = new THREE.Points(particleGeo, particleMat);
  scene.add(particles);
  geometries.push(particleGeo);
  materials.push(particleMat);

  if (!isSoftwareGl) {
    renderer.compile(scene, camera);
  }

  // Subtle pointer parallax targets
  let targetPointerX = 0;
  let targetPointerY = 0;
  let pointerX = 0;
  let pointerY = 0;

  const onPointerMove = (e: PointerEvent) => {
    if (reducedMotion) return;
    const nx = (e.clientX / Math.max(window.innerWidth, 1)) * 2 - 1;
    const ny = (e.clientY / Math.max(window.innerHeight, 1)) * 2 - 1;
    targetPointerX = THREE.MathUtils.clamp(nx, -1, 1);
    targetPointerY = THREE.MathUtils.clamp(ny, -1, 1);
  };
  window.addEventListener("pointermove", onPointerMove, { passive: true });

  const onResize = () => {
    const w = Math.max(container.clientWidth, 1);
    const h = Math.max(container.clientHeight, 1);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    if (reducedMotion) {
      renderer.render(scene, camera);
    }
  };
  window.addEventListener("resize", onResize);

  const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  const onMotionChange = (e: MediaQueryListEvent) => {
    reducedMotion = e.matches;
    if (reducedMotion) {
      cancelScheduled();
      pointerX = 0;
      pointerY = 0;
      camera.position.set(0, CAMERA_BASE_Y, 0);
      camera.lookAt(0, CAMERA_BASE_Y - 0.12, -20);
      renderer.render(scene, camera);
    } else if (!disposed) {
      lastTime = performance.now();
      tick();
    }
  };
  motionQuery.addEventListener("change", onMotionChange);

  let disposed = false;
  let frameId = 0;
  let elapsed = 0;
  let lastTime = performance.now();

  function cancelScheduled() {
    cancelAnimationFrame(frameId);
    window.clearTimeout(frameId);
  }

  function afterDraw(cb: () => void) {
    const gl = renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync !== "function") {
      frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (state === gl.UNSIGNALED) {
        frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        frameId = window.setTimeout(cb, 80);
      }
    };
    frameId = window.setTimeout(poll, 5);
  }

  function updateFrame(dt: number) {
    elapsed += dt;

    // Recycle corridor bays smoothly toward camera (+Z scroll simulates forward camera glide)
    const advance = dt * CAMERA_SPEED;
    for (let i = 0; i < bays.length; i++) {
      const bay = bays[i];
      bay.z += advance;
      if (bay.z > 6) {
        bay.z -= CORRIDOR_LENGTH;
      }
      bay.group.position.z = bay.z;
    }

    // Scroll neon floor grid seamlessly to match corridor motion
    floorColorMap.offset.y += (advance / 92) * floorColorMap.repeat.y;
    floorRoughMap.offset.y = floorColorMap.offset.y;

    // Update instanced blinking LED positions and emissive brightness
    for (let i = 0; i < ledMetas.length; i++) {
      const meta = ledMetas[i];
      _dummy.position.set(
        meta.localX,
        meta.localY,
        bays[meta.bayIndex].z + meta.localZ
      );
      _dummy.updateMatrix();
      ledInstanced.setMatrixAt(i, _dummy.matrix);

      let intensity = 0.85;
      if (meta.mode === 0) {
        intensity = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(elapsed * meta.speed + meta.phase));
      } else if (meta.mode === 1) {
        intensity = Math.sin(elapsed * meta.speed + meta.phase) > 0.1 ? 1.0 : 0.14;
      } else if (meta.mode === 2) {
        const wave =
          Math.sin(elapsed * meta.speed * 1.9 + meta.phase) *
          Math.sin(elapsed * meta.speed * 0.7 + meta.phase * 2.1);
        intensity = wave > 0.2 ? 1.0 : 0.22;
      }
      _baseColor.setHex(meta.baseHex);
      _color.copy(_baseColor).multiplyScalar(intensity);
      ledInstanced.setColorAt(i, _color);
    }
    ledInstanced.instanceMatrix.needsUpdate = true;
    if (ledInstanced.instanceColor) {
      ledInstanced.instanceColor.needsUpdate = true;
    }

    // Drift subtle data particles forward with slight sway
    const posAttr = particleGeo.getAttribute("position") as THREE.BufferAttribute;
    for (let i = 0; i < particleCount; i++) {
      let pz = posAttr.getZ(i) + advance * 1.2;
      if (pz > 5) pz -= CORRIDOR_LENGTH;
      posAttr.setZ(i, pz);
    }
    posAttr.needsUpdate = true;

    // Smooth damped mouse parallax + gentle camera breathing
    pointerX = THREE.MathUtils.damp(pointerX, targetPointerX, 4.2, dt);
    pointerY = THREE.MathUtils.damp(pointerY, targetPointerY, 4.2, dt);
    camera.position.x = pointerX * 0.52;
    camera.position.y = CAMERA_BASE_Y - pointerY * 0.24 + Math.sin(elapsed * 0.45) * 0.04;
    camera.lookAt(pointerX * 0.2, CAMERA_BASE_Y - 0.14 - pointerY * 0.12, -22);

    // Subtle light pool breathing
    cyanPool.intensity = 13.5 + Math.sin(elapsed * 0.8) * 1.8;
    amberPool.intensity = 7.2 + Math.cos(elapsed * 0.65) * 1.1;
  }

  function tick() {
    if (disposed || reducedMotion) return;
    const now = performance.now();
    const dt = Math.min((now - lastTime) / 1000, 0.08);
    lastTime = now;

    updateFrame(dt);
    renderer.render(scene, camera);

    if (isSoftwareGl) {
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }
  }

  // Initial render (static crisp frame if prefers-reduced-motion is enabled)
  renderer.render(scene, camera);
  if (!reducedMotion) {
    lastTime = performance.now();
    if (isSoftwareGl) {
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }
  }

  return {
    dispose() {
      disposed = true;
      cancelScheduled();
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("resize", onResize);
      motionQuery.removeEventListener("change", onMotionChange);
      renderer.domElement.removeEventListener("webglcontextlost", onLost);
      renderer.domElement.removeEventListener("webglcontextrestored", onRestored);

      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    },
  };
}
