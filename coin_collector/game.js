"use strict";
/* ==========================================================================
   COIN COLLECTOR ARENA - first-person 3D game in plain WebGL
   Goal: collect all 10 spinning coins before the timer runs out. Avoid the
   sliding red blocks and the glowing red floor traps; blue cubes give time back.

   Files (loaded in this order by index.html)
     math.js      section 1  matrix helpers (translate / scale / rotate / lookAt / perspective)
     textures.js  section 4  procedural textures (floor, brick, crate drawn with canvas 2D)
     input.js     section 6  keyboard, mouse look, jump
     game.js      this file: sections 2, 3, 5, 7, 8 and the main loop

   Sections in this file (numbers kept the same as in the full walkthrough)
     2. WebGL setup         (shaders, buffers, textures are created in init())
     3. Geometry            (cube and coin meshes)
     5. Scene + game state
     7. Update              (movement, collision, animation, game rules)
     8. Render              (model / view / projection + lighting uniforms)
   ========================================================================== */

/* ---------- 2. WEBGL SETUP ---------------------------------------------- */
var canvas, gl, program;
var U = {};      // uniform locations
var A = {};      // attribute locations
var cubeMesh, coinMesh;
var textures = {};

function compileShader(type, id) {
    var shader = gl.createShader(type);
    gl.shaderSource(shader, document.getElementById(id).textContent);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        var log = gl.getShaderInfoLog(shader);
        alert("Shader error (" + id + "): " + log);
        throw new Error(log);
    }
    return shader;
}
function createProgram(vsId, fsId) {        // same job as initShaders() in the labs
    var p = gl.createProgram();
    gl.attachShader(p, compileShader(gl.VERTEX_SHADER, vsId));
    gl.attachShader(p, compileShader(gl.FRAGMENT_SHADER, fsId));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
        var log = gl.getProgramInfoLog(p);
        alert("Program link error: " + log);
        throw new Error(log);
    }
    return p;
}

function init() {
    canvas = document.getElementById("gl-canvas");
    gl = canvas.getContext("webgl") || canvas.getContext("experimental-webgl");
    if (!gl) { alert("WebGL isn't available"); return; }

    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0.55, 0.75, 0.95, 1.0);   // sky colour
    gl.enable(gl.DEPTH_TEST);               // nearer surfaces hide farther ones

    program = createProgram("vertex-shader", "fragment-shader");
    gl.useProgram(program);

    A.pos = gl.getAttribLocation(program, "vPosition");
    A.nor = gl.getAttribLocation(program, "vNormal");
    A.uv  = gl.getAttribLocation(program, "vTexCoord");
    gl.enableVertexAttribArray(A.pos);
    gl.enableVertexAttribArray(A.nor);
    gl.enableVertexAttribArray(A.uv);

    ["uModel", "uView", "uProjection", "uTexScale", "uTexture", "uLightPos", "uEyePos",
     "uBaseColor", "uUseTexture", "uShininess", "uSpecStrength", "uEmissive"].forEach(function (n) {
        U[n] = gl.getUniformLocation(program, n);
    });
    gl.uniform1i(U.uTexture, 0);            // sampler reads texture unit 0

    cubeMesh = buildCube();
    coinMesh = buildCoin(0.3, 0.07, 28);

    textures.floor = makeTexture(drawFloorTexture);
    textures.brick = makeTexture(drawBrickTexture);
    textures.crate = makeTexture(drawCrateTexture);

    buildScene();
    setupInput();
    resetGame();
    requestAnimationFrame(frame);
}

/* ---------- 3. GEOMETRY ------------------------------------------------- */
function makeBuffer(arr) {
    var b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(arr), gl.STATIC_DRAW);
    return b;
}
function makeMesh(P, N, T) {
    return { count: P.length / 3, pos: makeBuffer(P), nor: makeBuffer(N), uv: makeBuffer(T) };
}
function bindMesh(m) {
    gl.bindBuffer(gl.ARRAY_BUFFER, m.pos); gl.vertexAttribPointer(A.pos, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, m.nor); gl.vertexAttribPointer(A.nor, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, m.uv);  gl.vertexAttribPointer(A.uv,  2, gl.FLOAT, false, 0, 0);
}

