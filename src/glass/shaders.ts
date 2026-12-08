import { MAX_BLUR_RADIUS, MAX_GLASS_PANELS } from './constants.js'

/**
 * Optical model adapted from liquid-glass-studio (Charles Yin, MIT):
 * Snell's-law edge factor, per-channel chromatic dispersion, Fresnel rim,
 * angle-based glare, and a separable gaussian blur of the backdrop.
 * Shapes are superellipses (squircle family) so many UI panels can be drawn
 * in one pass. SDF articles by Inigo Quilez informed the distance formulation.
 * https://github.com/iyinchao/liquid-glass-studio
 */

const backgroundLib = /* glsl */ `
uniform vec2 u_resolution;
uniform float u_time;
uniform float u_theme;
uniform int u_bgType;
uniform sampler2D u_image;
uniform vec2 u_imageSize;

vec2 coverUv(vec2 uv, vec2 canvasSize, vec2 imageSize) {
  float canvasAspect = canvasSize.x / max(canvasSize.y, 1.0);
  float imageAspect = imageSize.x / max(imageSize.y, 1.0);
  if (canvasAspect > imageAspect) {
    float scale = imageAspect / canvasAspect;
    uv.y = uv.y * scale + 0.5 - 0.5 * scale;
  } else {
    float scale = canvasAspect / imageAspect;
    uv.x = uv.x * scale + 0.5 - 0.5 * scale;
  }
  return uv;
}

vec3 gradientBackground(vec2 uv, float time, float theme) {
  vec2 p = uv;
  float t = time * 0.12;
  vec3 sky = mix(vec3(0.80, 0.90, 0.98), vec3(0.07, 0.10, 0.20), theme);
  vec3 bloom = mix(vec3(0.98, 0.84, 0.90), vec3(0.28, 0.12, 0.30), theme);
  vec3 mist = mix(vec3(0.86, 0.90, 0.99), vec3(0.10, 0.18, 0.28), theme);
  vec3 dune = mix(vec3(0.98, 0.93, 0.84), vec3(0.18, 0.14, 0.16), theme);
  float wash = sin(p.x * 1.6 + t) * cos(p.y * 1.2 - t * 0.6);
  vec3 col = mix(sky, bloom, smoothstep(-0.6, 0.85, wash));
  col = mix(col, mist, 0.45 * smoothstep(-0.3, 0.9, sin((p.x - p.y) * 1.3 - t * 0.4)));
  vec2 glow = vec2(0.72 + 0.06 * sin(t * 0.8), 0.38 + 0.04 * cos(t * 0.6));
  col = mix(col, dune, exp(-dot(p - glow, p - glow) * 2.4));
  float horizon = exp(-pow(p.y - (0.58 + 0.03 * sin(t)), 2.0) * 14.0);
  col = mix(col, mix(vec3(1.0, 0.90, 0.82), vec3(0.55, 0.42, 0.78), theme), horizon * 0.55);
  return clamp(col, 0.0, 1.0);
}

vec3 sampleBackground(vec2 uv) {
  if (u_bgType == 1 && u_imageSize.x > 1.0) {
    return texture(u_image, coverUv(uv, u_resolution, u_imageSize)).rgb;
  }
  if (u_bgType == 2) {
    return gradientBackground(uv, u_time, u_theme);
  }
  return mix(vec3(0.965, 0.968, 0.974), vec3(0.086, 0.088, 0.096), u_theme);
}
`

export const vertexShader = /* glsl */ `#version 300 es
layout(location = 0) in vec2 a_position;
out vec2 v_uv;
void main() {
  v_uv = a_position * 0.5 + 0.5;
  gl_Position = vec4(a_position, 0.0, 1.0);
}
`

export const backgroundFragment = /* glsl */ `#version 300 es
precision highp float;
in vec2 v_uv;
out vec4 fragColor;
${backgroundLib}
void main() {
  fragColor = vec4(sampleBackground(v_uv), 1.0);
}
`

