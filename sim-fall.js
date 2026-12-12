/* =========================================================
   Свободное падение — fall.html
   Резкий свайп = бросок. Поле не сужается при росте h.
   ========================================================= */
(function () {
  'use strict';
  const { $, getCanvasPos, isInside, createTaskRunner, renderProgressUI, bindResetProgress } = window.PL;

  const canvas = $('#canvas');
  const ctx = canvas.getContext('2d');

  const S = {
    h: 20,
    g: 9.8,
    x: 0,             // позиция вбок (м)
    y: 0,
    vx: 0,
    vy: 0,
    t: 0,
    running: false,
    landed: false,
    dragging: false,
    dragStartX: 0,
    dragStartY: 0,
    samples: [],
    topY: 60,
    groundY: 420,
    trail: [],
  };

  // ---- Ключевое: граница поля в пикселях, а не в метрах ----
  const FIELD_MARGIN = 80;          // отступ от краёв canvas (px) — где стоят «стенки»
  const SWIPE_WINDOW = 0.09;
  const SWIPE_MIN_SPEED = 3.5;
  const SWIPE_MAX_AGE = 0.25;

  // Границы поля в пикселях (одинаковые всегда)
  function getFieldBounds() {
    return {
      left: FIELD_MARGIN,
      right: canvas.width - FIELD_MARGIN,
      top: S.topY,
      bottom: S.groundY,
    };
  }

  // Перевод px ↔ м вбок — зависит от ширины поля, не от h
  function getXScale() {
    const b = getFieldBounds();
    // В поле ровно ±1 «условная единица». Переводим 1 м в px так,
    // чтобы ±MAX_X метров умещались от центра до стенки.
    // Но MAX_X мы задаём в метрах фиксированно, а px/м считаем от поля.
    // Проще: pxPerMeterX = (right - left) / (2 * MAX_X_PX_UNITS)
    // Возьмём MAX_X_METERS = 10 — поле вбок фиксировано 10 м в каждую сторону.
    return (b.right - b.left) / (2 * 10);
  }
  const MAX_X_METERS = 10;

  function reset() {
    S.x = 0; S.y = 0; S.vx = 0; S.vy = 0; S.t = 0;
    S.running = false; S.landed = false; S.dragging = false;
    S.samples = []; S.trail = [];
    canvas.classList.remove('dragging');
    updateLabels();
  }

  function updateLabels() {
    const hVal = $('#hVal'), gVal = $('#gVal');
    const timeLive = $('#timeLive'), velLive = $('#velLive');
    if (hVal) hVal.textContent = S.h.toFixed(0);
    if (gVal) gVal.textContent = S.g.toFixed(1);
    const t = Math.sqrt(2 * S.h / S.g);
    if (timeLive) timeLive.textContent = t.toFixed(2);
    if (velLive) velLive.textContent = (S.g * t).toFixed(1);
  }

  $('#hSlider')?.addEventListener('input', (e) => { S.h = +e.target.value; reset(); });
  $('#gSlider')?.addEventListener('input', (e) => { S.g = +e.target.value; reset(); });
  $('#resetBtn')?.addEventListener('click', reset);
  $('#throwBtn')?.addEventListener('click', () => {
    S.running = true; S.landed = false;
    S.vx = 0; S.vy = 0; S.t = 0; S.trail = [];
  });

  function getScale() {
    // Y-масштаб — от высоты h, X-масштаб — фиксированный
    const pxPerMeterY = (S.groundY - S.topY) / S.h;
    const pxPerMeterX = getXScale();
    return { pxPerMeterX, pxPerMeterY };
  }

  function getBall() {
    const { pxPerMeterX, pxPerMeterY } = getScale();
    const b = getFieldBounds();
    const cx = (b.left + b.right) / 2;
    return {
      bx: cx + S.x * pxPerMeterX,
      by: S.topY + S.y * pxPerMeterY,
      r: 22,
      cx,
    };
  }

  // ---- Drag ----
  canvas.addEventListener('pointerdown', (e) => {
    const p = getCanvasPos(canvas, e);
    const { bx, by, r } = getBall();
    if (!isInside(p.x, p.y, bx, by, r + 18)) return;
    S.dragging = true;
    S.running = false;
    S.landed = false;
    canvas.classList.add('dragging');
    try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
    S.dragStartX = p.x;
    S.dragStartY = p.y;
    const now = performance.now() / 1000;
    S.samples = [{ x: p.x, y: p.y, t: now }];
    e.preventDefault();
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!S.dragging) return;
    const p = getCanvasPos(canvas, e);
    const { pxPerMeterX, pxPerMeterY } = getScale();
    const { cx } = getBall();
    const b = getFieldBounds();

    // позиция в мире
    let xPx = p.x - cx;
    let yPx = p.y - S.topY;

    // ограничение по полю (не выходим за стенки)
    const maxXPx = (b.right - cx);
    xPx = Math.max(-maxXPx, Math.min(maxXPx, xPx));
    yPx = Math.max(0, Math.min(S.groundY - S.topY, yPx));

    S.x = xPx / pxPerMeterX;
    S.y = yPx / pxPerMeterY;

    const now = performance.now() / 1000;
    S.samples.push({ x: p.x, y: p.y, t: now });
    while (S.samples.length > 2 && now - S.samples[0].t > 0.4) S.samples.shift();

    e.preventDefault();
  });

  function computeSwipeVelocity() {
    const now = performance.now() / 1000;
    if (S.samples.length < 2) return { vx: 0, vy: 0, isSwipe: false };
    const last = S.samples[S.samples.length - 1];
    if (now - last.t > SWIPE_MAX_AGE) return { vx: 0, vy: 0, isSwipe: false };

    let firstIdx = S.samples.length - 1;
    for (let i = S.samples.length - 1; i >= 0; i--) {
      if (last.t - S.samples[i].t <= SWIPE_WINDOW) firstIdx = i;
      else break;
    }
    const first = S.samples[firstIdx];
    const dt = last.t - first.t;
    if (dt < 0.02) return { vx: 0, vy: 0, isSwipe: false };

    const { pxPerMeterX, pxPerMeterY } = getScale();
    let vx = (last.x - first.x) / dt / pxPerMeterX / 4;
    let vy = (last.y - first.y) / dt / pxPerMeterY / 4;
    vx = Math.max(-25, Math.min(25, vx));
    vy = Math.max(-30, Math.min(30, vy));
    const speed = Math.sqrt(vx * vx + vy * vy);
    return { vx, vy, isSwipe: speed >= SWIPE_MIN_SPEED };
  }

  function endDrag(e) {
    if (!S.dragging) return;
    S.dragging = false;
    canvas.classList.remove('dragging');
    try {
      if (e && canvas.hasPointerCapture?.(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
    } catch (_) {}

    const { vx, vy, isSwipe } = computeSwipeVelocity();
    if (isSwipe) { S.vx = vx; S.vy = vy; }
    else { S.vx = 0; S.vy = 0; }

    if (S.y >= S.h - 0.01) S.y = S.h - 0.01;
    S.running = true;
    S.landed = false;
    S.t = 0;
    S.trail = [];
    S.samples = [];
  }
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  canvas.addEventListener('lostpointercapture', endDrag);

  function step(dt) {
    if (!S.running || S.dragging) return;
    S.vy += S.g * dt;
    S.x += S.vx * dt;
    S.y += S.vy * dt;
    S.t += dt;

    // стенки в метрах
    if (S.x > MAX_X_METERS) { S.x = MAX_X_METERS; S.vx = -Math.abs(S.vx) * 0.6; }
    if (S.x < -MAX_X_METERS) { S.x = -MAX_X_METERS; S.vx = Math.abs(S.vx) * 0.6; }

    if (S.y >= S.h) {
      S.y = S.h;
      if (Math.abs(S.vy) < 1.5) {
        S.vy = 0; S.vx *= 0.85;
        if (Math.abs(S.vx) < 0.3) { S.vx = 0; S.landed = true; S.running = false; }
      } else {
        S.vy = -Math.abs(S.vy) * 0.45;
      }
    }
    if (S.y < 0) { S.y = 0; S.vy = Math.abs(S.vy) * 0.4; }

    const lastPt = S.trail[S.trail.length - 1];
    if (!lastPt || Math.abs(S.x - lastPt.x) + Math.abs(S.y - lastPt.y) > 0.1) {
      S.trail.push({ x: S.x, y: S.y });
      if (S.trail.length > 400) S.trail.shift();
    }
  }

  function drawGrid(W, H) {
    ctx.fillStyle = '#0A1A2F';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(62,146,204,0.10)';
    ctx.lineWidth = 1;
    const gs = 32;
    for (let x = 0; x <= W; x += gs) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 0; y <= H; y += gs) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  }

  function draw() {
    const W = canvas.width, H = canvas.height;
    drawGrid(W, H);

    const b = getFieldBounds();
    const { bx, by, r } = getBall();
    const { pxPerMeterX, pxPerMeterY } = getScale();

    // Земля
    ctx.fillStyle = '#5DA9DD';
    ctx.fillRect(0, S.groundY, W, 5);
    ctx.fillStyle = '#1F5C8B';
    ctx.fillRect(0, S.groundY + 5, W, 20);

    // Стенки — на фиксированных px-координатах, не сужаются
    ctx.fillStyle = 'rgba(93,169,221,0.20)';
    ctx.fillRect(b.left - 4, b.top, 4, b.bottom - b.top);
    ctx.fillRect(b.right, b.top, 4, b.bottom - b.top);

    // Шкала высоты
    ctx.beginPath();
    ctx.moveTo(80, S.topY);
    ctx.lineTo(80, S.groundY);
    ctx.setLineDash([5, 8]);
    ctx.strokeStyle = 'rgba(168,203,232,0.4)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = '#A8CBE8';
    ctx.font = '600 13px Inter, sans-serif';
    ctx.fillText(`${S.h} м`, 22, S.topY + 4);
    ctx.fillText('0 м', 22, S.groundY + 4);

    if (S.trail.length > 1) {
      ctx.beginPath();
      S.trail.forEach((pt, i) => {
        const tx = b.left + (b.right - b.left) / 2 + pt.x * pxPerMeterX;
        const ty = S.topY + pt.y * pxPerMeterY;
        if (i === 0) ctx.moveTo(tx, ty); else ctx.lineTo(tx, ty);
      });
      ctx.strokeStyle = 'rgba(245,176,65,0.55)';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 6]);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Стартовая линия
    ctx.beginPath();
    ctx.moveTo(bx - 30, S.topY);
    ctx.lineTo(bx + 30, S.topY);
    ctx.strokeStyle = '#5DA9DD';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Вектор скорости
    if (S.running || Math.abs(S.vx) + Math.abs(S.vy) > 0.5) {
      const speed = Math.sqrt(S.vx * S.vx + S.vy * S.vy);
      if (speed > 0.5) {
        const k = 6;
        const endX = bx + (S.vx * k) * (pxPerMeterX / pxPerMeterY);
        const endY = by + S.vy * k;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(endX, endY);
        ctx.strokeStyle = '#F5B041';
        ctx.lineWidth = 3;
        ctx.stroke();
        const angle = Math.atan2(endY - by, endX - bx);
        ctx.beginPath();
        ctx.moveTo(endX, endY);
        ctx.lineTo(endX - 10 * Math.cos(angle - 0.4), endY - 10 * Math.sin(angle - 0.4));
        ctx.lineTo(endX - 10 * Math.cos(angle + 0.4), endY - 10 * Math.sin(angle + 0.4));
        ctx.closePath();
        ctx.fillStyle = '#F5B041';
        ctx.fill();
      }
    }

    const grad = ctx.createRadialGradient(bx - 6, by - 6, 4, bx, by, r);
    grad.addColorStop(0, '#F8C471');
    grad.addColorStop(1, '#B9770E');
    ctx.beginPath();
    ctx.arc(bx, by, r, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = S.dragging ? '#F5B041' : '#A8CBE8';
    ctx.lineWidth = S.dragging ? 4 : 2;
    ctx.stroke();

    if (!S.dragging) {
      ctx.beginPath();
      ctx.arc(bx, by, r + 14, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(245,176,65,0.5)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 5]);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    const vTotal = Math.sqrt(S.vx * S.vx + S.vy * S.vy);
    ctx.fillStyle = '#EAF2F8';
    ctx.font = '700 15px "Space Grotesk", sans-serif';
    ctx.fillText(`t = ${S.t.toFixed(2)} с`, W - 200, H - 24);
    ctx.fillText(`v = ${vTotal.toFixed(1)} м/с`, W - 200, H - 50);
    ctx.fillText(`h = ${Math.max(0, S.h - S.y).toFixed(1)} м`, W - 200, H - 76);

    if (S.dragging) {
      ctx.fillStyle = '#F5B041';
      ctx.font = '700 13px Inter, sans-serif';
      ctx.fillText('● дёрни и отпусти — полетит с силой', W - 340, 30);
    }
  }

  let last = null;
  function loop(ts) {
    if (last === null) last = ts;
    let dt = (ts - last) / 1000;
    last = ts;
    if (dt > 0.05) dt = 0.05;
    step(dt);
    draw();
    requestAnimationFrame(loop);
  }

  const tasks = [
    {
      title: 'Высоту увеличили в 4 раза',
      text: 'Тело падает с высоты h. Как изменится время падения, если высоту увеличить в 4 раза?',
      options: [
        { text: 'Увеличится в 2 раза', correct: true },
        { text: 'Увеличится в 4 раза', correct: false },
        { text: 'Уменьшится в 2 раза', correct: false },
        { text: 'Не изменится', correct: false },
      ],
      explanation: [
        'Формула времени падения: t = √(2h/g).',
        'Время пропорционально корню из высоты: t ~ √h.',
        'Высота увеличилась в 4 раза → √4 = 2.',
        'Время увеличится в 2 раза.',
      ],
    },
    {
      title: 'Скорость у земли',
      text: 'Тело падает с высоты 20 м без начальной скорости (g ≈ 10 м/с²). Какова скорость у земли?',
      options: [
        { text: '10 м/с', correct: false },
        { text: '20 м/с', correct: true },
        { text: '40 м/с', correct: false },
        { text: '200 м/с', correct: false },
      ],
      explanation: ['v = √(2gh).', 'v = √(2 · 10 · 20) = √400.', 'v = 20 м/с.'],
    },
    {
      title: 'Свободное падение с 5 м',
      text: 'Тело падает с высоты 5 м без начальной скорости (g ≈ 10 м/с²). Сколько секунд оно падает?',
      options: [
        { text: '0,5 с', correct: false },
        { text: '1 с', correct: true },
        { text: '2 с', correct: false },
        { text: '5 с', correct: false },
      ],
      explanation: ['t = √(2h/g).', 't = √(2 · 5 / 10) = √1.', 't = 1 с.'],
    },
    {
      title: 'Гравитация на Луне',
      text: 'Тело падает с одной и той же высоты на Земле и на Луне. На Луне g в 6 раз меньше. Как изменится время падения на Луне?',
      options: [
        { text: 'Уменьшится в 6 раз', correct: false },
        { text: 'Увеличится в 6 раз', correct: false },
        { text: 'Увеличится в √6 ≈ 2,45 раза', correct: true },
        { text: 'Не изменится', correct: false },
      ],
      explanation: [
        't = √(2h/g). Время обратно пропорционально √g.',
        'g уменьшилась в 6 раз → √6 ≈ 2,45.',
        'Время увеличится в √6 ≈ 2,45 раза.',
      ],
    },
    {
      title: 'Путь за первую секунду',
      text: 'Тело падает без начальной скорости (g ≈ 10 м/с²). Какой путь оно пройдёт за первую секунду?',
      options: [
        { text: '5 м', correct: true },
        { text: '10 м', correct: false },
        { text: '20 м', correct: false },
        { text: '2,5 м', correct: false },
      ],
      explanation: [
        'h = g·t²/2.',
        'h = 10 · 1² / 2 = 5.',
        'За первую секунду — 5 м (за вторую — 15 м, всего 20 м за 2 с).',
      ],
    },
  ];

  createTaskRunner('fall', tasks);
  renderProgressUI();
  bindResetProgress();
  reset();
  requestAnimationFrame(loop);
})();