/* Three active buildless studies. No services or tracking. Elastic remains archived. */
(() => {
  'use strict';
  const theme = document.body.dataset.theme;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const lerp = (a, b, t) => a + (b - a) * t;
  let userPaused = false;
  try { userPaused = sessionStorage.getItem('armaan-motion') === 'paused'; } catch (_) { /* Storage is optional. */ }
  let motion = !reduce.matches && !userPaused;
  let effect = null;
  const motionButton = document.querySelector('.motion-button');
  function updateMotion() {
    motion = !reduce.matches && !userPaused;
    motionButton.textContent = motion ? 'Pause motion' : 'Enable motion';
    motionButton.setAttribute('aria-pressed', String(!motion));
    // An explicit click can enable motion even when the OS prefers less motion.
    if (reduce.matches && !userPaused && motionButton.dataset.override === 'true') motion = true;
    motionButton.textContent = motion ? 'Pause motion' : 'Enable motion';
    motionButton.setAttribute('aria-pressed', String(!motion));
    motionButton.setAttribute('aria-label', motion ? 'Pause decorative motion' : 'Enable decorative motion');
    document.body.classList.toggle('motion-paused', !motion);
    effect?.setMotion(motion);
  }
  motionButton.addEventListener('click', () => {
    if (!motion) {
      userPaused = false;
      motionButton.dataset.override = 'true';
    } else {
      userPaused = true;
      delete motionButton.dataset.override;
    }
    try { sessionStorage.setItem('armaan-motion', userPaused ? 'paused' : 'enabled'); } catch (_) { /* Storage is optional. */ }
    updateMotion();
  });
  reduce.addEventListener('change', () => { delete motionButton.dataset.override; updateMotion(); });

  // Animate only while the interaction is changing; stop work in background tabs.
  function animation(draw) {
    let frame = 0;
    let last = 0;
    let needsFrame = false;
    const step = now => {
      frame = 0;
      const dt = Math.min(2, (now - (last || now - 16.67)) / 16.67);
      last = now;
      needsFrame = !!draw(dt);
      if (needsFrame && !document.hidden) frame = requestAnimationFrame(step);
    };
    const request = () => {
      needsFrame = true;
      if (!frame && !document.hidden) { last = 0; frame = requestAnimationFrame(step); }
    };
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { cancelAnimationFrame(frame); frame = 0; }
      else if (needsFrame) request();
    });
    window.addEventListener('pagehide', () => cancelAnimationFrame(frame));
    return request;
  }
  function fitCanvas(canvas, w, h) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.round(w * dpr));
    canvas.height = Math.max(1, Math.round(h * dpr));
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return ctx;
  }
  function seeded(seed) {
    return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  }

  const profile = window.portfolioContent;
  const comparisonMode = document.body.dataset.site !== 'personal';
  const underpageContent = document.querySelector('[data-about-content]');
  if (underpageContent && profile) underpageContent.innerHTML = profile.about();
  const studies = [
    { n: '01', theme: 'sand', slug: 'magnetic-sand', title: 'Magnetic sand', detail: 'A field that follows your lead.', mark: '∿' },
    { n: '02', theme: 'paper', slug: 'folded-light', title: 'Folded light', detail: 'A little more beneath the surface.', mark: '◩' },
    { n: '03', theme: 'grain', slug: 'sand', title: 'Sand', detail: 'Loose grains that brush aside and settle.', mark: '⋰' }
  ];
  const studyLinks = () => `<div class="panel-studies">${studies.map(s => `<a href="../${s.slug}/"${theme === s.theme ? ' aria-current="page"' : ''}><span class="panel-study-number">${s.n}</span><span class="panel-study-title">${s.title}<span class="panel-study-description">${s.detail}</span></span><span class="panel-study-mark" aria-hidden="true">${theme === s.theme ? 'Here' : s.mark}</span></a>`).join('')}</div>`;
  const panels = {
    work: () => profile.work(),
    notes: () => profile.notes(),
    taste: () => profile.taste(),
    about: () => profile.about(),
    versions: comparisonMode ? () => `<h2>Three kinds<br>of simple.</h2><p>Choose a direction. Each has its own way of responding.</p>${studyLinks()}` : null
  };
  const dialog = document.createElement('dialog');
  dialog.className = 'content-dialog';
  dialog.setAttribute('aria-labelledby', 'dialog-title');
  dialog.innerHTML = `<div class="dialog-inner"><div class="dialog-top"><span class="eyebrow" id="dialog-title">Armaan / Personal collection</span><button type="button" class="close-dialog" autofocus>Close</button></div><div class="dialog-content"></div><div class="dialog-foot"><span>Armaan Sayyad</span>${comparisonMode ? '<a href="../experiments/">Archived design directions</a>' : ''}</div></div>`;
  document.body.append(dialog);
  const dialogContent = dialog.querySelector('.dialog-content');
  let currentPanel = '';
  const sectionHost = document.querySelector('[data-site-section]');
  const homeContent = document.querySelector('[data-home-content]');
  const sectionKeys = ['home', 'work', 'about', 'notes', 'taste'];
  const homeTitle = document.title;
  let currentSection = 'home';
  function showSection(name, updateUrl) {
    currentSection = name;
    const isHome = name === 'home';
    homeContent.hidden = !isHome;
    sectionHost.hidden = isHome;
    sectionHost.innerHTML = isHome ? '' : profile[name]();
    sectionHost.setAttribute('aria-label', `${name[0].toUpperCase() + name.slice(1)} page`);
    sectionHost.dataset.section = name;
    document.querySelector('.sand-main').classList.toggle('showing-section', !isHome);
    document.body.dataset.page = name;
    for (const item of document.querySelectorAll('[data-page-nav]')) {
      if (item.dataset.pageNav === name) item.setAttribute('aria-current', 'page');
      else item.removeAttribute('aria-current');
    }
    document.title = isHome ? homeTitle : `${name[0].toUpperCase() + name.slice(1)} / Armaan`;
    if (updateUrl) {
      const hash = isHome ? '' : `#${name}`;
      if (location.hash !== hash) history.pushState(null, '', location.pathname + location.search + hash);
      window.scrollTo({ top: 0, behavior: 'instant' });
      if (!isHome) sectionHost.focus({ preventScroll: true });
      else document.querySelector('[data-page-nav="home"]').focus({ preventScroll: true });
    }
  }
  function openPanel(name, updateUrl = true) {
    if (sectionHost && sectionKeys.includes(name)) { showSection(name, updateUrl); return; }
    if (!panels[name] && !(theme === 'paper' && name === 'home')) return;
    if (theme === 'paper' && sectionKeys.includes(name)) { effect?.go(name, { updateUrl }); return; }
    currentPanel = name;
    dialog.querySelector('#dialog-title').textContent = `Armaan / ${name === 'versions' ? 'Three directions' : name[0].toUpperCase() + name.slice(1)}`;
    dialog.classList.toggle('profile-dialog', name === 'work' || name === 'about');
    dialogContent.innerHTML = panels[name]();
    dialog.setAttribute('aria-label', name === 'versions' ? 'Choose a version' : name[0].toUpperCase() + name.slice(1));
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
    if (updateUrl && location.hash !== `#${name}`) history.pushState(null, '', `#${name}`);
  }
  document.addEventListener('click', e => {
    const filter = e.target.closest('[data-taste-filter]');
    if (filter) {
      const shelf = filter.closest('.profile-taste');
      const kind = filter.dataset.tasteFilter;
      for (const button of shelf.querySelectorAll('[data-taste-filter]')) button.setAttribute('aria-pressed', String(button === filter));
      let count = 0;
      for (const card of shelf.querySelectorAll('[data-taste-kind]')) {
        card.hidden = kind !== 'all' && card.dataset.tasteKind !== kind;
        if (!card.hidden) count++;
      }
      shelf.querySelector('.taste-count').textContent = `${count} ${count === 1 ? 'thing' : 'things'} on the shelf.`;
      return;
    }
    const trigger = e.target.closest('[data-panel]');
    if (!trigger || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    openPanel(trigger.dataset.panel);
  });
  dialog.querySelector('.close-dialog').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', e => {
    if (e.target === dialog) {
      const r = dialog.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close();
    }
  });
  dialog.addEventListener('close', () => {
    const activeKey = theme === 'paper' ? effect?.currentKey() : currentSection;
    if (location.hash === `#${currentPanel}`) history.replaceState(null, '', location.pathname + location.search + (activeKey && activeKey !== 'home' ? '#' + activeKey : ''));
    currentPanel = '';
  });
  function syncHash() {
    const name = location.hash.slice(1);
    if (sectionHost && ['', ...sectionKeys].includes(name)) {
      if (dialog.open) dialog.close();
      showSection(name || 'home', false);
    } else if (theme === 'paper' && ['', ...sectionKeys].includes(name)) {
      if (dialog.open) dialog.close();
      effect?.go(name || 'home', { updateUrl: false });
    } else if (panels[name]) openPanel(name, false);
    else if (dialog.open) dialog.close();
  }
  window.addEventListener('popstate', syncHash);
  window.addEventListener('hashchange', syncHash);
  syncHash();

  function magneticSand() {
    const stage = document.querySelector('.sand-field');
    const canvas = document.getElementById('sand-canvas');
    const dot = document.querySelector('.sand-cursor');
    let w = 1, h = 1, ctx, points = [];
    let active = false, force = 0;
    const target = { x: 0, y: 0 }, cursor = { x: 0, y: 0 };
    const random = seeded(42);
    const samples = Array.from({ length: 30000 }, () => ({ x: random(), y: random(), jitter: random(), group: Math.floor(random() * 6) }));
    const request = animation(dt => {
      const follow = 1 - Math.pow(.78, dt);
      cursor.x = lerp(cursor.x, target.x, follow);
      cursor.y = lerp(cursor.y, target.y, follow);
      force = lerp(force, active && motion ? 1 : 0, 1 - Math.pow(.9, dt));
      ctx.clearRect(0, 0, w, h);
      const radius = Math.max(90, w * .24);
      for (let group = 0; group < 6; group++) {
        ctx.beginPath();
        for (const p of points) {
          if (p.group !== group) continue;
          const dx = cursor.x - p.x, dy = cursor.y - p.y;
          const d2 = dx * dx + dy * dy;
          const local = Math.exp(-d2 / (radius * radius)) * force;
          const pullAngle = Math.atan2(dy, dx);
          const difference = Math.atan2(Math.sin(pullAngle - p.angle), Math.cos(pullAngle - p.angle));
          const angle = p.angle + difference * local * .96;
          const distance = Math.sqrt(d2) || 1;
          const pull = local * 20;
          const x = p.x + dx / distance * pull;
          const y = p.y + dy / distance * pull;
          const length = p.length * (1 + local * .85);
          const ax = Math.cos(angle) * length / 2, ay = Math.sin(angle) * length / 2;
          ctx.moveTo(x - ax, y - ay);
          ctx.lineTo(x + ax, y + ay);
        }
        ctx.strokeStyle = `rgba(48,44,36,${.075 + group * .039})`;
        ctx.lineWidth = .55;
        ctx.stroke();
      }
      if (force > .01) {
        dot.style.left = `${cursor.x}px`;
        dot.style.top = `${cursor.y}px`;
      }
      return Math.abs(force - (active && motion ? 1 : 0)) > .002 || (active && motion && Math.hypot(cursor.x - target.x, cursor.y - target.y) > .1);
    });
    function resize() {
      const rect = stage.getBoundingClientRect();
      w = rect.width; h = rect.height;
      ctx = fitCanvas(canvas, w, h);
      const count = Math.round(clamp(w * h / 45, 8500, 30000));
      points = samples.slice(0, count).map(p => {
        const nx = p.x * 2 - 1, ny = p.y * 2 - 1;
        const dx1 = nx + .34, dy1 = ny + .08, r1 = dx1 * dx1 + dy1 * dy1 + .12;
        const dx2 = nx - .32, dy2 = ny - .12, r2 = dx2 * dx2 + dy2 * dy2 + .15;
        const vx = -dy1 / r1 + dy2 / r2 + .5;
        const vy = dx1 / r1 - dx2 / r2 + .07;
        const x = p.x * w, y = p.y * h;
        return { ...p, x, y, group: p.group,
          angle: Math.atan2(vy, vx) + (p.jitter - .5) * .24,
          length: (1.7 + p.jitter * 3.8) * Math.min(1, w / 750) };
      });
      cursor.x = target.x = w * .78;
      cursor.y = target.y = h * .5;
      request();
    }
    window.addEventListener('pointermove', e => {
      if (!motion) return;
      const r = stage.getBoundingClientRect();
      target.x = e.clientX - r.left; target.y = e.clientY - r.top;
      active = true; dot.style.opacity = '1'; request();
    });
    const leave = () => { active = false; dot.style.opacity = '0'; request(); };
    document.documentElement.addEventListener('pointerleave', leave);
    window.addEventListener('pointercancel', leave);
    window.addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') leave(); });
    window.addEventListener('blur', leave);
    new ResizeObserver(resize).observe(stage);
    resize();
    return { setMotion(on) { if (!on) leave(); request(); } };
  }

  function foldedLight() {
    return window.createPaperStack({ animate: animation, isMotionEnabled: () => motion });
  }

  function interference() {
    const stage = document.querySelector('.interference-type');
    const canvas = document.getElementById('interference-canvas');
    const dot = stage.querySelector('.interference-cursor');
    let w = 1, h = 1, ctx, mask;
    let active = false, amount = 0, phase = 0, phaseTarget = 0;
    const cursor = { x: 0, y: 0 }, target = { x: 0, y: 0 };
    const request = animation(dt => {
      cursor.x = lerp(cursor.x, target.x, 1 - Math.pow(.75, dt));
      cursor.y = lerp(cursor.y, target.y, 1 - Math.pow(.75, dt));
      amount = lerp(amount, active && motion ? 1 : 0, 1 - Math.pow(.88, dt));
      phase = lerp(phase, phaseTarget, 1 - Math.pow(.84, dt));
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = '#161d32';
      const spacing = w < 600 ? 3.4 : 5.2;
      const radius = Math.max(85, w * .23);
      // Two line screens overlap inside the type. A moving local lens bends one.
      ctx.beginPath();
      for (let x = -8; x < w + 8; x += spacing) ctx.rect(x, 0, spacing * .24, h);
      ctx.fill();
      ctx.beginPath();
      const stepY = 6;
      for (let x = -spacing * 4; x < w + spacing * 4; x += spacing * 1.028) {
        for (let y = 0; y <= h + stepY; y += stepY) {
          const dx = x - cursor.x, dy = y - cursor.y;
          const d = Math.hypot(dx, dy);
          const falloff = Math.exp(-d * d / (radius * radius));
          const wave = Math.sin(d * .032 - phase * .3) * 7 * falloff * amount;
          const shift = (y / h - .5) * 3 + phase + wave;
          if (y === 0) ctx.moveTo(x + shift, y); else ctx.lineTo(x + shift, y);
        }
      }
      ctx.lineWidth = spacing * .23;
      ctx.strokeStyle = '#161d32'; ctx.stroke();
      ctx.globalCompositeOperation = 'destination-in';
      ctx.drawImage(mask, 0, 0, w, h);
      ctx.globalCompositeOperation = 'source-over';
      dot.style.left = `${cursor.x}px`; dot.style.top = `${cursor.y}px`;
      return Math.abs(amount - (active && motion ? 1 : 0)) > .002 || Math.abs(phase - phaseTarget) > .005 || (active && Math.hypot(cursor.x - target.x, cursor.y - target.y) > .1);
    });
    function resize() {
      const r = stage.getBoundingClientRect(); w = r.width; h = r.height;
      ctx = fitCanvas(canvas, w, h);
      mask = document.createElement('canvas');
      const mc = fitCanvas(mask, w, h);
      let size = h * 1.16;
      mc.font = `600 ${size}px "Oswald", "Arial Narrow", Impact, sans-serif`;
      const measured = mc.measureText('ARMAAN');
      const fit = (w * .994) / measured.width;
      size *= fit;
      mc.font = `600 ${size}px "Oswald", "Arial Narrow", Impact, sans-serif`;
      const metrics = mc.measureText('ARMAAN');
      const ascent = metrics.actualBoundingBoxAscent || size * .72;
      const descent = metrics.actualBoundingBoxDescent || 0;
      // Slight horizontal scaling keeps the cap height generous at every width.
      const sy = (h * .94) / (ascent + descent);
      mc.save(); mc.translate(w / 2, h * .5); mc.scale(1, sy);
      mc.textAlign = 'center'; mc.textBaseline = 'alphabetic'; mc.fillStyle = '#161d32';
      mc.fillText('ARMAAN', 0, (ascent - descent) / 2); mc.restore();
      stage.classList.add('is-ready');
      cursor.x = target.x = w * .55; cursor.y = target.y = h / 2;
      request();
    }
    stage.addEventListener('pointermove', e => {
      if (!motion) return;
      const r = stage.getBoundingClientRect();
      target.x = e.clientX - r.left; target.y = e.clientY - r.top;
      phaseTarget = (target.x / w - .5) * 16 + (target.y / h - .5) * 6;
      active = true; dot.style.opacity = '1'; request();
    });
    const leave = () => { active = false; dot.style.opacity = '0'; phaseTarget = 0; request(); };
    stage.addEventListener('pointerleave', leave);
    stage.addEventListener('pointercancel', leave);
    stage.addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') leave(); });
    new ResizeObserver(resize).observe(stage);
    resize();
    return { setMotion(on) { if (!on) leave(); request(); } };
  }

  function elasticIndex() {
    const rows = [...document.querySelectorAll('.elastic-row')];
    const states = [];
    for (const row of rows) {
      const word = row.querySelector('.elastic-word');
      const link = row.querySelector('.elastic-link');
      const canvas = row.querySelector('.elastic-canvas');
      const rule = row.querySelector('.elastic-rule');
      const rulePath = rule.querySelector('path');
      const s = { row, word, link, canvas, rule, rulePath, w: 1, h: 1, ctx: null, source: null,
        x: 0, y: 0, tx: 0, ty: 0, vx: 0, vy: 0, anchor: 0, hover: false, drag: false,
        startX: 0, startY: 0, moved: false, sourceWidth: 0, sourceHeight: 0, left: 0, top: 0 };
      states.push(s);
    }
    const request = animation(dt => {
      let running = false;
      for (const s of states) {
        if (!motion) { s.x = s.y = s.vx = s.vy = 0; }
        else {
          s.vx += (s.tx - s.x) * .095 * dt;
          s.vy += (s.ty - s.y) * .095 * dt;
          const damping = s.drag || s.hover ? .7 : .77;
          s.vx *= Math.pow(damping, dt); s.vy *= Math.pow(damping, dt);
          s.x += s.vx * dt; s.y += s.vy * dt;
        }
        render(s);
        if (Math.abs(s.x - s.tx) + Math.abs(s.y - s.ty) + Math.abs(s.vx) + Math.abs(s.vy) > .04 && motion) running = true;
      }
      return running;
    });
    function render(s) {
      const { ctx, w, h } = s;
      if (!ctx || !s.source) return;
      ctx.clearRect(0, 0, w, h);
      const sw = s.sourceWidth, sh = s.sourceHeight;
      const dpr = s.source.width / sw;
      const strip = 1.5;
      const radius = sw * .66;
      const smoothstep = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
      const horizontalWeight = col => s.x >= 0
        ? smoothstep((col - Math.max(0, s.anchor - radius)) / Math.max(1, Math.min(s.anchor, radius)))
        : 1 - smoothstep((col - s.anchor) / Math.max(1, Math.min(sw - s.anchor, radius)));
      // Resample vertical slices of the real glyphs; the deformation is local to the grab.
      for (let col = 0; col < sw; col += strip) {
        const local = Math.exp(-Math.pow((col - s.anchor) / radius, 2) * 2.5);
        const dx = s.x * horizontalWeight(col);
        const dy = s.y * local;
        const nextX = col + strip + s.x * horizontalWeight(col + strip);
        const destWidth = Math.max(.3, nextX - (col + dx)) + .6;
        const sourceStrip = Math.min(strip, sw - col);
        ctx.drawImage(s.source, col * dpr, 0, sourceStrip * dpr, sh * dpr,
          s.left + col + dx, s.top + dy, destWidth, sh);
      }
      // A thin taper at the outermost letter makes the stretch feel viscous.
      if (s.x > 17 && s.anchor > sw * .55 && motion) {
        const endX = s.left + sw - 8;
        const midY = s.top + sh * .65;
        const tipX = Math.min(w - 65, endX + s.x * .97);
        const tipY = midY + s.y;
        const thickness = Math.min(sh * .11, s.x * .16);
        ctx.beginPath();ctx.moveTo(endX - 13, midY - thickness);
        ctx.bezierCurveTo(endX + s.x * .3, midY - thickness * .2, tipX - 20, tipY, tipX, tipY);
        ctx.bezierCurveTo(tipX - 20, tipY + .6, endX + s.x * .3, midY + thickness * .2, endX - 13, midY + thickness);
        ctx.closePath();ctx.fillStyle = '#080909';ctx.fill();
      }
      const bend = clamp(s.y * .23 + s.x * .055, -14, 18);
      const center = clamp(s.left + s.anchor + s.x * .6, w * .12, w * .88);
      s.rulePath.setAttribute('d', `M 0 59 Q ${center * .55} 59 ${center} ${59 + bend} T ${w} 59`);
    }
    function resize() {
      for (const s of states) {
        const r = s.row.getBoundingClientRect(), wr = s.word.getBoundingClientRect();
        s.w = r.width; s.h = r.height;
        s.ctx = fitCanvas(s.canvas, s.w, s.h);
        s.rule.setAttribute('viewBox', `0 0 ${s.w} 60`);
        const style = getComputedStyle(s.word);
        const fontSize = parseFloat(style.fontSize);
        s.left = wr.left - r.left - 3; s.top = wr.top - r.top - fontSize * .03;
        s.sourceWidth = wr.width + 9; s.sourceHeight = wr.height + fontSize * .15;
        s.source = document.createElement('canvas');
        const sourceContext = fitCanvas(s.source, s.sourceWidth, s.sourceHeight);
        sourceContext.font = `${style.fontWeight} ${fontSize}px ${style.fontFamily}`;
        sourceContext.textBaseline = 'alphabetic'; sourceContext.fillStyle = '#080909';
        // Canvas letterSpacing is available in current browsers; explicit positioning is the fallback.
        const spacing = parseFloat(style.letterSpacing) || 0;
        let x = 3;
        const ascent = sourceContext.measureText(s.row.dataset.word).actualBoundingBoxAscent || fontSize * .74;
        const baseline = (wr.height + ascent) / 2 - fontSize * .015;
        for (const char of s.row.dataset.word) {
          sourceContext.fillText(char, x, baseline);
          x += sourceContext.measureText(char).width + spacing;
        }
        s.anchor = s.sourceWidth * .83;
        s.x = s.y = s.tx = s.ty = s.vx = s.vy = 0;
        s.row.classList.add('is-ready');
      }
      request();
    }
    function localPointer(s, e) {
      const r = s.row.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    }
    function reset(s) { s.hover = false; s.tx = s.ty = 0; request(); }
    for (const s of states) {
      s.row.addEventListener('pointermove', e => {
        if (!motion) return;
        const p = localPointer(s, e);
        if (s.drag) {
          const dx = e.clientX - s.startX, dy = e.clientY - s.startY;
          if (Math.hypot(dx, dy) > 6) s.moved = true;
          s.tx = clamp(dx, -s.sourceWidth * .22, Math.min(230, s.w - s.left - s.sourceWidth - 55));
          s.ty = clamp(dy, -s.h * .24, s.h * .24);
        } else if (e.pointerType === 'mouse') {
          const relative = p.x - s.left;
          const nearWord = relative > -20 && relative < s.sourceWidth + 100;
          s.hover = nearWord;
          if (nearWord) {
            s.anchor = clamp(relative, 0, s.sourceWidth);
            s.tx = clamp((relative / s.sourceWidth - .35) * 26, -8, 34);
            s.ty = clamp((p.y - s.h / 2) * .13, -8, 8);
          } else s.tx = s.ty = 0;
        }
        request();
      });
      s.row.addEventListener('pointerleave', () => { if (!s.drag) reset(s); });
      s.row.addEventListener('pointerdown', e => {
        if (!motion || e.button !== 0) return;
        const p = localPointer(s, e);
        if (p.x < s.left || p.x > s.left + s.sourceWidth + 30) return;
        s.drag = true; s.moved = false; s.hover = false;
        s.startX = e.clientX; s.startY = e.clientY;
        s.anchor = clamp(p.x - s.left, 0, s.sourceWidth);
        s.row.classList.add('dragging');
        s.link.setPointerCapture(e.pointerId);
      });
      const release = e => {
        if (!s.drag) return;
        s.drag = false; s.row.classList.remove('dragging');
        if (s.link.hasPointerCapture(e.pointerId)) s.link.releasePointerCapture(e.pointerId);
        reset(s);
      };
      s.row.addEventListener('pointerup', release);
      s.row.addEventListener('pointercancel', e => { s.moved = true; release(e); });
      s.row.addEventListener('click', e => {
        if (s.moved && e.detail !== 0) { e.preventDefault(); e.stopPropagation(); s.moved = false; }
      });
    }
    new ResizeObserver(resize).observe(document.querySelector('.elastic-index'));
    resize();
    return { setMotion(on) { if (!on) for (const s of states) { s.drag = false; s.row.classList.remove('dragging'); reset(s); } request(); } };
  }

  // Wait for local typefaces before rasterizing text; the semantic links remain usable.
  document.fonts.ready.then(() => {
    const constructors = { sand: magneticSand, grain: () => window.createGrainSand({ animate: animation, isMotionEnabled: () => motion, fitCanvas }), paper: foldedLight, interference, elastic: elasticIndex };
    effect = constructors[theme]?.();
    updateMotion();
    syncHash();
  }).catch(error => {
    console.error('The decorative interaction could not start.', error);
    motionButton.hidden = true;
  });
  updateMotion();
})();
