(function () {
  var APP_STORE_URL = 'https://apps.apple.com/us/app/search-console/id6758431981';
  var prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function preferredScrollBehavior() {
    return prefersReducedMotion ? 'auto' : 'smooth';
  }

  function initReveal() {
    if (prefersReducedMotion || !('IntersectionObserver' in window)) {
      document.querySelectorAll('[data-reveal]').forEach(function (node) {
        node.classList.add('is-visible');
      });
      return;
    }

    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.1, rootMargin: '0px 0px -8% 0px' },
    );

    document.querySelectorAll('[data-reveal]').forEach(function (node) {
      var rect = node.getBoundingClientRect();
      var viewportHeight = window.innerHeight || document.documentElement.clientHeight;
      if (rect.top < viewportHeight && rect.bottom > 0) {
        node.classList.add('is-visible');
        return;
      }
      observer.observe(node);
    });
  }

  function initHeaderScroll() {
    var header = document.querySelector('.header');
    if (!header) return;

    function updateHeader() {
      header.classList.toggle('header--scrolled', window.scrollY > 8);
    }

    updateHeader();
    window.addEventListener('scroll', updateHeader, { passive: true });
  }

  function normalizePath(pathname) {
    var path = pathname || '/';
    if (path.endsWith('/')) {
      path = path.slice(0, -1) || '/';
    }
    var segment = path.split('/').pop();
    return segment || 'index.html';
  }

  function isHomePage() {
    var page = normalizePath(window.location.pathname);
    return page === 'index.html' || page === '';
  }

  function getScrollPaddingTop() {
    var header = document.querySelector('.header');
    if (!header) return 88;
    return Math.ceil(header.getBoundingClientRect().height) + 8;
  }

  var scrollNavLockUntil = 0;

  function scrollToSection(target) {
    if (!target) return;
    scrollNavLockUntil = Date.now() + 900;
    var top = window.scrollY + target.getBoundingClientRect().top - getScrollPaddingTop();
    window.scrollTo({
      top: Math.max(0, top),
      behavior: preferredScrollBehavior(),
    });
  }

  function setHomeHash(sectionId) {
    var suffix = sectionId === 'hero' ? '' : '#' + sectionId;
    var nextUrl = window.location.pathname + window.location.search + suffix;
    if (window.location.pathname + window.location.search + window.location.hash === nextUrl) return;
    if (history.replaceState) {
      history.replaceState(null, '', nextUrl);
    } else {
      window.location.hash = suffix || '#hero';
    }
    initNavActiveState();
  }

  function initInPageAnchorNav() {
    if (!isHomePage()) return;

    var sectionNavMap = {
      hero: 'home',
      features: 'features',
      faq: 'faq',
    };

    document.querySelectorAll('a[href^="#"]').forEach(function (link) {
      var href = link.getAttribute('href');
      if (!href || href === '#') return;
      var sectionId = href.slice(1);
      if (!sectionNavMap[sectionId]) return;

      link.addEventListener('click', function (event) {
        var target = document.getElementById(sectionId);
        if (!target) return;
        event.preventDefault();
        scrollToSection(target);
        setHomeHash(sectionId);

        var mobileNav = document.getElementById('mobile-nav');
        if (mobileNav && mobileNav.classList.contains('open')) {
          document.dispatchEvent(new CustomEvent('mobile-menu:request-close'));
        }
      });
    });

    var sections = Object.keys(sectionNavMap)
      .map(function (id) { return document.getElementById(id); })
      .filter(Boolean);

    if (!sections.length) return;

    var scrollSpyFrame = 0;

    function updateScrollSpy() {
      scrollSpyFrame = 0;
      if (Date.now() < scrollNavLockUntil) return;
      if (window.scrollY < 64) {
        setHomeHash('hero');
        return;
      }

      var paddingTop = getScrollPaddingTop();
      var activeSection = 'hero';
      var bestVisibleArea = -1;

      sections.forEach(function (section) {
        var rect = section.getBoundingClientRect();
        if (rect.bottom <= paddingTop) return;
        if (rect.top >= window.innerHeight * 0.55) return;

        var visibleTop = Math.max(rect.top, paddingTop);
        var visibleBottom = Math.min(rect.bottom, window.innerHeight);
        var visibleArea = visibleBottom - visibleTop;
        if (visibleArea > bestVisibleArea) {
          bestVisibleArea = visibleArea;
          activeSection = section.id;
        }
      });

      setHomeHash(activeSection);
    }

    window.addEventListener('scroll', function () {
      if (scrollSpyFrame) return;
      scrollSpyFrame = window.requestAnimationFrame(updateScrollSpy);
    }, { passive: true });

    window.addEventListener('resize', function () {
      if (scrollSpyFrame) window.cancelAnimationFrame(scrollSpyFrame);
      scrollSpyFrame = window.requestAnimationFrame(updateScrollSpy);
    });

    updateScrollSpy();

    var initialHash = window.location.hash.replace('#', '');
    if (initialHash && sectionNavMap[initialHash]) {
      var initialTarget = document.getElementById(initialHash);
      if (initialTarget) {
        scrollNavLockUntil = Date.now() + 900;
        window.requestAnimationFrame(function () {
          scrollToSection(initialTarget);
        });
      }
    }
  }

  function initNavActiveState() {
    // Works with and without the .html extension, so hosts that serve clean URLs mark the page too.
    var page = (window.location.pathname || '/').replace(/^\//, '').replace(/\.html$/, '').replace(/\/$/, '');
    var hash = window.location.hash;
    var onHome = isHomePage();

    document.querySelectorAll('[data-nav]').forEach(function (link) {
      var key = link.getAttribute('data-nav');
      var isActive = false;

      if (key === 'home' && onHome && (!hash || hash === '#hero')) isActive = true;
      if (key === 'blog' && (page === 'blog' || page.indexOf('blog/') === 0)) isActive = true;
      if (key === 'faq' && (page === 'faq' || (onHome && hash === '#faq'))) isActive = true;
      if (key === 'about' && page === 'about') isActive = true;
      if (key === 'releases' && page === 'releases') isActive = true;
      if (key === 'privacy' && page === 'privacy') isActive = true;
      if (key === 'terms' && page === 'terms') isActive = true;

      link.classList.toggle('is-active', isActive);
      if (isActive) {
        if (key === 'blog' || key === 'faq') {
          link.setAttribute('aria-current', 'true');
        } else {
          link.setAttribute('aria-current', 'page');
        }
      } else {
        link.removeAttribute('aria-current');
      }
    });

    updateNavGlassIndicator();
  }

  var navGlassIndicator = null;

  function ensureNavGlassIndicator() {
    var navLinks = document.querySelector('.nav-links');
    if (!navLinks) return null;

    if (!navGlassIndicator || navGlassIndicator.parentElement !== navLinks) {
      navGlassIndicator = navLinks.querySelector('.nav-glass-indicator');
    }
    if (!navGlassIndicator) {
      navGlassIndicator = document.createElement('span');
      navGlassIndicator.className = 'nav-glass-indicator';
      navGlassIndicator.setAttribute('aria-hidden', 'true');
      navLinks.insertBefore(navGlassIndicator, navLinks.firstChild);
    }
    return navGlassIndicator;
  }

  function updateNavGlassIndicator() {
    var navLinks = document.querySelector('.nav-links');
    var indicator = ensureNavGlassIndicator();
    if (!navLinks || !indicator) return;

    var activeLink = navLinks.querySelector('a.is-active:not(.nav-cta)');
    if (!activeLink) {
      indicator.classList.remove('is-visible');
      return;
    }

    var navRect = navLinks.getBoundingClientRect();
    var linkRect = activeLink.getBoundingClientRect();
    indicator.style.width = linkRect.width + 'px';
    indicator.style.height = linkRect.height + 'px';
    indicator.style.transform = 'translate('
      + (linkRect.left - navRect.left) + 'px, '
      + (linkRect.top - navRect.top) + 'px)';
    indicator.classList.add('is-visible');
  }

  function initMobileMenu() {
    var MOBILE_NAV_MAX_WIDTH = 900;
    var header = document.querySelector('.header');
    var mobileMenuBtn = document.getElementById('mobile-menu-btn');
    var mobileMenuLayer = document.getElementById('mobile-menu-layer');
    var mobileNav = document.getElementById('mobile-nav');
    var mobileNavBackdrop = document.getElementById('mobile-nav-backdrop');
    var menuIcon = document.getElementById('menu-icon');
    var mainContent = document.getElementById('main');
    if (!mobileMenuBtn || !mobileNav) return;

    if (!mobileMenuLayer) {
      mobileMenuLayer = document.createElement('div');
      mobileMenuLayer.id = 'mobile-menu-layer';
      mobileMenuLayer.className = 'mobile-menu-layer';
      mobileMenuLayer.setAttribute('aria-hidden', 'true');
      mobileMenuLayer.setAttribute('inert', '');
      document.body.appendChild(mobileMenuLayer);
    }

    // Closed means inert, however the layer got into the page.
    if (!mobileMenuLayer.classList.contains('is-open')) mobileMenuLayer.setAttribute('inert', '');

    if (mobileNavBackdrop && mobileNavBackdrop.parentElement !== mobileMenuLayer) {
      mobileMenuLayer.appendChild(mobileNavBackdrop);
    }
    if (mobileNav.parentElement !== mobileMenuLayer) {
      mobileMenuLayer.appendChild(mobileNav);
    }

    var menuScrollY = 0;
    var menuIsOpen = false;

    function syncMobileNavTop() {
      if (!header) return;
      var headerHeight = Math.ceil(header.getBoundingClientRect().height);
      document.documentElement.style.setProperty('--mobile-nav-top', headerHeight + 'px');
    }

    function updateMenuButtonAria(isOpen) {
      var openLabel = mobileMenuBtn.getAttribute('data-i18n-aria-label-expand')
        || mobileMenuBtn.getAttribute('data-aria-label-expand');
      var closeLabel = mobileMenuBtn.getAttribute('data-i18n-aria-label-collapse')
        || mobileMenuBtn.getAttribute('data-aria-label-collapse');
      if (openLabel && closeLabel) {
        mobileMenuBtn.setAttribute('aria-label', isOpen ? closeLabel : openLabel);
        return;
      }
      mobileMenuBtn.setAttribute('aria-label', isOpen ? 'Close menu' : 'Open menu');
    }

    function lockBodyScroll() {
      menuScrollY = window.scrollY || window.pageYOffset || 0;
      document.documentElement.classList.add('menu-open');
      document.body.classList.add('menu-open');
      document.body.style.position = 'fixed';
      document.body.style.top = '-' + menuScrollY + 'px';
      document.body.style.left = '0';
      document.body.style.right = '0';
    }

    function unlockBodyScroll() {
      document.documentElement.classList.remove('menu-open');
      document.body.classList.remove('menu-open');
      document.body.style.position = '';
      document.body.style.top = '';
      document.body.style.left = '';
      document.body.style.right = '';
      window.scrollTo(0, menuScrollY);
    }

    function setMenuOpen(isOpen) {
      if (menuIsOpen === isOpen) return;
      syncMobileNavTop();
      menuIsOpen = isOpen;

      if (isOpen) {
        lockBodyScroll();
      } else {
        unlockBodyScroll();
      }

      mobileMenuLayer.classList.toggle('is-open', isOpen);
      mobileMenuLayer.setAttribute('aria-hidden', isOpen ? 'false' : 'true');
      if (isOpen) mobileMenuLayer.removeAttribute('inert'); else mobileMenuLayer.setAttribute('inert', '');
      mobileNav.classList.toggle('open', isOpen);
      mobileMenuBtn.classList.toggle('is-open', isOpen);
      mobileMenuBtn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
      mobileNav.setAttribute('aria-hidden', isOpen ? 'false' : 'true');
      if (isOpen) mobileNav.removeAttribute('inert'); else mobileNav.setAttribute('inert', '');
      if (header) {
        header.classList.toggle('header--menu-open', isOpen);
      }
      if (mobileNavBackdrop) {
        mobileNavBackdrop.classList.toggle('is-visible', isOpen);
        mobileNavBackdrop.setAttribute('aria-hidden', isOpen ? 'false' : 'true');
      }
      if (menuIcon) {
        menuIcon.innerHTML = isOpen
          ? '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>'
          : '<line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/>';
      }
      updateMenuButtonAria(isOpen);

      if (mainContent && 'inert' in mainContent) {
        mainContent.inert = isOpen;
      }

      if (!isOpen) {
        mobileMenuBtn.focus();
      }
    }

    mobileMenuBtn.addEventListener('click', function (event) {
      event.stopPropagation();
      setMenuOpen(!menuIsOpen);
    });

    if (mobileNavBackdrop) {
      mobileNavBackdrop.addEventListener('click', function () {
        setMenuOpen(false);
      });
    }

    mobileNav.querySelectorAll('a').forEach(function (link) {
      link.addEventListener('click', function () {
        setMenuOpen(false);
      });
    });

    document.addEventListener('keydown', function (event) {
      if (event.key !== 'Escape' || !menuIsOpen) return;
      event.preventDefault();
      setMenuOpen(false);
    });

    document.addEventListener('mobile-menu:request-close', function () {
      setMenuOpen(false);
    });

    document.addEventListener('locale:applied', function () {
      updateMenuButtonAria(menuIsOpen);
    });

    function handleViewportChange() {
      syncMobileNavTop();
      if (window.innerWidth > MOBILE_NAV_MAX_WIDTH && menuIsOpen) {
        setMenuOpen(false);
      }
    }

    syncMobileNavTop();
    window.addEventListener('resize', handleViewportChange);
    window.addEventListener('orientationchange', handleViewportChange);
    window.addEventListener('load', syncMobileNavTop);
    window.addEventListener('scroll', syncMobileNavTop, { passive: true });
  }

  function openLightbox(src, alt) {
    var lightbox = document.getElementById('lightbox');
    var lightboxImg = document.getElementById('lightbox-img');
    if (!lightbox || !lightboxImg || !src) return;

    lightboxImg.hidden = false;
    lightboxImg.src = src;
    lightboxImg.alt = alt || '';
    if (prefersReducedMotion) {
      lightbox.classList.add('show');
      return;
    }

    lightbox.classList.remove('show');
    window.requestAnimationFrame(function () {
      lightbox.classList.add('show');
    });
  }

  function initLightbox() {
    var lightbox = document.getElementById('lightbox');
    if (!lightbox) return;

    function closeLightbox() {
      lightbox.classList.remove('show');
      var lightboxImg = document.getElementById('lightbox-img');
      if (lightboxImg) lightboxImg.hidden = true;
    }

    lightbox.addEventListener('click', closeLightbox);
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && lightbox.classList.contains('show')) {
        closeLightbox();
      }
    });
  }

  function initMobileDownloadBar() {
    var bar = document.getElementById('mobile-download-bar');
    var hero = document.querySelector('.home-hero, .hero-chapter');
    if (!bar || !hero) return;

    // While the bar is off screen it is inert: out of the tab order and out of the accessibility tree.
    // aria-hidden alone left its link focusable.
    function setShown(isShown) {
      bar.classList.toggle('mobile-download-bar--visible', isShown);
      bar.removeAttribute('aria-hidden');
      if (isShown) bar.removeAttribute('inert'); else bar.setAttribute('inert', '');
    }

    if (!('IntersectionObserver' in window)) {
      setShown(true);
      return;
    }

    var observer = new IntersectionObserver(
      function (entries) {
        var heroVisible = entries.some(function (entry) { return entry.isIntersecting; });
        var showBar = !heroVisible;
        setShown(showBar);
      },
      { threshold: 0.05 },
    );

    observer.observe(hero);
  }

  function initFaqAccordion() {
    var questions = document.querySelectorAll('.faq-question');
    if (!questions.length) return;

    questions.forEach(function (btn, index) {
      var item = btn.closest('.faq-item');
      var answer = item ? item.querySelector('.faq-answer') : null;
      var answerId = 'faq-answer-' + index;

      if (answer) {
        answer.id = answerId;
        btn.setAttribute('aria-controls', answerId);
      }

      btn.setAttribute('aria-expanded', 'false');
      btn.addEventListener('click', function () {
        var item = btn.closest('.faq-item');
        if (!item) return;
        var wasOpen = item.classList.contains('open');

        document.querySelectorAll('.faq-item').forEach(function (faq) {
          faq.classList.remove('open');
          var question = faq.querySelector('.faq-question');
          if (question) question.setAttribute('aria-expanded', 'false');
        });

        if (!wasOpen) {
          item.classList.add('open');
          btn.setAttribute('aria-expanded', 'true');
        }
      });
    });
  }

  function initReleaseBanner() {
    var banner = document.getElementById('release-notice-banner');
    if (!banner) return;
    var expires = banner.getAttribute('data-expires');
    if (!expires) return;
    if (new Date() > new Date(expires)) {
      banner.hidden = true;
    }
  }

  function initScrollProgress() {
    var bar = document.getElementById('scroll-progress');
    if (!bar || prefersReducedMotion) return;

    function updateProgress() {
      var scrollTop = window.scrollY;
      var docHeight = document.documentElement.scrollHeight - window.innerHeight;
      var progress = docHeight > 0 ? scrollTop / docHeight : 0;
      bar.style.transform = 'scaleX(' + Math.min(1, Math.max(0, progress)) + ')';
    }

    updateProgress();
    window.addEventListener('scroll', updateProgress, { passive: true });
  }

  function initReleaseTimeline() {
    document.querySelectorAll('.release-item--collapsible details.release-card').forEach(function (details) {
      var summary = details.querySelector('summary.release-header');
      if (!summary) return;

      var versionLabel = summary.querySelector('.release-version');
      var versionName = versionLabel ? versionLabel.textContent.trim() : 'Release notes';
      summary.setAttribute('aria-label', versionName);
    });
  }

  // The service worker is retired. Remove any that an earlier visit left behind, with its caches.
  function initServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    navigator.serviceWorker.getRegistrations().then(function (registrations) {
      registrations.forEach(function (registration) { registration.unregister(); });
    }).catch(function () {});
    if (window.caches && window.caches.keys) {
      window.caches.keys().then(function (names) {
        names.forEach(function (name) { window.caches.delete(name); });
      }).catch(function () {});
    }
  }

  function runWhenIdle(fn, timeout) {
    if ('requestIdleCallback' in window) {
      requestIdleCallback(fn, { timeout: timeout || 2000 });
      return;
    }
    setTimeout(fn, 1);
  }

  initHeaderScroll();
  initReveal();
  initNavActiveState();
  initInPageAnchorNav();
  initMobileMenu();
  initMobileDownloadBar();
  initFaqAccordion();
  initReleaseBanner();

  runWhenIdle(function () {
    initLightbox();
    initReleaseTimeline();
    initScrollProgress();
    initServiceWorker();
  }, 2500);

  window.addEventListener('hashchange', initNavActiveState);
  window.addEventListener('resize', updateNavGlassIndicator);
  window.addEventListener('load', updateNavGlassIndicator);
})();