// Unit cube centred on the origin: 6 faces x 2 triangles x 3 vertices = 36 vertices
function buildCube() {
    var faces = [
        { n: [0, 0, 1],  v: [[-.5,-.5, .5], [ .5,-.5, .5], [ .5, .5, .5], [-.5, .5, .5]] },
        { n: [0, 0,-1],  v: [[ .5,-.5,-.5], [-.5,-.5,-.5], [-.5, .5,-.5], [ .5, .5,-.5]] },
        { n: [1, 0, 0],  v: [[ .5,-.5, .5], [ .5,-.5,-.5], [ .5, .5,-.5], [ .5, .5, .5]] },
        { n: [-1,0, 0],  v: [[-.5,-.5,-.5], [-.5,-.5, .5], [-.5, .5, .5], [-.5, .5,-.5]] },
        { n: [0, 1, 0],  v: [[-.5, .5, .5], [ .5, .5, .5], [ .5, .5,-.5], [-.5, .5,-.5]] },
        { n: [0,-1, 0],  v: [[-.5,-.5,-.5], [ .5,-.5,-.5], [ .5,-.5, .5], [-.5,-.5, .5]] }
    ];
    var uvq = [[0, 0], [1, 0], [1, 1], [0, 1]];
    var order = [0, 1, 2, 0, 2, 3];          // quad -> two triangles
    var P = [], N = [], T = [];
    faces.forEach(function (f) {
        order.forEach(function (i) {
            P.push(f.v[i][0], f.v[i][1], f.v[i][2]);
            N.push(f.n[0], f.n[1], f.n[2]);
            T.push(uvq[i][0], uvq[i][1]);
        });
    });
    return makeMesh(P, N, T);
}

// Coin = flat cylinder whose axis is Z (so it faces the player when not spinning)
function buildCoin(r, thick, seg) {
    var P = [], N = [], T = [];
    var h = thick / 2;
    for (var i = 0; i < seg; i++) {
        var a0 = 2 * Math.PI * i / seg, a1 = 2 * Math.PI * (i + 1) / seg;
        var c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
        // front cap
        P.push(0, 0, h,  c0*r, s0*r, h,  c1*r, s1*r, h);
        N.push(0, 0, 1,  0, 0, 1,  0, 0, 1);
        // back cap
        P.push(0, 0, -h,  c1*r, s1*r, -h,  c0*r, s0*r, -h);
        N.push(0, 0, -1,  0, 0, -1,  0, 0, -1);
        // rim (two triangles)
        P.push(c0*r, s0*r, -h,  c1*r, s1*r, -h,  c1*r, s1*r, h);
        N.push(c0, s0, 0,  c1, s1, 0,  c1, s1, 0);
        P.push(c0*r, s0*r, -h,  c1*r, s1*r, h,  c0*r, s0*r, h);
        N.push(c0, s0, 0,  c1, s1, 0,  c0, s0, 0);
    }
    for (var k = 0; k < P.length / 3; k++) T.push(0, 0);   // coin is not textured
    return makeMesh(P, N, T);
}

/* ---------- 5. SCENE + GAME STATE --------------------------------------- */
var ARENA = 12;                // arena spans -12 .. +12 on X and Z
var EYE_HEIGHT = 1.6;
var PLAYER_RADIUS = 0.3;
var TOTAL_COINS = 10;
var BONUS_SECONDS = 5;          // seconds a blue time bonus gives back
var TIME_LIMIT = 75;           // seconds to collect every coin before GAME OVER
var START = { x: 0, z: 10 };

