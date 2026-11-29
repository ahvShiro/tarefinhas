// Shaders of the liquid glass bubbles. The homepage (HomeBackdrop) and the bubbles of the app (GlassBubble) use
// the same fragment shader, so the glass looks the same everywhere.

export const GLASS_VERTEX = /* glsl */ `
uniform float uTime;
uniform float uDistort;
uniform float uSeed;
varying vec3 vNormalView;
varying vec3 vViewPosition;
varying vec3 vLocal;
// Only slow, low-frequency waves: the bubble breathes and changes shape a little, always rounded.
vec3 ripple(vec3 point) {
  vec3 p = normalize(point);
  float wave = 0.6 * sin(p.x * 1.6 + uTime * 0.9 + uSeed) * cos(p.y * 1.3 - uTime * 0.7)
    + 0.4 * sin(p.z * 1.4 + p.y * 1.2 + uTime * 0.6 + uSeed * 1.7);
  return p * (1.0 + wave * uDistort * 0.35);
}

void main() {
  vec3 displaced = ripple(position);
  // Normal of the rippled surface, from 2 nearby points: keeps the rim smooth where the shape bulges.
  vec3 helper = abs(normal.y) < 0.99 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 tangent = normalize(cross(normal, helper));
  vec3 bitangent = normalize(cross(normal, tangent));
  float offset = 0.01;
  vec3 neighborA = ripple(position + tangent * offset);
  vec3 neighborB = ripple(position + bitangent * offset);
  vec3 rippledNormal = normalize(cross(neighborA - displaced, neighborB - displaced));
  if (dot(rippledNormal, normal) < 0.0) rippledNormal = -rippledNormal;

  vLocal = displaced;
  vec4 viewPosition = modelViewMatrix * vec4(displaced, 1.0);
  vViewPosition = -viewPosition.xyz;
  vNormalView = normalize(normalMatrix * rippledNormal);
  gl_Position = projectionMatrix * viewPosition;
}
`