/* Blink, live: wherever a [data-blink] figure appears he watches the pointer, blinks on his own,
   and hops with a happy face when clicked. */
(function () {
  var figures = Array.prototype.slice.call(document.querySelectorAll('[data-blink]'));
  if (!figures.length) return;
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var touchOnly = window.matchMedia && window.matchMedia('(hover: none)').matches;

  figures.forEach(function (svg) {
    var gazes = Array.prototype.slice.call(svg.querySelectorAll('[data-blink-gaze]'));
    var lids = Array.prototype.slice.call(svg.querySelectorAll('[data-blink-lid]'));
    var opens = Array.prototype.slice.call(svg.querySelectorAll('[data-blink-open]'));
    var smiles = Array.prototype.slice.call(svg.querySelectorAll('[data-blink-smile]'));
    var button = svg.closest('[data-blink-button]');
    var bubble = button && button.parentNode ? button.parentNode.querySelector('[data-blink-bubble]') : null;

    // Gaze is in the eye's own units: x from -1 (left) to 1 (right), y from -1 (up) to 1 (down).
    var target = { x: 0.45, y: 0.35 };
    var current = { x: 0.45, y: 0.35 };
    var frame = null;

    function applyGaze() {
      gazes.forEach(function (gaze) {
        var scale = parseFloat(gaze.getAttribute('data-scale')) || 1;
        gaze.setAttribute('transform', 'translate(' + (current.x * 78 * scale).toFixed(1) + ' ' + (current.y * 130 * scale).toFixed(1) + ')');
      });
    }

    function step() {
      current.x += (target.x - current.x) * 0.16;
      current.y += (target.y - current.y) * 0.16;
      applyGaze();
      frame = (Math.abs(target.x - current.x) > 0.004 || Math.abs(target.y - current.y) > 0.004) ? window.requestAnimationFrame(step) : null;
    }

    function lookAt(clientX, clientY) {
      var rect = svg.getBoundingClientRect();
      // Only track while he is on screen; the eyes sit right of centre and low in the body.
      if (rect.bottom < 0 || rect.top > window.innerHeight) return;
      var dx = (clientX - (rect.left + rect.width * 0.66)) / 320;
      var dy = (clientY - (rect.top + rect.height * 0.63)) / 320;
      var length = Math.sqrt(dx * dx + dy * dy);
      if (length > 1) { dx /= length; dy /= length; }
      target.x = dx;
      target.y = dy;
      if (!frame) frame = window.requestAnimationFrame(step);
    }

    function setLids(scale) {
      lids.forEach(function (lid) { lid.setAttribute('transform', 'scale(1 ' + scale + ')'); });
    }

    function blinkOnce() {
      var start = null;
      function tick(now) {
        if (start === null) start = now;
        var k = Math.min((now - start) / 150, 1);
        setLids(k < 0.5 ? 1 - 1.88 * k : 0.06 + 1.88 * (k - 0.5));
        if (k < 1) window.requestAnimationFrame(tick); else setLids(1);
      }
      window.requestAnimationFrame(tick);
    }

    function scheduleBlink() {
      window.setTimeout(function () {
        var rect = svg.getBoundingClientRect();
        if (!document.hidden && rect.bottom > 0 && rect.top < window.innerHeight) blinkOnce();
        scheduleBlink();
      }, 2600 + Math.random() * 3200);
    }

    function setHappy(isHappy) {
      opens.forEach(function (node) { node.style.display = isHappy ? 'none' : ''; });
      smiles.forEach(function (node) { node.style.display = isHappy ? '' : 'none'; });
    }

    applyGaze();
    if (reduceMotion) return;

    window.addEventListener('pointermove', function (event) { lookAt(event.clientX, event.clientY); }, { passive: true });
    if (touchOnly) {
      // With no pointer he reads down the page as it scrolls.
      window.addEventListener('scroll', function () {
        target.x = -0.5;
        target.y = Math.min(0.8, 0.3 + window.scrollY / 600);
        if (!frame) frame = window.requestAnimationFrame(step);
      }, { passive: true });
    }
    scheduleBlink();

    if (button) {
      button.addEventListener('click', function () {
        if (svg.classList.contains('is-hopping')) return;
        svg.classList.add('is-hopping');
        setHappy(true);
        if (bubble) bubble.style.visibility = 'hidden';
        window.setTimeout(function () {
          svg.classList.remove('is-hopping');
          setHappy(false);
          if (bubble) bubble.style.visibility = '';
        }, 900);
      });
    }
  });
})();

