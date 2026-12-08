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
  vec2 a = vec2(0.22 + 0.08 * sin(time * 0.17), 0.30 + 0.10 * cos(time * 0.13));
  vec2 b = vec2(0.78 + 0.08 * cos(time * 0.11), 0.60 + 0.12 * sin(time * 0.15));
  vec2 c = vec2(0.48 + 0.16 * sin(time * 0.09 + 1.2), 0.78 + 0.06 * cos(time * 0.12));
  vec2 d = vec2(0.64 + 0.10 * cos(time * 0.08), 0.22 + 0.10 * sin(time * 0.10));
  float da = length(p - a);
  float db = length(p - b);
  float dc = length(p - c);
  float dd = length(p - d);
  vec3 lightBase = vec3(0.93, 0.95, 0.98);
  vec3 darkBase = vec3(0.045, 0.055, 0.09);
  vec3 col = mix(lightBase, darkBase, theme);
  col = mix(col, mix(vec3(0.98, 0.76, 0.84), vec3(0.42, 0.16, 0.48), theme), exp(-da * da * 7.0));
  col = mix(col, mix(vec3(0.58, 0.76, 0.99), vec3(0.08, 0.28, 0.52), theme), exp(-db * db * 6.0));
  col = mix(col, mix(vec3(0.78, 0.68, 0.98), vec3(0.16, 0.14, 0.42), theme), exp(-dc * dc * 5.5));
  col = mix(col, mix(vec3(0.99, 0.90, 0.70), vec3(0.46, 0.22, 0.28), theme), exp(-dd * dd * 8.0));
  float grid = max(
    smoothstep(0.07, 0.02, abs(fract(uv.x * 16.0 + time * 0.02) - 0.5)),
    smoothstep(0.07, 0.02, abs(fract(uv.y * 10.0) - 0.5))
  );
  col = mix(col, mix(vec3(0.12, 0.16, 0.28), vec3(0.92), theme), grid * 0.62);
  float disc = smoothstep(0.16, 0.145, length(p - a));
  disc = max(disc, smoothstep(0.12, 0.105, length(p - b)));
  col = mix(col, mix(vec3(0.95, 0.35, 0.45), vec3(0.25, 0.55, 1.0), theme), disc);
  return clamp(col, 0.0, 1.0);
}

