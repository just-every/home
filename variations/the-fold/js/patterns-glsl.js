// What is printed on each pop-up part (aStyle.x picks the pattern, .y and .z its columns and rows), and which parts
// are die-cut (trees: only their silhouette exists, in the picture and in the shadow pass).
export const P = { PLAIN: 0, WINDOWS: 1, SCREEN: 2, SHELF: 3, BOARD: 4, TREE: 5, DOOR: 6, GRID: 7, DRAWERS: 8, VAN: 9, WHEEL: 10 };
// (WINDOWS with a 4th value of 1: a tower, with a lit door and its canopy at the foot of the front)

export const CUT_GLSL = /* glsl */`
float treeField( vec2 uv ) {
  vec2 c = ( uv - vec2( 0.5, 0.63 ) ) * vec2( 1.0, 1.15 );
  float crown = length( c ) - 0.34;
  float trunk = max( abs( uv.x - 0.5 ) - 0.04, uv.y - 0.4 );
  return min( crown, trunk );
}
bool cutAway( vec4 st, vec2 uv, vec3 n ) {
  bool tree = abs( st.x - 5.0 ) < 0.5, wheel = abs( st.x - 10.0 ) < 0.5;
  if ( !tree && !wheel ) return false;
  if ( abs( n.z ) < 0.5 ) return true;
  return tree ? treeField( uv ) > 0.0 : length( uv - 0.5 ) > 0.5;
}
`;

