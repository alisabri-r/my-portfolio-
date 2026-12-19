/**
 * Shared Core Module for Portfolio (index.html), Works (works.html), and Store (store.html).
 * Provides Firebase configuration, safe video playback helpers, URL sanitization,
 * SHA-256 hashing with non-HTTPS fallback, login rate limiting, on-demand font loading,
 * image compression, lazy html2pdf loading, and confirmation dialogs.
 */
(function (window, document) {
  'use strict';

  // =========================================================================
  // 1. Firebase Realtime Database Configuration (Shared across all 3 pages)
  // =========================================================================
  window.PORTFOLIO_FIREBASE_CONFIG = {
    apiKey: "AIzaSyBhkaks3UTC6PRTnpEcrrmbF-0VrqjxHUA",
    authDomain: "my-portfolio-9d420.firebaseapp.com",
    databaseURL: "https://my-portfolio-9d420-default-rtdb.firebaseio.com",
    projectId: "my-portfolio-9d420",
    storageBucket: "my-portfolio-9d420.firebasestorage.app",
    messagingSenderId: "410057045583",
    appId: "1:410057045583:web:98f21bf9b8361540eddc3a",
    measurementId: "G-WF981LM030"
  };

  // =========================================================================
  // 2. Safe Video Playback & Error Fallback Helpers (Original Behavior)
  // =========================================================================
  window.safePlayVideo = function (videoEl) {
    if (!videoEl || typeof videoEl.play !== 'function') return;
    const src = videoEl.getAttribute('src');
    if (!src || src.trim() === '') return;
    try {
      const playPromise = videoEl.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(function () {});
      }
    } catch (e) {}
  };

  window.safePauseVideo = function (videoEl) {
    if (!videoEl || typeof videoEl.pause !== 'function') return;
    try {
      videoEl.pause();
    } catch (e) {}
  };

  window.handleCardVideoHoverEnter = function (container) {
    if (!container) return;
    const videoEl = container.querySelector('video');
    const coverEl = container.querySelector('img[data-card-cover]');
    if (videoEl) {
      try { videoEl.currentTime = 0; } catch (e) {}
      videoEl.classList.remove('opacity-0');
      videoEl.classList.add('opacity-100');
      window.safePlayVideo(videoEl);
    }
    if (coverEl) {
      coverEl.classList.remove('opacity-100');
      coverEl.classList.add('opacity-0');
    }
  };

  window.handleCardVideoHoverLeave = function (container) {
    if (!container) return;
    const videoEl = container.querySelector('video');
    const coverEl = container.querySelector('img[data-card-cover]');
    if (videoEl) {
      window.safePauseVideo(videoEl);
      try { videoEl.currentTime = 0; } catch (e) {}
      videoEl.classList.remove('opacity-100');
      videoEl.classList.add('opacity-0');
    }
    if (coverEl) {
      coverEl.classList.remove('opacity-0');
      coverEl.classList.add('opacity-100');
    }
  };

  window.handleVideoElementError = function (videoEl, fallbackCoverSrc, projId) {
    if (!videoEl) return;
    const currentSrc = videoEl.getAttribute('src');
    if (!currentSrc || currentSrc.trim() === '') return;

    videoEl.onerror = null;
    window.safePauseVideo(videoEl);

    if (videoEl.id === 'proj-video-preview-player' || videoEl.id === 'lightbox-video') {
      videoEl.classList.add('hidden');
      return;
    }

    const safeSrc = (fallbackCoverSrc && String(fallbackCoverSrc).trim() !== '')
      ? window.sanitizeUrl(fallbackCoverSrc, { fallback: 'https://placehold.co/900x600/172222/45B0AA?text=Work' })
      : 'https://placehold.co/900x600/172222/45B0AA?text=Work';

    if (videoEl.parentNode) {
      const existingCover = videoEl.parentNode.querySelector('img[data-card-cover]');
      if (existingCover) {
        existingCover.classList.remove('opacity-0');
        existingCover.classList.add('opacity-100');
        videoEl.remove();
      } else {
        const fallbackImg = document.createElement('img');
        fallbackImg.src = safeSrc;
        fallbackImg.alt = '';
        fallbackImg.className = videoEl.className || 'w-full h-full object-cover';
        fallbackImg.onerror = function () {
          this.onerror = null;
          this.src = 'https://placehold.co/900x600/172222/45B0AA?text=Work';
        };
        if (projId) {
          fallbackImg.setAttribute('data-proj-img', projId);
          fallbackImg.onload = function () {
            if (typeof window.detectAutoImageOrientation === 'function') {
              window.detectAutoImageOrientation(this, projId);
            }
          };
        }
        videoEl.parentNode.replaceChild(fallbackImg, videoEl);
      }
    }
  };

  // =========================================================================
  // 3. URL Sanitizer (Blocks javascript:, vbscript:, data:text/html, etc.)
  // =========================================================================
  window.sanitizeUrl = function (rawUrl, options) {
    const fallback = (options && typeof options.fallback === 'string') ? options.fallback : '#';
    if (rawUrl === null || rawUrl === undefined) return fallback;
    const str = String(rawUrl).trim();
    if (!str) return fallback;

    // Remove control characters and whitespace tricks before protocol check
    const normalized = str.replace(/[\u0000-\u001F\u007F\s]+/g, '');
    const lower = normalized.toLowerCase();

    if (
      lower.startsWith('javascript:') ||
      lower.startsWith('vbscript:') ||
      lower.startsWith('data:text/html') ||
      lower.startsWith('data:application/')
    ) {
      return fallback;
    }

    if (
      lower.startsWith('http://') ||
      lower.startsWith('https://') ||
      lower.startsWith('mailto:') ||
      lower.startsWith('tel:') ||
      lower.startsWith('#') ||
      lower.startsWith('/') ||
      lower.startsWith('./') ||
      lower.startsWith('../') ||
      lower.startsWith('data:image/') ||
      lower.startsWith('blob:')
    ) {
      return str;
    }

    // Relative path without protocol (e.g. "images/1a.jpg" or "works.html")
    if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(normalized)) {
      return str;
    }

    return fallback;
  };

  // =========================================================================
  // 4. Accessible Promise-Based Confirmation Dialog
  // =========================================================================
  window.showConfirmDialog = function (opts) {
    const o = opts || {};
    const title = String(o.title || 'تأكيد الإجراء');
    const message = String(o.message || 'هل أنت متأكد من المتابعة؟');
    const confirmText = String(o.confirmText || 'تأكيد');
    const cancelText = String(o.cancelText || 'إلغاء');

    return new Promise(function (resolve) {
      const overlay = document.createElement('div');
      overlay.setAttribute('role', 'alertdialog');
      overlay.setAttribute('aria-modal', 'true');
      overlay.className = 'fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm';

      const card = document.createElement('div');
      card.className = 'w-full max-w-sm rounded-[12px] bg-[var(--color-surface)] border border-[var(--color-border)] p-5 shadow-2xl space-y-4';

      const h3 = document.createElement('h3');
      h3.className = 'font-heading text-base font-black text-[var(--color-text)]';
      h3.textContent = title;

      const p = document.createElement('p');
      p.className = 'text-xs leading-relaxed text-[var(--color-muted)]';
      p.textContent = message;

      const actions = document.createElement('div');
      actions.className = 'flex items-center justify-end gap-2 pt-1';

      const btnCancel = document.createElement('button');
      btnCancel.type = 'button';
      btnCancel.className = 'px-4 py-2 rounded-[8px] border border-[var(--color-border)] bg-[var(--color-bg)] text-xs font-bold text-[var(--color-text)] hover:opacity-85 transition';
      btnCancel.textContent = cancelText;

      const btnConfirm = document.createElement('button');
      btnConfirm.type = 'button';
      btnConfirm.className = 'px-4 py-2 rounded-[8px] bg-[var(--color-danger)] text-white text-xs font-extrabold hover:opacity-90 transition';
      btnConfirm.textContent = confirmText;

      function cleanup(result) {
        document.removeEventListener('keydown', onKeyDown);
        if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
        resolve(result);
      }

      function onKeyDown(ev) {
        if (ev.key === 'Escape') {
          ev.stopPropagation();
          cleanup(false);
        }
      }

      btnCancel.addEventListener('click', function () { cleanup(false); });
      btnConfirm.addEventListener('click', function () { cleanup(true); });
      overlay.addEventListener('click', function (ev) {
        if (ev.target === overlay) cleanup(false);
      });
      document.addEventListener('keydown', onKeyDown);

      actions.appendChild(btnCancel);
      actions.appendChild(btnConfirm);
      card.appendChild(h3);
      card.appendChild(p);
      card.appendChild(actions);
      overlay.appendChild(card);
      document.body.appendChild(overlay);
      btnConfirm.focus();
    });
  };

  // =========================================================================
  // 5. Pure-JS SHA-256 Fallback (Works on file:// and HTTP as well as HTTPS)
  // =========================================================================
  function sha256Fallback(ascii) {
    function rightRotate(value, amount) {
      return (value >>> amount) | (value << (32 - amount));
    }
    const maxWord = Math.pow(2, 32);
    const words = [];
    const utf8 = unescape(encodeURIComponent(ascii));
    const asciiBitLength = utf8.length * 8;

    const hash = [
      0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
      0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19
    ];
    const k = [
      0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
      0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
      0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
      0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
      0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
      0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
      0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
      0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
    ];

    const padded = utf8 + '\x80';
    let padLen = padded.length;
    while (padLen % 64 !== 56) padLen++;
    const fullStr = padded + '\x00'.repeat(padLen - padded.length);

    for (let i = 0; i < fullStr.length; i++) {
      words[i >> 2] |= fullStr.charCodeAt(i) << ((3 - (i % 4)) * 8);
    }
    words[words.length] = Math.floor(asciiBitLength / maxWord);
    words[words.length] = asciiBitLength & 0xffffffff;

    for (let j = 0; j < words.length;) {
      const w = words.slice(j, j += 16);
      const oldHash = hash.slice(0);
      for (let i = 0; i < 64; i++) {
        const w15 = w[i - 15], w2 = w[i - 2];
        const a = hash[0], e = hash[4];
        const temp1 = (hash[7] +
          (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25)) +
          ((e & hash[5]) ^ ((~e) & hash[6])) +
          k[i] +
          (w[i] = (i < 16) ? (w[i] | 0) : (
            w[i - 16] +
            (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3)) +
            w[i - 7] +
            (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))
          ) | 0)) | 0;
        const temp2 = ((rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22)) +
          ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]))) | 0;
        hash.unshift((temp1 + temp2) | 0);
        hash[4] = (hash[4] + temp1) | 0;
        hash.pop();
      }
      for (let i = 0; i < 8; i++) {
        hash[i] = (hash[i] + oldHash[i]) | 0;
      }
    }

    let result = '';
    for (let i = 0; i < 8; i++) {
      result += ((hash[i] >>> 0).toString(16)).padStart(8, '0');
    }
    return result;
  }

  // =========================================================================
  // 6. PortfolioCore Namespace
  // =========================================================================
  const GOOGLE_FONT_URLS = {
    'Cairo': 'https://fonts.googleapis.com/css2?family=Cairo:wght@400;500;600;700;800;900&display=swap',
    'Tajawal': 'https://fonts.googleapis.com/css2?family=Tajawal:wght@400;500;700;800&display=swap',
    'Alexandria': 'https://fonts.googleapis.com/css2?family=Alexandria:wght@400;500;600;700;800&display=swap',
    'Readex Pro': 'https://fonts.googleapis.com/css2?family=Readex+Pro:wght@400;500;600;700&display=swap',
    'IBM Plex Sans Arabic': 'https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&display=swap',
    'Almarai': 'https://fonts.googleapis.com/css2?family=Almarai:wght@400;700;800&display=swap',
    'Rubik': 'https://fonts.googleapis.com/css2?family=Rubik:wght@400;500;600;700;800&display=swap',
    'Amiri': 'https://fonts.googleapis.com/css2?family=Amiri:wght@400;700&display=swap',
    'Noto Kufi Arabic': 'https://fonts.googleapis.com/css2?family=Noto+Kufi+Arabic:wght@400;500;600;700;800&display=swap',
    'Changa': 'https://fonts.googleapis.com/css2?family=Changa:wght@400;500;600;700;800&display=swap'
  };
  const loadedFonts = new Set();

  function loadGoogleFontOnDemand(fontFamilyValue) {
    if (!fontFamilyValue || typeof fontFamilyValue !== 'string') return;
    const primaryName = fontFamilyValue.split(',')[0].replace(/['"]/g, '').trim();
    if (!primaryName || loadedFonts.has(primaryName)) return;
    const url = GOOGLE_FONT_URLS[primaryName];
    if (!url) return;

    loadedFonts.add(primaryName);
    const existing = document.querySelector(`link[data-dynamic-font="${primaryName}"]`);
    if (existing) return;

    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = url;
    link.setAttribute('data-dynamic-font', primaryName);
    document.head.appendChild(link);
  }

  function isValidEmail(email) {
    if (!email || typeof email !== 'string') return false;
    const clean = email.trim();
    if (clean.length > 254) return false;
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(clean);
  }

  async function hashPasscodeSHA256(passcode) {
    const str = String(passcode || '');
    try {
      if (window.crypto && window.crypto.subtle && typeof TextEncoder !== 'undefined') {
        const buf = await window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
        return Array.from(new Uint8Array(buf)).map(function (b) {
          return b.toString(16).padStart(2, '0');
        }).join('');
      }
    } catch (e) {}
    return sha256Fallback(str);
  }

  const RATE_LIMIT_KEY = 'arabic_studio_login_rl_v1';
  const MAX_LOGIN_ATTEMPTS = 5;
  const LOCKOUT_SECONDS = 60;

  const LoginRateLimiter = {
    _load: function () {
      try {
        const raw = localStorage.getItem(RATE_LIMIT_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object') return parsed;
        }
      } catch (e) {}
      return { failures: 0, lockedUntil: 0 };
    },
    _save: function (state) {
      try {
        localStorage.setItem(RATE_LIMIT_KEY, JSON.stringify(state));
      } catch (e) {}
    },
    getRemainingLockoutSeconds: function () {
      const st = this._load();
      const now = Date.now();
      if (st.lockedUntil && st.lockedUntil > now) {
        return Math.ceil((st.lockedUntil - now) / 1000);
      }
      return 0;
    },
    recordFailure: function () {
      const st = this._load();
      const now = Date.now();
      if (st.lockedUntil && st.lockedUntil <= now) {
        st.failures = 0;
        st.lockedUntil = 0;
      }
      st.failures = (st.failures || 0) + 1;
      if (st.failures >= MAX_LOGIN_ATTEMPTS) {
        st.lockedUntil = now + LOCKOUT_SECONDS * 1000;
        st.failures = 0;
        this._save(st);
        return { locked: true, lockoutSeconds: LOCKOUT_SECONDS, remainingAttempts: 0 };
      }
      this._save(st);
      return {
        locked: false,
        lockoutSeconds: 0,
        remainingAttempts: Math.max(0, MAX_LOGIN_ATTEMPTS - st.failures)
      };
    },
    reset: function () {
      try {
        localStorage.removeItem(RATE_LIMIT_KEY);
      } catch (e) {}
    }
  };

  function compressImageFileToDataUrl(file, options) {
    const opts = options || {};
    const maxDim = opts.maxDim || 1400;
    const quality = typeof opts.quality === 'number' ? opts.quality : 0.82;

    return new Promise(function (resolve, reject) {
      if (!file || !file.type || !file.type.startsWith('image/')) {
        reject(new Error('Invalid image file'));
        return;
      }
      const reader = new FileReader();
      reader.onerror = function () { reject(new Error('File read failed')); };
      reader.onload = function (ev) {
        const dataUrl = ev.target.result;
        if (file.type === 'image/svg+xml' || file.type === 'image/gif') {
          resolve(dataUrl);
          return;
        }
        const img = new Image();
        img.onerror = function () { resolve(dataUrl); };
        img.onload = function () {
          try {
            let w = img.naturalWidth || img.width;
            let h = img.naturalHeight || img.height;
            if (w > maxDim || h > maxDim) {
              if (w >= h) {
                h = Math.round((h * maxDim) / w);
                w = maxDim;
              } else {
                w = Math.round((w * maxDim) / h);
                h = maxDim;
              }
            }
            const canvas = document.createElement('canvas');
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d');
            if (!ctx) { resolve(dataUrl); return; }
            ctx.drawImage(img, 0, 0, w, h);
            const outMime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
            const compressed = canvas.toDataURL(outMime, quality);
            resolve(compressed.length < dataUrl.length ? compressed : dataUrl);
          } catch (err) {
            resolve(dataUrl);
          }
        };
        img.src = dataUrl;
      };
      reader.readAsDataURL(file);
    });
  }

  let html2PdfPromise = null;
  function ensureHtml2PdfLoaded() {
    if (typeof window.html2pdf === 'function') return Promise.resolve();
    if (html2PdfPromise) return html2PdfPromise;
    html2PdfPromise = new Promise(function (resolve, reject) {
      const script = document.createElement('script');
      script.src = 'https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js';
      script.async = true;
      script.onload = function () { resolve(); };
      script.onerror = function () {
        html2PdfPromise = null;
        reject(new Error('Failed to load html2pdf'));
      };
      document.head.appendChild(script);
    });
    return html2PdfPromise;
  }


  // =========================================================================
  // 7. Global WCAG Luminance & Dynamic Auto-Contrast Color Engine
  // =========================================================================
  function parseColorToRGB(colorStr) {
    if (!colorStr || typeof colorStr !== 'string') return null;
    const s = colorStr.trim();
    // Hex #RGB or #RRGGBB
    const hexMatch = s.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
    if (hexMatch) {
      let h = hexMatch[1];
      if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
      return {
        r: parseInt(h.slice(0, 2), 16),
        g: parseInt(h.slice(2, 4), 16),
        b: parseInt(h.slice(4, 6), 16)
      };
    }
    // rgb(...) or rgba(...)
    const rgbMatch = s.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
    if (rgbMatch) {
      return {
        r: Math.min(255, parseInt(rgbMatch[1], 10)),
        g: Math.min(255, parseInt(rgbMatch[2], 10)),
        b: Math.min(255, parseInt(rgbMatch[3], 10))
      };
    }
    return null;
  }

  function normalizeHexColor(val) {
    if (!val || typeof val !== 'string') return null;
    let s = val.trim();
    if (!s.startsWith('#')) s = '#' + s;
    if (/^#[0-9a-f]{3}$/i.test(s)) {
      s = '#' + s[1] + s[1] + s[2] + s[2] + s[3] + s[3];
    }
    return /^#[0-9a-f]{6}$/i.test(s) ? s.toUpperCase() : null;
  }

  function getRelativeLuminance(colorStr) {
    const rgb = parseColorToRGB(colorStr);
    if (!rgb) return 0.5;
    const lin = [rgb.r, rgb.g, rgb.b].map(function (c) {
      const v = c / 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
  }

  function getContrastRatio(c1, c2) {
    const l1 = getRelativeLuminance(c1);
    const l2 = getRelativeLuminance(c2);
    const lighter = Math.max(l1, l2);
    const darker = Math.min(l1, l2);
    return (lighter + 0.05) / (darker + 0.05);
  }

  function getAutoContrastTokens(bgColor) {
    const ratioWhite = getContrastRatio(bgColor, '#FFFFFF');
    const ratioDark = getContrastRatio(bgColor, '#111111');
    // Prefer white on dark or richly saturated backgrounds (e.g., Red #E21F32, Teal #2D8883, Navy, Black)
    // Prefer #111111 on light backgrounds (e.g., Yellow #FFC627, White, Light Gray)
    // Use white text when WCAG contrast with white is strong (>= 3.15, e.g., #E21F32, #2D8883, #16A34A, #E06D53, Navy, Black)
    // Use dark #111111 text on light/bright backgrounds (e.g., #FFC627, #FAB627, #45B0AA, #F28B73, White, Light Gray)
    const useWhite = (ratioWhite >= 3.15) || (ratioWhite >= ratioDark);

    if (useWhite) {
      return {
        isDarkBg: true,
        text: '#FFFFFF',
        muted: 'rgba(255, 255, 255, 0.86)',
        iconBadgeBg: 'rgba(255, 255, 255, 0.18)',
        divider: 'rgba(255, 255, 255, 0.22)',
        ratio: ratioWhite
      };
    }
    return {
      isDarkBg: false,
      text: '#111111',
      muted: 'rgba(17, 17, 17, 0.76)',
      iconBadgeBg: 'rgba(0, 0, 0, 0.08)',
      divider: 'rgba(0, 0, 0, 0.12)',
      ratio: ratioDark
    };
  }

  function applyAutoContrastToElement(el, bgColor, styleMode) {
    if (!el) return null;
    const mode = styleMode === 'outlined' ? 'outlined' : 'filled';
    const cleanBg = normalizeHexColor(bgColor) || bgColor;
    if (!cleanBg) {
      el.removeAttribute('data-fill-mode');
      el.removeAttribute('data-contrast-tone');
      ['--filled-bg', '--filled-fg', '--filled-muted', '--filled-badge-bg', '--filled-divider', '--outlined-accent'].forEach(function (v) {
        el.style.removeProperty(v);
      });
      return null;
    }

    if (mode === 'outlined') {
      el.setAttribute('data-fill-mode', 'outlined');
      el.removeAttribute('data-contrast-tone');
      el.style.setProperty('--outlined-accent', cleanBg);
      ['--filled-bg', '--filled-fg', '--filled-muted', '--filled-badge-bg', '--filled-divider'].forEach(function (v) {
        el.style.removeProperty(v);
      });
      return null;
    }

    const tokens = getAutoContrastTokens(cleanBg);
    el.setAttribute('data-fill-mode', 'filled');
    el.setAttribute('data-contrast-tone', tokens.isDarkBg ? 'dark-bg' : 'light-bg');
    el.style.setProperty('--filled-bg', cleanBg);
    el.style.setProperty('--filled-fg', tokens.text);
    el.style.setProperty('--filled-muted', tokens.muted);
    el.style.setProperty('--filled-badge-bg', tokens.iconBadgeBg);
    el.style.setProperty('--filled-divider', tokens.divider);
    el.style.removeProperty('--outlined-accent');
    return tokens;
  }

  function syncRootAutoContrast(palette) {
    if (!palette) return;
    const root = document.documentElement;
    if (palette.primary) {
      const pTok = getAutoContrastTokens(palette.primary);
      root.style.setProperty('--color-primary-text', pTok.text);
      root.style.setProperty('--color-primary-badge-bg', pTok.iconBadgeBg);
    }
    if (palette.accent) {
      const aTok = getAutoContrastTokens(palette.accent);
      root.style.setProperty('--color-accent-btn-text', aTok.text);
      root.style.setProperty('--color-accent-badge-bg', aTok.iconBadgeBg);
    }
    if (palette.tertiary) {
      const tTok = getAutoContrastTokens(palette.tertiary);
      root.style.setProperty('--color-tertiary-text', tTok.text);
      root.style.setProperty('--color-tertiary-badge-bg', tTok.iconBadgeBg);
    }
  }

  function updateThemeModeToggleIcon(mode) {
    const iconEl = document.getElementById('theme-mode-icon');
    if (!iconEl || !iconEl.parentElement) return;
    const nextIcon = document.createElement('i');
    nextIcon.id = 'theme-mode-icon';
    nextIcon.setAttribute('data-lucide', mode === 'dark' ? 'sun' : 'moon');
    nextIcon.className = 'w-3.5 h-3.5';
    iconEl.parentElement.replaceChild(nextIcon, iconEl);
  }

  const ColorEngine = {
    parseColorToRGB: parseColorToRGB,
    normalizeHexColor: normalizeHexColor,
    getRelativeLuminance: getRelativeLuminance,
    getContrastRatio: getContrastRatio,
    getAutoContrastTokens: getAutoContrastTokens,
    applyAutoContrastToElement: applyAutoContrastToElement,
    syncRootAutoContrast: syncRootAutoContrast,
    updateThemeModeToggleIcon: updateThemeModeToggleIcon
  };

  window.PortfolioCore = {
    loadGoogleFontOnDemand: loadGoogleFontOnDemand,
    isValidEmail: isValidEmail,
    hashPasscodeSHA256: hashPasscodeSHA256,
    LoginRateLimiter: LoginRateLimiter,
    compressImageFileToDataUrl: compressImageFileToDataUrl,
    ensureHtml2PdfLoaded: ensureHtml2PdfLoaded,
    ColorEngine: ColorEngine
  };
})(window, document);
