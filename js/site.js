
(function () {
    var SESSION_KEY = 'loyalty_free_popup_seen';
    var CTA_CLICKED_KEY = 'loyalty_free_popup_cta_clicked';

    var EXCLUDED_PATHS = ['diwali', 'lets-talk', 'flits-loyalty-updates'];

    var CTA_LINK_SELECTOR = 'a[href*="apps.shopify.com/flits"]';
    var SCROLL_TRIGGER = 0.2;
    var SCROLL_UP_DISTANCE = 120;
    var SCROLL_UP_MIN_DEPTH = 300;

    var path = window.location.pathname.toLowerCase();
    if (
      EXCLUDED_PATHS.some(function (p) {
        return path.indexOf(p) !== -1;
      })
    )
      return;

    function init() {
      var modal = document.getElementById('flpModal');
      var dialog = document.getElementById('flpDialog');
      var backdrop = document.getElementById('flpBackdrop');
      var closeBtn = document.getElementById('bfdCloseBtn');
      var handle = document.getElementById('flpHandle');
      if (!modal || !dialog || !backdrop) return;

      var lastFocused = null;

      function store(type) {
        try {
          return window[type];
        } catch (e) {
          return null;
        }
      }

      function markSeen() {
        var s = store('sessionStorage');
        if (s)
          try {
            s.setItem(SESSION_KEY, 'true');
          } catch (e) {}
      }

      function markCtaClicked() {
        var l = store('localStorage');
        if (l)
          try {
            l.setItem(CTA_CLICKED_KEY, 'true');
          } catch (e) {}
        markSeen();
      }

      function shouldSkip() {
        if (window.__flitsExitPopupOpen) return true;
        var s = store('sessionStorage');
        var l = store('localStorage');
        try {
          if (l && l.getItem(CTA_CLICKED_KEY) === 'true') return true;
          return !!s && s.getItem(SESSION_KEY) === 'true';
        } catch (e) {
          return false;
        }
      }

      var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
      var closeTimer = null;
      var CLOSE_DURATION = 440;

      function finishClose() {
        clearTimeout(closeTimer);
        closeTimer = null;
        modal.classList.remove('flp-closing');
        backdrop.classList.remove('flp-closing');
        modal.setAttribute('aria-hidden', 'true');
        dialog.style.transform = '';
        dialog.style.removeProperty('--flp-drag');
        document.body.style.overflow = '';
        window.__flitsExitPopupOpen = false;
      }

      function open() {
        if (modal.classList.contains('show')) return;
        if (closeTimer) finishClose();

        lastFocused = document.activeElement;
        modal.scrollTop = 0;
        modal.classList.add('show');
        modal.setAttribute('aria-hidden', 'false');
        backdrop.classList.add('show');
        document.body.style.overflow = 'hidden';
        window.__flitsExitPopupOpen = true;
        markSeen();
        removeTriggers();

        setTimeout(function () {
          dialog.focus({ preventScroll: true });
        }, 50);
        document.addEventListener('keydown', onKeydown);
      }

      function close() {
        if (!modal.classList.contains('show')) return;

        modal.classList.remove('show');
        backdrop.classList.remove('show');
        modal.classList.add('flp-closing');
        backdrop.classList.add('flp-closing');
        markSeen();
        document.removeEventListener('keydown', onKeydown);
        if (lastFocused && lastFocused.focus) lastFocused.focus({ preventScroll: true });

        closeTimer = setTimeout(finishClose, reduceMotion.matches ? 0 : CLOSE_DURATION);
      }

      function onKeydown(e) {
        if (e.key === 'Escape') {
          close();
          return;
        }
        if (e.key !== 'Tab') return;

        var items = dialog.querySelectorAll('button, a[href]');
        var first = items[0];
        var last = items[items.length - 1];
        if (e.shiftKey && (document.activeElement === first || document.activeElement === dialog)) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }

      closeBtn.addEventListener('click', close);
      backdrop.addEventListener('click', close);

      modal.addEventListener('click', function (e) {
        if (e.target === modal) close();
      });

      document.getElementById('bfdSubmitBtn').addEventListener('click', function () {
        markCtaClicked();
        close();
      });

      document.addEventListener(
        'click',
        function (e) {
          if (e.target.closest && e.target.closest(CTA_LINK_SELECTOR)) markCtaClicked();
        },
        true,
      );

      var dragStartY = null;
      var dragDelta = 0;
      var sheetQuery = window.matchMedia('(max-width: 767px)');

      dialog.addEventListener(
        'touchstart',
        function (e) {
          if (!sheetQuery.matches) return;
          var onHandle = e.target === handle || e.touches[0].clientY - dialog.getBoundingClientRect().top < 40;
          if (modal.scrollTop > 0 && !onHandle) return;
          dragStartY = e.touches[0].clientY;
          dragDelta = 0;
        },
        { passive: true },
      );

      dialog.addEventListener(
        'touchmove',
        function (e) {
          if (dragStartY === null) return;
          dragDelta = Math.max(0, e.touches[0].clientY - dragStartY);
          if (dragDelta > 0) {
            dialog.style.transition = 'none';
            dialog.style.transform = 'translateY(' + dragDelta + 'px)';
          }
        },
        { passive: true },
      );

      dialog.addEventListener('touchend', function () {
        if (dragStartY === null) return;
        if (dragDelta > 100) {
          dialog.style.setProperty('--flp-drag', dragDelta + 'px');
          dialog.style.transition = '';
          close();
        } else if (dragDelta > 0) {
          dialog.style.transition = 'transform 0.35s cubic-bezier(0.34, 1.56, 0.64, 1)';
          dialog.style.transform = '';
        }
        dragStartY = null;
      });

      var hasMouse = window.matchMedia('(any-hover: hover) and (any-pointer: fine)').matches;
      var touchFirst = !window.matchMedia('(hover: hover) and (pointer: fine)').matches && ('ontouchstart' in window || navigator.maxTouchPoints > 0);

      function tryOpen() {
        if (shouldSkip()) return;
        open();
      }

      function onMouseOut(e) {
        if (!e.relatedTarget && e.clientY <= 20) tryOpen();
      }

      var maxY = 0;
      var ticking = false;

      function checkScroll() {
        ticking = false;
        var y = window.scrollY || window.pageYOffset;
        var scrollable = document.documentElement.scrollHeight - window.innerHeight;

        if (scrollable > 0 && y / scrollable >= SCROLL_TRIGGER) {
          tryOpen();
          return;
        }
        if (y > maxY) maxY = y;
        if (maxY >= SCROLL_UP_MIN_DEPTH && maxY - y >= SCROLL_UP_DISTANCE) tryOpen();
      }

      function onScroll() {
        if (!ticking) {
          ticking = true;
          window.requestAnimationFrame(checkScroll);
        }
      }

      function removeTriggers() {
        document.removeEventListener('mouseout', onMouseOut);
        window.removeEventListener('scroll', onScroll);
      }

      if (!shouldSkip()) {
        if (hasMouse || !touchFirst) document.addEventListener('mouseout', onMouseOut);
        if (touchFirst) window.addEventListener('scroll', onScroll, { passive: true });
      }

      window.openLoyaltyFreePopup = open;
      window.resetLoyaltyFreePopup = function () {
        try {
          sessionStorage.removeItem(SESSION_KEY);
          localStorage.removeItem(CTA_CLICKED_KEY);
        } catch (e) {}
      };
    }

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', init);
    } else {
      init();
    }
  })();

