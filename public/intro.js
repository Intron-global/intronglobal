(() => {
  if (window.self !== window.top) return;

  // Share one visit across both languages, including visits starting on subpages.
  const key = 'intron.intro.seen';
  try {
    if (sessionStorage.getItem(key)) return;
  } catch {
    // Without a reliable session marker, avoid replaying the opening.
    return;
  }
  function remember() {
    try { sessionStorage.setItem(key, '1'); } catch { /* Storage can become unavailable. */ }
  }
  const navigation = performance.getEntriesByType('navigation')[0];
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  // A new window can open a saved homepage section. The fixed overlay leaves
  // its scroll target intact, and subsequent section clicks stay in-page.
  if (document.body.dataset.page !== 'index' || reduced.matches ||
      (navigation && navigation.type !== 'navigate')) return remember();

  const script = document.currentScript;
  let canvas = document.createElement('canvas');
  canvas.className = 'brand-intro';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.append(canvas);

  const listeners = new AbortController();
  const { signal } = listeners;
  const bundle = document.createElement('script');
  let scene, frame, previous, timeout, duration, fade;
  let ready = false, three, elapsed = 0;
  function finish() {
    if (signal.aborted) return;
    listeners.abort();
    clearTimeout(timeout);
    cancelAnimationFrame(frame);
    canvas.remove();
    scene?.dispose?.();
    bundle.remove();
  }
  function skip() {
    remember();
    finish();
  }
  for (const event of ['keydown', 'pointerdown', 'wheel']) {
    window.addEventListener(event, skip, { signal, passive: true });
  }
  window.addEventListener('pagehide', finish, { signal });
  reduced.addEventListener('change', skip, { signal });
  document.addEventListener('visibilitychange', syncPlayback, { signal });

  const logo = new Image();
  logo.fetchPriority = 'high';
  logo.src = new URL('assets/intron-logo-white.png', script.src).href;
  const moduleReady = new Promise(resolve => {
    if (!window.WebGL2RenderingContext || !script.dataset.sceneSrc) return resolve(null);
    bundle.onload = () => resolve(window.IntronIntro);
    bundle.onerror = () => resolve(null);
    bundle.fetchPriority = 'high';
    bundle.src = script.dataset.sceneSrc;
    document.head.append(bundle);
  });

  Promise.all([moduleReady, logo.decode()]).then(([module]) => start(module), () => start(null));
  syncPlayback();

  function start(module) {
    if (ready || signal.aborted) return;
    ready = true;
    three = module;
    syncPlayback();
  }

  function initScene() {
    if (three) {
      try {
        scene = three.createScene(canvas, logo);
        scene.draw(0);
      } catch {
        // A WebGL canvas cannot be reused for 2D after a failed start.
        scene?.dispose?.();
        scene = null;
        const replacement = canvas.cloneNode(false);
        canvas.replaceWith(replacement);
        canvas = replacement;
      }
    }
    duration = scene ? 4250 : 2100;
    fade = scene ? 720 : 470;
    scene ??= createFallback(canvas, logo);
    canvas.addEventListener('webglcontextlost', finish, { signal });
    // The browser's address bar can resize the viewport during startup.
    // Keep the scene centered without treating that as a request to skip.
    canvas.style.objectFit = 'cover';
  }

  function syncPlayback() {
    clearTimeout(timeout);
    cancelAnimationFrame(frame);
    previous = undefined;
    if (signal.aborted || document.hidden) return;
    if (!ready) {
      // Late assets should select the lightweight renderer, not skip the intro.
      timeout = setTimeout(() => start(null), 1500);
      return;
    }
    if (!scene) {
      try { initScene(); } catch { return finish(); }
      if (!scene) return finish();
    }
    timeout = setTimeout(finish, duration - elapsed + 1000);
    frame = requestAnimationFrame(draw);
  }

  function draw(now) {
    if (signal.aborted || document.hidden) return;
    if (previous !== undefined) elapsed += now - previous;
    previous = now;
    if (elapsed >= duration) return finish();
    try { scene.draw(elapsed / 1000); } catch { return finish(); }
    if (!elapsed) remember();
    if (elapsed > duration - fade) {
      canvas.style.opacity = ease((duration - elapsed) / fade);
    }
    frame = requestAnimationFrame(draw);
  }

  function ease(t) {
    const u = Math.min(1, Math.max(0, t));
    return u * u * (3 - 2 * u);
  }

  function createFallback(canvas, logo) {
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return null;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return null;
    const scale = Math.min(window.devicePixelRatio || 1, 2, 2000 / Math.max(w, h));
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    ctx.scale(scale, scale);
    ctx.imageSmoothingQuality = 'high';
    const size = Math.min(w * .49, h * .32, 280);
    const hasLogo = !!logo.naturalWidth;
    const radius = size * .69;
    const bg = ctx.createRadialGradient(0, 0, 0, 0, 0, Math.hypot(w, h) * .56);
    bg.addColorStop(0, '#13313d');
    bg.addColorStop(.52, '#0a202c');
    bg.addColorStop(1, '#04111b');
    ctx.translate(w / 2, h / 2);

    // Two counter-moving bundles of fine strands open around the company mark.
    function strands(t, side) {
      const edge = w / 2 + 3;
      const spread = ease(t / .8);
      const front = edge * (ease(t / 1.55) * 2.6 - 1.25);
      const light = ctx.createLinearGradient(-edge, 0, edge, 0);
      const tint = side > 0 ? '167,222,230' : '201,217,240';
      const stops = [[0, .18], [.28, .47], [.5, .32], [.72, .45], [1, .1]];
      for (const [x, strength] of stops) {
        light.addColorStop(x, 'rgba(' + tint + ',' + strength + ')');
      }
      ctx.save();
      ctx.scale(side, side);
      const glint = ctx.createLinearGradient(front - edge * .7, 0, front + edge * .3, 0);
      glint.addColorStop(0, 'transparent');
      glint.addColorStop(.68, side > 0 ? '#acfcff' : '#ffffff');
      glint.addColorStop(1, 'transparent');
      const energy = 1 - ease((t - 1.15) / .65);
      for (let i = 0; i < 34; i++) {
        const u = i / 33 - .5;
        const twist = Math.sin(i * .17 + t * 2.2 + side);
        const sweep = radius * (.34 * u + .1 * twist);
        const arch = radius * (.16 + spread * (.93 + .18 * u));
        ctx.beginPath();
        ctx.moveTo(-edge, radius * (.68 + u + .25 * twist));
        ctx.bezierCurveTo(-edge * .58, -arch * .23 + sweep * 2,
          -radius * 1.36, -arch + sweep, 0, -arch);
        ctx.bezierCurveTo(radius * 1.38, -arch - sweep,
          edge * .61, radius * (.9 + .48 * twist), edge, radius * (.24 - u));
        ctx.lineWidth = i % 6 === 0 ? 1.2 : .65;
        ctx.globalAlpha = (.32 + .5 * energy) * (1 - Math.abs(u));
        ctx.strokeStyle = light;
        ctx.stroke();
        if (energy > 0) {
          ctx.globalAlpha = .55 * energy;
          ctx.strokeStyle = glint;
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    function draw(t) {
      ctx.fillStyle = bg;
      ctx.fillRect(-w / 2, -h / 2, w, h);
      strands(t, 1);
      strands(t, -1);

      const reveal = ease((t - .22) / .64);
      ctx.globalAlpha = reveal;
      ctx.textAlign = 'center';
      if (hasLogo) {
        const width = size * (.92 + .08 * reveal);
        ctx.drawImage(logo, -width / 2, -width / 2 - size * .07, width, width);
      } else {
        ctx.font = '600 ' + size * .22 + 'px Arial, sans-serif';
        ctx.fillStyle = '#ffffff';
        ctx.fillText('INTRON', 0, 0);
      }
      const letters = ease((t - .5) / .52);
      ctx.globalAlpha = letters;
      ctx.font = '600 ' + size * .072 + 'px Arial, sans-serif';
      ctx.fillStyle = '#c3e5e8';
      [...'GLOBAL'].forEach((letter, i) => {
        ctx.fillText(letter, (i - 2.5) * size * (.075 + .036 * letters), size * (hasLogo ? .492 : .14));
      });
      ctx.globalAlpha = 1;
    }
    return { draw };
  }
})();
