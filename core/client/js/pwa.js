/* [🏴‍☠️ Cpt.Jack/PWA] Lightweight offline shell, install prompt, offline banner & '/' quick-search shortcut */
(function() {
  'use strict';

  var deferredPrompt = null;
  var installBtn = null;
  var offlineBanner = null;
  var iosModal = null;

  function isStandalone() {
    return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches)
      || window.navigator.standalone === true;
  }

  function isIOS() {
    return /iphone|ipad|ipod/i.test(window.navigator.userAgent || '');
  }

  function isEditableTarget(el) {
    if (!el) return false;
    var tag = (el.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select') return true;
    if (el.isContentEditable) return true;
    return typeof el.closest === 'function' && !!el.closest('[contenteditable="true"]');
  }

  // Register lightweight offline shell service worker
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function() {
      navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(function() {
        // Silently ignore in restricted preview iframes or non-HTTPS origins
      });
    });
  }

  // In-app Install Prompt UI
  function removeInstallBtn() {
    if (installBtn && installBtn.parentNode) {
      installBtn.parentNode.removeChild(installBtn);
    }
    installBtn = null;
  }

  function closeIOSGuide() {
    if (iosModal && iosModal.parentNode) {
      iosModal.parentNode.removeChild(iosModal);
    }
    iosModal = null;
  }

  function openIOSGuide() {
    if (iosModal) return;
    iosModal = document.createElement('div');
    iosModal.className = 'pwa-ios-backdrop';
    iosModal.setAttribute('role', 'dialog');
    iosModal.setAttribute('aria-modal', 'true');
    iosModal.setAttribute('aria-label', 'Install app instructions');
    iosModal.innerHTML =
      '<div class="pwa-ios-card">' +
      '<h3>Install on iPhone or iPad</h3>' +
      '<p>1. Tap the <strong>Share</strong> button in Safari.<br>2. Scroll down and tap <strong>Add to Home Screen</strong>.</p>' +
      '<button type="button" class="pwa-ios-close">Close</button>' +
      '</div>';
    iosModal.addEventListener('click', function(ev) {
      if (ev.target === iosModal) closeIOSGuide();
    });
    var closeBtn = iosModal.querySelector('.pwa-ios-close');
    if (closeBtn) closeBtn.addEventListener('click', closeIOSGuide);
    document.body.appendChild(iosModal);
  }

  function mountInstallBtn(label, onClick) {
    if (isStandalone() || !document.body) return;
    if (installBtn) {
      installBtn.querySelector('.pwa-install-label').textContent = label;
      installBtn.onclick = onClick;
      return;
    }
    installBtn = document.createElement('button');
    installBtn.type = 'button';
    installBtn.id = 'pwaInstallBtn';
    installBtn.className = 'pwa-install-btn';
    installBtn.setAttribute('aria-label', label);
    installBtn.innerHTML =
      '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">' +
      '<path d="M12 3v12m0 0l-4-4m4 4l4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/></svg>' +
      '<span class="pwa-install-label"></span>';
    installBtn.querySelector('.pwa-install-label').textContent = label;
    installBtn.onclick = onClick;
    document.body.appendChild(installBtn);
  }

  window.addEventListener('beforeinstallprompt', function(ev) {
    ev.preventDefault();
    deferredPrompt = ev;
    mountInstallBtn('Install App', function() {
      if (!deferredPrompt) return;
      deferredPrompt.prompt();
      deferredPrompt.userChoice.then(function(choice) {
        if (choice && choice.outcome === 'accepted') {
          deferredPrompt = null;
          removeInstallBtn();
        }
      }).catch(function() {});
    });
  });

  window.addEventListener('appinstalled', function() {
    deferredPrompt = null;
    removeInstallBtn();
  });

  // Connectivity indicator banner
  function syncOnlineStatus() {
    if (!document.body) return;
    var online = typeof navigator.onLine === 'boolean' ? navigator.onLine : true;
    if (!online) {
      if (!offlineBanner) {
        offlineBanner = document.createElement('div');
        offlineBanner.id = 'pwaOfflineBanner';
        offlineBanner.className = 'pwa-offline-banner';
        offlineBanner.setAttribute('role', 'status');
        offlineBanner.setAttribute('aria-live', 'polite');
        offlineBanner.innerHTML =
          '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">' +
          '<path d="M1 1l22 22M16.72 11.06A10.94 10.94 0 0 1 19 12.55M5 12.55a10.94 10.94 0 0 1 5.17-2.39M10.71 5.05A16 16 0 0 1 22.58 9M1.42 9a15.91 15.91 0 0 1 4.7-2.88M8.53 16.11a6 6 0 0 1 6.95 0M12 20h.01"/></svg>' +
          '<span>Offline — showing cached shell</span>';
        document.body.appendChild(offlineBanner);
      }
    } else if (offlineBanner && offlineBanner.parentNode) {
      offlineBanner.parentNode.removeChild(offlineBanner);
      offlineBanner = null;
    }
  }

  window.addEventListener('online', syncOnlineStatus);
  window.addEventListener('offline', syncOnlineStatus);

  function onReady() {
    syncOnlineStatus();
    if (!isStandalone() && isIOS() && !deferredPrompt) {
      mountInstallBtn('Install on iOS', openIOSGuide);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', onReady);
  } else {
    onReady();
  }

  // '/' quick-search shortcut (opens Spotlight or focuses active search input)
  document.addEventListener('keydown', function(ev) {
    if (ev.key !== '/' || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    if (isEditableTarget(ev.target)) return;
    var advInput = document.getElementById('advSearchInput');
    if (advInput && advInput.offsetParent !== null) {
      ev.preventDefault();
      advInput.focus();
      if (typeof advInput.select === 'function') advInput.select();
      return;
    }
    if (typeof window.openSpotlightSearch === 'function') {
      ev.preventDefault();
      window.openSpotlightSearch();
      return;
    }
    var hdrInput = document.getElementById('searchInput');
    if (hdrInput && String(hdrInput.type || '').toLowerCase() !== 'hidden') {
      ev.preventDefault();
      hdrInput.focus();
    }
  });
})();
