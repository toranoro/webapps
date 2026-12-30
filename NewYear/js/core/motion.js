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

  let lastState = {
    ax: 0,
    ay: 0,
    az: 0,
    screenX: 0,
    screenY: 0,
    mag: 0,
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

      const acc = e.acceleration;
      if (acc && (acc.x !== null || acc.y !== null || acc.z !== null)) {
        ax = acc.x || 0;
        ay = acc.y || 0;
        az = acc.z || 0;
      } else if (e.accelerationIncludingGravity) {
        const g = e.accelerationIncludingGravity;
        const rx = g.x || 0;
        const ry = g.y || 0;
        const rz = g.z || 0;
        if (!gravityInit) {
          gx = rx; gy = ry; gz = rz;
          gravityInit = true;
        }
        const alpha = 0.82;
        gx = alpha * gx + (1 - alpha) * rx;
        gy = alpha * gy + (1 - alpha) * ry;
        gz = alpha * gz + (1 - alpha) * rz;
        ax = rx - gx;
        ay = ry - gy;
        az = rz - gz;
      } else {
        return;
      }

      const mag = Math.hypot(ax, ay, az);
      const mapped = mapToScreen(ax, ay);
      const now = performance.now();
      let isShake = false;
      if (mag >= threshold && now - lastShakeAt >= cooldownMs) {
        isShake = true;
        lastShakeAt = now;
      }

      lastState = {
        ax,
        ay,
        az,
        screenX: mapped.sx,
        screenY: mapped.sy,
        mag,
        alpha: rotAlpha,
        beta: rotBeta,
        gamma: rotGamma,
        isShake
      };

      listener(lastState);
    };

    orientHandler = (e) => {
      rotAlpha = typeof e.alpha === 'number' ? e.alpha : 0;
      rotBeta = typeof e.beta === 'number' ? e.beta : 0;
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