var boxes = [];                // things drawn as cubes
var solids = [];               // 2D footprints the player cannot walk through
var coins = [];
// Moving red blocks. Each one slides back and forth along one axis:
//   position = amp * sin(time * speed + phase)  on the sliding axis, 'fixed' on the other.
// size is 1.0 so a jump (peak height 1.6) clears them.
var hazards = [
    { axis: "x", fixed:  0.0, amp: 10, speed: 0.7, phase: 0.0, size: 1.0, x: 0, z: 0 },
    { axis: "z", fixed:  1.0, amp:  7, speed: 0.9, phase: 1.5, size: 1.0, x: 0, z: 0 },
    { axis: "z", fixed: -6.0, amp:  4, speed: 1.3, phase: 0.5, size: 1.0, x: 0, z: 0 },
    { axis: "x", fixed: -1.5, amp:  8, speed: 1.1, phase: 2.5, size: 1.0, x: 0, z: 0 },
    { axis: "x", fixed:  8.0, amp:  9, speed: 1.0, phase: 4.0, size: 1.0, x: 0, z: 0 }
];

// Danger tiles: permanent floor traps. (x, z) is the centre, hx / hz the half-size.
// Standing on one sends you back to the start. You can jump over them (feet above 0.3).
var traps = [
    { x: -9.0, z: -7.0, hx: 1.0, hz: 1.0 },    // guards the coin in the north-west corner
    { x:  9.0, z: -7.0, hx: 1.0, hz: 1.0 },    // guards the coin in the north-east corner
    { x:  4.5, z:  3.5, hx: 1.0, hz: 1.0 },    // in front of the east coin
    { x: -8.5, z: -2.0, hx: 1.0, hz: 1.0 },    // beside the west coin
    { x: -2.5, z:  7.0, hx: 1.5, hz: 1.0 },    // next to the south coin
    { x:  0.0, z: -4.2, hx: 1.5, hz: 0.8 }     // in the middle of the arena
];

// Time bonus pickups: blue spinning cubes. Collecting one rewinds the clock by BONUS_SECONDS.
var bonuses = [
    { x:  7.5, z: -1.5, phase: 0.0, collected: false },   // on the path of a sliding block
    { x: -4.5, z:  0.5, phase: 2.0, collected: false },   // right in the middle sweep
    { x:  3.5, z: -10.0, phase: 4.0, collected: false }   // quiet spot near the north wall
];
var lightPos = [0, 6, 0];

var player = { x: 0, y: 0, z: 0, vy: 0, yaw: 0, pitch: 0, onGround: true };  // y = height of feet
var game = { t: 0, elapsed: 0, started: false, won: false, over: false, collected: 0, msgTimer: 0 };

function addBox(x, y, z, sx, sy, sz, texName) {
    var texScale = (texName === "brick") ? [Math.max(sx, sz) / 2, sy / 2] : [1, 1];
    boxes.push({ pos: [x, y, z], size: [sx, sy, sz], tex: texName, texScale: texScale });
    solids.push({ x: x, z: z, hx: sx / 2, hz: sz / 2 });
}

function buildScene() {
    // Boundary walls (brick)
    addBox(0, 1.5, -ARENA - 0.5, 2 * ARENA + 2, 3, 1, "brick");
    addBox(0, 1.5,  ARENA + 0.5, 2 * ARENA + 2, 3, 1, "brick");
    addBox(-ARENA - 0.5, 1.5, 0, 1, 3, 2 * ARENA, "brick");
    addBox( ARENA + 0.5, 1.5, 0, 1, 3, 2 * ARENA, "brick");
    // Tall pillars (brick)
    addBox(-3, 2, 3, 1, 4, 1, "brick");
    addBox( 3, 2, -3, 1, 4, 1, "brick");
    // Crates (wood)
    addBox(-6, 0.75, -6, 1.5, 1.5, 1.5, "crate");
    addBox( 5, 0.75, -7, 1.5, 1.5, 1.5, "crate");
    addBox( 7, 0.75,  5, 1.5, 1.5, 1.5, "crate");
    addBox(-8, 0.75,  6, 1.5, 1.5, 1.5, "crate");
    addBox( 0, 0.75, -9, 1.5, 1.5, 1.5, "crate");

    var coinSpots = [[-9,-9], [9,-9], [9,9], [-9,9], [0,-6], [-6,-2], [6,2], [0,7], [-3,-9], [10,-4]];
    coinSpots.forEach(function (c, i) {
        coins.push({ x: c[0], z: c[1], phase: i * 0.7, collected: false });
    });
}

