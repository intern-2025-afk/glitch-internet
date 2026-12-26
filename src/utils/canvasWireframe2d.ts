export type Vec3 = readonly [number, number, number];
export type EdgePair = readonly [number, number];

export interface WireframeMesh {
  vertices: readonly Vec3[];
  edges: readonly EdgePair[];
}

export const WIREFRAME_OCTAHEDRON: WireframeMesh = {
  vertices: [
    [0, 1, 0],
    [1, 0, 0],
    [0, 0, 1],
    [-1, 0, 0],
    [0, 0, -1],
    [0, -1, 0],
  ],
  edges: [
    [0, 1], [0, 2], [0, 3], [0, 4],
    [5, 1], [5, 2], [5, 3], [5, 4],
    [1, 2], [2, 3], [3, 4], [4, 1],
  ],
};

export const WIREFRAME_TETRAHEDRON: WireframeMesh = {
  vertices: [
    [0, 1, 0],
    [0.94, -0.45, 0],
    [-0.47, -0.45, 0.82],
    [-0.47, -0.45, -0.82],
  ],
  edges: [
    [0, 1], [0, 2], [0, 3],
    [1, 2], [2, 3], [3, 1],
  ],
};

export const WIREFRAME_BOX: WireframeMesh = {
  vertices: [
    [-0.75, -1.05, -0.15],
    [0.75, -1.05, -0.15],
    [0.75, 1.05, -0.15],
    [-0.75, 1.05, -0.15],
    [-0.75, -1.05, 0.15],
    [0.75, -1.05, 0.15],
    [0.75, 1.05, 0.15],
    [-0.75, 1.05, 0.15],
  ],
  edges: [
    [0, 1], [1, 2], [2, 3], [3, 0],
    [4, 5], [5, 6], [6, 7], [7, 4],
    [0, 4], [1, 5], [2, 6], [3, 7],
  ],
};

export function createPolygonRingMesh(segments: number, radius = 1): WireframeMesh {
  const vertices: Vec3[] = [];
  const edges: EdgePair[] = [];
  for (let i = 0; i < segments; i++) {
    const angle = (i / segments) * Math.PI * 2;
    vertices.push([Math.cos(angle) * radius, Math.sin(angle) * radius, 0]);
    edges.push([i, (i + 1) % segments]);
  }
  return { vertices, edges };
}

/**
 * Projects and strokes a 3D wireframe mesh into Canvas 2D without Three.js or WebGL.
 */
export function drawWireframeMesh(
  ctx: CanvasRenderingContext2D,
  mesh: WireframeMesh,
  params: {
    cx: number;
    cy: number;
    scale: number;
    rotX: number;
    rotY: number;
    rotZ?: number;
    fov?: number;
    strokeStyle: string;
    lineWidth?: number;
  },
): void {
  const cosX = Math.cos(params.rotX);
  const sinX = Math.sin(params.rotX);
  const cosY = Math.cos(params.rotY);
  const sinY = Math.sin(params.rotY);
  const rotZ = params.rotZ ?? 0;
  const cosZ = Math.cos(rotZ);
  const sinZ = Math.sin(rotZ);
  const fov = params.fov ?? 4.2;

  const projected: Array<readonly [number, number]> = mesh.vertices.map(([vx, vy, vz]) => {
    // Rotate Z -> Y -> X
    const xz = vx * cosZ - vy * sinZ;
    const yz = vx * sinZ + vy * cosZ;
    const xy = xz * cosY - vz * sinY;
    const zy = xz * sinY + vz * cosY;
    const yx = yz * cosX - zy * sinX;
    const zx = yz * sinX + zy * cosX;

    const perspective = fov / Math.max(1.1, fov - zx);
    return [params.cx + xy * params.scale * perspective, params.cy + yx * params.scale * perspective];
  });

  ctx.strokeStyle = params.strokeStyle;
  ctx.lineWidth = params.lineWidth ?? 1;
  ctx.beginPath();
  for (const [aIdx, bIdx] of mesh.edges) {
    const a = projected[aIdx];
    const b = projected[bIdx];
    if (!a || !b) continue;
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
  }
  ctx.stroke();
}

