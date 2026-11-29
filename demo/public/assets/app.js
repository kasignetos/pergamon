(() => {
  'use strict';

  const NAV = window.__NAV__ || { routes: [] };
  const ROUTES = new Map(NAV.routes.map((route) => [route.path, route]));
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const panorama = document.querySelector('#panorama');
  const navSlot = document.querySelector('#nav-slot');
  const progress = document.querySelector('#progress');
  const live = document.querySelector('#live');
  const themeToggle = document.querySelector('#theme-toggle');

  let currentPath = normalizePath(window.__ROUTE__?.path || location.pathname);
  let currentIdx = Number.isFinite(history.state?.idx) ? history.state.idx : 0;
  let navToken = 0;
  let suppressClick = false;

  history.scrollRestoration = 'manual';

  function normalizePath(input) {
    try {
      const url = new URL(input, location.href);
      let path = url.pathname.replace(/\/+/g, '/');
      if (path.length > 1) path = path.replace(/\/+$/, '');
      return path === '/' ? '/index' : path;
    } catch (_) {
      return '/index';
    }
  }

  function currentRoute() {
    return ROUTES.get(currentPath);
  }

  function page() {
    return document.querySelector('#page');
  }

  function directionFor(path) {
    const from = ROUTES.get(currentPath);
    const to = ROUTES.get(path);
    if (!from || !to) return 1;
    if (to.parent === from.path) return 1;
    if (from.parent === to.path) return -1;
    if (from.parent === to.parent) {
      const fromIndex = from.siblings.indexOf(from.path);
      const toIndex = from.siblings.indexOf(to.path);
      return toIndex >= fromIndex ? 1 : -1;
    }
    return to.depth >= from.depth ? 1 : -1;
  }

  async function fetchDocument(path) {
    const response = await fetch(path, {
      headers: { 'X-Partial': '1' },
      cache: 'no-store',
    });
    if (!response.ok) throw new Error(`HTTP ${response.status} for ${path}`);
    return new DOMParser().parseFromString(await response.text(), 'text/html');
  }

  function announce(message) {
    if (!live) return;
    live.textContent = '';
    requestAnimationFrame(() => {
      live.textContent = message;
    });
  }

  function updateProgress() {
    if (!progress) return;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const ratio = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
    progress.style.transform = `scaleX(${ratio})`;
  }

  async function navigate(path, options = {}) {
    const targetPath = normalizePath(path);
    const targetRoute = ROUTES.get(targetPath);

    if (!targetRoute) {
      location.assign(targetPath);
      return;
    }
    if (targetPath === currentPath) return;

    const direction = options.direction ?? directionFor(targetPath);
    const historyMode = options.historyMode ?? 'push';
    const fromPath = currentPath;
    const token = ++navToken;

    document.body.classList.add('is-loading');

    try {
      const doc = await fetchDocument(targetPath);
      if (token !== navToken) return;

      const nextPage = doc.querySelector('#page');
      const nextNav = doc.querySelector('#nav-slot');
      if (!nextPage || !nextNav) throw new Error('Partial page is missing #page or #nav-slot');

      const oldPage = page();
      if (!oldPage) throw new Error('Current page element is missing');

      oldPage.style.transform = '';
      oldPage.style.transition = '';
      oldPage.classList.remove('is-dragging');

      if (!reduceMotion.matches) {
        await oldPage.animate(
          [
            { opacity: 1, transform: 'translateX(0)' },
            { opacity: 0, transform: `translateX(${-34 * direction}px)` },
          ],
          { duration: 170, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' },
        ).finished.catch(() => {});
        if (token !== navToken) return;
      }

      oldPage.replaceWith(nextPage);
      navSlot.innerHTML = nextNav.innerHTML;
      document.title = doc.title;
      currentPath = targetPath;
      document.body.dataset.path = targetPath;
      window.__ROUTE__ = targetRoute;

      if (historyMode === 'push') {
        currentIdx += 1;
        history.pushState({ idx: currentIdx, path: targetPath, prev: fromPath }, '', targetPath);
      } else if (historyMode === 'replace') {
        history.replaceState(
          { idx: currentIdx, path: targetPath, prev: history.state?.prev ?? null },
          '',
          targetPath,
        );
      }

      window.scrollTo(0, 0);
      if (!reduceMotion.matches) {
        nextPage.animate(
          [
            { opacity: 0, transform: `translateX(${34 * direction}px)` },
            { opacity: 1, transform: 'translateX(0)' },
          ],
          { duration: 240, easing: 'cubic-bezier(.2,.8,.2,1)' },
        );
      }

      nextPage.focus({ preventScroll: true });
      announce(`${targetRoute.title}，${targetPath}`);
      updateProgress();
    } catch (error) {
      console.error(error);
      location.assign(targetPath);
    } finally {
      document.body.classList.remove('is-loading');
      if (token === navToken) updateProgress();
    }
  }

  function goSibling(step) {
    const route = currentRoute();
    if (!route || !Array.isArray(route.siblings)) return;
    const index = route.siblings.indexOf(currentPath);
    const target = route.siblings[index + step];
    if (target) navigate(target, { direction: step });
  }

  document.addEventListener('click', (event) => {
    const link = event.target.closest('a[data-nav]');
    if (!link) return;
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      (link.target && link.target !== '_self')
    ) {
      return;
    }

    const url = new URL(link.href, location.href);
    if (url.origin !== location.origin) return;

    if (suppressClick) {
      event.preventDefault();
      suppressClick = false;
      return;
    }

    event.preventDefault();

    if (link.hasAttribute('data-back')) {
      const parent = normalizePath(url.pathname);
      if (history.state?.prev === parent) {
        history.back();
        return;
      }
    }

    navigate(url.pathname);
  });

  window.addEventListener('popstate', (event) => {
    const path = normalizePath(location.pathname);
    if (!ROUTES.has(path)) {
      location.reload();
      return;
    }
    const nextIdx = Number.isFinite(event.state?.idx) ? event.state.idx : 0;
    const direction = nextIdx >= currentIdx ? 1 : -1;
    currentIdx = nextIdx;
    navigate(path, { historyMode: 'none', direction });
  });

  /* Horizontal drag: threshold-based, not 1:1 Panorama. */
  let drag = null;

  function clearDragVisual() {
    const element = page();
    if (!element) return;
    element.style.transform = '';
    element.style.transition = '';
    element.classList.remove('is-dragging');
  }

  panorama.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    if (event.target.closest('button, input, textarea, select')) return;
    drag = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      moved: false,
    };
    try {
      panorama.setPointerCapture(event.pointerId);
    } catch (_) {
      /* ignore */
    }
  });

  panorama.addEventListener('pointermove', (event) => {
    if (!drag || event.pointerId !== drag.id) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;

    if (!drag.moved && Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      drag.moved = true;
      const element = page();
      if (element) {
        element.classList.add('is-dragging');
        element.style.transition = 'none';
      }
    }

    if (drag.moved) {
      event.preventDefault();
      const element = page();
      if (element) element.style.transform = `translateX(${dx * 0.18}px)`;
    }
  });

  function finishDrag(event) {
    if (!drag || event.pointerId !== drag.id) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    const moved = drag.moved;
    drag = null;

    clearDragVisual();

    if (moved) {
      suppressClick = true;
      setTimeout(() => {
        suppressClick = false;
      }, 80);
    }

    if (moved && Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      goSibling(dx < 0 ? 1 : -1);
    }
  }

  panorama.addEventListener('pointerup', finishDrag);
  panorama.addEventListener('pointercancel', (event) => {
    if (!drag || event.pointerId !== drag.id) return;
    drag = null;
    clearDragVisual();
  });

  /* Horizontal trackpad / wheel. Vertical wheel is untouched. */
  let wheelAt = 0;
  panorama.addEventListener(
    'wheel',
    (event) => {
      if (Math.abs(event.deltaX) < 24 || Math.abs(event.deltaX) < Math.abs(event.deltaY) * 1.2) {
        return;
      }
      event.preventDefault();
      const now = performance.now();
      if (now - wheelAt < 420) return;
      wheelAt = now;
      goSibling(event.deltaX > 0 ? 1 : -1);
    },
    { passive: false },
  );

  document.addEventListener('keydown', (event) => {
    if (!event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    event.preventDefault();
    goSibling(event.key === 'ArrowRight' ? 1 : -1);
  });

  /* Theme */
  function applyTheme(theme, persist) {
    document.documentElement.dataset.theme = theme;
    if (persist) {
      try {
        localStorage.setItem('kasi-theme', theme);
      } catch (_) {
        /* ignore */
      }
    }
    if (themeToggle) {
      themeToggle.setAttribute(
        'aria-label',
        theme === 'dark' ? '切换到浅色主题' : '切换到深色主题',
      );
    }
  }

  applyTheme(document.documentElement.dataset.theme || 'light', false);
  themeToggle?.addEventListener('click', () => {
    applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark', true);
  });

  /* Scroll progress only; URL never changes on vertical scroll. */
  let scrollFrame = 0;
  window.addEventListener(
    'scroll',
    () => {
      if (scrollFrame) return;
      scrollFrame = requestAnimationFrame(() => {
        scrollFrame = 0;
        updateProgress();
      });
    },
    { passive: true },
  );
  window.addEventListener('resize', updateProgress, { passive: true });

  history.replaceState(
    { idx: currentIdx, path: currentPath, prev: history.state?.prev ?? null },
    '',
    currentPath,
  );
  updateProgress();

  // Debug handle for local testing.
  window.__kasi = {
    navigate,
    goSibling,
    path: () => currentPath,
    routes: () => Array.from(ROUTES.keys()),
  };
})();
