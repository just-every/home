import * as THREE from '../../home/vendor/three/three.module.js';
import { INK_LINES } from '../../home/inkfrag.js';

const navy = 0x0b2660;
const edgeInk = 0x3a5075;
const pitchCssPixels = 3.8;
const pitch = { value: pitchCssPixels };

const stocks = {
  // Ridge width on lit and shaded faces, then ink strength on each.
  paper: { top: 0xfaf6ed, shade: 0xdce1e9, ink: navy, stroke: [0.08, 0.27, 0.32, 0.56] },
  light: { top: 0xfffbf3, shade: 0xe7e8e8, ink: navy, stroke: [0.025, 0.15, 0.22, 0.42] },
  dark: { top: 0x7789a9, shade: 0x4a5d82, ink: navy, stroke: [0.13, 0.34, 0.44, 0.66] },
  accent: { top: 0xc1d1b7, shade: 0x8ea88b, ink: 0x3d6141, stroke: [0.09, 0.27, 0.38, 0.58] },
  gold: { top: 0xe6cf96, shade: 0xbd9a53, ink: 0x795717, stroke: [0.09, 0.27, 0.38, 0.58] },
  blue: { top: 0xaebfda, shade: 0x748eb7, ink: 0x254476, stroke: [0.09, 0.27, 0.38, 0.58] },
  say: { top: 0xe6654c, shade: 0xbf442f, ink: 0x862e26, stroke: [0.07, 0.22, 0.37, 0.56] },
};

const vertexShader = /* glsl */ `
  varying vec3 vPoint;
  varying vec3 vViewNormal;
  varying vec3 vViewPosition;

  void main() {
    vec4 viewPosition = modelViewMatrix * vec4(position, 1.0);
    vPoint = position;
    vViewNormal = normalMatrix * normal;
    vViewPosition = viewPosition.xyz;
    gl_Position = projectionMatrix * viewPosition;
  }
`;

const fragmentShader = /* glsl */ `
  ${INK_LINES}
  uniform vec3 uTop;
  uniform vec3 uShade;
  uniform vec3 uInk;
  uniform vec3 uEdge;
  uniform vec4 uStroke;
  varying vec3 vPoint;
  varying vec3 vViewNormal;
  varying vec3 vViewPosition;

  void main() {
    vec3 normal = normalize(vViewNormal);
    vec3 sky = mat3(viewMatrix) * vec3(0.0, 1.0, 0.0);
    vec3 light = mat3(viewMatrix) * normalize(vec3(-0.55, 0.85, 0.5));
    float shade = 1.0 - clamp(
      0.2 + 0.65 * max(dot(normal, light), 0.0) + 0.35 * max(dot(normal, sky), 0.0),
      0.0, 1.0
    );

    // A continuous object-space projection lets the same curved ridges run around a solid.
    vec2 point = vec2(
      dot(vPoint, vec3(0.70, 0.0, -0.71)),
      dot(vPoint, vec3(0.43, 0.79, 0.42))
    );
    float base = point.y;
    float phase = inkFlow(point, vec2(0.0, 1.0), INK_CONTOUR);
    float width = mix(uStroke.x, uStroke.y, shade);
    float strength = mix(uStroke.z, uStroke.w, smoothstep(0.03, 0.66, shade));
    float coverage = clamp(inkFamily(phase, base, width, 1.0), 0.0, 1.0);

    // Near a turn where the projected gradient vanishes, let the ridges resolve to their mean.
    float pointStep = max(length(dFdx(vPoint)), length(dFdy(vPoint)));
    float flowStep = min(length(vec2(dFdx(base), dFdy(base))), length(vec2(dFdx(phase), dFdy(phase))));
    coverage = mix(width, coverage, smoothstep(0.025, 0.16, flowStep / max(pointStep, 0.000001)));

    vec3 stock = mix(uTop, uShade, shade);
    vec3 printed = mix(stock, uInk, coverage * strength);
    vec3 toEye = isOrthographic ? vec3(0.0, 0.0, 1.0) : normalize(-vViewPosition);
    float facing = abs(dot(normal, toEye));
    float rim = 1.0 - smoothstep(0.20, 1.45, facing / max(fwidth(facing), 0.0001));
    printed = mix(printed, uEdge, rim * 0.72);

    gl_FragColor = sRGBTransferEOTF(vec4(printed, 1.0));
    #include <colorspace_fragment>
  }
`;

function displayRgb(hex) {
  return new THREE.Vector3((hex >> 16) / 255, (hex >> 8 & 255) / 255, (hex & 255) / 255);
}

class InkMaterial extends THREE.ShaderMaterial {
  copy(source) {
    super.copy(source);
    // A cloned stock can change colour while keeping the renderer's current ridge spacing.
    this.uniforms.uPitch = pitch;
    return this;
  }
}

function inkMaterial({ top, shade, ink, stroke }) {
  return new InkMaterial({
    vertexShader,
    fragmentShader,
    uniforms: {
      uPitch: pitch,
      uTop: { value: displayRgb(top) },
      uShade: { value: displayRgb(shade) },
      uInk: { value: displayRgb(ink) },
      uEdge: { value: displayRgb(edgeInk) },
      uStroke: { value: new THREE.Vector4(...stroke) },
    },
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
    toneMapped: false,
  });
}

export function setInkPixelRatio(ratio) {
  pitch.value = pitchCssPixels * ratio;
}

export const surfaces = new Map(Object.entries(stocks).map(([name, stock]) => [name, inkMaterial(stock)]));
surfaces.set('ink', new THREE.MeshBasicMaterial({ color: navy, toneMapped: false }));

export const outline = new THREE.LineBasicMaterial({ color: edgeInk, depthWrite: false, toneMapped: false });

export function softEllipseMaterial(opacity, color = navy) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uOpacity: { value: opacity },
    },
    vertexShader: /* glsl */ `
      varying vec2 vPoint;

      void main() {
        vPoint = uv * 2.0 - 1.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vPoint;

      void main() {
        float feather = 1.0 - smoothstep(0.10, 1.0, dot(vPoint, vPoint));
        gl_FragColor = vec4(uColor, uOpacity * feather * feather);
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
}
