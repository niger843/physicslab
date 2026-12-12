/* =========================================================
   Маятник — pendulum.html
   Тянешь шар — можно и качнуть, и натянуть/укоротить нить
   ========================================================= */
(function () {
  'use strict';
  const { $, getCanvasPos, isInside, createTaskRunner, renderProgressUI, bindResetProgress } = window.PL;

  const canvas = $('#canvas');
  const ctx = canvas.getContext('2d');

  const S = {
    L: 1.0,
    angle0: 30,
    g: 9.8,
    theta: 30 * Math.PI / 180,
    omega: 0,
    dragging: false,
    pxPerMeter: 170,
  };

  const L_MIN = 0.2;
  const L_MAX = 2.5;

  const PIVOT = { x: 0, y: 60 };

  function reset() {
    S.theta = S.angle0 * Math.PI / 180;
    S.omega = 0;
    S.dragging = false;
    canvas.classList.remove('dragging');
    updateLabels();
  }

  function updateLabels() {
    const lenVal = $('#lenVal');
    const angVal = $('#angVal');
    const gravVal = $('#gravVal');
    const periodLive = $('#periodLive');
    if (lenVal) lenVal.textContent = S.L.toFixed(2);
    if (angVal) angVal.textContent = Math.round(S.angle0);
    if (gravVal) gravVal.textContent = S.g.toFixed(1);
    if (periodLive) {
      const T = 2 * Math.PI * Math.sqrt(S.L / S.g);
      periodLive.textContent = T.toFixed(2);
    }
    // синхронизируем ползунок длины с текущей L
    const lenSlider = $('#lenSlider');
    if (lenSlider && +lenSlider.value !== +S.L.toFixed(2)) {
      lenSlider.value = S.L.toFixed(2);
    }
  }

  function getBob() {
    const lenPx = S.L * S.pxPerMeter;
    return {
      px: PIVOT.x,
      py: PIVOT.y,
      lenPx,
      bx: PIVOT.x + Math.sin(S.theta) * lenPx,
      by: PIVOT.y + Math.cos(S.theta) * lenPx,
      r: 26,
    };
  }

  $('#lenSlider')?.addEventListener('input', (e) => {
    S.L = +e.target.value;
    updateLabels();
  });
  $('#angSlider')?.addEventListener('input', (e) => { S.angle0 = +e.target.value; reset(); });
  $('#gravSlider')?.addEventListener('input', (e) => { S.g = +e.target.value; updateLabels(); });
  $('#resetBtn')?.addEventListener('click', reset);

  // ---- Drag: угол + длина одновременно ----
  canvas.addEventListener('pointerdown', (e) => {
    const p = getCanvasPos(canvas, e);
    const { bx, by, r } = getBob();
    if (!isInside(p.x, p.y, bx, by, r + 18)) return;
    S.dragging = true;
    S.omega = 0;
    canvas.classList.add('dragging');
    try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
    e.preventDefault();
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!S.dragging) return;
    const p = getCanvasPos(canvas, e);
    const dx = p.x - PIVOT.x;
    const dy = p.y - PIVOT.y;
    // если совсем рядом с подвесом — не даём «прыгать» углу
    if (dx * dx + dy * dy < 25) return;

    // угол от вертикали вниз
    S.theta = Math.atan2(dx, dy);

    // длина нити = расстояние от подвеса до пальца
    const distPx = Math.sqrt(dx * dx + dy * dy);
    let newL = distPx / S.pxPerMeter;
    // ограничение диапазона
    newL = Math.max(L_MIN, Math.min(L_MAX, newL));
    S.L = newL;
    updateLabels();

    e.preventDefault();
  });

  function endDrag(e) {
    if (!S.dragging) return;
    S.dragging = false;
    canvas.classList.remove('dragging');
    try {
      if (e && canvas.hasPointerCapture?.(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
    } catch (_) {}
  }
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  canvas.addEventListener('lostpointercapture', endDrag);

  function step(dt) {
    if (S.dragging) return;
    const alpha = -(S.g / S.L) * Math.sin(S.theta);
    S.omega += alpha * dt;
    S.omega *= 0.9994;
    S.theta += S.omega * dt;
    if (S.theta > Math.PI) S.theta -= 2 * Math.PI;
    if (S.theta < -Math.PI) S.theta += 2 * Math.PI;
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
    PIVOT.x = W / 2;
    PIVOT.y = 60;
    drawGrid(W, H);

    const { px, py, lenPx, bx, by, r } = getBob();

    ctx.fillStyle = '#A8CBE8';
    ctx.fillRect(px - 80, py - 14, 160, 8);
    ctx.fillStyle = '#3E92CC';
    ctx.beginPath();
    ctx.arc(px, py, 8, 0, Math.PI * 2);
    ctx.fill();

    ctx.setLineDash([5, 8]);
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px, py + L_MAX * S.pxPerMeter + 40);
    ctx.strokeStyle = 'rgba(168,203,232,0.25)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.setLineDash([]);

    // нить
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(bx, by);
    ctx.strokeStyle = '#5DA9DD';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // шар
    const grad = ctx.createRadialGradient(bx - 8, by - 8, 6, bx, by, r);
    grad.addColorStop(0, '#8CC4E8');
    grad.addColorStop(1, '#1F5C8B');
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
      ctx.strokeStyle = 'rgba(93,169,221,0.5)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 5]);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // угол
    const thetaDeg = S.theta * 180 / Math.PI;
    if (Math.abs(thetaDeg) < 80) {
      const start = Math.PI / 2;
      const end = Math.PI / 2 + S.theta;
      ctx.beginPath();
      ctx.arc(px, py, 70, Math.min(start, end), Math.max(start, end));
      ctx.strokeStyle = '#F5B041';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }

    // подписи
    ctx.fillStyle = '#EAF2F8';
    ctx.font = '700 15px "Space Grotesk", sans-serif';
    ctx.fillText(`θ = ${Math.round(thetaDeg)}°`, 20, H - 24);
    ctx.fillText(`L = ${S.L.toFixed(2)} м`, 20, H - 50);

    if (S.dragging) {
      ctx.fillStyle = '#F5B041';
      ctx.font = '700 13px Inter, sans-serif';
      ctx.fillText('● тяни от центра — натяни нить', W - 300, 30);
    }
  }

  let last = null;
  function loop(ts) {
    if (last === null) last = ts;
    let dt = (ts - last) / 1000;
    last = ts;
    if (dt > 0.05) dt = 0.05;
    const sub = 4;
    for (let i = 0; i < sub; i++) step(dt / sub);
    draw();
    requestAnimationFrame(loop);
  }

  // ---- Задачи (5 штук) ----
  const tasks = [
    {
      title: 'Длину нити увеличили в 4 раза',
      text: 'Маятник имеет период 1 с. Как изменится период, если длину нити увеличить в 4 раза?',
      options: [
        { text: 'Уменьшится в 2 раза', correct: false },
        { text: 'Увеличится в 2 раза', correct: true },
        { text: 'Увеличится в 4 раза', correct: false },
        { text: 'Не изменится', correct: false },
      ],
      explanation: [
        'Формула периода: T = 2π√(L/g).',
        'Период пропорционален корню из длины: T ~ √L.',
        'Длина увеличилась в 4 раза → √4 = 2.',
        'Значит, период увеличится в 2 раза.',
      ],
    },
    {
      title: 'Гравитация на Луне',
      text: 'Маятник на Земле имеет период 2 с. Каким станет период на Луне, где g примерно в 6 раз меньше?',
      options: [
        { text: 'Уменьшится примерно в 2,45 раза', correct: false },
        { text: 'Увеличится примерно в 2,45 раза', correct: true },
        { text: 'Не изменится', correct: false },
        { text: 'Увеличится в 6 раз', correct: false },
      ],
      explanation: [
        'T = 2π√(L/g). Период обратно пропорционален √g.',
        'g уменьшилась в 6 раз → √6 ≈ 2,45.',
        'Период увеличится в √6 ≈ 2,45 раза.',
      ],
    },
    {
      title: 'Период математического маятника',
      text: 'Маятник длиной 1 м на Земле (g ≈ 9,8 м/с²). Чему примерно равен его период? (π ≈ 3,14)',
      options: [
        { text: '≈ 1 с', correct: false },
        { text: '≈ 2 с', correct: true },
        { text: '≈ 3,14 с', correct: false },
        { text: '≈ 6,28 с', correct: false },
      ],
      explanation: [
        'T = 2π√(L/g) = 2π√(1 / 9,8).',
        '√(1/9,8) ≈ √0,102 ≈ 0,319.',
        'T ≈ 2 · 3,14 · 0,319 ≈ 2,0 с.',
      ],
    },
    {
      title: 'Длину уменьшили в 9 раз',
      text: 'Как изменится период маятника, если длину нити уменьшить в 9 раз?',
      options: [
        { text: 'Уменьшится в 3 раза', correct: true },
        { text: 'Уменьшится в 9 раз', correct: false },
        { text: 'Увеличится в 3 раза', correct: false },
        { text: 'Не изменится', correct: false },
      ],
      explanation: [
        'T ~ √L.',
        'Длина уменьшилась в 9 раз → √9 = 3.',
        'Период уменьшится в 3 раза.',
      ],
    },
    {
      title: 'Период не зависит от массы',
      text: 'Как изменится период математического маятника, если массу груза увеличить в 2 раза, а длину и g не менять?',
      options: [
        { text: 'Увеличится в 2 раза', correct: false },
        { text: 'Уменьшится в 2 раза', correct: false },
        { text: 'Не изменится', correct: true },
        { text: 'Увеличится в √2 раза', correct: false },
      ],
      explanation: [
        'Формула периода: T = 2π√(L/g).',
        'В формуле нет массы — только длина нити и ускорение свободного падения.',
        'Значит, период от массы не зависит — не изменится.',
      ],
    },
  ];

  createTaskRunner('pendulum', tasks);
  renderProgressUI();
  bindResetProgress();
  reset();
  requestAnimationFrame(loop);
})();