export const PATTERN_GLSL = CUT_GLSL + /* glsl */`
float edgeOf( float d ) {
  return 1.0 - smoothstep( 0.45 * uPx, 1.35 * uPx, abs( d ) / max( fwidth( d ), 1e-6 ) );
}
float boxD( vec2 p, vec2 c, vec2 h ) { vec2 q = abs( p - c ) - h; return max( q.x, q.y ); }
float hash2( vec2 p ) { return fract( sin( dot( p, vec2( 41.3, 289.1 ) ) ) * 43758.55 ); }
// returns the albedo after printing (rgb) and how much ink covers the point (a)
vec4 partPattern( vec4 st, vec2 uv, vec3 n, vec3 albedo ) {
  int id = int( st.x + 0.5 );
  bool front = n.z > 0.5;
  bool side = abs( n.y ) < 0.5;
  vec3 glass = vec3( 0.80, 0.86, 0.94 );
  vec3 lamp = vec3( 0.97, 0.86, 0.55 );
  if ( ( id == 1 || id == 6 ) && side ) {
    vec2 g = uv * vec2( st.y, st.z );
    vec2 f = fract( g );
    float d = boxD( f, vec2( 0.5, 0.56 ), vec2( 0.22, 0.27 ) );
    // the door: a lit arch at the foot of the front
    if ( id == 6 && front ) {
      vec2 a = vec2( uv.x - 0.5, uv.y );
      float arch = min( max( abs( a.x ) - 0.12, a.y - 0.28 ), length( vec2( a.x, a.y - 0.28 ) ) - 0.12 );
      if ( uv.y < 0.45 && abs( a.x ) < 0.2 ) {
        return vec4( arch < 0.0 ? lamp : albedo, edgeOf( arch ) );
      }
    }
    // a tower's door: lit, two windows wide at the foot of the front, under a canopy line
    if ( id == 1 && st.w > 0.5 && front && g.y < 1.0 ) {
      float door = boxD( uv * vec2( st.y, 1.0 ), vec2( st.y * 0.5, 0.0 ), vec2( min( 0.42, st.y * 0.2 ), 0.78 / st.z ) );
      float canopy = boxD( uv * vec2( st.y, st.z ), vec2( st.y * 0.5, 0.9 ), vec2( min( 0.62, st.y * 0.3 ), 0.06 ) );
      if ( canopy < 0.0 ) return vec4( mix( albedo, vec3( 0.11, 0.2, 0.4 ), 0.55 ), 1.0 );
      if ( door < 0.0 || abs( uv.x - 0.5 ) * st.y < min( 0.6, st.y * 0.28 ) ) return vec4( door < 0.0 ? lamp : albedo, edgeOf( door ) );
    }
    vec3 col = d < 0.0 ? glass : albedo;
    if ( d < 0.0 && hash2( floor( g ) ) > 0.82 ) col = lamp;
    // a sill under each window
    float sill = boxD( f, vec2( 0.5, 0.25 ), vec2( 0.27, 0.025 ) );
    if ( sill < 0.0 ) col = mix( albedo, vec3( 0.97, 0.955, 0.92 ), 0.7 );
    d = min( d, sill );
    // a window under ~4 px on screen is drawn as the even tone it averages to, so distant towers never shimmer
    vec2 fg = fwidth( g );
    float lod = smoothstep( 3.2 * uPx, 6.0 * uPx, 1.0 / max( max( fg.x, fg.y ), 1e-5 ) );
    return vec4( mix( mix( albedo, glass, 0.32 ), col, lod ), mix( 0.2, edgeOf( d ) * 0.78, lod ) );
  }
  if ( id == 2 && front ) {
    float d = boxD( uv, vec2( 0.5, 0.55 ), vec2( 0.4, 0.34 ) );
    return vec4( d < 0.0 ? albedo : vec3( 0.97, 0.955, 0.92 ), edgeOf( d ) );
  }
  if ( id == 2 ) return vec4( vec3( 0.97, 0.955, 0.92 ), 0.0 );
  if ( id == 3 && front ) {
    float rows = st.z;
    float r = fract( uv.y * rows );
    float shelf = edgeOf( r - 0.06 );
    float books = step( 0.2, r ) * step( fract( uv.x * st.y * 3.0 ), 0.12 );
    vec3 col = mix( albedo, vec3( 0.97, 0.955, 0.92 ), step( 0.5, hash2( floor( uv * vec2( st.y * 3.0, rows ) ) ) ) * 0.6 );
    return vec4( col, max( shelf, books * 0.7 ) );
  }
  if ( ( id == 4 || id == 7 ) && front ) {
    float frame = boxD( uv, vec2( 0.5 ), vec2( 0.44, 0.4 ) );
    if ( frame > 0.0 ) return vec4( albedo, edgeOf( frame ) );
    vec2 g = ( uv - vec2( 0.06, 0.1 ) ) / vec2( 0.88, 0.8 ) * vec2( st.y, st.z );
    vec2 f = fract( g );
    float h = hash2( floor( g ) );
    if ( id == 4 ) {
      float bar = boxD( vec2( f.x, f.y ), vec2( 0.5 * ( 0.3 + 0.6 * h ), 0.5 ), vec2( 0.5 * ( 0.3 + 0.6 * h ), 0.22 ) );
      vec3 c = bar < 0.0 ? mix( vec3( 0.62, 0.8, 0.68 ), vec3( 0.72, 0.78, 0.92 ), step( 0.7, h ) ) : vec3( 0.97, 0.955, 0.92 );
      return vec4( c, max( edgeOf( frame ), edgeOf( bar ) * 0.7 ) );
    }
    float line = max( edgeOf( f.x ), edgeOf( f.y ) ) * 0.6;
    vec3 c = h > 0.62 ? albedo * 0.92 : vec3( 0.97, 0.955, 0.92 );
    return vec4( c, max( line, edgeOf( frame ) ) );
  }
  // a desk pedestal: drawer fronts with pulls
  if ( id == 8 && front ) {
    float r = fract( uv.y * st.z );
    float drawer = boxD( vec2( uv.x, r ), vec2( 0.5 ), vec2( 0.4, 0.36 ) );
    float pull = boxD( vec2( uv.x, r ), vec2( 0.5, 0.62 ), vec2( 0.14, 0.05 ) );
    return vec4( pull < 0.0 ? vec3( 0.11, 0.2, 0.4 ) : albedo, max( edgeOf( drawer ), edgeOf( pull ) ) );
  }
  // a van: the sliding door's score and its handle and a pale stripe on the sides, two doors and their windows behind
  if ( id == 9 && side ) {
    vec3 col = albedo;
    float ink = 0.0;
    if ( abs( n.z ) > 0.5 ) {
      float stripe = abs( uv.y - 0.42 ) - 0.07;
      if ( stripe < 0.0 ) col = mix( albedo, vec3( 0.97, 0.955, 0.92 ), 0.75 );
      float door = boxD( uv, vec2( n.z > 0.0 ? 0.68 : 0.32, 0.5 ), vec2( 0.2, 0.38 ) );
      float handle = boxD( uv, vec2( n.z > 0.0 ? 0.54 : 0.46, 0.55 ), vec2( 0.04, 0.025 ) );
      if ( handle < 0.0 ) col = vec3( 0.11, 0.2, 0.4 );
      ink = max( max( edgeOf( door ), edgeOf( handle ) ), edgeOf( stripe ) * 0.5 );
    } else {
      float split = abs( uv.x - 0.5 ) - 0.004;
      float win = min( boxD( uv, vec2( 0.3, 0.7 ), vec2( 0.13, 0.12 ) ), boxD( uv, vec2( 0.7, 0.7 ), vec2( 0.13, 0.12 ) ) );
      if ( win < 0.0 ) col = glass;
      ink = max( edgeOf( split ) , edgeOf( win ) );
    }
    return vec4( col, ink );
  }
  // (and its roof, seen from above: an inset panel with two ribs)
  if ( id == 9 && n.y > 0.5 ) {
    float panel = boxD( uv, vec2( 0.5 ), vec2( 0.42, 0.36 ) );
    float ribs = min( abs( uv.x - 0.36 ), abs( uv.x - 0.64 ) ) - 0.003;
    return vec4( albedo, max( edgeOf( panel ) * 0.6, panel < 0.0 ? edgeOf( ribs ) * 0.5 : 0.0 ) );
  }
  // a wheel: a tyre round a pale hub
  if ( id == 10 ) {
    float rr = length( uv - 0.5 );
    return vec4( rr < 0.2 ? vec3( 0.86, 0.87, 0.9 ) : albedo, edgeOf( rr - 0.2 ) * 0.8 );
  }
  if ( id == 5 ) {
    float t = treeField( uv );
    bool trunk = uv.y < 0.33 && abs( uv.x - 0.5 ) < 0.05;
    return vec4( trunk ? vec3( 0.55, 0.47, 0.38 ) : albedo, edgeOf( t ) );
  }
  return vec4( albedo, 0.0 );
}
`;
