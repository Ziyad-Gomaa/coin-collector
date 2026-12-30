"use strict";
/* ==========================================================================
   input.js - keyboard, mouse look and pointer lock
   Only records input: the `keys` table and the player's yaw / pitch.
   game.js reads them every frame in update(). Needs the globals `canvas`,
   `player`, `game` and `resetGame()` from game.js (used after init()).
   ========================================================================== */

/* ---------- 6. INPUT ---------------------------------------------------- */
var keys = {};
var dragging = false;

function startGame() {
    if (!game.started) {
        game.started = true;
        document.getElementById("help").style.display = "none";
    }
}

function setupInput() {
    document.addEventListener("keydown", function (e) {
        keys[e.code] = true;
        if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].indexOf(e.code) >= 0) e.preventDefault();
        if (e.code === "KeyR") { resetGame(); }
        if (e.code !== "Escape") startGame();
    });
    document.addEventListener("keyup", function (e) { keys[e.code] = false; });

    // Click = start the game and capture the mouse (pointer lock)
    canvas.addEventListener("click", function () {
        startGame();
        try { if (canvas.requestPointerLock) canvas.requestPointerLock(); } catch (err) { /* ignore */ }
    });
    canvas.addEventListener("mousedown", function () { dragging = true; });
    document.addEventListener("mouseup", function () { dragging = false; });

    // Mouse look: works with pointer lock, or by dragging if the lock is unavailable
    document.addEventListener("mousemove", function (e) {
        var locked = (document.pointerLockElement === canvas);
        if (locked || dragging) {
            player.yaw   += (e.movementX || 0) * 0.0025;
            player.pitch -= (e.movementY || 0) * 0.0025;
            player.pitch = Math.max(-1.4, Math.min(1.4, player.pitch));
        }
    });
}