export const GLASS_FRAGMENT = /* glsl */ `
uniform float uPass;
uniform float uFlowTime;
uniform float uSeed;
uniform float uDensity;
uniform float uOpacity;
uniform float uEdgeOpacity;
uniform float uInnerGlow;
uniform float uSaturation;
uniform float uRimShine;
uniform float uSoftHighlight;
uniform float uSharpness;
uniform float uGlint;
uniform float uRimLight;
uniform vec3 uColor;
uniform vec3 uLight;
uniform vec3 uDeep;
uniform vec3 uBeam;
uniform float uBeamAmount;
// Only the balloons of the app set these (admin, "Balões do sistema"). At 0 the glass is the homepage one.
// Rim shine only at the very rim: 0 fades in as on the homepage, 1 is a thin line.
uniform float uRimTight;
// Lightness of the middle: below 0 darker, above 0 lighter. The rim stays.
uniform float uCenterShift;
// Color of the rim shine: 0 white, 1 the color of the task.
uniform float uRimTint;
// Turns the light around the bubble, in radians, clockwise (0: from the upper left).
uniform float uLightTurn;
varying vec3 vNormalView;
varying vec3 vViewPosition;
varying vec3 vLocal;

vec3 saturated(vec3 color, float amount) {
  float luma = dot(color, vec3(0.2126, 0.7152, 0.0722));
  return clamp(mix(vec3(luma), color, amount), 0.0, 1.0);
}

// The colors here are linear. The screen blends display values, so each layer changes to display values first.
vec3 toScreen(vec3 color) {
  return linearToOutputTexel(vec4(clamp(color, 0.0, 1.0), 1.0)).rgb;
}

void main() {
  vec3 normal = normalize(vNormalView);
  vec3 view = normalize(vViewPosition);
  // Turning the normal and the view together is the same as turning every light.
  mat2 turn = mat2(cos(uLightTurn), sin(uLightTurn), -sin(uLightTurn), cos(uLightTurn));
  normal.xy = turn * normal.xy;
  view.xy = turn * view.xy;
  float facing = clamp(dot(normal, view), 0.0, 1.0);
  vec3 reflected = reflect(-view, normal);

  // 3 tones that flow slowly into each other, a little lighter toward the top.
  vec3 q = vLocal;
  float flowA = 0.5 + 0.5 * sin(q.x * 1.8 + q.y * 1.2 + uFlowTime * 0.35 + uSeed);
  float flowB = 0.5 + 0.5 * sin(q.y * 2.1 - q.z * 1.4 - uFlowTime * 0.28 + uSeed * 1.9);
  vec3 tint = mix(uColor, uLight, smoothstep(0.35, 0.95, flowA));
  tint = mix(tint, uDeep, smoothstep(0.45, 1.0, flowB) * 0.8);
  tint = mix(tint, uLight, smoothstep(0.3, 1.0, normal.y) * 0.25);
  tint = saturated(tint, uSaturation);

  // Filter: light absorbed along the glass. Strong color in the thick middle, almost clear at the thin rim.
  float thickness = 0.15 + pow(facing, 0.9);
  vec3 filterColor = mix(vec3(1.0), tint, 1.0 - exp(-uDensity * thickness));

  // Body. Light comes from the upper left, in front.
  vec3 keyLight = normalize(vec3(-0.45, 0.6, 0.65));
  float lit = dot(normal, keyLight);
  float wrap = lit * 0.5 + 0.5;
  // Denser glass has a deeper color. With no density the body is pale.
  float depth = 1.0 - exp(-uDensity * 0.7);
  vec3 body = mix(mix(tint, vec3(1.0), 0.45), tint, depth);
  // The light that crossed the glass glows on the far side, inside the rim.
  float glow = smoothstep(0.2, -0.55, lit) * smoothstep(0.02, 0.45, facing);
  glow = clamp(glow * uInnerGlow, 0.0, 1.0);
  // A deep tone inside the rim, where the glass turns away. Not where the glow is.
  vec3 deepTone = saturated(mix(tint, uDeep, 0.7), uSaturation) * 0.8;
  body = mix(body, deepTone, smoothstep(0.25, 0.9, 1.0 - facing) * 0.8 * depth * (1.0 - glow * 0.7));
  vec3 glowTone = saturated(mix(tint, uLight, 0.55), uSaturation) * 1.25 + 0.07;
  body = mix(body, glowTone, glow);
  // Soft shade: a little lighter toward the light.
  body *= 0.9 + 0.16 * wrap;
  // Lightness of the middle (uCenterShift), not of the rim.
  float middle = smoothstep(0.35, 0.95, facing);
  body = uCenterShift < 0.0 ? body * (1.0 + uCenterShift * middle) : mix(body, vec3(1.0), uCenterShift * middle);
  float bodyAlpha = mix(uEdgeOpacity, uOpacity, smoothstep(0.0, 0.65, facing));

  // Reflections.
  float fresnel = 0.02 + 0.98 * pow(1.0 - facing, 3.0 + uRimTight * 9.0);
  float toward = max(dot(reflected, keyLight), 0.0);
  float softbox = mix(pow(toward, 14.0), smoothstep(0.76, 0.9, toward), uSharpness);
  float glint = pow(max(dot(reflected, normalize(vec3(-0.3, 0.5, 0.8))), 0.0), 140.0);
  float rimLight = pow(max(dot(reflected, normalize(vec3(0.7, -0.25, 0.3))), 0.0), 5.0) * fresnel;
  vec3 shineColor = mix(vec3(1.0), uLight, clamp(rimLight * 1.6, 0.0, 0.75));
  float shine = fresnel * uRimShine + softbox * uSoftHighlight + glint * uGlint + rimLight * uRimLight;
  // The broad highlight reflects the beam of light of the wall, so it gets a part of the beam color.
  vec3 beamTint = mix(vec3(1.0), uBeam, clamp(uBeamAmount, 0.0, 1.0) * 0.55);
  shineColor = mix(shineColor, beamTint, clamp(softbox * uSoftHighlight / max(shine, 0.001), 0.0, 1.0));
  // The rim shine in the color of the task (uRimTint), only its share of the shine.
  vec3 rimTone = saturated(mix(tint, uLight, 0.35), uSaturation) * 1.15 + 0.05;
  shineColor = mix(shineColor, rimTone, uRimTint * clamp(fresnel * uRimShine / max(shine, 0.001), 0.0, 1.0));
  // Softer at the very silhouette, so the rim glows instead of drawing an outline.
  shine *= 1.0 - smoothstep(0.9, 1.0, 1.0 - facing) * 0.6;
  shine = clamp(shine, 0.0, 0.95);

  // Share of what is behind that still shows: not covered by a reflection, not hidden by the body.
  float through = (1.0 - shine) * (1.0 - bodyAlpha);
  if (uPass < 0.5) {
    gl_FragColor = vec4(toScreen(filterColor) * through, 1.0);
  } else {
    gl_FragColor = vec4(toScreen(shineColor) * shine + toScreen(body) * bodyAlpha * (1.0 - shine), 0.0);
  }
}
`

