export const starVertexShader = /* glsl */ `
  attribute float aSize;
  attribute float aPhase;
  attribute vec3 aColor;

  uniform float uTime;
  uniform float uTreble;
  uniform float uPixelRatio;

  varying vec3 vColor;
  varying float vTwinkle;
  varying float vSize;

  void main() {
    vColor = aColor;
    vSize = aSize;

    float twinkle = 0.72 + 0.28 * sin(uTime * 1.9 + aPhase * 6.2831);
    float trebleSparkle = 1.0 + uTreble * 0.65 * (0.5 + 0.5 * sin(uTime * 7.5 + aPhase * 21.0));
    vTwinkle = twinkle * trebleSparkle;

    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aSize * uPixelRatio * (380.0 / max(-mvPosition.z, 1.0)) * (0.85 + 0.24 * vTwinkle);
    gl_PointSize = clamp(gl_PointSize, 1.0, 48.0);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

export const starFragmentShader = /* glsl */ `
  varying vec3 vColor;
  varying float vTwinkle;
  varying float vSize;

  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv);
    if (d > 0.5) discard;

    float core = exp(-d * 11.5);
    float halo = exp(-d * 4.4) * 0.38;

    // Hubble-style soft 4-point diffraction cross stronger on larger jewel stars
    float crossStrength = smoothstep(1.8, 5.5, vSize);
    float crossX = exp(-abs(uv.y) * 28.0) * exp(-abs(uv.x) * 5.2);
    float crossY = exp(-abs(uv.x) * 28.0) * exp(-abs(uv.y) * 5.2);
    float flare = (crossX + crossY) * (0.14 + 0.42 * crossStrength);

    float alpha = clamp((core + halo + flare) * vTwinkle, 0.0, 1.0);
    vec3 finalColor = mix(vColor, vec3(1.0), core * 0.68);

    gl_FragColor = vec4(finalColor, alpha);
  }
`;

export const galaxyVertexShader = /* glsl */ `
  attribute float aSize;
  attribute float aRandom;
  attribute float aRadius;
  attribute float aAngle;
  attribute float aIsNebula;

  uniform float uTime;
  uniform float uSwirlPhase;
  uniform float uBass;
  uniform float uMid;
  uniform float uTreble;
  uniform float uBeat;
  uniform float uPixelRatio;

  uniform vec3 uCoreColor;
  uniform vec3 uInnerColor;
  uniform vec3 uOuterColor;
  uniform vec3 uNebulaColor;

  varying vec3 vColor;
  varying float vAlpha;
  varying float vIsNebula;

  void main() {
    vIsNebula = aIsNebula;
    float normR = clamp(aRadius / 125.0, 0.0, 1.0);

    // Monotonic Keplerian orbital swirl accelerated smoothly by music
    float speed = 0.24 / (0.32 + normR * 1.35);
    float angle = aAngle + uSwirlPhase * speed;

    // Soften overlapping additive density near the galactic core
    float coreSoften = smoothstep(0.0, 0.28, normR);

    // Radial breathing + spiral shockwave on bass and beats
    float shockwave = sin(aRadius * 0.16 - uTime * 3.6) * (0.4 + uBass * 5.2 + uBeat * 3.8);
    float radialBreath = 1.0 + uBass * 0.1 + uBeat * 0.06;
    float rExpanded = aRadius * radialBreath + shockwave * (0.35 + 0.65 * normR);

    // 3D Vertical harmonic dancing waves along the 4 spiral arms
    float armWave = sin(aAngle * 4.0 + uSwirlPhase * 0.8 + aRadius * 0.09) * (0.55 + uMid * 5.2 + uBass * 3.4) * (0.25 + normR * 0.75);
    float radialRippleY = cos(aRadius * 0.15 - uTime * 3.1) * (0.3 + uBass * 4.0 + uBeat * 3.0) * (0.3 + normR * 0.7);
    float trebleFlutter = sin(aRandom * 25.0 + uTime * 6.5) * uTreble * 1.4;

    vec3 displaced = position;
    displaced.x = cos(angle) * rExpanded;
    displaced.z = sin(angle) * rExpanded;
    displaced.y = position.y * (1.0 + uBass * 0.7 + uBeat * 0.35) + armWave + radialRippleY + trebleFlutter;

    vec3 armCol = mix(uCoreColor, uInnerColor, smoothstep(0.02, 0.28, normR));
    armCol = mix(armCol, uOuterColor, smoothstep(0.28, 0.92, normR));

    // Iridescent nebula cloud pockets intensify with mids & treble
    if (aIsNebula > 0.5) {
      float shift = 0.5 + 0.5 * sin(aRandom * 14.0 + uTime * 0.55);
      armCol = mix(armCol, uNebulaColor, 0.45 + 0.45 * shift);
    }

    float energyGlow = 0.62 + min(0.28, uBass * 0.16 + uBeat * 0.14 + uTreble * 0.08);
    vColor = armCol * energyGlow;

    // Keep additive alpha restrained so loud beats remain colorful rather than blowing out to white
    float baseAlpha = aIsNebula > 0.5
      ? (0.032 + uMid * 0.022) * (0.35 + 0.65 * coreSoften)
      : (0.44 + uTreble * 0.10) * (0.42 + 0.58 * coreSoften);
    vAlpha = baseAlpha * (1.0 - smoothstep(0.78, 1.0, normR) * 0.58);

    vec4 mvPosition = modelViewMatrix * vec4(displaced, 1.0);
    float audioScale = aIsNebula > 0.5
      ? (1.0 + uMid * 0.22 + uBass * 0.14)
      : (1.0 + uTreble * 0.28 + uBeat * 0.18);
    gl_PointSize = aSize * audioScale * uPixelRatio * (340.0 / max(-mvPosition.z, 1.0));
    gl_PointSize = clamp(gl_PointSize, 1.1, aIsNebula > 0.5 ? 58.0 : 20.0);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

export const galaxyFragmentShader = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  varying float vIsNebula;

  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv);
    if (d > 0.5) discard;

    float falloff = vIsNebula > 0.5
      ? pow(1.0 - d * 2.0, 2.4)
      : exp(-d * 8.2);

    float alpha = falloff * vAlpha;
    gl_FragColor = vec4(vColor, alpha);
  }