/* Measurement: one event per App Store click, with where on the page it happened.
   An outbound click is not an install; pair it with App Store Connect to see downloads. */
(function () {
  function locationOf(link) {
    if (link.dataset.cta) return link.dataset.cta;
    if (link.closest('.mobile-download-bar, [data-mobile-download-bar]')) return 'mobile_bar';
    if (link.closest('header.header')) return 'header';
    if (link.closest('.mobile-nav')) return 'mobile_menu';
    if (link.closest('footer.footer, .footer')) return 'footer';
    var section = link.closest('section[id]');
    if (section) return section.id;
    if (link.closest('.blog-app-promo')) return 'sidebar';
    if (link.closest('.guide-cta')) return 'guide_cta';
    if (link.closest('.release-card')) return 'release_card';
    return 'page';
  }

  document.addEventListener('click', function (event) {
    var link = event.target.closest ? event.target.closest('a[href*="apps.apple.com"]') : null;
    if (!link || typeof window.gtag !== 'function') return;
    window.gtag('event', 'app_store_click', {
      page_path: window.location.pathname,
      cta_location: locationOf(link),
      transport_type: 'beacon'
    });
  }, true);
})();

/* Privacy: a button in the bottom corner, or in the footer on a phone so it covers no text. It opens a card where analytics can be
   switched on or off. The choice is remembered in this browser and applied straight away. */
