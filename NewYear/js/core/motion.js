/* New Year Game Pack - Device Motion & Gyroscope Helper
 * Safe wrapper for DeviceMotionEvent / DeviceOrientationEvent (iOS 13+ permission,
 * Android Chrome, and graceful fallback on desktop PCs without sensors).
 */
'use strict';

window.NYGP = window.NYGP || {};

NYGP.Motion = (function () {
  let active = false;
  let motionHandler = null;
  let orientHandler = null;
  let listener = null;
  let lastShakeAt = 0;

  // Low-pass gravity baseline when acceleration (without gravity) is unavailable
  let gx = 0;
  let gy = 0;
  let gz = 0;
  let gravityInit = false;

  // Latest orientation values
  let rotAlpha = 0;
  let rotBeta = 0;
  let rotGamma = 0;
  let prevBeta = null;
  let prevBetaAt = 0;

  // iOS/iPadOS Safari reports acceleration/accelerationIncludingGravity with
  // the opposite sign convention from W3C standard (Android Chrome).
  // After applying axisSign, upright portrait has (ux≈0, uy≈+9.8, uz≈0).
  const isIOS = (typeof navigator !== 'undefined') && (
    /iPad|iPhone|iPod/.test(navigator.userAgent || '') ||
    (navigator.platform === 'MacIntel' && (navigator.maxTouchPoints || 0) > 1)
  );
  const axisSign = isIOS ? -1 : 1;

  let lastState = {
    ax: 0,
    ay: 0,
    az: 0,
    gx: 0,
    gy: 9.8,
    gz: 0,
    gravDirX: 0,
    gravDirY: 1,
    screenGravAngle: 0,
    screenX: 0,
    screenY: 0,
    mag: 0,
    rotRateAlpha: 0,
    rotRateBeta: 0,
    rotRateGamma: 0,
    wristFlickMag: 0,
    beta: 0,
    gamma: 0
  };

  function isSupported() {
    return typeof window !== 'undefined' && typeof window.DeviceMotionEvent !== 'undefined';
  }

  function needsPermission() {
    return isSupported() && typeof window.DeviceMotionEvent.requestPermission === 'function';
  }

  function isSecureContextOk() {
    if (typeof window === 'undefined') return false;
    if (window.isSecureContext) return true;
    const host = window.location && window.location.hostname;
    return host === 'localhost' || host === '127.0.0.1';
  }

  function getScreenAngle() {
    if (window.screen && window.screen.orientation && typeof window.screen.orientation.angle === 'number') {
      return window.screen.orientation.angle;
    }
    if (typeof window.orientation === 'number') {
      return window.orientation;
    }
    return 0;
  }

  function mapToScreen(ax, ay) {
    const angle = ((getScreenAngle() % 360) + 360) % 360;
    if (angle === 90) return { sx: ay, sy: ax };
    if (angle === 180) return { sx: -ax, sy: ay };
    if (angle === 270) return { sx: -ay, sy: -ax };
    return { sx: ax, sy: -ay };
  }

  // Maps unified W3C proper-acceleration gravity vector (upright: ux=0, uy=+9.8)
  // to screen-space downward floor direction (canvas: +X right, +Y down).
  function mapGravityToFloor(ux, uy) {
    const angle = ((getScreenAngle() % 360) + 360) % 360;
    if (angle === 90) return { dx: uy, dy: ux };
    if (angle === 180) return { dx: ux, dy: -uy };
    if (angle === 270) return { dx: -uy, dy: -ux };
    return { dx: -ux, dy: uy };
  }

  function requestPermission() {
    if (!isSupported()) {
      return Promise.resolve({ ok: false, reason: 'unsupported' });
    }
    if (!isSecureContextOk()) {
      return Promise.resolve({ ok: false, reason: 'insecure' });
    }
    if (!needsPermission()) {
      return Promise.resolve({ ok: true, reason: 'granted' });
    }
    const pMotion = window.DeviceMotionEvent.requestPermission().catch(() => 'denied');
    const pOrient = (typeof window.DeviceOrientationEvent !== 'undefined' && typeof window.DeviceOrientationEvent.requestPermission === 'function')
      ? window.DeviceOrientationEvent.requestPermission().catch(() => 'granted')
      : Promise.resolve('granted');

    return Promise.all([pMotion, pOrient]).then(([res]) => {
      if (res === 'granted') return { ok: true, reason: 'granted' };
      return { ok: false, reason: 'denied' };
    });
  }

  function start(onSample, options) {
    stop();
    if (!isSupported()) return false;
    const opts = options || {};
    const threshold = typeof opts.threshold === 'number' ? opts.threshold : 11.5;
    const cooldownMs = typeof opts.cooldownMs === 'number' ? opts.cooldownMs : 480;
    listener = onSample;
    gravityInit = false;
    lastShakeAt = 0;

    motionHandler = (e) => {
      if (!listener) return;
      let ax = 0;
      let ay = 0;
      let az = 0;

      const accG = e.accelerationIncludingGravity;
      if (accG && (accG.x !== null || accG.y !== null || accG.z !== null)) {
        const rx = accG.x || 0;
        const ry = accG.y || 0;
        const rz = accG.z || 0;
        if (!gravityInit) {
          gx = rx; gy = ry; gz = rz;
          gravityInit = true;
        }
        const alpha = 0.78;
        gx = alpha * gx + (1 - alpha) * rx;
        gy = alpha * gy + (1 - alpha) * ry;
        gz = alpha * gz + (1 - alpha) * rz;

        const acc = e.acceleration;
        if (acc && (acc.x !== null || acc.y !== null || acc.z !== null)) {
          ax = acc.x || 0;
          ay = acc.y || 0;
          az = acc.z || 0;
        } else {
          ax = rx - gx;
          ay = ry - gy;
          az = rz - gz;
        }
      } else if (e.acceleration) {
        ax = e.acceleration.x || 0;
        ay = e.acceleration.y || 0;
        az = e.acceleration.z || 0;
      } else {
        return;
      }

      const mag = Math.hypot(ax, ay, az);
      // Normalize linear acceleration & gravity to unified W3C sign convention
      const ux = gx * axisSign;
      const uy = gy * axisSign;
      const mapped = mapToScreen(ax * axisSign, ay * axisSign);

      // Compute downward floor direction in screen coords (upright: dx=0, dy=+1)
      const gFloor = mapGravityToFloor(ux, uy);
      const gMag2D = Math.hypot(gFloor.dx, gFloor.dy);
      let gravDirX = lastState.gravDirX;
      let gravDirY = lastState.gravDirY;
      let screenGravAngle = lastState.screenGravAngle;
      if (gMag2D > 2.0) {
        gravDirX = gFloor.dx / gMag2D;
        gravDirY = gFloor.dy / gMag2D;
        screenGravAngle = Math.atan2(gravDirX, gravDirY);
      }

      const rr = e.rotationRate || {};
      const rotRateAlpha = typeof rr.alpha === 'number' ? rr.alpha : 0;
      const rotRateBeta = typeof rr.beta === 'number' ? rr.beta : 0;
      const rotRateGamma = typeof rr.gamma === 'number' ? rr.gamma : 0;
      // Fishing-rod wrist flick: pitching phone quickly toward/away from user (alpha rate),
      // plus fallback from rapid beta tilt delta or Z-axis linear impulse!
      const wristFlickMag = Math.max(
        Math.abs(rotRateAlpha),
        Math.abs(rotRateBeta) * 0.6
      );

      const now = performance.now();
      let isShake = false;
      if (mag >= threshold && now - lastShakeAt >= cooldownMs) {
        isShake = true;
        lastShakeAt = now;
      }

      lastState = {
        ax: ax * axisSign,
        ay: ay * axisSign,
        az: az * axisSign,
        gx: ux,
        gy: uy,
        gz: gz * axisSign,
        gravDirX,
        gravDirY,
        screenGravAngle,
        screenX: mapped.sx,
        screenY: mapped.sy,
        mag,
        rotRateAlpha,
        rotRateBeta,
        rotRateGamma,
        wristFlickMag,
        alpha: rotAlpha,
        beta: rotBeta,
        gamma: rotGamma,
        isShake
      };

      listener(lastState);
    };

    orientHandler = (e) => {
      const now = performance.now();
      const b = typeof e.beta === 'number' ? e.beta : 0;
      if (prevBeta !== null && now - prevBetaAt > 12) {
        const dBeta = Math.abs(b - prevBeta) / ((now - prevBetaAt) / 1000);
        if (dBeta > lastState.wristFlickMag) {
          lastState.wristFlickMag = dBeta;
        }
      }
      prevBeta = b;
      prevBetaAt = now;
      rotAlpha = typeof e.alpha === 'number' ? e.alpha : 0;
      rotBeta = b;
      rotGamma = typeof e.gamma === 'number' ? e.gamma : 0;
      lastState.alpha = rotAlpha;
      lastState.beta = rotBeta;
      lastState.gamma = rotGamma;
    };

    window.addEventListener('devicemotion', motionHandler, { passive: true });
    if (typeof window.DeviceOrientationEvent !== 'undefined') {
      window.addEventListener('deviceorientation', orientHandler, { passive: true });
    }
    active = true;
    return true;
  }

  function stop() {
    if (motionHandler) {
      window.removeEventListener('devicemotion', motionHandler);
      motionHandler = null;
    }
    if (orientHandler) {
      window.removeEventListener('deviceorientation', orientHandler);
      orientHandler = null;
    }
    listener = null;
    active = false;
    gravityInit = false;
  }

  function isActive() {
    return active;
  }

  function getLastState() {
    return lastState;
  }

  return {
    isSupported,
    needsPermission,
    isSecureContextOk,
    requestPermission,
    start,
    stop,
    isActive,
    getLastState
  };
})();