vec3 sampleBackground(vec2 uv) {
  if (u_bgType == 1 && u_imageSize.x > 1.0) {
    return texture(u_image, coverUv(uv, u_resolution, u_imageSize)).rgb;
  }
  return gradientBackground(uv, u_time, u_theme);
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
  float dist = sdCursor(frag);
  float reach = max(u_merge, 1.0);
  for (int i = 0; i < MAX_PANELS; i++) {
    if (i >= u_count) {
      break;
    }
    if (u_extras[i].y > 0.5) {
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

vec3 shadeGlass(float sdfPx, vec2 normal) {
  float sdfCss = sdfPx / max(u_dpr, 0.5);
  float inside = max(-sdfCss, 0.0);
  float edgeFactor = 0.0;
  if (inside < u_refThickness) {
    float xRatio = 1.0 - inside / max(u_refThickness, 0.001);
    float thetaI = safeAsin(xRatio * xRatio);
    float thetaT = safeAsin(sin(thetaI) / max(u_refFactor, 1.0));
    float delta = clamp(thetaT - thetaI, -1.2, 1.2);
    edgeFactor = max(-tan(delta), 0.0);
  }
  vec2 aspect = vec2(u_dpr * u_resolution.y / max(u_resolution.x, 1.0), u_dpr);
  vec2 offset = -normal * edgeFactor * u_refDistance * aspect;
  float offsetLen = length(offset);
  if (offsetLen > 0.22) {
    offset *= 0.22 / offsetLen;
  }
  float sharpMix = clamp(edgeFactor, 0.0, 1.0) * 0.94;
  vec3 color = sampleDispersion(v_uv, offset, u_refDispersion, sharpMix);
  float luma = dot(color, vec3(0.2126, 0.7152, 0.0722));
  color = mix(vec3(luma), color, 1.18);
  color = mix(color, u_tint.rgb, u_tint.a);

  float fresnelBase =
    1.0 +
    sdfCss / 1500.0 * pow(500.0 / max(u_refFresnelRange, 1.0), 2.0) +
    u_refFresnelHardness;
  float fresnel = clamp(pow(max(fresnelBase, 0.0), 5.0), 0.0, 1.0);
  color = mix(color, vec3(1.0), fresnel * u_refFresnelFactor);

  float ang = atan(normal.y, normal.x);
  if (ang < 0.0) {
    ang += 2.0 * PI;
  }
  float glareAngle = (ang - PI * 0.25 + u_glareAngle) * 2.0;
  float farside = 0.0;
  if ((glareAngle > PI * 1.5 && glareAngle < PI * 3.5) || glareAngle < PI * -0.5) {
    farside = 1.0;
  }
  float glareAngleFactor =
    (0.5 + sin(glareAngle) * 0.5) *
    (farside > 0.5 ? 1.2 * u_glareOppositeFactor : 1.2) *
    u_glareFactor;
  glareAngleFactor = clamp(pow(max(glareAngleFactor, 0.0), 0.1 + u_glareConvergence * 2.0), 0.0, 1.0);
  float glareBase =
    1.0 + sdfCss / 1500.0 * pow(500.0 / max(u_glareRange, 1.0), 2.0) + u_glareHardness;
  float glareGeo = clamp(pow(max(glareBase, 0.0), 5.0), 0.0, 1.0);
  color = mix(color, vec3(1.0), clamp(glareAngleFactor * glareGeo * 0.42, 0.0, 1.0));

  float rim = 1.0 - smoothstep(0.0, max(u_darkEdgeWidth, 0.001), inside);
  float facing = clamp(dot(normal, normalize(vec2(-0.25, -1.0))), 0.0, 1.0);
  color *= 1.0 - u_darkEdgeFactor * rim * facing * smoothstep(1.5, -0.5, sdfCss);
  return color;
}

void main() {
  float bodySdf = bodyDistance(gl_FragCoord.xy);
  float modalSdf = modalDistance(gl_FragCoord.xy);
  vec2 bodyN = vec2(0.0, 1.0);
  vec2 modalN = vec2(0.0, 1.0);
  if (bodySdf < 96.0 * u_dpr) {
    bodyN = fieldNormal(gl_FragCoord.xy, 0.0);
  }
  if (modalSdf < 96.0 * u_dpr) {
    modalN = fieldNormal(gl_FragCoord.xy, 1.0);
  }
  float bodyWidth = max(fwidth(bodySdf), 0.75);
  float modalWidth = max(fwidth(modalSdf), 0.75);
  bool hasModal = modalSdf < 1e4;

  vec3 color = sampleBackground(v_uv);
  float shadowSdf = hasModal ? min(bodySdf, modalSdf) : bodySdf;
  if (shadowSdf > 0.0 && shadowSdf < 72.0 * u_dpr) {
    color *= 1.0 - exp(-shadowSdf / (16.0 * u_dpr)) * u_shadow;
  }

  if (bodySdf < bodyWidth * 1.5) {
    float coverage = 1.0 - smoothstep(-bodyWidth, bodyWidth, bodySdf);
    color = mix(color, shadeGlass(bodySdf, bodyN), coverage);
  }
  if (hasModal) {
    float outside = smoothstep(-modalWidth, modalWidth * 1.4, modalSdf);
    color = mix(color, color * (1.0 - u_scrim), outside);
    if (modalSdf < modalWidth * 1.5) {
      float coverage = 1.0 - smoothstep(-modalWidth, modalWidth, modalSdf);
      color = mix(color, shadeGlass(modalSdf, modalN), coverage);
    }
  }
  color = clamp(color, 0.0, 1.0);
  if (any(isnan(color))) {
    color = sampleBackground(v_uv);
  }
  fragColor = vec4(color, 1.0);
}
`
