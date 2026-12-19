/* ==========================================================================
   Cinematic Project Showcase Viewer Controller (Shared Across All Pages)
   ========================================================================== */
(function (window, document) {
  'use strict';

  const state = {
    initialized: false,
    isOpen: false,
    isTrueFs: false,
    isZoomed: false,
    zoomScale: 2.25,
    panX: 0,
    panY: 0,
    dragging: false,
    dragStartX: 0,
    dragStartY: 0,
    dragOriginX: 0,
    dragOriginY: 0,
    dragMoved: false,
    projectsDrawerOpen: false,
    infoPanelOpen: false,
    adminMenuOpen: false,
    idleTimer: null,
    hoveringUI: false,
    videoLoop: true,
    closeTimer: null,
    callbacks: {
      onClose: null,
      onNextSlide: null,
      onPrevSlide: null,
      getLang: function () { return document.documentElement.lang === 'en' ? 'en' : 'ar'; }
    }
  };

  function $(id) {
    return document.getElementById(id);
  }

  function replaceLucideIcon(id, iconName, cls) {
    const el = $(id);
    if (!el || !el.parentElement) return;
    const next = document.createElement('i');
    next.id = id;
    next.setAttribute('data-lucide', iconName);
    next.className = cls || 'w-4 h-4';
    el.parentElement.replaceChild(next, el);
  }

  function refreshIcons() {
    if (window.lucide && typeof window.lucide.createIcons === 'function') {
      window.lucide.createIcons();
    }
  }

  function formatTime(sec) {
    if (!isFinite(sec) || sec < 0) return '0:00';
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return m + ':' + (s < 10 ? '0' : '') + s;
  }

  function isMobileViewport() {
    return window.innerWidth < 768;
  }

  /* -------------------- Idle Auto-Fade -------------------- */
  function resetIdleTimer() {
    const modal = $('lightbox-modal');
    if (!modal || !state.isOpen) return;
    modal.classList.remove('cinema-ui-idle');
    clearTimeout(state.idleTimer);
    if (state.projectsDrawerOpen || state.infoPanelOpen || state.adminMenuOpen || state.hoveringUI) {
      return;
    }
    state.idleTimer = setTimeout(function () {
      if (state.isOpen && !state.projectsDrawerOpen && !state.infoPanelOpen && !state.adminMenuOpen && !state.hoveringUI) {
        modal.classList.add('cinema-ui-idle');
      }
    }, 2600);
  }

  /* -------------------- Ambient Glow -------------------- */
  function setAmbientGlow(imageUrl) {
    const glow = $('lb-ambient-glow');
    if (!glow) return;
    if (imageUrl && typeof imageUrl === 'string') {
      const safe = imageUrl.replace(/"/g, '%22').replace(/\)/g, '%29');
      glow.style.backgroundImage = 'url("' + safe + '")';
      glow.style.opacity = '0.46';
    } else {
      glow.style.backgroundImage = 'none';
      glow.style.opacity = '0';
    }
  }

  /* -------------------- Click-to-Zoom & Pan -------------------- */
  function applyImageTransform() {
    const img = $('lightbox-img');
    if (!img) return;
    if (state.isZoomed) {
      img.classList.add('is-zoomed');
      img.style.transform = 'translate3d(' + state.panX + 'px, ' + state.panY + 'px, 0) scale(' + state.zoomScale + ')';
    } else {
      img.classList.remove('is-zoomed', 'is-dragging');
      img.style.transform = '';
    }
    const zBtn = $('lb-img-zoom-btn');
    if (zBtn) zBtn.classList.toggle('is-active', state.isZoomed);
    replaceLucideIcon('lb-img-zoom-icon', state.isZoomed ? 'zoom-out' : 'zoom-in', 'w-4 h-4');
    refreshIcons();
  }

  function resetImageZoom() {
    state.isZoomed = false;
    state.panX = 0;
    state.panY = 0;
    state.dragging = false;
    applyImageTransform();
  }

  function toggleImageZoom(force) {
    const img = $('lightbox-img');
    if (!img || img.classList.contains('hidden')) return;
    state.isZoomed = typeof force === 'boolean' ? force : !state.isZoomed;
    if (!state.isZoomed) {
      state.panX = 0;
      state.panY = 0;
    }
    applyImageTransform();
    resetIdleTimer();
  }

  /* -------------------- True Fullscreen -------------------- */
  function syncFullscreenUI() {
    const modal = $('lightbox-modal');
    if (!modal) return;
    modal.classList.toggle('cinema-true-fs', state.isTrueFs);
    const fsBtn = $('lb-zoom-btn');
    if (fsBtn) fsBtn.classList.toggle('is-active', state.isTrueFs);
    const isEn = state.callbacks.getLang() === 'en';
    const lbl = $('lb-zoom-lbl');
    if (lbl) lbl.textContent = state.isTrueFs ? (isEn ? 'Exit Fullscreen' : 'خروج من ملء الشاشة') : (isEn ? 'Fullscreen' : 'ملء الشاشة');
    replaceLucideIcon('lb-zoom-icon', state.isTrueFs ? 'minimize-2' : 'maximize-2', 'w-4 h-4');
    refreshIcons();
  }

  function toggleTrueFullscreen() {
    const modal = $('lightbox-modal');
    if (!modal) return;
    const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
    if (!state.isTrueFs) {
      state.isTrueFs = true;
      if (modal.requestFullscreen) {
        modal.requestFullscreen().catch(function () {});
      } else if (modal.webkitRequestFullscreen) {
        try { modal.webkitRequestFullscreen(); } catch (e) {}
      }
    } else {
      state.isTrueFs = false;
      if (fsEl) {
        if (document.exitFullscreen) {
          document.exitFullscreen().catch(function () {});
        } else if (document.webkitExitFullscreen) {
          try { document.webkitExitFullscreen(); } catch (e) {}
        }
      }
    }
    syncFullscreenUI();
    resetIdleTimer();
  }

  /* -------------------- Floating Drawers & Panels -------------------- */
  function syncPanelsUI() {
    const projDrawer = $('lightbox-other-projects-aside');
    const infoPanel = $('lightbox-details-panel');
    const backdrop = $('lb-sheet-backdrop');

    if (projDrawer) projDrawer.classList.toggle('is-open', state.projectsDrawerOpen);
    if (infoPanel) infoPanel.classList.toggle('is-open', state.infoPanelOpen);

    const anyOpen = state.projectsDrawerOpen || state.infoPanelOpen;
    if (backdrop) backdrop.classList.toggle('is-visible', anyOpen && isMobileViewport());

    ['lb-toggle-projects-btn', 'lb-mob-projects-btn'].forEach(function (id) {
      const b = $(id);
      if (b) b.classList.toggle('is-active', state.projectsDrawerOpen);
    });
    ['lb-toggle-info-btn', 'lb-mob-info-btn'].forEach(function (id) {
      const b = $(id);
      if (b) b.classList.toggle('is-active', state.infoPanelOpen);
    });
    resetIdleTimer();
  }

  function toggleProjectsDrawer(force) {
    const next = typeof force === 'boolean' ? force : !state.projectsDrawerOpen;
    state.projectsDrawerOpen = next;
    if (next && isMobileViewport()) state.infoPanelOpen = false;
    state.adminMenuOpen = false;
    syncAdminMenuUI();
    syncPanelsUI();
  }

  function toggleInfoPanel(force) {
    const next = typeof force === 'boolean' ? force : !state.infoPanelOpen;
    state.infoPanelOpen = next;
    if (next && isMobileViewport()) state.projectsDrawerOpen = false;
    state.adminMenuOpen = false;
    syncAdminMenuUI();
    syncPanelsUI();
  }

  function closeAllPanels() {
    state.projectsDrawerOpen = false;
    state.infoPanelOpen = false;
    state.adminMenuOpen = false;
    syncAdminMenuUI();
    syncPanelsUI();
  }

  function syncAdminMenuUI() {
    const menu = $('lb-admin-menu');
    if (menu) menu.classList.toggle('hidden', !state.adminMenuOpen);
  }

  function toggleAdminMenu(force) {
    state.adminMenuOpen = typeof force === 'boolean' ? force : !state.adminMenuOpen;
    syncAdminMenuUI();
    resetIdleTimer();
  }

  /* -------------------- Custom Minimalist Floating Video Player -------------------- */
  function syncVideoControlsUI() {
    const vid = $('lightbox-video');
    const vidWrap = $('lb-video-wrap');
    const ctrl = $('lb-video-controls');
    if (!vid || !ctrl) return;
    const isVisible = !vid.classList.contains('hidden') && (!vidWrap || !vidWrap.classList.contains('hidden'));
    ctrl.classList.toggle('hidden', !isVisible);
    if (vidWrap && !isVisible) vidWrap.classList.add('hidden');
    if (!isVisible) return;

    vid.loop = state.videoLoop;
    replaceLucideIcon('lb-vid-play-icon', vid.paused ? 'play' : 'pause', 'w-4 h-4');
    replaceLucideIcon('lb-vid-mute-icon', vid.muted ? 'volume-x' : 'volume-2', 'w-4 h-4');
    const loopBtn = $('lb-vid-loop-btn');
    if (loopBtn) loopBtn.classList.toggle('is-loop-on', state.videoLoop);

    const fill = $('lb-vid-progress-fill');
    const timeEl = $('lb-vid-time');
    const dur = isFinite(vid.duration) ? vid.duration : 0;
    const cur = isFinite(vid.currentTime) ? vid.currentTime : 0;
    if (fill) fill.style.width = (dur > 0 ? Math.min(100, (cur / dur) * 100) : 0) + '%';
    if (timeEl) timeEl.textContent = formatTime(cur) + ' / ' + formatTime(dur);
    refreshIcons();
  }

  function toggleVideoPlayPause() {
    const vid = $('lightbox-video');
    if (!vid || vid.classList.contains('hidden')) return;
    if (vid.paused) {
      if (window.safePlayVideo) window.safePlayVideo(vid);
      else vid.play().catch(function () {});
    } else {
      if (window.safePauseVideo) window.safePauseVideo(vid);
      else vid.pause();
    }
    syncVideoControlsUI();
    resetIdleTimer();
  }

  function toggleVideoMute() {
    const vid = $('lightbox-video');
    if (!vid) return;
    vid.muted = !vid.muted;
    syncVideoControlsUI();
    resetIdleTimer();
  }

  function toggleVideoLoop() {
    state.videoLoop = !state.videoLoop;
    syncVideoControlsUI();
    resetIdleTimer();
  }

  function seekVideoFromPointer(event) {
    const vid = $('lightbox-video');
    const track = $('lb-vid-progress-track');
    if (!vid || !track || !isFinite(vid.duration) || vid.duration <= 0) return;
    const rect = track.getBoundingClientRect();
    const clientX = event.touches ? event.touches[0].clientX : event.clientX;
    const pct = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    vid.currentTime = pct * vid.duration;
    syncVideoControlsUI();
    resetIdleTimer();
  }

  /* -------------------- Media Transition & Content Stagger -------------------- */
  function animateMediaTransition(direction) {
    const targets = [$('lightbox-img'), $('lightbox-video'), $('lightbox-iframe')];
    const cls = direction > 0 ? 'cinema-anim-next' : (direction < 0 ? 'cinema-anim-prev' : 'cinema-anim-fade');
    targets.forEach(function (el) {
      if (!el || el.classList.contains('hidden')) return;
      el.classList.remove('cinema-anim-next', 'cinema-anim-prev', 'cinema-anim-fade');
      void el.offsetWidth;
      el.classList.add(cls);
    });
  }

  function triggerContentStagger() {
    const panel = $('lightbox-details-panel');
    if (!panel) return;
    panel.classList.remove('cinema-stagger-active');
    void panel.offsetWidth;
    panel.classList.add('cinema-stagger-active');
  }

  /* -------------------- Open / Close Lifecycle -------------------- */
  function openModal() {
    const modal = $('lightbox-modal');
    if (!modal) return;
    clearTimeout(state.closeTimer);
    state.isOpen = true;
    state.isTrueFs = false;
    state.projectsDrawerOpen = false;
    state.infoPanelOpen = false;
    state.adminMenuOpen = false;
    resetImageZoom();
    syncAdminMenuUI();
    syncPanelsUI();
    syncFullscreenUI();

    modal.classList.remove('hidden');
    modal.classList.add('flex');
    document.body.style.overflow = 'hidden';
    requestAnimationFrame(function () {
      modal.classList.add('cinema-open');
    });
    resetIdleTimer();
    refreshIcons();
  }

  function closeModal() {
    const modal = $('lightbox-modal');
    if (!modal) return;
    state.isOpen = false;
    clearTimeout(state.idleTimer);
    modal.classList.remove('cinema-open', 'cinema-ui-idle', 'cinema-true-fs');
    closeAllPanels();
    resetImageZoom();

    const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
    if (fsEl) {
      if (document.exitFullscreen) document.exitFullscreen().catch(function () {});
      else if (document.webkitExitFullscreen) { try { document.webkitExitFullscreen(); } catch (e) {} }
    }
    state.isTrueFs = false;

    const vid = $('lightbox-video');
    const ifr = $('lightbox-iframe');
    if (vid) {
      if (window.safePauseVideo) window.safePauseVideo(vid);
      else vid.pause();
      vid.removeAttribute('src');
    }
    if (ifr) ifr.src = '';

    clearTimeout(state.closeTimer);
    state.closeTimer = setTimeout(function () {
      if (!state.isOpen) {
        modal.classList.add('hidden');
        modal.classList.remove('flex');
      }
    }, 320);
    document.body.style.overflow = '';
  }

  /* -------------------- Event Binding (Idempotent) -------------------- */
  function init(callbacks) {
    if (callbacks) {
      Object.assign(state.callbacks, callbacks);
    }
    if (state.initialized) return;
    const modal = $('lightbox-modal');
    if (!modal) return;
    state.initialized = true;

    // Mouse / Touch activity restores floating chrome
    ['mousemove', 'pointerdown', 'touchstart'].forEach(function (ev) {
      modal.addEventListener(ev, resetIdleTimer, { passive: true });
    });

    // Keep controls awake while hovering interactive floating UI
    modal.addEventListener('pointerover', function (e) {
      state.hoveringUI = !!(e.target && e.target.closest('.cinema-topbar, .cinema-bottom-stack, .cinema-dock-wrapper, .cinema-video-controls, .cinema-nav-arrow, #lightbox-other-projects-aside, #lightbox-details-panel, .cinema-mobile-bar'));
      if (state.hoveringUI) modal.classList.remove('cinema-ui-idle');
    }, { passive: true });

    // Fullscreen change listener
    document.addEventListener('fullscreenchange', function () {
      if (!document.fullscreenElement && state.isTrueFs) {
        state.isTrueFs = false;
        syncFullscreenUI();
      }
    });

    // Click-to-Zoom & Smooth Drag Panning on #lightbox-img
    const img = $('lightbox-img');
    if (img) {
      img.addEventListener('pointerdown', function (e) {
        if (!state.isZoomed) return;
        state.dragging = true;
        state.dragMoved = false;
        state.dragStartX = e.clientX;
        state.dragStartY = e.clientY;
        state.dragOriginX = state.panX;
        state.dragOriginY = state.panY;
        img.classList.add('is-dragging');
        if (img.setPointerCapture) {
          try { img.setPointerCapture(e.pointerId); } catch (err) {}
        }
      });

      img.addEventListener('pointermove', function (e) {
        if (!state.dragging || !state.isZoomed) return;
        const dx = e.clientX - state.dragStartX;
        const dy = e.clientY - state.dragStartY;
        if (Math.abs(dx) > 4 || Math.abs(dy) > 4) state.dragMoved = true;
        const maxPanX = Math.max(120, window.innerWidth * 0.45);
        const maxPanY = Math.max(120, window.innerHeight * 0.45);
        state.panX = Math.max(-maxPanX, Math.min(maxPanX, state.dragOriginX + dx));
        state.panY = Math.max(-maxPanY, Math.min(maxPanY, state.dragOriginY + dy));
        img.style.transform = 'translate3d(' + state.panX + 'px, ' + state.panY + 'px, 0) scale(' + state.zoomScale + ')';
      });

      const endDrag = function () {
        if (!state.dragging) return;
        state.dragging = false;
        img.classList.remove('is-dragging');
      };
      img.addEventListener('pointerup', endDrag);
      img.addEventListener('pointercancel', endDrag);

      img.addEventListener('click', function (e) {
        e.stopPropagation();
        if (state.dragMoved) {
          state.dragMoved = false;
          return;
        }
        toggleImageZoom();
      });
    }

    // Video events for custom floating player
    const vid = $('lightbox-video');
    if (vid) {
      vid.removeAttribute('controls');
      vid.addEventListener('click', function (e) {
        e.stopPropagation();
        toggleVideoPlayPause();
      });
      ['play', 'pause', 'timeupdate', 'loadedmetadata', 'volumechange', 'ended'].forEach(function (ev) {
        vid.addEventListener(ev, syncVideoControlsUI);
      });
    }

    // Touch swipe navigation on #lightbox-swipe-zone (disabled when zoomed so drag-pan works)
    const zone = $('lightbox-swipe-zone');
    if (zone) {
      let touchStartX = 0;
      let touchStartY = 0;
      zone.addEventListener('touchstart', function (e) {
        if (state.isZoomed || !e.changedTouches || !e.changedTouches[0]) return;
        touchStartX = e.changedTouches[0].screenX;
        touchStartY = e.changedTouches[0].screenY;
      }, { passive: true });
      zone.addEventListener('touchend', function (e) {
        if (state.isZoomed || !e.changedTouches || !e.changedTouches[0]) return;
        const dx = e.changedTouches[0].screenX - touchStartX;
        const dy = e.changedTouches[0].screenY - touchStartY;
        if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.2) {
          const isAr = state.callbacks.getLang() !== 'en';
          const goNext = isAr ? (dx > 0) : (dx < 0);
          if (goNext && state.callbacks.onNextSlide) state.callbacks.onNextSlide();
          else if (!goNext && state.callbacks.onPrevSlide) state.callbacks.onPrevSlide();
        }
      }, { passive: true });
    }

    // Close admin menu on outside click inside modal
    modal.addEventListener('click', function (e) {
      if (state.adminMenuOpen && !e.target.closest('#lb-admin-menu-wrap')) {
        state.adminMenuOpen = false;
        syncAdminMenuUI();
      }
    });

    // Keyboard support: Escape, ArrowLeft, ArrowRight, Space
    document.addEventListener('keydown', function (e) {
      if (!state.isOpen) return;
      const tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;

      if (e.key === 'Escape') {
        e.preventDefault();
        if (state.isZoomed) {
          resetImageZoom();
        } else if (state.projectsDrawerOpen || state.infoPanelOpen || state.adminMenuOpen) {
          closeAllPanels();
        } else if (state.callbacks.onClose) {
          state.callbacks.onClose();
        } else {
          closeModal();
        }
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        const isAr = state.callbacks.getLang() !== 'en';
        if (isAr && state.callbacks.onPrevSlide) state.callbacks.onPrevSlide();
        else if (!isAr && state.callbacks.onNextSlide) state.callbacks.onNextSlide();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        const isAr = state.callbacks.getLang() !== 'en';
        if (isAr && state.callbacks.onNextSlide) state.callbacks.onNextSlide();
        else if (!isAr && state.callbacks.onPrevSlide) state.callbacks.onPrevSlide();
      } else if (e.key === ' ' || e.code === 'Space') {
        const v = $('lightbox-video');
        if (v && !v.classList.contains('hidden')) {
          e.preventDefault();
          toggleVideoPlayPause();
        }
      }
    });
  }

  window.CinemaViewer = {
    init: init,
    open: openModal,
    close: closeModal,
    setAmbientGlow: setAmbientGlow,
    animateMediaTransition: animateMediaTransition,
    triggerContentStagger: triggerContentStagger,
    toggleTrueFullscreen: toggleTrueFullscreen,
    toggleImageZoom: toggleImageZoom,
    resetImageZoom: resetImageZoom,
    toggleProjectsDrawer: toggleProjectsDrawer,
    toggleInfoPanel: toggleInfoPanel,
    closeAllPanels: closeAllPanels,
    toggleAdminMenu: toggleAdminMenu,
    toggleVideoPlayPause: toggleVideoPlayPause,
    toggleVideoMute: toggleVideoMute,
    toggleVideoLoop: toggleVideoLoop,
    seekVideoFromPointer: seekVideoFromPointer,
    syncVideoControlsUI: syncVideoControlsUI,
    getState: function () { return state; }
  };
})(window, document);