/**
 * Vertex shader of the balloons of the app (bank and "Em foco"), sized to the card (`uSize`, half sizes in CSS
 * pixels), with the homepage breathing waves (kept small). Shape: a capsule with flat top and bottom and round ends
 * (`uBlob` 1, in the bank) or a superellipse (`uRound`: 2 is an ellipsoid, higher is
 * squarer; almost a rectangle in a slot of "Em foco"); a motion moves between the two. `uStretch` pulls the half toward `uStretchDir` out and thin, like wax that
 * drips; `uSquash` squashes and stretches the whole bubble (the wobble when it settles).
 */
export const APP_GLASS_VERTEX = /* glsl */ `
uniform float uTime;
uniform float uDistort;
uniform float uSeed;
uniform vec3 uSize;
uniform float uRound;
uniform float uBlob;
uniform float uIrregular;
uniform vec3 uBlobPhase;
uniform vec2 uStretchDir;
uniform float uStretch;
uniform vec2 uSquash;
varying vec3 vNormalView;
varying vec3 vViewPosition;
varying vec3 vLocal;

// The capsule around the direction p: a segment along x with radius 1, in units of the half height, then back to
// box units (x from -1 to 1), so uSize scales it to the card.
vec3 capsule(vec3 p) {
  float halfLength = max(uSize.x / max(uSize.y, 0.0001) - 1.0, 0.0);
  float t = 1.0 / max(length(p.yz), 0.0001);
  if (abs(p.x * t) > halfLength) {
    vec3 end = vec3(sign(p.x) * halfLength, 0.0, 0.0);
    float b = dot(p, end);
    t = b + sqrt(max(b * b - dot(end, end) + 1.0, 0.0));
  }
  vec3 q = p * t;
  return vec3(q.x / (halfLength + 1.0), q.y, q.z);
}

vec3 shape(vec3 point) {
  vec3 p = normalize(point);
  vec3 a = abs(p);
  float r = pow(pow(a.x, uRound) + pow(a.y, uRound) + pow(a.z, uRound), 1.0 / uRound);
  vec3 base = mix(p / r, capsule(p), uBlob);
  float wave = 0.6 * sin(p.x * 1.6 + uTime * 0.9 + uSeed) * cos(p.y * 1.3 - uTime * 0.7)
    + 0.4 * sin(p.z * 1.4 + p.y * 1.2 + uTime * 0.6 + uSeed * 1.7);
  vec3 q = base * (1.0 + wave * uDistort * 0.35);
  // Uneven outline (uIrregular), like a drop of wax: lobes around the rim, the bubble's own phases.
  float angle = length(p.xy) > 0.0001 ? atan(p.y, p.x) : 0.0;
  float lobes = 0.13 * cos(2.0 * angle)
    + 0.08 * cos(3.0 * angle + uBlobPhase.x)
    + 0.06 * cos(angle + uBlobPhase.y)
    + 0.035 * cos(4.0 * angle + uBlobPhase.z);
  q.xy *= 1.0 + lobes * uIrregular;
  return q;
}

vec3 place(vec3 q) {
  vec3 s = q * uSize;
  s.xy *= uSquash;
  float reach = min(uSize.x, uSize.y);
  float along = dot(q.xy, uStretchDir);
  float lead = smoothstep(-0.3, 1.0, along);
  vec2 across = vec2(-uStretchDir.y, uStretchDir.x);
  float side = dot(s.xy, across);
  s.xy += uStretchDir * lead * lead * uStretch * reach * 1.1;
  s.xy -= across * side * lead * uStretch * 0.4;
  return s;
}

void main() {
  vec3 local = shape(position);
  vec3 displaced = place(local);
  vec3 helper = abs(normal.y) < 0.99 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 tangent = normalize(cross(normal, helper));
  vec3 bitangent = normalize(cross(normal, tangent));
  float offset = 0.01;
  vec3 neighborA = place(shape(position + tangent * offset));
  vec3 neighborB = place(shape(position + bitangent * offset));
  vec3 shapedNormal = normalize(cross(neighborA - displaced, neighborB - displaced));
  if (dot(shapedNormal, normal) < 0.0) shapedNormal = -shapedNormal;

  vLocal = local;
  vec4 viewPosition = modelViewMatrix * vec4(displaced, 1.0);
  vViewPosition = -viewPosition.xyz;
  vNormalView = normalize(normalMatrix * shapedNormal);
  gl_Position = projectionMatrix * viewPosition;
}
`

