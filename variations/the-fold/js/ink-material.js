// The drawn look on real paper: a Lambert material (so it takes the light and the cast shadows) whose final colour is
// redrawn as a print. Lit card keeps its exact paper or pastel colour, card in shade darkens a little and picks up
// navy hatching, and every face of every card is outlined in navy ink (from its own 0..1 coordinates, eUv, at a
// constant width on screen). Instanced pop-up parts also carry a pattern (windows, a screen, shelves, a tree cut-out…).
import * as THREE from 'three';
import { PATTERN_GLSL, CUT_GLSL } from './patterns-glsl.js';

export const shared = {
  uInk: { value: new THREE.Color('#0b2660') },
  uLightNorm: { value: 1 },
  uPx: { value: 1 },          // device pixels per css pixel: outlines keep their width on screen
};

const VERT_HEAD = /* glsl */`
attribute vec2 eUv;
varying vec2 vEUv;
varying vec3 vWPos;
varying vec3 vObjN;
#ifdef INK_PARTS
attribute vec4 aStyle;
varying vec4 vStyle;
#endif
`;
const VERT_BODY = /* glsl */`
vEUv = eUv;
vObjN = normal;
#ifdef INK_PARTS
vStyle = aStyle;
#endif
{
  vec4 wp = vec4( transformed, 1.0 );
  #ifdef USE_INSTANCING
  wp = instanceMatrix * wp;
  #endif
  vWPos = ( modelMatrix * wp ).xyz;
}
`;
const FRAG_HEAD = /* glsl */`
uniform vec3 uInk;
uniform float uLightNorm;
uniform float uPx;
varying vec2 vEUv;
varying vec3 vWPos;
varying vec3 vObjN;
#ifdef INK_PARTS
varying vec4 vStyle;
#endif
float inkLine( vec2 uv, float px ) {
  vec2 d = min( uv, 1.0 - uv ) / max( fwidth( uv ), vec2( 1e-6 ) );
  return 1.0 - smoothstep( 0.35 * px, 1.25 * px, min( d.x, d.y ) );
}
float hatchLines( vec3 p ) {
  float c = dot( p, vec3( 1.0, 1.35, -0.75 ) ) * 72.0;
  float fw = fwidth( c );
  float d = abs( fract( c ) - 0.5 );
  float m = 1.0 - smoothstep( 0.30 - fw, 0.30 + fw, 0.5 - d );
  return m * ( 1.0 - smoothstep( 0.35, 0.7, fw ) );
}
float grain( vec3 p ) {
  return fract( sin( dot( floor( p * 360.0 ), vec3( 12.9898, 78.233, 37.719 ) ) ) * 43758.5453 );
}
#ifdef INK_PARTS
${PATTERN_GLSL}
#endif
`;
const FRAG_BODY = /* glsl */`
{
  vec3 albedo = diffuseColor.rgb;
  float ink = 0.0;
  #ifdef INK_PARTS
  if ( cutAway( vStyle, vEUv, vObjN ) ) discard;
  vec4 pat = partPattern( vStyle, vEUv, vObjN, albedo );
  albedo = pat.rgb; ink = pat.a;
  #endif
  vec3 irr = ( reflectedLight.directDiffuse + reflectedLight.indirectDiffuse ) / max( diffuseColor.rgb, vec3( 1e-3 ) );
  float f = clamp( dot( irr, vec3( 0.2126, 0.7152, 0.0722 ) ) / uLightNorm, 0.0, 1.0 );
  // faces turned to the sun or the viewer keep their full card colour; only faces turned away, or in a cast shadow, shade
  float lit = smoothstep( 0.3, 0.48, f );
  vec3 col = albedo * mix( vec3( 0.75, 0.765, 0.84 ), vec3( 1.0 ), lit ) * ( 0.985 + 0.03 * grain( vWPos ) );
  float hatch = hatchLines( vWPos ) * smoothstep( 0.52, 0.24, f ) * 0.42;
  ink = max( ink, hatch );
  ink = max( ink, inkLine( vEUv, uPx ) * 0.88 );
  outgoingLight = mix( col, uInk, ink );
}
`;

// a paper material: { color, map, parts (instanced pop-up parts with patterns), side }
export function inkMaterial({ color = '#f8f4eb', map = null, parts = false, side = THREE.FrontSide } = {}) {
  const m = new THREE.MeshLambertMaterial({ color, map, side, vertexColors: false });
  if (parts) m.defines = { INK_PARTS: '' };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared);
    s.vertexShader = VERT_HEAD + s.vertexShader
      .replace('#include <defaultnormal_vertex>', THREE.ShaderChunk.defaultnormal_vertex.replace(
        /mat3 im = mat3\( instanceMatrix \);[\s\S]*?transformedNormal = im \* transformedNormal;/,
        'mat3 im = mat3( instanceMatrix );\n\ttransformedNormal = transpose( inverse( im ) ) * transformedNormal;'))
      .replace('#include <project_vertex>', '#include <project_vertex>\n' + VERT_BODY);
    s.fragmentShader = FRAG_HEAD + s.fragmentShader
      .replace('#include <opaque_fragment>', FRAG_BODY + '\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => (parts ? 'ink-parts' : 'ink');
  return m;
}

// the depth pass of the parts: cut-out cards (trees) cast their silhouette, not their rectangle
export function partsDepthMaterial() {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  m.onBeforeCompile = (s) => {
    s.vertexShader = 'attribute vec2 eUv;\nattribute vec4 aStyle;\nvarying vec2 vEUv;\nvarying vec4 vStyle;\nvarying vec3 vObjN;\n' +
      s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvEUv = eUv; vStyle = aStyle; vObjN = normal;');
    s.fragmentShader = 'varying vec2 vEUv;\nvarying vec4 vStyle;\nvarying vec3 vObjN;\n' + CUT_GLSL + s.fragmentShader
      .replace('void main() {', 'void main() {\n  if ( cutAway( vStyle, vEUv, vObjN ) ) discard;');
  };
  m.customProgramCacheKey = () => 'ink-parts-depth';
  return m;
}

// the table: transparent, so the page's own paper shows, with the shadows laid on it as soft navy hatching
export function tableMaterial() {
  const m = new THREE.ShadowMaterial({ color: new THREE.Color('#22386b'), opacity: 0.36 });
  m.onBeforeCompile = (s) => {
    s.vertexShader = 'varying vec3 vWPos;\n' + s.vertexShader
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWPos = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;');
    s.fragmentShader = 'varying vec3 vWPos;\n' + s.fragmentShader.replace(
      'gl_FragColor = vec4( color, opacity * ( 1.0 - getShadowMask() ) );',
      `float sh = 1.0 - getShadowMask();
       float c = dot( vWPos, vec3( 1.0, 0.0, -0.75 ) ) * 72.0;
       float fw = fwidth( c );
       float h = 1.0 - smoothstep( 0.3 - fw, 0.3 + fw, 0.5 - abs( fract( c ) - 0.5 ) );
       h *= 1.0 - smoothstep( 0.35, 0.7, fw );
       gl_FragColor = vec4( color, opacity * sh * ( 0.7 + 0.9 * h ) );`);
  };
  return m;
}