export const blurFragment = /* glsl */ `#version 300 es
precision highp float;
in vec2 v_uv;
out vec4 fragColor;
uniform sampler2D u_source;
uniform vec2 u_texel;
uniform int u_radius;
uniform vec2 u_direction;
uniform float u_weights[${MAX_BLUR_RADIUS + 1}];
void main() {
  vec4 color = texture(u_source, v_uv) * u_weights[0];
  for (int i = 1; i <= ${MAX_BLUR_RADIUS}; i++) {
    if (i > u_radius) {
      break;
    }
    vec2 offset = u_direction * u_texel * float(i);
    color += texture(u_source, v_uv + offset) * u_weights[i];
    color += texture(u_source, v_uv - offset) * u_weights[i];
  }
  fragColor = color;
}
`

export const glassFragment = /* glsl */ `#version 300 es
precision highp float;
const float PI = 3.14159265359;
const float N_R = 1.0 - 0.02;
const float N_G = 1.0;
const float N_B = 1.0 + 0.02;
const int MAX_PANELS = ${MAX_GLASS_PANELS};

in vec2 v_uv;
out vec4 fragColor;

uniform sampler2D u_blurredBg;
uniform float u_dpr;
uniform vec4 u_rects[MAX_PANELS];
uniform vec4 u_extras[MAX_PANELS];
uniform int u_count;
uniform float u_refThickness;
uniform float u_refDistance;
uniform float u_refFactor;
uniform float u_refDispersion;
uniform float u_refFresnelRange;
uniform float u_refFresnelFactor;
uniform float u_refFresnelHardness;
uniform float u_glareAngle;
uniform float u_glareFactor;
uniform float u_glareRange;
uniform float u_glareHardness;
uniform float u_glareConvergence;
uniform float u_glareOppositeFactor;
uniform float u_darkEdgeWidth;
uniform float u_darkEdgeFactor;
uniform vec4 u_tint;
uniform float u_shadow;
uniform float u_scrim;
uniform vec2 u_cursor;
uniform float u_cursorRadius;
uniform vec2 u_cursorStretch;
uniform float u_merge;
uniform float u_layer;

${backgroundLib}

float safeAsin(float x) {
  return asin(clamp(x, -1.0, 1.0));
}

float sdBox(vec2 p, vec2 b) {
  vec2 d = abs(p) - b;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}

float smin(float a, float b, float k) {
  if (k <= 0.0) {
    return min(a, b);
  }
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

float sdRoundedBox(vec2 p, vec2 b, float r) {
  r = clamp(r, 0.0, min(b.x, b.y));
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

float sdCursor(vec2 frag) {
  if (u_cursorRadius <= 1.0) {
    return 1e5;
  }
  vec2 p = frag - u_cursor;
  float stretch = length(u_cursorStretch);
  vec2 axis = stretch > 0.5 ? u_cursorStretch / stretch : vec2(1.0, 0.0);
  float along = dot(p, axis);
  float across = length(p - axis * along);
  float rx = u_cursorRadius + stretch;
  float ry = u_cursorRadius * 0.86;
  vec2 q = vec2(along / max(rx, 1.0), across / max(ry, 1.0));
  return (length(q) - 1.0) * min(rx, ry);
}

float panelDistance(vec2 frag, int index) {
  vec4 rect = u_rects[index];
  return sdRoundedBox(frag - rect.xy, rect.zw, u_extras[index].x);
}

float bodyDistance(vec2 frag) {
  bool popupLayer = u_layer > 0.5;
  float dist = sdCursor(frag);
  float reach = max(u_merge, 1.0);
  for (int i = 0; i < MAX_PANELS; i++) {
    if (i >= u_count) {
      break;
    }
    bool popup = u_extras[i].y > 0.5;
    if (popup != popupLayer) {
      continue;
    }
    vec2 p = frag - u_rects[i].xy;
    float box = sdBox(p, u_rects[i].zw);
    if (box > dist + reach && box > 0.0) {
      continue;
    }
    dist = smin(dist, panelDistance(frag, i), u_merge);
  }
  return dist;
}

float modalDistance(vec2 frag) {
  float dist = 1e5;
  bool found = false;
  float reach = max(u_merge, 1.0);
  for (int i = 0; i < MAX_PANELS; i++) {
    if (i >= u_count) {
      break;
    }
    if (u_extras[i].y < 0.5) {
      continue;
    }
    float next = panelDistance(frag, i);
    if (!found) {
      dist = next;
      found = true;
    } else if (next < dist + reach) {
      dist = smin(dist, next, u_merge * 0.45);
    }
  }
  return dist;
}

vec2 fieldNormal(vec2 frag, float modal) {
  vec2 step = vec2(1.25, 0.0);
  float dx = (modal > 0.5 ? modalDistance(frag + step.xy) : bodyDistance(frag + step.xy)) -
    (modal > 0.5 ? modalDistance(frag - step.xy) : bodyDistance(frag - step.xy));
  float dy = (modal > 0.5 ? modalDistance(frag + step.yx) : bodyDistance(frag + step.yx)) -
    (modal > 0.5 ? modalDistance(frag - step.yx) : bodyDistance(frag - step.yx));
  vec2 g = vec2(dx, dy);
  return length(g) > 1e-4 ? normalize(g) : vec2(0.0, 1.0);
}

vec3 sampleDispersion(vec2 uv, vec2 offset, float factor, float sharpMix) {
  vec2 red = offset * (1.0 - (N_R - 1.0) * factor);
  vec2 green = offset * (1.0 - (N_G - 1.0) * factor);
  vec2 blue = offset * (1.0 - (N_B - 1.0) * factor);
  float r = mix(texture(u_blurredBg, uv + red).r, sampleBackground(uv + red).r, sharpMix);
  float g = mix(texture(u_blurredBg, uv + green).g, sampleBackground(uv + green).g, sharpMix);
  float b = mix(texture(u_blurredBg, uv + blue).b, sampleBackground(uv + blue).b, sharpMix);
  return vec3(r, g, b);
}

// Pill bevel from ybouane/liquidglass: height rises on a half-circle from the
// outline, then stays flat. That is the liquid-glass cross-section (rim lens,
// level center), not a melted blob.
float bevelHeight(float d, float zR) {
  if (d <= 0.0) {
    return 0.0;
  }
  if (d >= zR) {
    return zR;
  }
  return sqrt(max(d * (2.0 * zR - d), 0.0));
}

void nearestPanel(vec2 frag, out float sdf, out int index) {
  sdf = 1e5;
  index = 0;
  bool popupLayer = u_layer > 0.5;
  for (int i = 0; i < MAX_PANELS; i++) {
    if (i >= u_count) {
      break;
    }
    if ((u_extras[i].y > 0.5) != popupLayer) {
      continue;
    }
    float dist = panelDistance(frag, i);
    if (dist < sdf) {
      sdf = dist;
      index = i;
    }
  }
}

vec4 shadePanel(vec2 frag, int index, float sdf) {
  vec4 rect = u_rects[index];
  vec2 local = frag - rect.xy;
  vec2 halfSize = max(rect.zw, vec2(1.0));
  float radius = min(u_extras[index].x, min(halfSize.x, halfSize.y));
  float zR = min(32.0 * u_dpr, min(halfSize.x, halfSize.y) * 0.92);
  float inside = max(-sdf, 0.0);
  float probe = 2.0;
  float hC = bevelHeight(inside, zR);
  float hR = bevelHeight(max(-sdRoundedBox(local + vec2(probe, 0.0), halfSize, radius), 0.0), zR);
  float hL = bevelHeight(max(-sdRoundedBox(local - vec2(probe, 0.0), halfSize, radius), 0.0), zR);
  float hU = bevelHeight(max(-sdRoundedBox(local + vec2(0.0, probe), halfSize, radius), 0.0), zR);
  float hD = bevelHeight(max(-sdRoundedBox(local - vec2(0.0, probe), halfSize, radius), 0.0), zR);
  vec2 slope = vec2(hR - hL, hU - hD) / (2.0 * probe);
  vec3 normal = normalize(vec3(-slope, 1.0));
  vec2 pxToUV = 1.0 / u_resolution;
  float refract = 1.0 - 1.0 / 1.5;
  float thick = hC / max(zR, 1.0);
  vec2 refrPx = slope * refract * (2.0 + thick * 0.45) * 16.0;
  vec2 base = v_uv + refrPx * pxToUV;
  float edge = smoothstep(zR, zR * 0.2, inside);
  float ca = (0.7 + edge * 1.1) * u_dpr;
  vec2 caOffset = normal.xy * ca * pxToUV;
  vec3 sharp = vec3(
    sampleBackground(base + caOffset).r,
    sampleBackground(base).g,
    sampleBackground(base - caOffset).b
  );
  vec3 blurred = vec3(
    texture(u_blurredBg, base + caOffset).r,
    texture(u_blurredBg, base).g,
    texture(u_blurredBg, base - caOffset).b
  );
  vec3 color = mix(sharp, blurred, 0.55 + (1.0 - edge) * 0.25);
  color = mix(color, mix(vec3(1.0), vec3(0.9, 0.92, 0.96), u_theme), 0.2);
  float fresnel = pow(clamp(1.0 - abs(normal.z), 0.0, 1.0), 3.0);
  vec3 viewDir = vec3(0.0, 0.0, 1.0);
  float spec = pow(max(dot(normal, normalize(normalize(vec3(0.3, 0.8, 1.0)) + viewDir)), 0.0), 70.0);
  spec += pow(max(dot(normal, normalize(normalize(vec3(0.0, 0.95, 0.4)) + viewDir)), 0.0), 100.0) * 0.4;
  float rim = smoothstep(-3.2 * u_dpr, -1.3 * u_dpr, sdf) * (1.0 - smoothstep(-0.15, 0.55, sdf));
  float top = clamp(0.3 + 0.7 * (local.y / halfSize.y), 0.0, 1.0);
  vec3 fin = color;
  fin += vec3(spec * 0.62);
  fin += vec3(fresnel * 0.2);
  fin += vec3(rim * (0.22 + 0.78 * top) * 0.5);
  float innerShade = smoothstep(-9.0 * u_dpr, -1.2 * u_dpr, sdf) * (1.0 - smoothstep(-1.0, 0.45, sdf));
  fin *= 1.0 - innerShade * (0.06 + 0.2 * (1.0 - top));
  float mask = 1.0 - smoothstep(-1.0, 0.7, sdf);
  return vec4(clamp(fin, 0.0, 1.0), mask);
}

void main() {
  float sdf = 1e5;
  int index = 0;
  nearestPanel(gl_FragCoord.xy, sdf, index);
  if (u_count < 1 || sdf > 64.0 * u_dpr) {
    fragColor = u_layer > 0.5 ? vec4(0.0) : vec4(sampleBackground(v_uv), 1.0);
    return;
  }
  if (sdf > 0.6) {
    float spread = 16.0 * u_dpr;
    float shadow = exp(-sdf * sdf / max(spread * spread, 1.0)) * 0.28;
    if (u_layer > 0.5) {
      fragColor = vec4(0.0, 0.0, 0.0, shadow);
      return;
    }
    vec3 bg = sampleBackground(v_uv) * (1.0 - shadow);
    fragColor = vec4(bg, 1.0);
    return;
  }
  vec4 glass = shadePanel(gl_FragCoord.xy, index, sdf);
  if (any(isnan(glass))) {
    glass = vec4(1.0, 1.0, 1.0, glass.a);
  }
  if (u_layer > 0.5) {
    fragColor = glass;
    return;
  }
  vec3 bg = sampleBackground(v_uv);
  fragColor = vec4(mix(bg, glass.rgb, glass.a), 1.0);
}
`