(function () {
  var state = window.SitePrivacy;
  if (!state) return;

  function el(tag, className, key, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (key) node.setAttribute('data-i18n', key);
    if (text) node.textContent = text;
    return node;
  }

  var allowed = state.allowed;
  var wrap = el('div', 'privacy-control');
  var button = el('button', 'privacy-control__button');
  button.type = 'button';
  button.setAttribute('aria-expanded', 'false');
  button.setAttribute('aria-controls', 'privacy-card');
  button.appendChild(el('span', 'privacy-control__dot'));
  button.appendChild(el('span', '', 'consent.button', 'Privacy'));

  var card = el('div', 'privacy-card');
  card.id = 'privacy-card';
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-labelledby', 'privacy-card-title');
  card.hidden = true;

  var title = el('h2', 'privacy-card__title', 'consent.title', 'Privacy settings');
  title.id = 'privacy-card-title';
  var close = el('button', 'privacy-card__close');
  close.type = 'button';
  close.setAttribute('data-i18n-aria-label', 'consent.close');
  close.setAttribute('aria-label', 'Close');
  close.textContent = '×';
  var head = el('div', 'privacy-card__head');
  head.appendChild(title);
  head.appendChild(close);

  var row = el('div', 'privacy-card__row');
  row.appendChild(el('span', 'privacy-card__label', 'consent.analytics', 'Analytics'));
  var status = el('span', 'privacy-card__status');
  var statusOn = el('span', '', 'consent.on', 'On');
  var statusOff = el('span', '', 'consent.off', 'Off');
  status.appendChild(statusOn);
  status.appendChild(statusOff);
  row.appendChild(status);

  var actions = el('div', 'privacy-card__actions');
  var allow = el('button', 'privacy-card__allow', 'consent.allow', 'Allow analytics');
  allow.type = 'button';
  var decline = el('button', 'privacy-card__decline', 'consent.decline', 'Turn off');
  decline.type = 'button';
  actions.appendChild(allow);
  actions.appendChild(decline);

  var policy = el('a', 'privacy-card__link', 'consent.policy', 'Privacy policy');
  var inSubfolder = /\/(guides|blog)\//.test(window.location.pathname);
  policy.href = (inSubfolder ? '../' : '') + 'privacy.html';

  card.appendChild(head);
  card.appendChild(el('p', 'privacy-card__body', 'consent.body', 'This site can use Google Analytics and Vercel Analytics to count visits and App Store clicks. It is your choice, and you can change it here at any time.'));
  card.appendChild(row);
  card.appendChild(actions);
  card.appendChild(el('p', 'privacy-card__note', 'consent.necessary', 'Your language choice is saved in this browser only. It is not sent anywhere.'));
  card.appendChild(policy);
  wrap.appendChild(card);
  wrap.appendChild(button);

  // A phone gets the button in the footer, once no choice is waiting to be made.
  var phone = window.matchMedia('(max-width: 860px)');
  function place(isWaiting) {
    var footer = document.querySelector('.footer-bottom-right');
    var inFooter = phone.matches && footer && !isWaiting;
    wrap.classList.toggle('privacy-control--footer', Boolean(inFooter));
    var parent = inFooter ? footer : document.body;
    if (wrap.parentNode !== parent) parent.appendChild(wrap);
  }
  place(state.needsChoice);
  phone.addEventListener('change', function () { place(state.needsChoice); });

  function render() {
    wrap.classList.toggle('is-on', allowed);
    statusOn.hidden = !allowed;
    statusOff.hidden = allowed;
    allow.setAttribute('aria-pressed', allowed ? 'true' : 'false');
    decline.setAttribute('aria-pressed', allowed ? 'false' : 'true');
  }

  function open(isOpen) {
    card.hidden = !isOpen;
    button.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    if (isOpen) allow.focus({ preventScroll: true });
  }

  function clearAnalyticsCookies() {
    var host = window.location.hostname;
    var domains = [host, '.' + host, '.' + host.replace(/^www\./, '')];
    document.cookie.split(';').forEach(function (pair) {
      var name = pair.split('=')[0].trim();
      if (name.indexOf('_ga') !== 0 && name !== '_gid' && name !== '_gat') return;
      domains.forEach(function (domain) {
        document.cookie = name + '=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/; domain=' + domain;
      });
      document.cookie = name + '=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
    });
  }

  function choose(value) {
    allowed = value;
    try { window.localStorage.setItem(state.key, value ? 'granted' : 'denied'); } catch (e) {}
    window['ga-disable-' + state.id] = !value;
    if (typeof window.gtag === 'function') {
      window.gtag('consent', 'update', { analytics_storage: value ? 'granted' : 'denied' });
    }
    if (value && typeof window.loadGoogleTag === 'function') window.loadGoogleTag();
    if (!value) clearAnalyticsCookies();
    state.needsChoice = false;
    render();
    open(false);
    place(false);
    button.focus({ preventScroll: true });
  }

  button.addEventListener('click', function () { open(card.hidden); });
  close.addEventListener('click', function () { open(false); button.focus({ preventScroll: true }); });
  allow.addEventListener('click', function () { choose(true); });
  decline.addEventListener('click', function () { choose(false); });
  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && !card.hidden) { open(false); button.focus({ preventScroll: true }); }
  });

  render();
  // Where a choice is required and none has been made, the card starts open. It never blocks the page.
  if (state.needsChoice) {
    card.hidden = false;
    button.setAttribute('aria-expanded', 'true');
  }
})();
