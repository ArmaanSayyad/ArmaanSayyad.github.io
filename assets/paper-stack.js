'use strict';
/* A real ordered stack. All sheets between source and target move as one group. */
window.createPaperStack = ({ animate, isMotionEnabled }) => {
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const lerp = (a, b, t) => a + (b - a) * t;
  const deck = document.querySelector('.paper-deck');
  const pages = [...deck.querySelectorAll('.note-page')];
  const keys = pages.map(page => page.dataset.note);
  const names = keys.map(key => key[0].toUpperCase() + key.slice(1));
  const brand = deck.querySelector('.deck-brand');
  const headerNav = deck.querySelector('.deck-header nav');
  const homeContent = pages[0].querySelector('.note-content');
  const drawing = deck.querySelector('.stack-folds');
  const previous = deck.querySelector('.previous-corners');
  const next = deck.querySelector('.next-corners');
  const status = deck.querySelector('[role="status"]');
  const svgNS = 'http://www.w3.org/2000/svg';
  // Focus the scroll region after a peel, but show its outline only for keyboard use.
  deck.addEventListener('pointerdown', () => deck.classList.remove('keyboard-navigation'), true);
  document.addEventListener('keydown', e => {
    if (!e.metaKey && !e.ctrlKey && !e.altKey && ['Tab', 'Enter', ' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'PageUp', 'PageDown', 'Home', 'End'].includes(e.key)) deck.classList.add('keyboard-navigation');
  }, true);
  for (const key of keys.filter(key => key !== 'home')) deck.querySelector(`[data-note-content="${key}"]`).innerHTML = window.portfolioContent[key]();
  const workPage = deck.querySelector('[data-note="work"]');
  const workProfile = workPage.querySelector('.profile-work');
  const workTimeline = workPage.querySelector('.work-timeline');
  const ribbons = pages.map((page, i) => {
    page.style.zIndex = String(20 - i);
    const content = page.querySelector('.note-content');
    content.tabIndex = 0;
    content.setAttribute('role', 'region');
    content.setAttribute('aria-label', `${names[i]} page content`);
    const group = document.createElementNS(svgNS, 'g');
    const shadow = document.createElementNS(svgNS, 'path');
    const curl = document.createElementNS(svgNS, 'path');
    shadow.setAttribute('filter', 'url(#stack-shadow)');
    shadow.setAttribute('fill', '#29220f'); shadow.setAttribute('opacity', '.18');
    curl.setAttribute('fill', `url(#curl-${i % 2 ? 'yellow' : 'white'})`);
    curl.setAttribute('stroke', i % 2 ? '#eedc9f' : '#faf7ed'); curl.setAttribute('stroke-width', '.7');
    const crease = document.createElementNS(svgNS, 'path');
    crease.setAttribute('fill', 'none'); crease.setAttribute('stroke', '#fffaf0');
    crease.setAttribute('stroke-width', '1'); crease.setAttribute('opacity', '.85');
    group.classList.add('paper-fold'); group.dataset.sheet = keys[i];
    group.append(shadow, curl, crease);
    // Lower pages' folded edges are also below higher pages' edges.
    drawing.prepend(group);
    return { group, shadow, curl, crease };
  });
  const gripLayer = document.createElementNS(svgNS, 'g');
  gripLayer.classList.add('fold-grip-layer'); drawing.append(gripLayer);
  let foldShapes = [], grips = [], renderedOrder = "";
  let planes = [], anchors = [], layouts = new Map();
  let w = 1, h = 1, current = 0;
  let poses = pages.map(() => 0);
  let transition = null;
  let geom = {};

  function setInert(page, yes) {
    page.inert = yes; page.toggleAttribute('inert', yes);
    page.setAttribute('aria-hidden', String(yes));
  }
  function targetPoses(index) { return pages.map((_, i) => i < index ? 1 : 0); }
  function geometry() {
    // Compact corner stacks: smaller sheets with closely nested folded faces.
    const mobile = w <= 600;
    const x = mobile ? Math.min(w * .82, 280) : Math.min(Math.max(w * .28, 300), 360);
    const y = mobile ? Math.min(h * .31, 245) : Math.min(h * .30, 250);
    const tx = mobile ? Math.min(w * .78, 265) : Math.min(Math.max(w * .24, 265), 300);
    const ty = mobile ? Math.min(h * .19, 160) : Math.min(Math.max(h * .17, 160), 165);
    return { x, y, tx, ty };
  }
  function clipSheet(a, b, limit) {
    const rect = [[0, 0], [w, 0], [w, h], [0, h]], polygon = [], edge = [];
    const distance = p => a * p[0] + b * p[1] - limit;
    for (let i = 0; i < 4; i++) {
      const p = rect[i], q = rect[(i + 1) % 4], dp = distance(p), dq = distance(q);
      if (dp <= 0) polygon.push(p);
      if ((dp <= 0) !== (dq <= 0)) {
        const t = dp / (dp - dq), hit = [lerp(p[0], q[0], t), lerp(p[1], q[1], t)];
        polygon.push(hit); edge.push(hit);
      }
    }
    return { polygon, edge };
  }
  function normalPlane(a, b, limit) {
    const length = Math.hypot(a, b) || 1;
    return { a: a / length, b: b / length, limit: limit / length };
  }
  function targetPlanes(index) {
    return pages.map((_, i) => {
      const rank = clamp((pages.length - 2 - i) / Math.max(1, pages.length - 2), 0, 1);
      const fraction = i === pages.length - 1 ? 0 : .42 + .58 * rank;
      const cutX = Math.max(1, geom.x * fraction), cutY = Math.max(1, geom.y * fraction);
      if (i >= index) return normalPlane(1 / cutX, 1 / cutY, w / cutX + h / cutY - 1);
      const folded = index === 1 ? 1 : .42 + .58 * i / (index - 1);
      return normalPlane(1 / (geom.tx * folded), 1 / (geom.ty * folded), 1);
    });
  }
  function shapeFor(i, p, plane) {
    const { a, b, limit } = plane;
    const { polygon, edge } = clipSheet(a, b, limit);
    if (edge.length !== 2 || (i === pages.length - 1 && p === 0)) return { polygon };
    const [aPoint, bPoint] = edge;
    const mid = [(aPoint[0] + bPoint[0]) / 2, (aPoint[1] + bPoint[1]) / 2];
    const length = Math.hypot(a, b) || 1, nx = a / length, ny = b / length;
    const edgeLength = Math.hypot(bPoint[0] - aPoint[0], bPoint[1] - aPoint[1]);
    // Keep a visible turned-back face, tucked into the neighboring folds.
    const flex = Math.sin(p * Math.PI);
    const lift = Math.min(w <= 600 ? 100 : 140, Math.max(28, edgeLength * .30)) * (1 + flex * .28);
    const turn = Math.cos(p * Math.PI);
    const tip = [mid[0] - nx * lift * turn, mid[1] - ny * lift * turn];
    const bend = 6 + flex * 20;
    const round = 8 + flex * 15;
    const beforeTip = [lerp(bPoint[0], tip[0], .86), lerp(bPoint[1], tip[1], .86)];
    const afterTip = [lerp(tip[0], aPoint[0], .14), lerp(tip[1], aPoint[1], .14)];
    const path = `M ${aPoint[0]} ${aPoint[1]} Q ${mid[0] + nx * bend} ${mid[1] + ny * bend} ${bPoint[0]} ${bPoint[1]} Q ${lerp(bPoint[0], tip[0], .58) - nx * round} ${lerp(bPoint[1], tip[1], .58) - ny * round} ${beforeTip[0]} ${beforeTip[1]} Q ${tip[0]} ${tip[1]} ${afterTip[0]} ${afterTip[1]} Q ${lerp(tip[0], aPoint[0], .48) - nx * round} ${lerp(tip[1], aPoint[1], .48) - ny * round} ${aPoint[0]} ${aPoint[1]} Z`;
    const segments = [
      [[mid[0] + nx * bend, mid[1] + ny * bend], bPoint],
      [[lerp(bPoint[0], tip[0], .58) - nx * round, lerp(bPoint[1], tip[1], .58) - ny * round], beforeTip],
      [tip, afterTip],
      [[lerp(tip[0], aPoint[0], .48) - nx * round, lerp(tip[1], aPoint[1], .48) - ny * round], aPoint]
    ];
    const outline = [aPoint];
    let from = aPoint;
    for (const [control, to] of segments) {
      for (let step = 1; step <= 12; step++) {
        const t = step / 12, u = 1 - t;
        outline.push([u*u*from[0] + 2*u*t*control[0] + t*t*to[0], u*u*from[1] + 2*u*t*control[1] + t*t*to[1]]);
      }
      from = to;
    }
    return { polygon, edge, path, tip, lift, nx, ny, flex, bend, mid, outline, basis: [aPoint, bPoint, tip], center: [aPoint[0] * .25 + bPoint[0] * .25 + tip[0] * .5, aPoint[1] * .25 + bPoint[1] * .25 + tip[1] * .5] };
  }
  function stackOrder(values) {
    return values.map((_, i) => i).filter(i => values[i] < .5)
      .concat(values.map((_, i) => i).filter(i => values[i] >= .5).reverse());
  }
  function render() {
    // Home's identity and text share the visible sheet pose, in either direction.
    // No final-page class or separate CSS transition can delay the header's fade.
    const reveal = 1 - clamp(poses[0] / .65, 0, 1);
    const homeOpacity = reveal * reveal * (3 - 2 * reveal);
    brand.style.opacity = homeContent.style.opacity = String(homeOpacity);
    brand.style.visibility = homeOpacity === 0 ? 'hidden' : 'visible';
    brand.inert = Boolean(transition) || current !== 0;
    brand.setAttribute('aria-hidden', String(brand.inert));
    // On phones the Home-only header keeps its original position while fading.
    headerNav.style.opacity = String(w <= 600 ? homeOpacity : 1);
    headerNav.style.visibility = w <= 600 ? brand.style.visibility : 'visible';
    headerNav.inert = w <= 600 && homeOpacity === 0;
    // Switch overlap only when a face turns edge-on. Never detach the captured grip.
    const order = stackOrder(poses), signature = order.join(',');
    if (renderedOrder !== signature) {
      for (const i of order) drawing.insertBefore(ribbons[i].group, gripLayer);
      renderedOrder = signature;
    }
    foldShapes = pages.map((_, i) => shapeFor(i, clamp(poses[i], 0, 1), planes[i]));
    for (let i = pages.length - 1; i >= 0; i--) {
      const p = clamp(poses[i], 0, 1), shape = foldShapes[i];
      const { polygon } = shape;
      pages[i].style.clipPath = polygon.length >= 3 ? `polygon(${polygon.map(v => `${v[0]}px ${v[1]}px`).join(',')})` : 'polygon(0 0,0 0,0 0)';
      pages[i].dataset.peel = p.toFixed(6);
      pages[i].querySelector('.note-content').style.visibility = p > .995 ? 'hidden' : 'visible';
      const ribbon = ribbons[i];
      ribbon.group.style.display = shape.path ? '' : 'none';
      if (!shape.path) continue;
      const { path, lift, nx, ny, flex, bend, mid, edge: [aPoint, bPoint] } = shape;
      ribbon.curl.setAttribute('fill', `url(#curl-${(p > .5 ? i : i + 1) % 2 ? 'yellow' : 'white'})`);
      ribbon.curl.setAttribute('d', path); ribbon.shadow.setAttribute('d', path);
      const shadowDistance = 6 + flex * 12;
      ribbon.shadow.setAttribute('opacity', String(.18 + flex * .10));
      ribbon.shadow.setAttribute('transform', `translate(${nx * shadowDistance},${ny * shadowDistance})`);
      ribbon.crease.setAttribute('d', `M ${aPoint[0]} ${aPoint[1]} Q ${mid[0] + nx * bend} ${mid[1] + ny * bend} ${bPoint[0]} ${bPoint[1]}`);
      ribbon.group.dataset.lift = lift.toFixed(2);
    }
    updateGrips();
  }
  function makeCorner(index, isBack, x, y) {
    const button = document.createElement('button');
    button.type = 'button'; button.className = 'peel-tab';
    button.textContent = names[index]; button.dataset.page = keys[index];
    button.setAttribute('aria-label', `${isBack ? 'Bring back' : 'Peel to'} ${names[index]}${Math.abs(index - current) > 1 ? ' and the pages above it' : ''}`);
    button.style.left = `${clamp(x, 39, w - 39)}px`;
    button.style.top = `${clamp(y, 23, h - 32)}px`;
    const sourceFold = isBack ? index : index - 1;
    button.dataset.foldSource = String(sourceFold);
    bindGesture(button, index, isBack);
    const surface = document.createElementNS(svgNS, 'path');
    surface.classList.add('fold-grip'); surface.dataset.page = keys[index];
    surface.setAttribute('fill', 'transparent'); surface.setAttribute('aria-hidden', 'true');
    bindGesture(surface, index, isBack);
    gripLayer.append(surface);
    grips.push({ surface, button, sourceFold, isBack });
    (isBack ? previous : next).append(button);
  }
  function contains(polygon, x, y) {
    let inside = false;
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
      const [xi, yi] = polygon[i], [xj, yj] = polygon[j];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  }
  function layoutFor(index) {
    if (layouts.has(index)) return layouts.get(index);
    const values = targetPoses(index), planes = targetPlanes(index);
    const shapes = pages.map((_, i) => shapeFor(i, values[i], planes[i]));
    const order = stackOrder(values).filter(i => shapes[i].path);
    const labels = [], placed = { back: [], next: [] };
    for (let i = 0; i < pages.length - 1; i++) {
      const shape = shapes[i], isBack = i < index;
      const text = names[isBack ? i : i + 1];
      const x = clamp(shape.center[0], 39, w - 39), y = clamp(shape.center[1], 26, h - 32);
      const neighbors = placed[isBack ? 'back' : 'next'];
      const above = order.slice(order.indexOf(i) + 1).map(j => shapes[j].outline);
      const halfText = text.length * (w <= 600 ? 3 : 3.3) + 3;
      const onOwnFace = (cx, cy) => [[0,0],[-halfText,-8],[halfText,-8],[-halfText,8],[halfText,8]].every(([dx,dy]) => contains(shape.outline, cx+dx, cy+dy) && !above.some(polygon => contains(polygon, cx+dx, cy+dy)));
      const candidates = [];
      const xs = shape.outline.map(p => p[0]), ys = shape.outline.map(p => p[1]);
      for (let cy = Math.max(26, Math.min(...ys)); cy <= Math.min(h-32, Math.max(...ys)); cy += 4) {
        for (let cx = Math.max(39, Math.min(...xs)); cx <= Math.min(w-39, Math.max(...xs)); cx += 4) {
          candidates.push({ x: cx, y: cy, cost: (cx-x)**2 + (cy-y)**2 });
        }
      }
      candidates.sort((a,b) => a.cost - b.cost);
      const last = neighbors.at(-1), labelWidth = w <= 600 ? 58 : 64;
      const ordered = c => !last || (c.x > last.x + 12 && c.y > last.y + 20);
      const separated = c => !neighbors.some(p => Math.abs(c.x-p.x) < labelWidth+2 && Math.abs(c.y-p.y) < 45);
      const position = candidates.find(c => ordered(c) && separated(c) && onOwnFace(c.x,c.y)) || candidates.find(c => ordered(c) && onOwnFace(c.x,c.y)) || { x, y };
      const [origin, edge, tip] = shape.basis;
      const ex = edge[0]-origin[0], ey = edge[1]-origin[1], tx = tip[0]-origin[0], ty = tip[1]-origin[1];
      const det = ex*ty-ey*tx;
      labels[i] = { ...position, onOwnFace: onOwnFace(position.x,position.y), anchor: {
        u: ((position.x-origin[0])*ty-(position.y-origin[1])*tx)/det,
        v: (ex*(position.y-origin[1])-ey*(position.x-origin[0]))/det
      } };
      neighbors.push(position);
    }
    const layout = { poses: values, planes, labels };
    layouts.set(index, layout);
    return layout;
  }
  function updateGrips() {
    for (const grip of grips) {
      const i = grip.sourceFold, shape = foldShapes[i];
      if (!shape?.path) continue;
      grip.surface.setAttribute('d', shape.path);
      const [origin, edge, tip] = shape.basis, anchor = anchors[i];
      const position = {
        x: origin[0] + anchor.u * (edge[0]-origin[0]) + anchor.v * (tip[0]-origin[0]),
        y: origin[1] + anchor.u * (edge[1]-origin[1]) + anchor.v * (tip[1]-origin[1])
      };
      // Both sides of a sheet change their label as the paper turns edge-on,
      // rather than relabelling and repositioning after the animation ends.
      grip.button.textContent = names[poses[i] >= .5 ? i : i + 1];
      grip.button.style.left = `${position.x}px`; grip.button.style.top = `${position.y}px`;
      grip.button.style.opacity = String(Math.min(1, Math.abs(Math.cos(poses[i] * Math.PI)) * 5));
      if (!transition) grip.button.dataset.onOwnFace = String(layoutFor(current).labels[i].onOwnFace);
    }
    if (!transition) for (const i of stackOrder(poses)) {
      for (const grip of grips) if (grip.sourceFold === i) gripLayer.append(grip.surface);
    }
  }
  function snapshot() {
    return { poses: [...poses], planes: planes.map(p => ({...p})), anchors: anchors.map(a => ({...a})) };
  }
  function stateFor(index) {
    const layout = layoutFor(index);
    return { poses: layout.poses, planes: layout.planes, anchors: layout.labels.map(label => label.anchor) };
  }
  function applyBetween(from, to, progress) {
    poses = from.poses.map((p, i) => lerp(p, to.poses[i], progress));
    // Normalize before interpolation: every sheet in a moving group shares a
    // direction and keeps its relative crease offset throughout the turn.
    planes = from.planes.map((p, i) => normalPlane(lerp(p.a, to.planes[i].a, progress), lerp(p.b, to.planes[i].b, progress), lerp(p.limit, to.planes[i].limit, progress)));
    anchors = from.anchors.map((a, i) => ({ u: lerp(a.u, to.anchors[i].u, progress), v: lerp(a.v, to.anchors[i].v, progress) }));
  }
  function bindGesture(surface, index, isBack) {
    let drag = false, moved = false, startX = 0, startY = 0;
    surface.addEventListener('pointerdown', e => {
      if (e.button !== 0 || transition) return;
      drag = true; moved = false; startX = e.clientX; startY = e.clientY;
      e.preventDefault(); surface.setPointerCapture(e.pointerId);
    });
    surface.addEventListener('pointermove', e => {
      if (!drag || !isMotionEnabled()) return;
      const dx = (e.clientX - startX) * (isBack ? 1 : -1);
      const dy = (e.clientY - startY) * (isBack ? 1 : -1);
      if (Math.hypot(e.clientX - startX, e.clientY - startY) > 5) moved = true;
      if (!moved) return;
      if (!transition) start(index, false, true);
      const distance = dx * .7 + dy * .7;
      transition.progress = clamp(distance / Math.min(w * .55, h * .5), 0, 1);
      const eased = transition.progress * transition.progress * (3 - 2 * transition.progress);
      applyBetween(transition.fromState, transition.toState, eased);
      render();
    });
    const release = (e, cancelled = false) => {
      if (!drag) return;
      drag = false;
      if (surface.hasPointerCapture(e.pointerId)) surface.releasePointerCapture(e.pointerId);
      if (moved && transition) {
        const commit = !cancelled && transition.progress > .18;
        transition.dragging = false;
        transition.end = commit ? 1 : 0;
        transition.updateUrl = commit;
        prepareSettlement(transition);
        request();
      }
    };
    surface.addEventListener('pointerup', e => release(e));
    surface.addEventListener('pointercancel', e => { release(e, true); moved = true; });
    surface.addEventListener('click', e => {
      if (moved && e.detail !== 0) { moved = false; e.preventDefault(); return; }
      go(keys[index]);
    });
  }
  function controls() {
    previous.replaceChildren(); next.replaceChildren(); gripLayer.replaceChildren(); grips = [];
    deck.classList.toggle('has-history', current > 0);
    deck.dataset.currentPage = keys[current];
    const countBack = current;
    for (let i = 0; i < current; i++) {
      const middle = (i + .5) / countBack;
      makeCorner(i, true, geom.tx * middle * .7, geom.ty * middle * .3);
    }
    // Future corner positions use the same diagonal bands as the visible sheets.
    for (let i = current + 1; i < pages.length; i++) {
      const upper = (pages.length - i) / (pages.length - 1);
      const lower = (pages.length - 1 - i) / (pages.length - 1);
      const middle = (upper + lower) / 2;
      makeCorner(i, false, w - geom.x * middle * .55, h - geom.y * middle * .45);
    }
    for (const link of deck.querySelectorAll('[data-stack-nav]')) {
      if (link.dataset.stackNav === keys[current]) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
    document.querySelector('.skip-link').setAttribute('href', `#note-${keys[current]}`);
    pages.forEach((page, i) => setInert(page, i !== current));
    updateGrips();
  }
  function complete(t) {
    current = t.end === 1 ? t.to : t.from;
    applyBetween(stateFor(current), stateFor(current), 1);
    const update = t.updateUrl && t.end === 1;
    transition = null;
    deck.removeAttribute('aria-busy'); controls(); render();
    if (update) {
      const hash = current ? `#${keys[current]}` : '';
      if (location.hash !== hash) history.pushState(null, '', location.pathname + location.search + hash);
    }
    status.textContent = `${names[current]} page. ${current} visited ${current === 1 ? 'page' : 'pages'} above; ${pages.length - 1 - current} below.`;
    // The content region receives focus so PageDown/arrow keys can scroll a long note.
    pages[current].querySelector('.note-content').focus({ preventScroll: true });
  }
  const peelEase = t => t * t * t * (t * (t * 6 - 15) + 10);
  function prepareSettlement(t) {
    t.settleFrom = snapshot();
    t.settleTo = t.end === 1 ? t.toState : stateFor(t.from);
    t.settleProgress = t.progress;
    t.elapsed = 0;
    const travel = Math.max(...t.settleTo.poses.map((p, i) => Math.abs(p - poses[i])));
    const sheets = t.settleTo.poses.filter((p, i) => Math.abs(p - poses[i]) > .001).length;
    // A deliberate turn, with a little more room when several sheets move together.
    t.duration = Math.max(400, (1500 + Math.min(2, Math.max(0, sheets - 1)) * 100) * Math.pow(travel, .6));
  }
  const request = animate(dt => {
    if (!transition) return false;
    const t = transition;
    if (t.dragging) return false;
    t.elapsed += dt * (1000 / 60);
    const time = isMotionEnabled() ? clamp(t.elapsed / t.duration, 0, 1) : 1;
    const eased = peelEase(time);
    t.progress = lerp(t.settleProgress, t.end, eased);
    applyBetween(t.settleFrom, t.settleTo, eased);
    render();
    if (time === 1) { complete(t); return false; }
    return true;
  });
  function start(index, updateUrl = true, dragging = false) {
    transition = { from: current, to: index, fromState: snapshot(), toState: stateFor(index), progress: 0, end: 1, updateUrl, dragging };
    pages.forEach(page => setInert(page, true));
    deck.setAttribute('aria-busy', 'true');
    if (!dragging) { prepareSettlement(transition); request(); }
  }
  function go(key, { updateUrl = true } = {}) {
    const index = keys.indexOf(key);
    if (index < 0 || (index === current && !transition) || (transition?.to === index && !transition.dragging)) return;
    start(index, updateUrl);
  }
  function resize() {
    const rect = deck.getBoundingClientRect();
    const oldW = w, oldH = h;
    w = rect.width; h = rect.height; geom = geometry();
    // On desktop the rail uses the sheet's height independently of the Work scroll area.
    // Return it to reading flow on smaller screens; moving the same node retains its links.
    const timelineParent = w > 960 ? workPage : workProfile;
    if (workTimeline.parentElement !== timelineParent) timelineParent.append(workTimeline);
    layouts.clear();
    if (transition) {
      planes = planes.map(p => normalPlane(p.a * oldW / w, p.b * oldH / h, p.limit));
      transition.fromState = snapshot(); transition.toState = stateFor(transition.to);
      transition.progress = 0;
      if (!transition.dragging) prepareSettlement(transition);
    } else applyBetween(stateFor(current), stateFor(current), 1);
    drawing.setAttribute('viewBox', `0 0 ${w} ${h}`);
    render(); if (!transition) controls();
  }
  new ResizeObserver(resize).observe(deck);
  resize();
  return { go, currentKey: () => keys[current], setMotion() { if (transition && !transition.dragging) request(); } };
};
