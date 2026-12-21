import {
  DataTexture, DirectionalLight, HemisphereLight, InstancedMesh, Matrix4, Mesh,
  MeshBasicMaterial, MeshStandardMaterial, OrthographicCamera, PlaneGeometry, RGBAFormat,
  Scene, WebGLRenderer,
} from 'three';
import type {BufferGeometry} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import type {BoardPiece, Color, PieceSymbol, Square} from '../../../packages/chess-domain/src/rules.ts';

const kinds = ['p', 'n', 'b', 'r', 'q', 'k'] as const;
const colors = ['w', 'b'] as const;
const tilt = new Matrix4().makeRotationX(-.56);
const footOffset = .20;
const moveDuration = 160;
const materials = {
  w: [{color: 0xe5d3ba, roughness: .35, metalness: .08}, {color: 0xa96835, roughness: .32, metalness: .42}],
  b: [{color: 0x34464a, roughness: .37, metalness: .15}, {color: 0xc28b4e, roughness: .32, metalness: .47}],
};
type Batch = {kind: PieceSymbol; color: Color; meshes: InstancedMesh[]};
export type BoardView = {
  pieces: readonly BoardPiece[];
  flipped: boolean;
  move: Readonly<{uci: string; revision: number}> | null;
  animate: boolean;
};

function center(square: Square, flipped: boolean) {
  const file = square.charCodeAt(0) - 97 - 3.5;
  const rank = 4.5 - Number(square[1]);
  return flipped ? {x: -file, z: -rank} : {x: file, z: rank};
}

function contactTexture() {
  const size = 48;
  const pixels = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const distance = Math.hypot((x + .5) / size * 2 - 1, (y + .5) / size * 2 - 1);
      const offset = (y * size + x) * 4;
      pixels.fill(255, offset, offset + 3);
      pixels[offset + 3] = Math.round(126 * Math.max(0, 1 - distance ** 2) ** 2);
    }
  }
  const texture = new DataTexture(pixels, size, size, RGBAFormat);
  texture.needsUpdate = true;
  return texture;
}

