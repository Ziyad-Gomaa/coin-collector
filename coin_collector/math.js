"use strict";
/* ==========================================================================
   math.js - 4x4 matrix helpers (no libraries needed)
   Used by game.js to build the Model, View and Projection matrices.
   Has no dependencies, so it is loaded first by index.html.
   ========================================================================== */

/* ---------- 1. MATRIX HELPERS ---------------------------------------------
   All matrices are 4x4, stored column-major in a Float32Array (what WebGL
   expects). Final transform of a vertex:  P * V * M * vertex               */
function mat4Identity() {
    return new Float32Array([1,0,0,0,  0,1,0,0,  0,0,1,0,  0,0,0,1]);
}
function mat4Multiply(a, b) {               // returns a * b
    var out = new Float32Array(16);
    for (var col = 0; col < 4; col++) {
        for (var row = 0; row < 4; row++) {
            var s = 0;
            for (var k = 0; k < 4; k++) s += a[k * 4 + row] * b[col * 4 + k];
            out[col * 4 + row] = s;
        }
    }
    return out;
}
function mat4Translate(x, y, z) {
    var m = mat4Identity(); m[12] = x; m[13] = y; m[14] = z; return m;
}
function mat4Scale(x, y, z) {
    var m = mat4Identity(); m[0] = x; m[5] = y; m[10] = z; return m;
}
function mat4RotateY(a) {                   // rotation around the vertical axis
    var c = Math.cos(a), s = Math.sin(a);
    var m = mat4Identity(); m[0] = c; m[2] = -s; m[8] = s; m[10] = c; return m;
}
// Projection matrix: makes far objects smaller (perspective)
function mat4Perspective(fovy, aspect, near, far) {
    var f = 1 / Math.tan(fovy / 2);
    var m = new Float32Array(16);
    m[0]  = f / aspect;
    m[5]  = f;
    m[10] = (far + near) / (near - far);
    m[11] = -1;
    m[14] = 2 * far * near / (near - far);
    return m;
}
// View matrix: places the camera at 'eye' looking at 'target'
function mat4LookAt(eye, target, up) {
    var fx = target[0] - eye[0], fy = target[1] - eye[1], fz = target[2] - eye[2];
    var fl = Math.sqrt(fx * fx + fy * fy + fz * fz);
    fx /= fl; fy /= fl; fz /= fl;                                   // forward
    var sx = fy * up[2] - fz * up[1];                               // side = f x up
    var sy = fz * up[0] - fx * up[2];
    var sz = fx * up[1] - fy * up[0];
    var sl = Math.sqrt(sx * sx + sy * sy + sz * sz);
    sx /= sl; sy /= sl; sz /= sl;
    var ux = sy * fz - sz * fy;                                     // true up = s x f
    var uy = sz * fx - sx * fz;
    var uz = sx * fy - sy * fx;
    var m = new Float32Array(16);
    m[0] = sx; m[1] = ux; m[2]  = -fx;
    m[4] = sy; m[5] = uy; m[6]  = -fy;
    m[8] = sz; m[9] = uz; m[10] = -fz;
    m[12] = -(sx * eye[0] + sy * eye[1] + sz * eye[2]);
    m[13] = -(ux * eye[0] + uy * eye[1] + uz * eye[2]);
    m[14] =  (fx * eye[0] + fy * eye[1] + fz * eye[2]);
    m[15] = 1;
    return m;
}
// Model matrix = Translate * RotateY * Scale
function modelMatrix(pos, scale, rotY) {
    var m = mat4Multiply(mat4RotateY(rotY || 0), mat4Scale(scale[0], scale[1], scale[2]));
    return mat4Multiply(mat4Translate(pos[0], pos[1], pos[2]), m);
}