`;

export const nebulaVeilVertexShader = /* glsl */ `
  varying vec2 vUv;
  uniform float uTime;
  uniform float uBass;
  uniform float uMid;
  uniform float uBeat;

  void main() {
    vUv = uv;
    vec3 pos = position;
    float wave = sin(uv.x * 12.56 + uTime * 1.1) * (1.8 + uMid * 6.5 + uBeat * 3.5);
    float lift = cos(uv.x * 6.28 - uTime * 0.8) * (1.2 + uBass * 5.2);
    float radialPulse = 1.0 + uBass * 0.1 + uBeat * 0.06;
    pos.x *= radialPulse;
    pos.z *= radialPulse;
    pos.y += wave + lift;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

export const nebulaVeilFragmentShader = /* glsl */ `
  varying vec2 vUv;
  uniform float uTime;
  uniform float uMid;
  uniform float uTreble;
  uniform float uBeat;
  uniform vec3 uColorA;
  uniform vec3 uColorB;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p *= 2.03;
      a *= 0.5;
    }
    return v;
  }

  void main() {
    float edgeV = sin(vUv.y * 3.14159);
    float edgeU = smoothstep(0.0, 0.14, vUv.x) * (1.0 - smoothstep(0.86, 1.0, vUv.x));

    float n = fbm(vec2(vUv.x * 8.0 - uTime * 0.14, vUv.y * 3.5 + uTime * 0.08));
    float wisp = pow(n, 1.25);

    vec3 col = mix(uColorA, uColorB, 0.5 + 0.5 * sin(vUv.x * 6.28 + uTime * 0.45));
    col *= 0.68 + uTreble * 0.24 + uBeat * 0.14;

    float alpha = edgeV * edgeU * wisp * (0.09 + uMid * 0.09 + uBeat * 0.05);
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.2));
  }
`;

export const accretionVertexShader = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vPos;

  void main() {
    vUv = uv;
    vPos = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const accretionFragmentShader = /* glsl */ `
  uniform float uTime;
  uniform float uBass;
  uniform float uMid;
  uniform float uBeat;
  uniform vec3 uCoreColor;
  uniform vec3 uAccentColor;

  varying vec2 vUv;
  varying vec3 vPos;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p *= 2.05;
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec2 centered = vUv * 2.0 - 1.0;
    float r = length(centered);
    if (r > 1.0 || r < 0.24) discard;

    float angle = atan(centered.y, centered.x);
    float swirl = angle + (3.2 / (r + 0.25)) - uTime * (0.85 + uMid * 0.65);
    float n1 = fbm(vec2(r * 7.0 - uTime * 0.4, swirl * 1.4));
    float n2 = fbm(vec2(r * 13.0 + uTime * 0.25, swirl * 2.4));
    float plasma = n1 * 0.65 + n2 * 0.35;

    float innerEdge = smoothstep(0.24, 0.36, r);
    float outerFade = 1.0 - smoothstep(0.55, 1.0, r);
    float ringBand = smoothstep(0.25, 0.42, r) * (1.0 - smoothstep(0.42, 0.85, r));

    vec3 col = mix(uAccentColor, uCoreColor, smoothstep(0.25, 0.85, plasma + ringBand * 0.45));
    col *= 0.65 + uBass * 0.24 + uBeat * 0.16;

    float alpha = innerEdge * outerFade * (0.20 + plasma * 0.42);
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.58));
  }
`;

export const atmosphereVertexShader = /* glsl */ `
  varying vec3 vNormalWorld;
  varying vec3 vViewDir;

  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vNormalWorld = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - worldPos.xyz);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

export const atmosphereFragmentShader = /* glsl */ `
  uniform vec3 uColor;
  uniform float uIntensity;
  uniform float uBass;

  varying vec3 vNormalWorld;
  varying vec3 vViewDir;

  void main() {
    float ndotv = clamp(dot(normalize(vNormalWorld), normalize(vViewDir)), 0.0, 1.0);
    float fresnel = pow(1.0 - ndotv, 3.6);
    float glow = fresnel * (uIntensity + uBass * 0.32);
    gl_FragColor = vec4(uColor * 1.15, clamp(glow, 0.0, 0.7));
  }
`;
