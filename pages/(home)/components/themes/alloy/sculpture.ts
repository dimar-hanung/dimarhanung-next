import {
  BufferGeometry,
  Float32BufferAttribute,
  InstancedMesh,
  Object3D,
  PerspectiveCamera,
  Scene,
  ShaderMaterial,
  WebGLRenderer,
} from "three";

const RIBS = 21;
const CAMERA_Z = 7.4;

// Sweep a crowned metal band around a rounded oblong. Both loops share the
// vertices at their seams, so a moving highlight can travel all the way round.
function makeRib() {
  const turns = 96;
  const profile = 24;
  const positions = [];
  const uvs = [];
  const indices = [];
  for (let i = 0; i < turns; i++) {
    const angle = (i * Math.PI * 2) / turns;
    const x = Math.cos(angle);
    const z = Math.sin(angle);
    const radius = (x ** 4 + z ** 4) ** -0.25;
    for (let j = 0; j < profile; j++) {
      const bevel = (j * Math.PI * 2) / profile;
      const edge = Math.cos(bevel);
      const face = Math.sin(bevel);
      const crown = (edge ** 4 + face ** 4) ** -0.25;
      const offset = 0.16 * edge * crown;
      positions.push(
        x * radius * (1.06 + offset),
        0.043 * face * crown,
        z * radius * (0.43 + offset),
      );
      uvs.push(edge, face);
      const a = i * profile;
      const b = ((i + 1) % turns) * profile;
      const next = (j + 1) % profile;
      indices.push(a + j, a + next, b + j, b + j, a + next, b + next);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

// An analytic studio instead of a downloaded HDR panorama. Reflecting the
// softboxes in view space keeps the lights still when the object turns.
const vertexShader = `
  varying vec3 vNormal;
  varying vec3 vEye;
  varying float vExposure;

  void main() {
    vec4 p = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
    vEye = -p.xyz;
    vNormal = normalMatrix * mat3(instanceMatrix) * normal;
    // Neighbouring plates shade the inside of each bevel, except at the ends.
    float outside = smoothstep(-0.1, 0.97, uv.x);
    float openEnd = gl_InstanceID == ${RIBS - 1} ? uv.y : (gl_InstanceID == 0 ? -uv.y : 0.0);
    vExposure = mix(0.12, 1.0, max(outside, smoothstep(0.05, 0.95, openEnd)));
    gl_Position = projectionMatrix * p;
  }
`;

const fragmentShader = `
  varying vec3 vNormal;
  varying vec3 vEye;
  varying float vExposure;

  float strip(float x, float width, float feather) {
    return 1.0 - smoothstep(width, width + feather, abs(x));
  }

  void main() {
    vec3 n = normalize(vNormal);
    vec3 v = normalize(vEye);
    vec3 r = normalize(reflect(-v, n) - vec3(vEye.xy, vEye.z - ${CAMERA_Z}) * 0.24);
    float rim = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 3.0);
    vec3 pearl = vec3(1.00, 0.99, 0.96);
    vec3 sky = vec3(0.34, 0.60, 1.00);
    vec3 c = vec3(0.025, 0.036, 0.055);
    float key = r.x + 0.29 * r.y + 0.44 * r.z;
    float blue = r.x - 0.4 * r.y - 0.65 * r.z;
    float ceiling = r.y - 0.18 * r.x;
    c += pearl * (0.85 * strip(key, 0.027, 0.11) + 0.35 * strip(key, 0.13, 0.62));
    c += sky * (1.2 * strip(blue, 0.014, 0.1) + 0.43 * strip(blue, 0.12, 0.39));
    c += vec3(0.89, 0.93, 1.0) * smoothstep(0.46, 1.0, ceiling) * 0.41;
    c += pearl * strip(ceiling - 0.72, 0.022, 0.07) * 0.47;
    c += sky * strip(ceiling + 0.61, 0.018, 0.16) * 0.85;
    c += pearl * strip(ceiling + 0.31, 0.016, 0.075) * 0.94;
    c *= 1.0 - 0.92 * strip(ceiling - 0.23, 0.045, 0.15);
    c += pearl * strip(blue + 0.2, 0.024, 0.08) * 0.45;
    c *= 1.07 - 0.37 * smoothstep(-0.4, 1.6, vEye.y);
    c += vec3(0.72, 0.84, 1.0) * smoothstep(0.36, 1.18, vEye.y) * strip(r.x - 0.45, 0.04, 0.35);
    c = mix(c, vec3(0.32, 0.39, 0.51), smoothstep(0.14, 0.83, length(fwidth(r))));
    c = mix(c, sky, rim * 0.65);
    gl_FragColor = vec4(c * vExposure, 1.0);
  }
`;

export function createSculpture(canvas: HTMLCanvasElement, context: WebGL2RenderingContext) {
  const renderer = new WebGLRenderer({ canvas, context, alpha: true, antialias: true });
  const camera = new PerspectiveCamera(27, 1, 1, 12);
  camera.position.z = CAMERA_Z;
  const scene = new Scene();
  const ribs = new InstancedMesh(makeRib(), new ShaderMaterial({ vertexShader, fragmentShader }), RIBS);
  ribs.frustumCulled = false;
  scene.add(ribs);

  const plate = new Object3D();
  let previous = -1;
  function assemble(progress: number) {
    for (let i = 0; i < RIBS; i++) {
      const t = i / (RIBS - 1);
      const u = t - 0.5;
      const remaining = Math.min(1, (1 - progress) * 1.45 - 0.45 * (1 - t));
      const spread = Math.max(0, remaining) ** 2;
      plate.position.set(0.1 * Math.sin(2 * Math.PI * t), u * (2.23 + spread * 0.57), 0);
      plate.rotation.y = u * (4.23 - 4.03 * spread) - spread * 0.7;
      plate.scale.setScalar(1.05 - 0.65 * u * u - spread * 0.31);
      plate.updateMatrix();
      ribs.setMatrixAt(i, plate.matrix);
    }
    ribs.instanceMatrix.needsUpdate = true;
    previous = progress;
  }

  return {
    draw(pixels: number, progress: number, yaw: number, pitch: number) {
      if (canvas.width !== pixels) renderer.setSize(pixels, pixels, false);
      if (progress !== previous) assemble(progress);
      ribs.rotation.set(0.55 + pitch - (1 - progress) ** 2 * 0.51, 0.4 + yaw, -0.55, "ZXY");
      renderer.render(scene, camera);
    },
    dispose() {
      ribs.geometry.dispose();
      ribs.material.dispose();
      ribs.dispose();
      renderer.dispose();
    },
  };
}
