(function (global) {
  'use strict';

  var Xmas = global.XmasApp = global.XmasApp || {};

  // Upload interleaved mesh buffers to WebGL
  function uploadMesh(gl, positions, normals, uvs, indices) {
    var posBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(positions), gl.STATIC_DRAW);

    var nrmBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, nrmBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(normals), gl.STATIC_DRAW);

    var uvBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, uvBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(uvs), gl.STATIC_DRAW);

    var idxBuf = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);

    return {
      pos: posBuf,
      nrm: nrmBuf,
      uv: uvBuf,
      idx: idxBuf,
      count: indices.length
    };
  }

  // Unit cube centered at origin (-0.5..0.5)
  function createBox(gl) {
    var p = [
      // Front (+Z)
      -0.5,-0.5, 0.5,  0.5,-0.5, 0.5,  0.5, 0.5, 0.5, -0.5, 0.5, 0.5,
      // Back (-Z)
       0.5,-0.5,-0.5, -0.5,-0.5,-0.5, -0.5, 0.5,-0.5,  0.5, 0.5,-0.5,
      // Right (+X)
       0.5,-0.5, 0.5,  0.5,-0.5,-0.5,  0.5, 0.5,-0.5,  0.5, 0.5, 0.5,
      // Left (-X)
      -0.5,-0.5,-0.5, -0.5,-0.5, 0.5, -0.5, 0.5, 0.5, -0.5, 0.5,-0.5,
      // Top (+Y)
      -0.5, 0.5, 0.5,  0.5, 0.5, 0.5,  0.5, 0.5,-0.5, -0.5, 0.5,-0.5,
      // Bottom (-Y)
      -0.5,-0.5,-0.5,  0.5,-0.5,-0.5,  0.5,-0.5, 0.5, -0.5,-0.5, 0.5
    ];
    var n = [
      0,0,1, 0,0,1, 0,0,1, 0,0,1,
      0,0,-1, 0,0,-1, 0,0,-1, 0,0,-1,
      1,0,0, 1,0,0, 1,0,0, 1,0,0,
      -1,0,0, -1,0,0, -1,0,0, -1,0,0,
      0,1,0, 0,1,0, 0,1,0, 0,1,0,
      0,-1,0, 0,-1,0, 0,-1,0, 0,-1,0
    ];
    var uv = [
      0,0, 1,0, 1,1, 0,1,
      0,0, 1,0, 1,1, 0,1,
      0,0, 1,0, 1,1, 0,1,
      0,0, 1,0, 1,1, 0,1,
      0,0, 1,0, 1,1, 0,1,
      0,0, 1,0, 1,1, 0,1
    ];
    var idx = [];
    for (var f = 0; f < 6; f++) {
      var o = f * 4;
      idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
    }
    return uploadMesh(gl, p, n, uv, idx);
  }

  // Flat plane on XZ facing +Y (centered at origin, -0.5..0.5)
  function createPlane(gl, uvRepeatX, uvRepeatY) {
    var rx = uvRepeatX || 1;
    var ry = uvRepeatY || 1;
    var p = [-0.5, 0, 0.5,  0.5, 0, 0.5,  0.5, 0, -0.5,  -0.5, 0, -0.5];
    var n = [0,1,0,  0,1,0,  0,1,0,  0,1,0];
    var uv = [0,0,  rx,0,  rx,ry,  0,ry];
    var idx = [0,1,2, 0,2,3];
    return uploadMesh(gl, p, n, uv, idx);
  }

  // Triangular prism roof (ridge along Z axis, base y=0, apex y=1, width -0.5..0.5, depth -0.5..0.5)
  function createRoofPrism(gl) {
    var p = [];
    var n = [];
    var uv = [];
    var idx = [];
    var v = 0;

    function addTri(a, b, c, nx, ny, nz, uva, uvb, uvc) {
      p.push(a[0],a[1],a[2], b[0],b[1],b[2], c[0],c[1],c[2]);
      n.push(nx,ny,nz, nx,ny,nz, nx,ny,nz);
      uv.push(uva[0],uva[1], uvb[0],uvb[1], uvc[0],uvc[1]);
      idx.push(v, v+1, v+2);
      v += 3;
    }

    function addQuad(a, b, c, d, nx, ny, nz) {
      p.push(a[0],a[1],a[2], b[0],b[1],b[2], c[0],c[1],c[2], d[0],d[1],d[2]);
      n.push(nx,ny,nz, nx,ny,nz, nx,ny,nz, nx,ny,nz);
      uv.push(0,0, 1,0, 1,1, 0,1);
      idx.push(v, v+1, v+2, v, v+2, v+3);
      v += 4;
    }

    var fl = [-0.5, 0, 0.5], fr = [0.5, 0, 0.5], fa = [0, 1, 0.5];
    var bl = [-0.5, 0,-0.5], br = [0.5, 0,-0.5], ba = [0, 1,-0.5];

    var len = Math.hypot(1, 0.5);
    var snx = 1 / len, sny = 0.5 / len;

    // Front gable
    addTri(fl, fr, fa, 0, 0, 1, [0,0], [1,0], [0.5,1]);
    // Back gable
    addTri(br, bl, ba, 0, 0, -1, [0,0], [1,0], [0.5,1]);
    // Right slope
    addQuad(fr, br, ba, fa, snx, sny, 0);
    // Left slope
    addQuad(bl, fl, fa, ba, -snx, sny, 0);
    // Bottom
    addQuad(bl, br, fr, fl, 0, -1, 0);

    return uploadMesh(gl, p, n, uv, idx);
  }

  // Cone centered on Y axis, base y=0 radius=0.5, apex y=1
  function createCone(gl, segments) {
    var seg = segments || 12;
    var p = [], n = [], uv = [], idx = [];
    var slopeLen = Math.hypot(0.5, 1.0);
    var ny = 0.5 / slopeLen;
    var nr = 1.0 / slopeLen;

    for (var i = 0; i <= seg; i++) {
      var a = (i / seg) * Math.PI * 2;
      var ca = Math.cos(a), sa = Math.sin(a);
      // Base rim
      p.push(ca * 0.5, 0, sa * 0.5);
      n.push(ca * nr, ny, sa * nr);
      uv.push(i / seg, 0);
      // Apex
      p.push(0, 1, 0);
      n.push(ca * nr, ny, sa * nr);
      uv.push(i / seg, 1);
    }
    for (var j = 0; j < seg; j++) {
      var b0 = j * 2;
      idx.push(b0, b0 + 1, b0 + 2);
    }
    // Base cap
    var capCenter = p.length / 3;
    p.push(0, 0, 0); n.push(0, -1, 0); uv.push(0.5, 0.5);
    for (var k = 0; k <= seg; k++) {
      var ak = (k / seg) * Math.PI * 2;
      p.push(Math.cos(ak) * 0.5, 0, Math.sin(ak) * 0.5);
      n.push(0, -1, 0);
      uv.push(Math.cos(ak) * 0.5 + 0.5, Math.sin(ak) * 0.5 + 0.5);
    }
    for (var m = 0; m < seg; m++) {
      idx.push(capCenter, capCenter + 1 + m, capCenter + 2 + m);
    }
    return uploadMesh(gl, p, n, uv, idx);
  }

  // Cylinder centered on Y axis (-0.5..0.5, radius 0.5)
  function createCylinder(gl, segments) {
    var seg = segments || 10;
    var p = [], n = [], uv = [], idx = [];
    for (var i = 0; i <= seg; i++) {
      var a = (i / seg) * Math.PI * 2;
      var ca = Math.cos(a), sa = Math.sin(a);
      p.push(ca * 0.5, -0.5, sa * 0.5);
      n.push(ca, 0, sa);
      uv.push(i / seg, 0);
      p.push(ca * 0.5,  0.5, sa * 0.5);
      n.push(ca, 0, sa);
      uv.push(i / seg, 1);
    }
    for (var j = 0; j < seg; j++) {
      var o = j * 2;
      idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
    }
    // Top cap
    var tc = p.length / 3;
    p.push(0, 0.5, 0); n.push(0, 1, 0); uv.push(0.5, 0.5);
    for (var k = 0; k <= seg; k++) {
      var ak = (k / seg) * Math.PI * 2;
      p.push(Math.cos(ak) * 0.5, 0.5, Math.sin(ak) * 0.5);
      n.push(0, 1, 0);
      uv.push(0.5 + Math.cos(ak) * 0.5, 0.5 + Math.sin(ak) * 0.5);
    }
    for (var m = 0; m < seg; m++) {
      idx.push(tc, tc + 2 + m, tc + 1 + m);
    }
    return uploadMesh(gl, p, n, uv, idx);
  }

  // UV sphere (radius 0.5)
  function createSphere(gl, latBands, lonBands) {
    var lat = latBands || 10;
    var lon = lonBands || 14;
    var p = [], n = [], uv = [], idx = [];
    for (var y = 0; y <= lat; y++) {
      var theta = (y * Math.PI) / lat;
      var st = Math.sin(theta), ct = Math.cos(theta);
      for (var x = 0; x <= lon; x++) {
        var phi = (x * 2 * Math.PI) / lon;
        var sp = Math.sin(phi), cp = Math.cos(phi);
        var nx = cp * st;
        var ny = ct;
        var nz = sp * st;
        p.push(nx * 0.5, ny * 0.5, nz * 0.5);
        n.push(nx, ny, nz);
        uv.push(1 - x / lon, 1 - y / lat);
      }
    }
    for (var r = 0; r < lat; r++) {
      for (var c = 0; c < lon; c++) {
        var first = r * (lon + 1) + c;
        var second = first + lon + 1;
        idx.push(first, first + 1, second, second, first + 1, second + 1);
      }
    }
    return uploadMesh(gl, p, n, uv, idx);
  }

  Xmas.buildMeshes = function (gl) {
    return {
      box: createBox(gl),
      plane: createPlane(gl, 1, 1),
      planeRoad: createPlane(gl, 1, 2),
      roof: createRoofPrism(gl),
      cone: createCone(gl, 10),
      coneFine: createCone(gl, 16),
      cylinder: createCylinder(gl, 10),
      sphere: createSphere(gl, 10, 14)
    };
  };
})(window);