function resetGame() {
    player.x = START.x; player.z = START.z; player.y = 0; player.vy = 0;
    player.yaw = 0; player.pitch = 0; player.onGround = true;
    coins.forEach(function (c) { c.collected = false; });
    bonuses.forEach(function (b) { b.collected = false; });
    game.elapsed = 0; game.won = false; game.over = false; game.collected = 0;
    showMsg("", 0);
}

function showMsg(text, seconds) {
    document.getElementById("msg").textContent = text;
    game.msgTimer = seconds;
}

/* ---------- 7. UPDATE (game logic + animation) -------------------------- */
// True if a circle at (x,z) overlaps any solid box footprint
function blocked(x, z) {
    for (var i = 0; i < solids.length; i++) {
        var s = solids[i];
        var cx = Math.max(s.x - s.hx, Math.min(x, s.x + s.hx));   // closest point on the box
        var cz = Math.max(s.z - s.hz, Math.min(z, s.z + s.hz));
        var dx = x - cx, dz = z - cz;
        if (dx * dx + dz * dz < PLAYER_RADIUS * PLAYER_RADIUS) return true;
    }
    return false;
}
// Move on one axis at a time so the player slides along walls
function tryMove(dx, dz) {
    var nx = player.x + dx, nz = player.z + dz;
    if (!blocked(nx, nz)) { player.x = nx; player.z = nz; }
}

