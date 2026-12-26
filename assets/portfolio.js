(() => {
  'use strict';
  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => Array.from(scope.querySelectorAll(selector));
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const menu = $('.project-menu');

  // The project menu also works as a native disclosure with scripting disabled.
  document.addEventListener('click', (e) => {
    if (!menu.contains(e.target) || e.target.closest('a')) menu.open = false;
  });
  document.addEventListener('focusin', (e) => {
    if (!menu.contains(e.target)) menu.open = false;
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && menu.open) {
      menu.open = false;
      $('summary', menu).focus();
    }
  });

  function onSwipe(element, move) {
    let origin;
    element.addEventListener(
      'touchstart',
      (e) => {
        origin = e.touches.length === 1 ? e.touches[0] : null;
      },
      { passive: true },
    );
    element.addEventListener('touchcancel', () => {
      origin = null;
    });
    element.addEventListener(
      'touchend',
      (e) => {
        if (!origin || e.touches.length || element.classList.contains('zoomed')) return;
        const dx = origin.clientX - e.changedTouches[0].clientX;
        const dy = origin.clientY - e.changedTouches[0].clientY;
        if (Math.abs(dx) > 55 && Math.abs(dx) > 1.7 * Math.abs(dy)) move(Math.sign(dx));
        origin = null;
      },
      { passive: true },
    );
  }

  const stage = $('.stage');
  if (stage) {
    const scenes = $$('.scene');
    const buttons = $$('[data-show]');
    let current = 0;
    let cleanup;

    function select(index, save = true) {
      const next = (index + scenes.length) % scenes.length;
      if (next === current) return;
      const old = scenes[current];
      const scene = scenes[next];
      current = next;
      clearTimeout(cleanup);
      for (const [i, item] of scenes.entries()) {
        item.classList.remove('entering', 'leaving');
        item.hidden = item !== scene && item !== old;
        item.inert = item !== scene;
        buttons[i].setAttribute('aria-pressed', String(i === current));
      }
      const id = scene.dataset.id;
      document.body.dataset.game = id;
      $('#selection').textContent =
        buttons[next].textContent.trim() + ', ' + (next + 1) + ' of ' + scenes.length;
      if (!reducedMotion.matches && save) {
        old.classList.add('leaving');
        scene.classList.add('entering');
        cleanup = setTimeout(() => {
          old.hidden = true;
          old.classList.remove('leaving');
          scene.classList.remove('entering');
        }, 680);
      } else old.hidden = true;
      if (save) {
        // Keep browser Back useful after a project visit, without a history entry per slide.
        try {
          history.replaceState(null, '', '#' + id);
        } catch {
          /* file preview */
        }
      }
    }

    function fromHash() {
      const index = scenes.findIndex((el) => el.dataset.id === location.hash.slice(1));
      if (index !== -1) select(index, false);
    }
    fromHash();
    window.addEventListener('hashchange', fromHash);
    window.addEventListener('pageshow', fromHash);
    buttons.forEach((button, i) => button.addEventListener('click', () => select(i)));
    $('.slide-left').addEventListener('click', () => select(current - 1));
    $('.slide-right').addEventListener('click', () => select(current + 1));
    onSwipe(stage, (step) => select(current + step));
    document.addEventListener('keydown', (e) => {
      if (
        e.altKey ||
        e.metaKey ||
        e.ctrlKey ||
        menu.open ||
        $('dialog[open]') ||
        stage.getBoundingClientRect().bottom <= 0
      )
        return;
      const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (!step) return;
      e.preventDefault();
      const oldFocus = document.activeElement;
      select(current + step);
      if (buttons.includes(oldFocus) || (stage.contains(oldFocus) && !oldFocus.closest('.switch'))) {
        buttons[current].focus({ preventScroll: true });
      }
    });
    // Small, quiet motes of light are limited to the classroom.
    const dust = $('.dust');
    if (!reducedMotion.matches) {
      for (let i = 0; i < 28; i++) {
        const mote = document.createElement('i');
        const size = 1 + ((i * 7) % 5) * 0.38 + 'px';
        Object.assign(mote.style, {
          width: size,
          height: size,
          left: 45 + ((i * 17) % 54) + '%',
          top: 20 + ((i * 29) % 85) + '%',
          animationDuration: 11 + (i % 10) + 's',
          animationDelay: -((i * 7) % 15) + 's',
        });
        dust.append(mote);
      }
    }
  }

  for (const dialog of $$('dialog')) {
    $('.close', dialog).addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', (e) => {
      if (e.target === dialog) dialog.close();
    });
  }

  // Load the privacy-enhanced player only after an explicit request.
  const cinema = $('#cinema');
  const videoSlot = $('.video-slot');
  cinema?.addEventListener('close', () => videoSlot.replaceChildren());
  for (const watch of $$('[data-video]')) {
    watch.addEventListener('click', (e) => {
      if (
        e.ctrlKey ||
        e.metaKey ||
        e.shiftKey ||
        e.altKey ||
        !cinema?.showModal ||
        !/^https?:$/.test(location.protocol)
      )
        return;
      e.preventDefault();
      const player = document.createElement('iframe');
      player.title = watch.dataset.title + ' gameplay demo';
      player.referrerPolicy = 'strict-origin-when-cross-origin';
      player.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
      player.allowFullscreen = true;
      player.src =
        'https://www.youtube-nocookie.com/embed/' + watch.dataset.video + '?autoplay=1&rel=0&playsinline=1';
      $('#video-title').textContent = watch.dataset.title;
      $('.video-foot a').href = watch.href;
      videoSlot.replaceChildren(player);
      cinema.showModal();
    });
  }

  const gallery = $('#gallery');
  if (!gallery || !gallery.showModal) return;
  const frames = $$('.shot');
  const area = $('.image-area');
  const photo = $('img', area);
  const toggle = $('.zoom-toggle');
  let frame = 0;

  function zoom(on, x = 0.5, y = 0.5) {
    area.classList.toggle('zoomed', on);
    toggle.setAttribute('aria-pressed', String(on));
    if (on) {
      area.scrollLeft = (area.scrollWidth - area.clientWidth) * x;
      area.scrollTop = (area.scrollHeight - area.clientHeight) * y;
    }
  }
  function show(index) {
    frame = (index + frames.length) % frames.length;
    const source = frames[frame];
    zoom(false);
    photo.src = source.href;
    photo.alt = source.dataset.caption;
    $('.caption').textContent = photo.alt;
    $('.image-count').textContent = frame + 1 + ' / ' + frames.length;
  }
  frames.forEach((link, i) =>
    link.addEventListener('click', (e) => {
      if (e.ctrlKey || e.shiftKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      show(i);
      gallery.showModal();
    }),
  );
  toggle.addEventListener('click', () => zoom(!area.classList.contains('zoomed')));
  photo.addEventListener('click', (e) => {
    const rect = photo.getBoundingClientRect();
    zoom(
      !area.classList.contains('zoomed'),
      (e.clientX - rect.left) / rect.width,
      (e.clientY - rect.top) / rect.height,
    );
  });
  $('.photo-left').addEventListener('click', () => show(frame - 1));
  $('.photo-right').addEventListener('click', () => show(frame + 1));
  onSwipe(area, (step) => show(frame + step));
  gallery.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      show(frame + (e.key === 'ArrowLeft' ? -1 : 1));
    }
  });
})();