(function () {
  'use strict';
  var pill = document.querySelector('[data-talk]');
  if (!pill) return;

  var href = window.location.href;
  var skip = ['diwali', 'bfcm', 'flits-loyalty-updates'];
  var allowed = skip.every(function (s) { return href.indexOf(s) === -1; });
  if (!allowed) { pill.style.display = 'none'; return; }

  var at = parseFloat(pill.getAttribute('data-talk-at'));
  if (isNaN(at)) at = 0.1;

  function update() {
    var de = document.documentElement;
    var room = de.scrollHeight - window.innerHeight;      
    var y = window.pageYOffset || de.scrollTop;
    pill.classList.toggle('is-in', room > 0 && y / room >= at);
  }
  var queued = false;
  window.addEventListener('scroll', function () {
    if (queued) return;
    queued = true;
    requestAnimationFrame(function () { queued = false; update(); });
  }, { passive: true });
  window.addEventListener('resize', update);
  window.addEventListener('load', update);
  update();


  var faces = [].slice.call(pill.querySelectorAll('.talk__face'));
  faces.forEach(function (face) {
    var name = face.getAttribute('data-name');
    if (!name) return;
    var tip = document.createElement('span');
    tip.className = 'talk__tip';
    tip.setAttribute('role', 'tooltip');
    tip.innerHTML = '<b></b><span></span>';
    tip.querySelector('b').textContent = name;
    tip.querySelector('span').textContent = face.getAttribute('data-role') || '';
    face.appendChild(tip);

    face.addEventListener('pointerenter', function (e) {
      if (e.pointerType !== 'touch') face.classList.add('is-tip');
    });
    face.addEventListener('pointerleave', function () { face.classList.remove('is-tip'); });

    face.addEventListener('click', function (e) {
      if (!matchMedia('(hover: none)').matches) return;
      if (!face.classList.contains('is-tip')) {
        e.preventDefault();
        faces.forEach(function (f) { f.classList.remove('is-tip'); });
        face.classList.add('is-tip');
      }
    });
  });
})();