/** Third draw of a balloon in the homepage style: marks its outline in the alpha channel. */
export const MASK_FRAGMENT = /* glsl */ `
void main() {
  gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
}
`

/**
 * Fragment shader of the balloons of the app, lit like the homepage glass. Every amount comes from the balloon
 * theme (admin, "Balões do sistema"): the body in the vivid task color (deeper on one side, a lighter neighbor tone
 * low on the other, drifting), light from the upper left, a deeper tone toward the lower rim (uDepth), a glow inside
 * on the far side (uInnerGlow), a broad highlight (uHighlight, uSharpness), a small bright point (uGlint), a light
 * rim that draws the outline (uRim, uRimWidth) and a fine grain (uGrain).
 */
export const SOFT_FRAGMENT = /* glsl */ `
uniform float uFlowTime;
uniform float uSeed;
uniform vec3 uColor;
uniform vec3 uLight;
uniform vec3 uDeep;
uniform float uSaturation;
uniform float uDepth;
uniform float uInnerGlow;
uniform float uLightTone;
uniform float uHighlight;
uniform float uSharpness;
uniform float uGlint;
uniform float uRim;
uniform float uRimWidth;
uniform float uGrain;
varying vec3 vNormalView;
varying vec3 vViewPosition;
varying vec3 vLocal;

float grain(vec2 point) {
  return fract(sin(dot(point, vec2(12.9898, 78.233))) * 43758.5453);
}

vec3 saturated(vec3 color, float amount) {
  float luma = dot(color, vec3(0.2126, 0.7152, 0.0722));
  return clamp(mix(vec3(luma), color, amount), 0.0, 1.0);
}

void main() {
  vec3 normal = normalize(vNormalView);
  vec3 view = normalize(vViewPosition);
  float facing = clamp(dot(normal, view), 0.0, 1.0);
  float rim = 1.0 - facing;
  vec3 q = vLocal;

  float flowA = 0.5 + 0.5 * sin(q.x * 1.7 + q.y * 0.9 + uFlowTime * 0.3 + uSeed);
  float flowB = 0.5 + 0.5 * sin(q.x * 1.3 - q.y * 1.6 - uFlowTime * 0.24 + uSeed * 1.9);
  vec3 core = mix(uColor, uDeep, smoothstep(0.35, 1.0, flowB) * 0.5);
  core = mix(core, uLight, smoothstep(0.45, 1.0, flowA) * smoothstep(0.2, -0.9, q.y) * uLightTone);
  core = saturated(core, uSaturation);

  vec3 keyLight = normalize(vec3(-0.45, 0.6, 0.65));
  float lit = dot(normal, keyLight);
  vec3 color = core * (0.8 + 0.32 * (lit * 0.5 + 0.5));
  color = mix(color, saturated(uDeep, uSaturation) * 0.8,
    smoothstep(0.3, 0.9, rim) * (0.3 + 0.4 * max(-normal.y, 0.0)) * uDepth * 1.4);
  float glow = smoothstep(0.15, -0.6, lit) * smoothstep(0.05, 0.5, facing);
  color = mix(color, mix(uLight, vec3(1.0), 0.25), glow * uInnerGlow);

  vec3 reflected = reflect(-view, normal);
  float highlight = pow(max(dot(reflected, keyLight), 0.0), mix(4.0, 40.0, uSharpness));
  color = mix(color, vec3(1.0), clamp(highlight * uHighlight, 0.0, 1.0));
  float glint = pow(max(dot(reflected, normalize(vec3(-0.3, 0.5, 0.8))), 0.0), 140.0);
  color += vec3(1.0) * glint * uGlint;

  vec3 pale = mix(uLight, vec3(1.0), 0.75);
  color = mix(color, pale, smoothstep(1.0 - uRimWidth, 1.0 - uRimWidth * 0.25, rim) * uRim);

  vec3 display = linearToOutputTexel(vec4(clamp(color, 0.0, 1.0), 1.0)).rgb;
  display += (grain(gl_FragCoord.xy) - 0.5) * uGrain;
  gl_FragColor = vec4(clamp(display, 0.0, 1.0), 1.0);
}
`