function update(dt) {
    game.t += dt;
    // --- countdown: the clock runs from the first key press / click until win or game over
    if (game.started && !game.won && !game.over) {
        game.elapsed += dt;
        if (game.elapsed >= TIME_LIMIT) {
            game.elapsed = TIME_LIMIT;
            game.over = true;
            showMsg("GAME OVER - time's up!  Coins: " + game.collected + " / " + TOTAL_COINS +
                    "  (press R to try again)", Infinity);
        }
    }

    // --- arrow keys turn the camera too (mouse look is the main way)
    if (keys.ArrowLeft)  player.yaw -= 1.8 * dt;
    if (keys.ArrowRight) player.yaw += 1.8 * dt;

    // --- keyboard movement (relative to where the camera is facing)
    var fwd    = ((keys.KeyW || keys.ArrowUp) ? 1 : 0) - ((keys.KeyS || keys.ArrowDown) ? 1 : 0);
    var strafe = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
    if (game.over) { fwd = 0; strafe = 0; }               // player is frozen after game over
    if (fwd !== 0 && strafe !== 0) { fwd *= 0.7071; strafe *= 0.7071; }
    var speed = 5.0;
    var sy = Math.sin(player.yaw), cy = Math.cos(player.yaw);
    var dx = ( sy * fwd + cy * strafe) * speed * dt;
    var dz = (-cy * fwd + sy * strafe) * speed * dt;
    tryMove(dx, 0);
    tryMove(0, dz);

    // --- jump with simple gravity
    if (keys.Space && player.onGround && !game.over) { player.vy = 8.0; player.onGround = false; }
    if (!player.onGround) {
        player.vy -= 20.0 * dt;
        player.y  += player.vy * dt;
        if (player.y <= 0) { player.y = 0; player.vy = 0; player.onGround = true; }
    }

    // --- moving hazards: update each position, then test overlap with the player
    var hit = false;
    hazards.forEach(function (h) {
        var s = h.amp * Math.sin(game.t * h.speed + h.phase);
        h.x = (h.axis === "x") ? s : h.fixed;
        h.z = (h.axis === "x") ? h.fixed : s;
        var half = h.size / 2 + PLAYER_RADIUS;
        if (Math.abs(player.x - h.x) < half && Math.abs(player.z - h.z) < half &&
            player.y < h.size) {                        // feet above the block's top = safe (jump over it)
            hit = true;
        }
    });
    var trapHit = false;
    traps.forEach(function (t) {
        if (Math.abs(player.x - t.x) < t.hx && Math.abs(player.z - t.z) < t.hz &&
            player.y < 0.3) {                           // feet on the floor = trapped (jump to avoid)
            hit = true; trapHit = true;
        }
    });
    if (hit && !game.over) {
        player.x = START.x; player.z = START.z; player.vy = 0; player.y = 0; player.onGround = true;
        showMsg(trapHit ? "Trap! Back to start" : "Ouch! Back to start", 1.5);
    }

    // --- collect coins
    if (!game.won && !game.over) {
        coins.forEach(function (c) {
            if (c.collected) return;
            var ddx = player.x - c.x, ddz = player.z - c.z;
            if (ddx * ddx + ddz * ddz < 0.8 * 0.8) {
                c.collected = true;
                game.collected++;
                showMsg("Coin! " + game.collected + " / " + TOTAL_COINS, 0.8);
            }
        });
        // time bonuses: touching one gives time back (the clock never goes below 0 elapsed)
        bonuses.forEach(function (b) {
            if (b.collected) return;
            var bx = player.x - b.x, bz = player.z - b.z;
            if (bx * bx + bz * bz < 0.8 * 0.8) {
                b.collected = true;
                game.elapsed = Math.max(0, game.elapsed - BONUS_SECONDS);
                showMsg("+" + BONUS_SECONDS + " seconds!", 0.8);
            }
        });
        if (game.collected >= TOTAL_COINS) {
            game.won = true;
            showMsg("YOU WIN!  Time: " + game.elapsed.toFixed(1) + "s  (press R to play again)", Infinity);
        }
    }

    // --- message timeout
    if (game.msgTimer > 0) {
        game.msgTimer -= dt;
        if (game.msgTimer <= 0) document.getElementById("msg").textContent = "";
    }

    // --- orbiting light (so the lighting visibly changes)
    lightPos = [6 * Math.cos(game.t * 0.4), 6, 6 * Math.sin(game.t * 0.4)];

    var timeLeft = Math.max(0, TIME_LIMIT - game.elapsed);
    var hud = document.getElementById("hud");
    hud.textContent = "Coins: " + game.collected + " / " + TOTAL_COINS +
                      "     Time left: " + timeLeft.toFixed(1) + "s";
    hud.style.color = (timeLeft < 10 && !game.won) ? "#ff5050" : "#ffffff";   // turns red in the last 10 s
}

/* ---------- 8. RENDER --------------------------------------------------- */
function drawMesh(mesh, tex, model, mat) {
    bindMesh(mesh);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex || textures.crate);
    gl.uniformMatrix4fv(U.uModel, false, model);
    gl.uniform3fv(U.uBaseColor, mat.color || [1, 1, 1]);
    gl.uniform1f(U.uUseTexture, tex ? 1.0 : 0.0);
    gl.uniform2fv(U.uTexScale, mat.texScale || [1, 1]);
    gl.uniform1f(U.uShininess, mat.shininess || 16.0);
    gl.uniform1f(U.uSpecStrength, mat.spec === undefined ? 0.2 : mat.spec);
    gl.uniform1f(U.uEmissive, mat.emissive ? 1.0 : 0.0);
    gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
}

