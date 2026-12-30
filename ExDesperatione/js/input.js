// input.js - Unified 3-system input handler (Touch, Keyboard, Gamepad API)
(function () {
  "use strict";

  const CFG = window.EXD_CONFIG;

  class InputManager {
    constructor(canvas) {
      this.canvas = canvas;
      this.keys = new Set();
      this.prevKeys = new Set();

      // Touch state (relative drag + multitouch bomb, NO double-tap!)
      this.touchMoveId = null;
      this.touchLastX = 0;
      this.touchLastY = 0;
      this.touchDeltaX = 0;
      this.touchDeltaY = 0;
      this.touchActive = false;
      this.touchSecondTap = false;
      this.touchAnyTap = false;
      this.touchMode = false; // true when last moved via touch

      // Virtual UI button flags
      this.btnBombPressed = false;
      this.btnPausePressed = false;
      this.btnFocusHeld = false;

      // Gamepad state
      this.gamepadEnabled = false;
      this.gamepadConnectedName = "";
      this.prevPadButtons = {};
      this.padAnyPressed = false;

      // Integrated output frame snapshot
      this.state = {
        dx: 0,
        dy: 0,
        touchDx: 0,
        touchDy: 0,
        usingTouchDrag: false,
        shot: false,
        bombJustPressed: false,
        focus: false,
        pauseJustPressed: false,
        confirmJustPressed: false,
        anyAction: false
      };

      this._canvasScaleX = 1;
      this._canvasScaleY = 1;
      this._bindEvents();
    }

    updateCanvasMetrics() {
      const rect = this.canvas.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        this._canvasScaleX = CFG.GAME_W / rect.width;
        this._canvasScaleY = CFG.GAME_H / rect.height;
      }
    }

    enableGamepad() {
      this.gamepadEnabled = true;
      this._scanGamepads();
    }

    _scanGamepads() {
      if (!navigator.getGamepads) return null;
      const pads = navigator.getGamepads();
      for (let i = 0; i < pads.length; i++) {
        if (pads[i] && pads[i].connected) {
          this.gamepadConnectedName = pads[i].id || "Gamepad";
          return pads[i];
        }
      }
      this.gamepadConnectedName = "";
      return null;
    }

    _isModalOpen() {
      return document.body.classList.contains("modal-open");
    }

    _isInteractiveUI(target) {
      if (!target) return false;
      return Boolean(target.closest("button, a, .modal-card, .overlay-interactive, .hud-btn"));
    }

    _bindEvents() {
      // Keyboard
      window.addEventListener("keydown", (e) => {
        if (this._isModalOpen()) {
          if (e.code === "Escape") {
            window.EXD_CLOSE_MODAL && window.EXD_CLOSE_MODAL();
          }
          return;
        }
        const gameCodes = new Set([
          "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight",
          "Space", "KeyZ", "KeyX", "KeyP", "Escape",
          "ShiftLeft", "ShiftRight", "Enter",
          "KeyW", "KeyA", "KeyS", "KeyD"
        ]);
        if (gameCodes.has(e.code)) {
          e.preventDefault();
        }
        this.keys.add(e.code);
        if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "KeyW", "KeyA", "KeyS", "KeyD"].includes(e.code)) {
          this.touchMode = false;
        }
        if (window.EXD_SOUND) window.EXD_SOUND.unlock();
      }, { passive: false });

      window.addEventListener("keyup", (e) => {
        this.keys.delete(e.code);
      });

      window.addEventListener("blur", () => {
        this.keys.clear();
        this.touchMoveId = null;
        this.touchActive = false;
        this.btnFocusHeld = false;
      });

      // Touch on document/canvas (prevents scroll, pinch zoom, double-tap zoom)
      const onTouchStart = (e) => {
        if (window.EXD_SOUND) window.EXD_SOUND.unlock();
        if (this._isModalOpen()) return;
        if (this._isInteractiveUI(e.target)) return;

        // Only prevent default on game area touches
        e.preventDefault();
        this.updateCanvasMetrics();

        for (let i = 0; i < e.changedTouches.length; i++) {
          const t = e.changedTouches[i];
          this.touchAnyTap = true;
          if (this.touchMoveId === null) {
            this.touchMoveId = t.identifier;
            this.touchLastX = t.clientX;
            this.touchLastY = t.clientY;
            this.touchActive = true;
            this.touchMode = true;
          } else {
            // Second finger tap while moving = Bomb / Charge Beam (no double-tap!)
            this.touchSecondTap = true;
          }
        }
      };

      const onTouchMove = (e) => {
        if (this._isModalOpen()) return;
        if (this._isInteractiveUI(e.target)) return;
        e.preventDefault();
        this.updateCanvasMetrics();

        for (let i = 0; i < e.changedTouches.length; i++) {
          const t = e.changedTouches[i];
          if (t.identifier === this.touchMoveId) {
            const dx = (t.clientX - this.touchLastX) * this._canvasScaleX;
            const dy = (t.clientY - this.touchLastY) * this._canvasScaleY;
            this.touchDeltaX += dx;
            this.touchDeltaY += dy;
            this.touchLastX = t.clientX;
            this.touchLastY = t.clientY;
          }
        }
      };

      const onTouchEnd = (e) => {
        for (let i = 0; i < e.changedTouches.length; i++) {
          const t = e.changedTouches[i];
          if (t.identifier === this.touchMoveId) {
            this.touchMoveId = null;
            this.touchActive = false;
            // If another finger is still down, transfer move control seamlessly
            if (e.touches.length > 0 && !this._isInteractiveUI(e.touches[0].target)) {
              const rem = e.touches[0];
              this.touchMoveId = rem.identifier;
              this.touchLastX = rem.clientX;
              this.touchLastY = rem.clientY;
              this.touchActive = true;
            }
          }
        }
      };

      document.addEventListener("touchstart", onTouchStart, { passive: false });
      document.addEventListener("touchmove", onTouchMove, { passive: false });
      document.addEventListener("touchend", onTouchEnd, { passive: true });
      document.addEventListener("touchcancel", onTouchEnd, { passive: true });

      // Mouse drag fallback for PC testing of touch feel
      let mouseDragging = false;
      this.canvas.addEventListener("mousedown", (e) => {
        if (this._isModalOpen()) return;
        if (window.EXD_SOUND) window.EXD_SOUND.unlock();
        if (e.button === 0) {
          mouseDragging = true;
          this.touchLastX = e.clientX;
          this.touchLastY = e.clientY;
          this.touchAnyTap = true;
          this.updateCanvasMetrics();
        }
      });
      window.addEventListener("mousemove", (e) => {
        if (!mouseDragging || this._isModalOpen()) return;
        if (document.body.dataset.gameState !== "playing") return;
        this.updateCanvasMetrics();
        this.touchDeltaX += (e.clientX - this.touchLastX) * this._canvasScaleX;
        this.touchDeltaY += (e.clientY - this.touchLastY) * this._canvasScaleY;
        this.touchLastX = e.clientX;
        this.touchLastY = e.clientY;
        this.touchActive = true;
        this.touchMode = true;
      });
      window.addEventListener("mouseup", () => {
        mouseDragging = false;
        if (this.touchMoveId === null) this.touchActive = false;
      });

      // Prevent Safari pinch gesture zoom & double-tap zoom
      ["gesturestart", "gesturechange", "gestureend"].forEach((evt) => {
        document.addEventListener(evt, (e) => {
          e.preventDefault();
        }, { passive: false });
      });

      document.addEventListener("dblclick", (e) => {
        if (!this._isModalOpen()) e.preventDefault();
      }, { passive: false });

      window.addEventListener("gamepadconnected", (e) => {
        if (this.gamepadEnabled) {
          this.gamepadConnectedName = e.gamepad.id || "Gamepad";
        }
      });
      window.addEventListener("gamepaddisconnected", () => {
        this._scanGamepads();
      });
    }

    triggerBombButton() {
      this.btnBombPressed = true;
      if (window.EXD_SOUND) window.EXD_SOUND.unlock();
    }

    triggerPauseButton() {
      this.btnPausePressed = true;
      if (window.EXD_SOUND) window.EXD_SOUND.unlock();
    }

    setFocusButton(held) {
      this.btnFocusHeld = held;
    }

    _justPressedKey(code) {
      return this.keys.has(code) && !this.prevKeys.has(code);
    }

    update() {
      let dx = 0;
      let dy = 0;
      let shot = false;
      let bombJust = false;
      let focus = this.btnFocusHeld;
      let pauseJust = false;
      let confirmJust = false;
      let anyAction = false;

      // 1) Keyboard
      if (this.keys.has("ArrowLeft") || this.keys.has("KeyA")) dx -= 1;
      if (this.keys.has("ArrowRight") || this.keys.has("KeyD")) dx += 1;
      if (this.keys.has("ArrowUp") || this.keys.has("KeyW")) dy -= 1;
      if (this.keys.has("ArrowDown") || this.keys.has("KeyS")) dy += 1;

      if (this.keys.has("KeyZ")) shot = true;
      if (this._justPressedKey("KeyX")) bombJust = true;
      if (this.keys.has("ShiftLeft") || this.keys.has("ShiftRight")) focus = true;
      if (this._justPressedKey("Escape") || this._justPressedKey("KeyP")) pauseJust = true;

      if (
        this._justPressedKey("KeyZ") ||
        this._justPressedKey("KeyX") ||
        this._justPressedKey("Enter") ||
        this._justPressedKey("Space")
      ) {
        confirmJust = true;
        anyAction = true;
      }

      // 2) Touch
      const tDx = this.touchDeltaX;
      const tDy = this.touchDeltaY;
      this.touchDeltaX = 0;
      this.touchDeltaY = 0;
      const usingTouchDrag = this.touchActive;
      if (this.touchActive) {
        shot = true; // Auto-shot while dragging
      }
      if (this.touchSecondTap) {
        bombJust = true;
        this.touchSecondTap = false;
      }
      if (this.touchAnyTap) {
        confirmJust = true;
        anyAction = true;
        this.touchAnyTap = false;
      }

      // 3) Virtual UI Buttons
      if (this.btnBombPressed) {
        bombJust = true;
        this.btnBombPressed = false;
      }
      if (this.btnPausePressed) {
        pauseJust = true;
        this.btnPausePressed = false;
      }

      // 4) Gamepad API (D-pad 12-15, left stick deadzone 0.2, A/X shot, B/Y bomb, L1/R1 focus, Start pause)
      const pad = this._scanGamepads();
      if (pad && (this.gamepadEnabled || true)) {
        const isBtn = (idx) => Boolean(pad.buttons[idx] && pad.buttons[idx].pressed);
        const justBtn = (idx) => isBtn(idx) && !this.prevPadButtons[idx];

        let pdx = 0;
        let pdy = 0;
        if (isBtn(14)) pdx -= 1;
        if (isBtn(15)) pdx += 1;
        if (isBtn(12)) pdy -= 1;
        if (isBtn(13)) pdy += 1;

        const ax = pad.axes[0] || 0;
        const ay = pad.axes[1] || 0;
        if (Math.abs(ax) >= 0.2) pdx += ax;
        if (Math.abs(ay) >= 0.2) pdy += ay;

        if (pdx !== 0 || pdy !== 0) {
          this.touchMode = false;
          dx += Math.max(-1, Math.min(1, pdx));
          dy += Math.max(-1, Math.min(1, pdy));
        }

        if (isBtn(0) || isBtn(2)) shot = true;             // A / X
        if (justBtn(1) || justBtn(3)) bombJust = true;     // B / Y
        if (isBtn(4) || isBtn(5)) focus = true;            // L1 / R1
        if (justBtn(9)) pauseJust = true;                  // Start

        if (justBtn(0) || justBtn(1) || justBtn(2) || justBtn(3) || justBtn(9)) {
          confirmJust = true;
          anyAction = true;
          this.gamepadEnabled = true;
        }

        for (let i = 0; i < pad.buttons.length; i++) {
          this.prevPadButtons[i] = isBtn(i);
        }
      }

      // Normalize directional vector
      const mag = Math.hypot(dx, dy);
      if (mag > 1) {
        dx /= mag;
        dy /= mag;
      }

      this.state.dx = dx;
      this.state.dy = dy;
      this.state.touchDx = tDx;
      this.state.touchDy = tDy;
      this.state.usingTouchDrag = usingTouchDrag;
      this.state.shot = shot;
      this.state.bombJustPressed = bombJust;
      this.state.focus = focus;
      this.state.pauseJustPressed = pauseJust;
      this.state.confirmJustPressed = confirmJust;
      this.state.anyAction = anyAction;

      // Save previous keyboard state
      this.prevKeys.clear();
      this.keys.forEach((k) => this.prevKeys.add(k));
      return this.state;
    }

    consumeConfirm() {
      this.state.confirmJustPressed = false;
      this.state.anyAction = false;
      this.touchAnyTap = false;
    }
  }

  window.EXD_InputManager = InputManager;
})();