export async function createBoardRenderer(
  canvas: HTMLCanvasElement, signal: AbortSignal, onFailure: () => void,
) {
  const memory = (navigator as Navigator & {deviceMemory?: number}).deviceMemory;
  if ((memory !== undefined && memory <= 2) || navigator.hardwareConcurrency === 1) {
    throw new Error('Limited device resources');
  }
  const context = canvas.getContext('webgl2', {
    alpha: true, antialias: true, depth: true, powerPreference: 'low-power',
    failIfMajorPerformanceCaveat: true,
  });
  if (!context) throw new Error('WebGL2 is unavailable');
  const renderer = new WebGLRenderer({canvas, context, alpha: true});
  renderer.setClearColor(0, 0);
  const scene = new Scene();
  const camera = new OrthographicCamera(-4, 4, 4, -4, .1, 24);
  camera.position.set(0, 9, 0);
  camera.up.set(0, 0, -1);
  camera.lookAt(0, 0, 0);

  scene.add(new HemisphereLight(0xffefd8, 0x9fbec3, 1.85));
  const key = new DirectionalLight(0xffedce, 2.35);
  key.position.set(-3, 5, -4);
  const rim = new DirectionalLight(0xbedee9, 1.25);
  rim.position.set(4, 4, 3);
  scene.add(key, rim);

  const batches: Batch[] = [];
  const geometries = new Set<BufferGeometry>();
  const surfaces = colors.map(color => materials[color].map(style => new MeshStandardMaterial(style)));
  const texture = contactTexture();
  const shadowGeometry = new PlaneGeometry(.83, .73).rotateX(-Math.PI / 2);
  const shadowMaterial = new MeshBasicMaterial({
    color: 0x24190e, map: texture, transparent: true, depthWrite: false, opacity: .76,
  });
  const shadows = new InstancedMesh(shadowGeometry, shadowMaterial, 64);
  shadows.frustumCulled = false;
  shadows.renderOrder = -1;
  scene.add(shadows);
  const matrix = new Matrix4();
  let animationFrame = 0;
  let current: BoardView | undefined;
  let flight: {from: ReturnType<typeof center>; to: Square; start: number} | undefined;
  let disposed = false;
  const loseContext = () => onFailure();
  canvas.addEventListener('webglcontextlost', loseContext);

  function dispose() {
    if (disposed) return;
    disposed = true;
    cancelAnimationFrame(animationFrame);
    canvas.removeEventListener('webglcontextlost', loseContext);
    for (const {meshes} of batches) for (const mesh of meshes) mesh.dispose();
    shadows.dispose();
    shadowGeometry.dispose();
    shadowMaterial.dispose();
    texture.dispose();
    for (const geometry of geometries) geometry.dispose();
    surfaces.flat().forEach(material => material.dispose());
    renderer.dispose();
    renderer.forceContextLoss();
  }

  try {
    const assets = await Promise.all(kinds.map(async kind => {
      const response = await fetch('/art/atelier-3d/' + kind + '.glb', {signal});
      if (!response.ok) throw new Error('Unavailable piece ' + kind);
      return await response.arrayBuffer();
    }));
    signal.throwIfAborted();
    const loader = new GLTFLoader();
    for (const [i, asset] of assets.entries()) {
      const {scene: model} = await loader.parseAsync(asset, '');
      const slots: BufferGeometry[] = [];
      model.traverse(node => {
        if (!(node instanceof Mesh)) return;
        const material = node.material as MeshStandardMaterial;
        slots[material.name === 'Inlay' ? 1 : 0] = node.geometry;
        geometries.add(node.geometry);
        material.dispose();
      });
      if (!slots[0] || !slots[1]) throw new Error('Invalid chess piece asset');
      for (const [side, color] of colors.entries()) {
        const meshes = slots.map((geometry, slot) => new InstancedMesh(geometry, surfaces[side]![slot]!, 64));
        for (const mesh of meshes) {
          mesh.frustumCulled = false;
          scene.add(mesh);
        }
        batches.push({color, kind: kinds[i]!, meshes});
      }
    }
    signal.throwIfAborted();
  } catch (error) {
    dispose();
    throw error;
  }

  function paint(time: number) {
    if (!current || disposed) return;
    try {
      const travel = flight ? Math.min(1, Math.max(0, (time - flight.start) / moveDuration)) : 1;
      const offset = (1 - travel) ** 3;
      shadows.count = 0;
      for (const {meshes} of batches) for (const mesh of meshes) mesh.count = 0;
      for (const {square, color, type} of current.pieces) {
        const {x, z} = center(square, current.flipped);
        const from = flight?.to === square ? flight.from : undefined;
        const px = from ? x + (from.x - x) * offset : x;
        const pz = from ? z + (from.z - z) * offset : z;
        const batch = batches.find(candidate => candidate.color === color && candidate.kind === type)!;
        matrix.copy(tilt).setPosition(px, 0, pz + footOffset);
        for (const mesh of batch.meshes) mesh.setMatrixAt(mesh.count++, matrix);
        matrix.makeTranslation(px + .032, -.02, pz + .122);
        shadows.setMatrixAt(shadows.count++, matrix);
      }
      for (const {meshes} of batches) for (const mesh of meshes) mesh.instanceMatrix.needsUpdate = true;
      shadows.instanceMatrix.needsUpdate = true;
      renderer.render(scene, camera);

      if (travel < 1) animationFrame = requestAnimationFrame(paint);
      else flight = undefined;
    } catch {
      onFailure();
    }
  }

  function resize(width: number) {
    if (disposed || width <= 0) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5, 960 / Math.max(1, width)));
    renderer.setSize(width, width, false);
    cancelAnimationFrame(animationFrame);
    paint(performance.now());
  }

  function update(next: BoardView) {
    if (current?.pieces === next.pieces && current.flipped === next.flipped && current.animate === next.animate) return;
    cancelAnimationFrame(animationFrame);
    const previous = current;
    current = next;
    const now = performance.now();
    flight = undefined;
    if (previous && next.animate && previous.flipped === next.flipped &&
        next.move && previous.move?.revision !== next.move.revision) {
      flight = {from: center(next.move.uci.slice(0, 2) as Square, next.flipped),
                to: next.move.uci.slice(2, 4) as Square, start: now};
    }
    paint(now);
  }

  return {dispose, resize, update};
}