function render() {
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    // Camera: first person. Eye is at the player's head, looking along yaw/pitch.
    var eye = [player.x, player.y + EYE_HEIGHT, player.z];
    var dir = [Math.sin(player.yaw) * Math.cos(player.pitch),
               Math.sin(player.pitch),
              -Math.cos(player.yaw) * Math.cos(player.pitch)];
    var target = [eye[0] + dir[0], eye[1] + dir[1], eye[2] + dir[2]];

    var view = mat4LookAt(eye, target, [0, 1, 0]);
    var proj = mat4Perspective(70 * Math.PI / 180, canvas.width / canvas.height, 0.1, 100);

    gl.uniformMatrix4fv(U.uView, false, view);
    gl.uniformMatrix4fv(U.uProjection, false, proj);
    gl.uniform3fv(U.uLightPos, lightPos);
    gl.uniform3fv(U.uEyePos, eye);

    // Floor (textured cube scaled flat; texture repeats 12x12)
    drawMesh(cubeMesh, textures.floor,
             modelMatrix([0, -0.1, 0], [2 * ARENA + 2, 0.2, 2 * ARENA + 2]),
             { texScale: [13, 13], shininess: 8, spec: 0.1 });

    // Walls, pillars, crates
    boxes.forEach(function (b) {
        drawMesh(cubeMesh, textures[b.tex], modelMatrix(b.pos, b.size),
                 { texScale: b.texScale, shininess: 16, spec: b.tex === "crate" ? 0.15 : 0.05 });
    });

    // Moving hazards: red, glossy material (no texture)
    hazards.forEach(function (h) {
        drawMesh(cubeMesh, null,
                 modelMatrix([h.x, h.size / 2, h.z], [h.size, h.size, h.size]),
                 { color: [0.85, 0.1, 0.1], shininess: 64, spec: 0.8 });
    });

    // Danger tiles: flat dark border plus a glowing red pad (the glow pulses; the danger never does)
    var glow = 0.85 + 0.15 * Math.sin(game.t * 3);
    traps.forEach(function (t) {
        drawMesh(cubeMesh, null, modelMatrix([t.x, 0.02, t.z], [2 * t.hx + 0.3, 0.04, 2 * t.hz + 0.3]),
                 { color: [0.25, 0.04, 0.04], shininess: 4, spec: 0.0 });
        drawMesh(cubeMesh, null, modelMatrix([t.x, 0.03, t.z], [2 * t.hx, 0.04, 2 * t.hz]),
                 { color: [1.0 * glow, 0.25 * glow, 0.05 * glow], emissive: true });
    });

    // Time bonus pickups: spinning, bobbing blue cubes
    bonuses.forEach(function (b) {
        if (b.collected) return;
        var bob = 1.0 + 0.15 * Math.sin(game.t * 3 + b.phase);
        drawMesh(cubeMesh, null, modelMatrix([b.x, bob, b.z], [0.5, 0.5, 0.5], game.t * 2.0 + b.phase),
                 { color: [0.15, 0.5, 1.0], shininess: 80, spec: 0.9 });
    });

    // Coins: spinning + bobbing, shiny gold material
    coins.forEach(function (c) {
        if (c.collected) return;
        var bob  = 1.0 + 0.15 * Math.sin(game.t * 3 + c.phase);
        var spin = game.t * 2.5 + c.phase;
        drawMesh(coinMesh, null, modelMatrix([c.x, bob, c.z], [1, 1, 1], spin),
                 { color: [1.0, 0.82, 0.15], shininess: 100, spec: 1.0 });
    });

    // Small glowing cube showing where the light is
    drawMesh(cubeMesh, null, modelMatrix(lightPos, [0.4, 0.4, 0.4]),
             { color: [1.0, 0.95, 0.7], emissive: true });
}

/* ---------- MAIN LOOP --------------------------------------------------- */
var lastTime = null;
function frame(now) {
    requestAnimationFrame(frame);
    var t = now / 1000;
    var dt = (lastTime === null) ? 0 : Math.min(t - lastTime, 0.05);   // cap big gaps (tab switches)
    lastTime = t;
    update(dt);
    render();
}

window.onload = init;
