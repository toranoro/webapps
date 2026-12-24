(function (global) {
  'use strict';

  var Xmas = global.XmasApp = global.XmasApp || {};
  var M = Xmas.Mat4;

  // Main stylized PBR-ish Christmas shader (moonlight + hemisphere + sleigh lantern + rim glow + fog)
  var VS_MAIN = [
    'attribute vec3 aPos;',
    'attribute vec3 aNrm;',
    'attribute vec2 aUv;',
    'uniform mat4 uVP;',
    'uniform mat4 uModel;',
    'uniform mat3 uNormalMat;',
    'varying vec3 vWorldPos;',
    'varying vec3 vNormal;',
    'varying vec2 vUv;',
    'void main() {',
    '  vec4 wp = uModel * vec4(aPos, 1.0);',
    '  vWorldPos = wp.xyz;',
    '  vNormal = normalize(uNormalMat * aNrm);',
    '  vUv = aUv;',
    '  gl_Position = uVP * wp;',
    '}'
  ].join('\n');

  var FS_MAIN = [
    'precision mediump float;',
    'uniform sampler2D uTex;',
    'uniform vec3 uColor;',
    'uniform vec3 uEmissive;',
    'uniform float uAlpha;',
    'uniform vec3 uCamPos;',
    'uniform vec3 uMoonDir;',
    'uniform vec3 uLanternPos;',
    'uniform vec3 uLanternColor;',
    'uniform vec3 uRudolphPos;',
    'uniform float uRudolphPower;',
    'uniform float uCloud;',
    'uniform vec3 uFogColor;',
    'uniform float uFogStart;',
    'uniform float uFogEnd;',
    'uniform float uShininess;',
    'varying vec3 vWorldPos;',
    'varying vec3 vNormal;',
    'varying vec2 vUv;',
    'void main() {',
    '  vec4 texCol = texture2D(uTex, vUv);',
    '  vec3 base = texCol.rgb * uColor;',
    '  vec3 N = normalize(vNormal);',
    '  vec3 V = normalize(uCamPos - vWorldPos);',
    '  vec3 L = normalize(uMoonDir);',
    '',
    '  // Hemisphere sky/snow bounce ambient (cozy snowy cloud-night, never pitch black!)',
    '  float hemi = N.y * 0.5 + 0.5;',
    '  vec3 clearAmb = mix(vec3(0.16, 0.19, 0.30), vec3(0.32, 0.42, 0.64), hemi);',
    '  vec3 darkAmb  = mix(vec3(0.085, 0.105, 0.215), vec3(0.145, 0.185, 0.340), hemi);',
    '  vec3 ambient = mix(clearAmb, darkAmb, uCloud);',
    '',
    '  // Moonlight diffuse + crisp cool specular (softly diffused by fluffy snow clouds)',
    '  float moonVis = 1.0 - uCloud * 0.65;',
    '  float diff = max(dot(N, L), 0.0);',
    '  vec3 H = normalize(L + V);',
    '  float spec = pow(max(dot(N, H), 0.0), uShininess) * 0.25;',
    '  vec3 moonLight = (vec3(0.82, 0.90, 1.0) * diff * 0.72 + vec3(0.75, 0.88, 1.0) * spec) * moonVis;',
    '',
    '  // Warm golden sleigh lantern dynamic point light',
    '  vec3 lp = uLanternPos - vWorldPos;',
    '  float lDist = length(lp);',
    '  float lAtt = 1.0 / (1.0 + 0.032 * lDist * lDist);',
    '  float lDiff = max(dot(N, lp / max(lDist, 0.001)), 0.0);',
    '  vec3 lantern = uLanternColor * (lDiff * 0.95 + 0.18) * lAtt * mix(1.45, 1.25, uCloud);',
    '',
    '  // Rudolph glowing nose light: cozy storybook warm peach-gold with gentle rosy blush!',
    '  vec3 rp = uRudolphPos - vWorldPos;',
    '  float rDist = length(rp);',
    '  vec3 toFrag = normalize(vWorldPos - uRudolphPos + vec3(0.0, 0.0, -0.001));',
    '  // Soft forward guiding glow along -Z onto the snowy street',
    '  float cone = smoothstep(0.0, 0.85, dot(toFrag, normalize(vec3(0.0, -0.26, -1.0))));',
    '  float rAtt = 1.0 / (1.0 + 0.015 * rDist * rDist);',
    '  float rDiff = max(dot(N, rp / max(rDist, 0.001)), 0.0);',
    '  float rHalo = 1.0 / (1.0 + 0.075 * rDist * rDist);',
    '  // Gentle rosy tint right by Rudolph, golden honey-warmth across the snowy village!',
    '  vec3 rNear = vec3(1.0, 0.56, 0.46);',
    '  vec3 rWarm = vec3(1.0, 0.82, 0.54);',
    '  vec3 rCol = mix(rNear, rWarm, clamp(rDist / 9.0, 0.0, 1.0));',
    '  vec3 rudolphLight = rCol * ((rDiff * 0.72 + 0.36) * rAtt * (0.30 + 1.45 * cone) + rHalo * 0.65) * uRudolphPower;',
    '',
    '  // Subtle storybook moon rim light',
    '  float rim = pow(1.0 - max(dot(N, V), 0.0), 3.0) * 0.28 * moonVis;',
    '  vec3 rimCol = vec3(0.55, 0.75, 1.0) * rim;',
    '',
    '  // Keep warm emissive windows/stars glowing brightly through dark clouds!',
    '  vec3 lit = base * (ambient + moonLight + lantern + rudolphLight) + rimCol + uEmissive * (1.0 + uCloud * 0.28);',
    '',
    '  // Atmospheric twilight / cloud distance fog (still reveals nearby red-nose glow)',
    '  float dist = length(uCamPos - vWorldPos);',
    '  float fogFactor = clamp((dist - uFogStart) / (uFogEnd - uFogStart), 0.0, 1.0);',
    '  float fogAmt = fogFactor * fogFactor;',
    '  // Slightly pierce fog right inside Rudolph nose halo beam',
    '  float pierce = clamp(uRudolphPower * cone * rAtt * 0.65, 0.0, 0.60);',
    '  vec3 finalCol = mix(lit, uFogColor, fogAmt * (1.0 - pierce));',
    '  gl_FragColor = vec4(finalCol, texCol.a * uAlpha);',
    '}'
  ].join('\n');

  // Night sky gradient quad with twinkling stars & soft aurora band
  var VS_SKY = [
    'attribute vec2 aPos;',
    'varying vec2 vUv;',
    'void main() {',
    '  vUv = aPos * 0.5 + 0.5;',
    '  gl_Position = vec4(aPos, 0.9999, 1.0);',
    '}'
  ].join('\n');

  var FS_SKY = [
    'precision mediump float;',
    'uniform float uTime;',
    'uniform float uAspect;',
    'uniform float uCloud;',
    'varying vec2 vUv;',
    'float hash(vec2 p) {',
    '  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);',
    '}',
    'void main() {',
    '  vec3 zenith  = vec3(0.035, 0.055, 0.155);',
    '  vec3 midSky  = vec3(0.075, 0.135, 0.295);',
    '  vec3 horizon = vec3(0.165, 0.245, 0.425);',
    '  float h = clamp(vUv.y, 0.0, 1.0);',
    '  vec3 col = mix(horizon, midSky, smoothstep(0.0, 0.48, h));',
    '  col = mix(col, zenith, smoothstep(0.45, 1.0, h));',
    '',
    '  // Soft northern lights aurora ribbon',
    '  float ax = vUv.x * 3.8 + sin(vUv.y * 5.0 + uTime * 0.18) * 0.35;',
    '  float wave = sin(ax * 2.1 + uTime * 0.22) * 0.055 + 0.72;',
    '  float band = exp(-pow((vUv.y - wave) * 7.5, 2.0));',
    '  float curtain = 0.5 + 0.5 * sin(vUv.x * 14.0 - uTime * 0.35);',
    '  vec3 auroraCol = mix(vec3(0.14, 0.88, 0.66), vec3(0.32, 0.58, 0.98), curtain);',
    '  col += auroraCol * band * (0.24 + 0.12 * curtain) * smoothstep(0.38, 0.70, h) * (1.0 - uCloud * 0.90);',
    '',
    '  // Glowing full moon in upper right-center sky',
    '  vec2 moonUv = vec2(0.74, 0.79);',
    '  vec2 d = (vUv - moonUv) * vec2(uAspect, 1.0);',
    '  float mr = length(d);',
    '  float moonGlow = exp(-mr * 4.4) * 0.48 + exp(-mr * 14.0) * 0.55;',
    '  col += vec3(1.0, 0.94, 0.76) * moonGlow * (1.0 - uCloud * 0.85);',
    '  float moonDisc = 1.0 - smoothstep(0.052, 0.058, mr);',
    '  col = mix(col, vec3(1.0, 0.98, 0.88), moonDisc * (1.0 - uCloud * 0.92));',
    '',
    '  // Procedural twinkling stars in upper sky',
    '  if (h > 0.24) {',
    '    vec2 grid = floor(vUv * vec2(96.0, 62.0));',
    '    float rnd = hash(grid);',
    '    if (rnd > 0.974) {',
    '      vec2 cell = fract(vUv * vec2(96.0, 62.0)) - 0.5;',
    '      float sd = length(cell);',
    '      float twinkle = 0.55 + 0.45 * sin(uTime * (2.2 + rnd * 4.0) + rnd * 40.0);',
    '      float star = smoothstep(0.26, 0.03, sd) * twinkle * smoothstep(0.24, 0.5, h);',
    '      col += vec3(1.0, 0.97, 0.88) * star * (1.0 - uCloud * 0.94);',
    '    }',
    '  }',
    '',
    '  // Soft dreamy snowy night clouds veiling the sky (cozy indigo-blue, never spooky black!)',
    '  if (uCloud > 0.01) {',
    '    float c1 = 0.5 + 0.5 * sin(vUv.x * 7.5 + uTime * 0.38 + sin(vUv.y * 5.0) * 1.1);',
    '    float c2 = 0.5 + 0.5 * sin(vUv.x * 13.0 - uTime * 0.24 + vUv.y * 8.0);',
    '    vec3 cloudCol = mix(vec3(0.075, 0.100, 0.205), vec3(0.145, 0.185, 0.320), c1 * 0.65 + c2 * 0.35);',
    '    col = mix(col, cloudCol, uCloud * 0.84);',
    '  }',
    '',
    '  gl_FragColor = vec4(col, 1.0);',
    '}'
  ].join('\n');

  // Lightweight glowing point particles shader (snow, stardust, gift fireworks)
  var VS_PTS = [
    'attribute vec3 aPos;',
    'attribute vec3 aColor;',
    'attribute float aSize;',
    'uniform mat4 uVP;',
    'uniform float uPixelRatio;',
    'varying vec3 vColor;',
    'void main() {',
    '  vColor = aColor;',
    '  vec4 clip = uVP * vec4(aPos, 1.0);',
    '  gl_Position = clip;',
    '  gl_PointSize = clamp((aSize * uPixelRatio) / max(clip.w, 1.0), 2.0, 48.0);',
    '}'
  ].join('\n');

  var FS_PTS = [
    'precision mediump float;',
    'varying vec3 vColor;',
    'uniform float uAlpha;',
    'void main() {',
    '  vec2 c = gl_PointCoord - 0.5;',
    '  float d = length(c);',
    '  if (d > 0.5) discard;',
    '  float soft = pow(1.0 - d * 2.0, 1.6);',
    '  gl_FragColor = vec4(vColor, soft * uAlpha);',
    '}'
  ].join('\n');

  function compileShader(gl, type, src) {
    var sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      var err = gl.getShaderInfoLog(sh);
      console.error('Shader compile error:', err);
      throw new Error('Shader compile failed: ' + err);
    }
    return sh;
  }

  function createProgram(gl, vsSrc, fsSrc) {
    var prog = gl.createProgram();
    gl.attachShader(prog, compileShader(gl, gl.VERTEX_SHADER, vsSrc));
    gl.attachShader(prog, compileShader(gl, gl.FRAGMENT_SHADER, fsSrc));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      throw new Error('Program link failed: ' + gl.getProgramInfoLog(prog));
    }
    return prog;
  }

  function Renderer(canvas) {
    this.canvas = canvas;
    var gl = canvas.getContext('webgl', {
      alpha: false,
      antialias: true,
      depth: true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false
    }) || canvas.getContext('experimental-webgl');

    if (!gl) {
      throw new Error('WebGLがサポートされていないか、無効になっています。');
    }

    this.gl = gl;
    this.pixelRatio = 1;
    this.width = 1;
    this.height = 1;

    this.meshes = Xmas.buildMeshes(gl);
    this.textures = Xmas.buildTextures(gl);

    // Main shader program
    this.progMain = createProgram(gl, VS_MAIN, FS_MAIN);
    this.mainLoc = {
      aPos: gl.getAttribLocation(this.progMain, 'aPos'),
      aNrm: gl.getAttribLocation(this.progMain, 'aNrm'),
      aUv: gl.getAttribLocation(this.progMain, 'aUv'),
      uVP: gl.getUniformLocation(this.progMain, 'uVP'),
      uModel: gl.getUniformLocation(this.progMain, 'uModel'),
      uNormalMat: gl.getUniformLocation(this.progMain, 'uNormalMat'),
      uTex: gl.getUniformLocation(this.progMain, 'uTex'),
      uColor: gl.getUniformLocation(this.progMain, 'uColor'),
      uEmissive: gl.getUniformLocation(this.progMain, 'uEmissive'),
      uAlpha: gl.getUniformLocation(this.progMain, 'uAlpha'),
      uCamPos: gl.getUniformLocation(this.progMain, 'uCamPos'),
      uMoonDir: gl.getUniformLocation(this.progMain, 'uMoonDir'),
      uLanternPos: gl.getUniformLocation(this.progMain, 'uLanternPos'),
      uLanternColor: gl.getUniformLocation(this.progMain, 'uLanternColor'),
      uRudolphPos: gl.getUniformLocation(this.progMain, 'uRudolphPos'),
      uRudolphPower: gl.getUniformLocation(this.progMain, 'uRudolphPower'),
      uCloud: gl.getUniformLocation(this.progMain, 'uCloud'),
      uFogColor: gl.getUniformLocation(this.progMain, 'uFogColor'),
      uFogStart: gl.getUniformLocation(this.progMain, 'uFogStart'),
      uFogEnd: gl.getUniformLocation(this.progMain, 'uFogEnd'),
      uShininess: gl.getUniformLocation(this.progMain, 'uShininess')
    };

    // Sky quad program
    this.progSky = createProgram(gl, VS_SKY, FS_SKY);
    this.skyLoc = {
      aPos: gl.getAttribLocation(this.progSky, 'aPos'),
      uTime: gl.getUniformLocation(this.progSky, 'uTime'),
      uAspect: gl.getUniformLocation(this.progSky, 'uAspect'),
      uCloud: gl.getUniformLocation(this.progSky, 'uCloud')
    };
    this.skyBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.skyBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]), gl.STATIC_DRAW);

    // Points particle program
    this.progPts = createProgram(gl, VS_PTS, FS_PTS);
    this.ptsLoc = {
      aPos: gl.getAttribLocation(this.progPts, 'aPos'),
      aColor: gl.getAttribLocation(this.progPts, 'aColor'),
      aSize: gl.getAttribLocation(this.progPts, 'aSize'),
      uVP: gl.getUniformLocation(this.progPts, 'uVP'),
      uPixelRatio: gl.getUniformLocation(this.progPts, 'uPixelRatio'),
      uAlpha: gl.getUniformLocation(this.progPts, 'uAlpha')
    };
    this.ptPosBuf = gl.createBuffer();
    this.ptColBuf = gl.createBuffer();
    this.ptSizeBuf = gl.createBuffer();

    // Scratch matrices
    this.proj = M.create();
    this.view = M.create();
    this.vp = M.create();
    this.model = M.create();
    this.normalMat = new Float32Array(9);
    this.camPos = [0, 8, 12];
    this.lanternPos = [0, 5, 0];

    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  }

  Renderer.prototype.resize = function (cssW, cssH) {
    var dpr = Math.min(global.devicePixelRatio || 1, 2);
    this.pixelRatio = dpr;
    this.width = Math.max(1, cssW);
    this.height = Math.max(1, cssH);
    this.canvas.width = Math.round(this.width * dpr);
    this.canvas.height = Math.round(this.height * dpr);
    this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
  };

  Renderer.prototype.beginFrame = function (timeSec, eye, target, fovDeg, lanternPos, rudolphPos, cloudLevel, rudolphPower) {
    var gl = this.gl;
    var aspect = this.width / this.height;
    var cloud = Math.max(0, Math.min(1, cloudLevel || 0));
    var rPow = rudolphPower === undefined ? (0.35 + cloud * 1.9) : rudolphPower;
    this.camPos = eye;
    this.lanternPos = lanternPos;

    M.perspective(this.proj, (fovDeg * Math.PI) / 180, aspect, 0.5, 230.0);
    M.lookAt(this.view, eye, target, [0, 1, 0]);
    M.multiply(this.vp, this.proj, this.view);

    gl.clearColor(0.06 * (1 - cloud * 0.72), 0.10 * (1 - cloud * 0.72), 0.22 * (1 - cloud * 0.70), 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    // 1) Draw animated starry sky + aurora + moon (+ rolling cloud veil)
    gl.disable(gl.DEPTH_TEST);
    gl.depthMask(false);
    gl.useProgram(this.progSky);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.skyBuf);
    gl.enableVertexAttribArray(this.skyLoc.aPos);
    gl.vertexAttribPointer(this.skyLoc.aPos, 2, gl.FLOAT, false, 0, 0);
    gl.uniform1f(this.skyLoc.uTime, timeSec);
    gl.uniform1f(this.skyLoc.uAspect, aspect);
    gl.uniform1f(this.skyLoc.uCloud, cloud);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.depthMask(true);
    gl.enable(gl.DEPTH_TEST);

    // 2) Setup main 3D shader uniforms (cozy snowy twilight fog, never spooky pitch black)
    var fogR = 0.155 + (0.095 - 0.155) * cloud;
    var fogG = 0.235 + (0.125 - 0.235) * cloud;
    var fogB = 0.415 + (0.245 - 0.415) * cloud;
    var fogStart = 52.0 + (16.0 - 52.0) * cloud;
    var fogEnd = 155.0 + (68.0 - 155.0) * cloud;

    gl.useProgram(this.progMain);
    gl.uniformMatrix4fv(this.mainLoc.uVP, false, this.vp);
    gl.uniform3fv(this.mainLoc.uCamPos, eye);
    gl.uniform3f(this.mainLoc.uMoonDir, 0.45, 0.65, -0.60);
    gl.uniform3fv(this.mainLoc.uLanternPos, lanternPos);
    gl.uniform3f(this.mainLoc.uLanternColor, 1.0, 0.78, 0.44);
    gl.uniform3fv(this.mainLoc.uRudolphPos, rudolphPos || lanternPos);
    gl.uniform1f(this.mainLoc.uRudolphPower, rPow);
    gl.uniform1f(this.mainLoc.uCloud, cloud);
    gl.uniform3f(this.mainLoc.uFogColor, fogR, fogG, fogB);
    gl.uniform1f(this.mainLoc.uFogStart, fogStart);
    gl.uniform1f(this.mainLoc.uFogEnd, fogEnd);
    gl.uniform1i(this.mainLoc.uTex, 0);
    gl.activeTexture(gl.TEXTURE0);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  };

  Renderer.prototype.drawMesh = function (mesh, tex, tx, ty, tz, rx, ry, rz, sx, sy, sz, color, emissive, alpha, shininess) {
    var gl = this.gl;
    var loc = this.mainLoc;
    M.fromTRS(this.model, tx, ty, tz, rx, ry, rz, sx, sy, sz);
    M.normalFromMat4(this.normalMat, this.model);

    gl.bindTexture(gl.TEXTURE_2D, tex || this.textures.white);
    gl.uniformMatrix4fv(loc.uModel, false, this.model);
    gl.uniformMatrix3fv(loc.uNormalMat, false, this.normalMat);

    if (color) gl.uniform3f(loc.uColor, color[0], color[1], color[2]);
    else gl.uniform3f(loc.uColor, 1, 1, 1);

    if (emissive) gl.uniform3f(loc.uEmissive, emissive[0], emissive[1], emissive[2]);
    else gl.uniform3f(loc.uEmissive, 0, 0, 0);

    gl.uniform1f(loc.uAlpha, alpha === undefined ? 1.0 : alpha);
    gl.uniform1f(loc.uShininess, shininess === undefined ? 22.0 : shininess);

    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.pos);
    gl.enableVertexAttribArray(loc.aPos);
    gl.vertexAttribPointer(loc.aPos, 3, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.nrm);
    gl.enableVertexAttribArray(loc.aNrm);
    gl.vertexAttribPointer(loc.aNrm, 3, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.uv);
    gl.enableVertexAttribArray(loc.aUv);
    gl.vertexAttribPointer(loc.aUv, 2, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.idx);
    gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
  };

  Renderer.prototype.drawPoints = function (positions, colors, sizes, count, alpha, additive) {
    if (count <= 0) return;
    var gl = this.gl;
    var loc = this.ptsLoc;

    gl.depthMask(false);
    gl.blendFunc(gl.SRC_ALPHA, additive ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(this.progPts);
    gl.uniformMatrix4fv(loc.uVP, false, this.vp);
    gl.uniform1f(loc.uPixelRatio, this.pixelRatio);
    gl.uniform1f(loc.uAlpha, alpha);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.ptPosBuf);
    gl.bufferData(gl.ARRAY_BUFFER, positions.subarray(0, count * 3), gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(loc.aPos);
    gl.vertexAttribPointer(loc.aPos, 3, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.ptColBuf);
    gl.bufferData(gl.ARRAY_BUFFER, colors.subarray(0, count * 3), gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(loc.aColor);
    gl.vertexAttribPointer(loc.aColor, 3, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.ptSizeBuf);
    gl.bufferData(gl.ARRAY_BUFFER, sizes.subarray(0, count), gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(loc.aSize);
    gl.vertexAttribPointer(loc.aSize, 1, gl.FLOAT, false, 0, 0);

    gl.drawArrays(gl.POINTS, 0, count);
    gl.depthMask(true);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  };

  Xmas.Renderer = Renderer;
})(window);
