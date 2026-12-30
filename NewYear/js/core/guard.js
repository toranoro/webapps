/* New Year Game Pack - Viewport, Touch & Gesture Guard
 *
 * Prevents unintended double-tap zoom, pinch-in/pinch-out zoom,
 * browser pull-to-refresh/overscroll bounce, accidental text drag,
 * and context menus from breaking the layout on PC Chrome, iPad Safari,
 * Android Chrome, and iPhone Safari.
 */
'use strict';

window.NYGP = window.NYGP || {};

NYGP.Guard = (function () {
  let installed = false;

  function updateAppHeight() {
    const vv = window.visualViewport;
    const height = vv ? Math.round(vv.height) : window.innerHeight;
    document.documentElement.style.setProperty('--app-height', `${height}px`);
    if (window.scrollY !== 0 || window.scrollX !== 0) {
      window.scrollTo(0, 0);
    }
  }

  function isInsideScrollArea(target) {
    if (!target || !target.closest) return null;
    return target.closest('[data-scroll-area]');
  }

  function init() {
    if (installed) return;
    installed = true;

    updateAppHeight();

    // Update dynamic viewport height on resize / orientation changes
    window.addEventListener('resize', updateAppHeight, { passive: true });
    window.addEventListener('orientationchange', () => {
      setTimeout(updateAppHeight, 80);
      setTimeout(updateAppHeight, 260);
    }, { passive: true });
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', updateAppHeight, { passive: true });
      window.visualViewport.addEventListener('scroll', () => {
        if (window.scrollY !== 0 || window.scrollX !== 0) {
          window.scrollTo(0, 0);
        }
      }, { passive: true });
    }

    // Block iOS Safari pinch / rotate gestures
    ['gesturestart', 'gesturechange', 'gestureend'].forEach((evt) => {
      document.addEventListener(evt, (e) => {
        e.preventDefault();
      }, { passive: false });
    });

    // Block multi-touch pinch zoom and rubber-band scrolling outside scroll areas
    let touchStartY = 0;
    document.addEventListener('touchstart', (e) => {
      if (e.touches.length > 1) {
        e.preventDefault();
        return;
      }
      touchStartY = e.touches[0].clientY;
    }, { passive: false });

    document.addEventListener('touchmove', (e) => {
      if (e.touches.length > 1) {
        e.preventDefault();
        return;
      }
      if (e.target && e.target.closest && e.target.closest('input[type="range"]')) {
        return;
      }
      const scrollArea = isInsideScrollArea(e.target);
      if (!scrollArea) {
        e.preventDefault();
        return;
      }
      // Prevent overscroll bounce leaking out of inner scroll area
      const currentY = e.touches[0].clientY;
      const deltaY = currentY - touchStartY;
      const atTop = scrollArea.scrollTop <= 0;
      const atBottom = scrollArea.scrollTop + scrollArea.clientHeight >= scrollArea.scrollHeight - 1;
      const noOverflow = scrollArea.scrollHeight <= scrollArea.clientHeight + 1;

      if (noOverflow || (atTop && deltaY > 0) || (atBottom && deltaY < 0)) {
        e.preventDefault();
      }
    }, { passive: false });

    // Prevent double-tap zoom on older iOS Safari while keeping single taps responsive
    let lastTouchEnd = 0;
    document.addEventListener('touchend', (e) => {
      const now = Date.now();
      const target = e.target;
      const interactive = target && target.closest && target.closest('button, a, [data-allow-rapid-tap]');
      if (now - lastTouchEnd <= 320 && !interactive) {
        e.preventDefault();
      }
      lastTouchEnd = now;
    }, { passive: false });

    // Prevent browser dblclick zoom/selection quirks
    document.addEventListener('dblclick', (e) => {
      const interactive = e.target && e.target.closest && e.target.closest('button, a, [data-allow-rapid-tap]');
      if (!interactive) {
        e.preventDefault();
      }
    }, { passive: false });

    // Prevent Ctrl/Cmd + Wheel zoom on PC Chrome / trackpad pinch
    document.addEventListener('wheel', (e) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
      }
    }, { passive: false });

    // Prevent Ctrl/Cmd + (+/-/0) accidental zoom shortcuts in-app
    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && ['+', '-', '=', '0'].includes(e.key)) {
        e.preventDefault();
      }
    });

    // Prevent unintended drag & long-press context menu
    document.addEventListener('dragstart', (e) => {
      if (!e.target.closest || !e.target.closest('[data-draggable="true"]')) {
        e.preventDefault();
      }
    });

    document.addEventListener('contextmenu', (e) => {
      e.preventDefault();
    });

    // Ensure scroll returns to origin after any focus blur
    document.addEventListener('focusout', () => {
      setTimeout(() => window.scrollTo(0, 0), 50);
    });
  }

  return { init, updateAppHeight };
})();
