'use strict';
/* Loose grains: a brush displaces particles, which settle back without magnetic alignment. */
window.createGrainSand = ({ animate, isMotionEnabled, fitCanvas }) => {
  const stage = document.querySelector('.sand-field');
  const canvas = document.getElementById('grain-canvas');
  const dot = document.querySelector('.sand-cursor');
  let ctx, w = 1, h = 1, particles = [], brush = null;
  let last = null;
  const random = (() => { let seed = 821; return () => { seed = (1664525 * seed + 1013904223) >>> 0; return seed / 4294967296; }; })();
  const seeds = Array.from({ length: 42000 }, () => ({ u: random(), v: random(), size: .85 + random() * .95, tone: Math.floor(random() * 6) }));
  const palette = ['#cbb17d', '#ab8a53', '#dcc694', '#866435', '#bd9e68', '#f2dfb8'];
  const request = animate(dt => {
    let moving = false;
    if (brush && isMotionEnabled()) {
      for (const p of particles) {
        const dx = p.x - brush.x, dy = p.y - brush.y;
        const distance = Math.hypot(dx, dy);
        if (distance >= brush.radius) continue;
        const falloff = Math.pow(1 - distance / brush.radius, 2);
        const normalX = distance > .1 ? dx / distance : .5;
        const normalY = distance > .1 ? dy / distance : .5;
        p.vx += (normalX * 4.7 + brush.dx * .22) * falloff;
        p.vy += (normalY * 4.7 + brush.dy * .22) * falloff;
      }
      brush = null;
    }
    for (const p of particles) {
      if (!isMotionEnabled()) { p.x = p.ox; p.y = p.oy; p.vx = p.vy = 0; }
      else {
        p.vx = (p.vx + (p.ox - p.x) * .006 * dt) * Math.pow(.86, dt);
        p.vy = (p.vy + (p.oy - p.y) * .006 * dt) * Math.pow(.86, dt);
        p.x += p.vx * dt; p.y += p.vy * dt;
        if (Math.abs(p.vx) + Math.abs(p.vy) + Math.abs(p.ox - p.x) + Math.abs(p.oy - p.y) > .1) moving = true;
        else { p.x = p.ox; p.y = p.oy; p.vx = p.vy = 0; }
      }
    }
    ctx.clearRect(0, 0, w, h);
    // Slight contact shadows make each grain visible without altering its motion.
    ctx.beginPath();
    for (const p of particles) ctx.rect(p.x + .35, p.y + .45, p.size, p.size * .72);
    ctx.fillStyle = 'rgba(89,65,32,.17)'; ctx.fill();
    // Tone batches keep the material uniform beneath every element of the page.
    for (let tone = 0; tone < palette.length; tone++) {
      ctx.beginPath();
      for (const p of particles) if (p.tone === tone) ctx.rect(p.x, p.y, p.size, p.size * .72);
      ctx.fillStyle = palette[tone]; ctx.fill();
    }
    return moving && isMotionEnabled();
  });
  function resize() {
    const r = stage.getBoundingClientRect(); w = r.width; h = r.height;
    ctx = fitCanvas(canvas, w, h);
    const count = Math.round(Math.min(42000, Math.max(11000, w * h / 28)));
    particles = seeds.slice(0, count).map(p => ({ ...p, x: p.u * w, y: p.v * h, ox: p.u * w, oy: p.v * h, vx: 0, vy: 0 }));
    last = brush = null; request();
  }
  window.addEventListener('pointermove', e => {
    if (!isMotionEnabled()) return;
    const r = stage.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    const dx = last ? Math.max(-30, Math.min(30, x - last.x)) : 0;
    const dy = last ? Math.max(-30, Math.min(30, y - last.y)) : 0;
    brush = { x, y, dx, dy, radius: e.buttons ? 85 : 56 };
    last = { x, y };
    dot.style.left = `${x}px`; dot.style.top = `${y}px`; dot.style.opacity = '1';
    request();
  });
  const leave = () => { last = brush = null; dot.style.opacity = '0'; };
  document.documentElement.addEventListener('pointerleave', leave);
  window.addEventListener('pointercancel', leave);
  window.addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') leave(); });
  window.addEventListener('blur', leave);
  new ResizeObserver(resize).observe(stage); resize();
  return { setMotion(on) { if (!on) leave(); request(); } };
};
