"use strict";
/* ==========================================================================
   textures.js - textures drawn in code, then uploaded to the GPU
   Needs the global WebGL context `gl` created in game.js (init()), and is
   only called after that, so no image files are required.
   ========================================================================== */

/* ---------- 4. PROCEDURAL TEXTURES (drawn with canvas 2D) ---------------- */
function makeTexture(drawFn) {
    var c = document.createElement("canvas");
    c.width = 256; c.height = 256;
    drawFn(c.getContext("2d"));
    var tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    return tex;
}
function speckle(ctx, n) {
    for (var i = 0; i < n; i++) {
        ctx.fillStyle = Math.random() < 0.5 ? "rgba(0,0,0,0.08)" : "rgba(255,255,255,0.06)";
        ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
    }
}
function drawFloorTexture(ctx) {            // green checker tiles with grout
    for (var y = 0; y < 2; y++) {
        for (var x = 0; x < 2; x++) {
            ctx.fillStyle = ((x + y) % 2 === 0) ? "#5f8f5f" : "#47724b";
            ctx.fillRect(x * 128, y * 128, 128, 128);
        }
    }
    ctx.strokeStyle = "#2b3d2b"; ctx.lineWidth = 6;
    ctx.strokeRect(0, 0, 256, 256);
    ctx.beginPath(); ctx.moveTo(128, 0); ctx.lineTo(128, 256);
    ctx.moveTo(0, 128); ctx.lineTo(256, 128); ctx.stroke();
    speckle(ctx, 2500);
}
function drawBrickTexture(ctx) {            // red bricks with mortar
    ctx.fillStyle = "#b9b3a6"; ctx.fillRect(0, 0, 256, 256);
    for (var row = 0; row < 8; row++) {
        var offset = (row % 2) * 32;
        for (var x = -64; x < 256 + 64; x += 64) {
            var shade = 150 + Math.floor(Math.random() * 40);
            ctx.fillStyle = "rgb(" + shade + "," + Math.floor(shade * 0.33) + "," + Math.floor(shade * 0.25) + ")";
            ctx.fillRect(x + offset + 2, row * 32 + 2, 60, 28);
        }
    }
    speckle(ctx, 2500);
}
function drawCrateTexture(ctx) {            // wooden crate with frame and cross brace
    ctx.fillStyle = "#a8742f"; ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = "#7c5220"; ctx.lineWidth = 3;
    for (var x = 32; x < 256; x += 32) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 256); ctx.stroke(); }
    ctx.lineWidth = 18; ctx.strokeStyle = "#5e3c14"; ctx.strokeRect(9, 9, 238, 238);
    ctx.lineWidth = 14;
    ctx.beginPath(); ctx.moveTo(14, 14); ctx.lineTo(242, 242);
    ctx.moveTo(242, 14); ctx.lineTo(14, 242); ctx.stroke();
    speckle(ctx, 2000);
}
