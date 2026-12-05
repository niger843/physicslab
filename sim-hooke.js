/* =========================================================
   Закон Гука — hooke.html
   ========================================================= */
(function () {
  'use strict';
  const { $, getCanvasPos, isInside, createTaskRunner, renderProgressUI, bindResetProgress } = window.PL;

  const canvas = $('#canvas');
  const ctx = canvas.getContext('2d');

  const S = {
    k: 100,
    m: 1.0,
    x: 0.1,
    offset: 0.1,
    velocity: 0,
    dragging: false,
    naturalLen: 150,
    pxPerMeter: 380,
    topY: 60,
  };

  function reset() {
    S.offset = S.x;
    S.velocity = 0;
    S.dragging = false;
    canvas.classList.remove('dragging');
    updateLabels();
  }

  function updateLabels() {
    const kVal = $('#kVal'), mVal = $('#mVal'), xVal = $('#xVal');
    const forceLive = $('#forceLive'), weightLive = $('#weightLive');
    if (kVal) kVal.textContent = S.k.toFixed(0);
    if (mVal) mVal.textContent = S.m.toFixed(1);
    if (xVal) xVal.textContent = S.x.toFixed(2);
    if (forceLive) forceLive.textContent = (S.k * Math.abs(S.offset)).toFixed(1);
    if (weightLive) weightLive.textContent = (S.m * 9.8).toFixed(1);
  }

  function getBob() {
    const cx = canvas.width / 2;
    const springLen = S.naturalLen + S.offset * S.pxPerMeter;
    const by = S.topY + springLen;
    const r = 28 + S.m * 6;
    return { cx, by, r, springLen };
  }

  $('#kSlider')?.addEventListener('input', (e) => { S.k = +e.target.value; updateLabels(); });
  $('#mSlider')?.addEventListener('input', (e) => { S.m = +e.target.value; updateLabels(); });
  $('#xSlider')?.addEventListener('input', (e) => { S.x = +e.target.value; reset(); });
  $('#resetBtn')?.addEventListener('click', reset);

  canvas.addEventListener('pointerdown', (e) => {
    const p = getCanvasPos(canvas, e);
    const { cx, by, r } = getBob();
    if (!isInside(p.x, p.y, cx, by, r + 18)) return;
    S.dragging = true;
    S.velocity = 0;
    canvas.classList.add('dragging');
    try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
    e.preventDefault();
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!S.dragging) return;
    const p = getCanvasPos(canvas, e);
    const stretchPx = (p.y - S.topY) - S.naturalLen;
    const offsetM = stretchPx / S.pxPerMeter;
    S.offset = Math.max(-0.2, Math.min(0.9, offsetM));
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
    const omega2 = S.k / S.m;
    const accel = -omega2 * (S.offset - S.x);
    S.velocity += accel * dt;
    S.velocity *= 0.992;
    S.offset += S.velocity * dt;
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

    const { cx, by, r, springLen } = getBob();

    // Потолок
    ctx.fillStyle = '#A8CBE8';
    ctx.fillRect(cx - 110, S.topY - 16, 220, 10);
    ctx.strokeStyle = '#5DA9DD';
    ctx.lineWidth = 1.5;
    for (let x = cx - 110; x < cx + 110; x += 14) {
      ctx.beginPath();
      ctx.moveTo(x, S.topY - 16);
      ctx.lineTo(x + 8, S.topY - 6);
      ctx.stroke();
    }

    // --- ОТРИСОВКА ПРУЖИНЫ ---
    ctx.beginPath();
    ctx.moveTo(cx, S.topY);
    
    const coils = 12; // Количество витков
    const coilHeight = springLen / coils;
    const springWidth = 30; // Ширина пружины
    
    for (let i = 0; i < coils; i++) {
        const y = S.topY + i * coilHeight;
        // Рисуем зигзаг (вправо-влево)
        ctx.lineTo(cx + (i % 2 === 0 ? springWidth : -springWidth), y + coilHeight / 2);
    }
    ctx.lineTo(cx, S.topY + springLen);
    
    ctx.strokeStyle = '#A8CBE8'; // Светло-синий цвет пружины
    ctx.lineWidth = 4;           // Толщина проволоки
    ctx.lineJoin = 'round';      // Скругленные углы
    ctx.stroke();

    // Тень под пружиной для объема (опционально)
    ctx.strokeStyle = 'rgba(93,169,221,0.3)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Равновесие
    const eqY = S.topY + S.naturalLen + S.x * S.pxPerMeter;
    ctx.beginPath();
    ctx.moveTo(cx - 90, eqY);
    ctx.lineTo(cx + 90, eqY);
    ctx.setLineDash([5, 7]);
    ctx.strokeStyle = 'rgba(168,203,232,0.55)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#A8CBE8';
    ctx.font = '600 12px Inter, sans-serif';
    ctx.fillText('равновесие', cx + 100, eqY + 4);

    // Груз
    const grad = ctx.createRadialGradient(cx - 10, by - 10, 4, cx, by, r);
    grad.addColorStop(0, '#8CC4E8');
    grad.addColorStop(1, '#1F5C8B');
    ctx.beginPath();
    ctx.arc(cx, by, r, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = S.dragging ? '#F5B041' : '#A8CBE8';
    ctx.lineWidth = S.dragging ? 4 : 2;
    ctx.stroke();

    if (!S.dragging) {
      ctx.beginPath();
      ctx.arc(cx, by, r + 14, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(93,169,221,0.5)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 5]);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Вектор F упр
    const forceLen = Math.min(140, S.k * Math.abs(S.offset - S.x) * 1.5);
    if (forceLen > 4) {
      const dir = S.offset > S.x ? -1 : 1;
      ctx.beginPath();
      ctx.moveTo(cx, by);
      ctx.lineTo(cx, by + dir * forceLen);
      ctx.strokeStyle = '#27AE60';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - 8, by + dir * (forceLen - 10));
      ctx.lineTo(cx, by + dir * forceLen);
      ctx.lineTo(cx + 8, by + dir * (forceLen - 10));
      ctx.strokeStyle = '#27AE60';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.fillStyle = '#27AE60';
      ctx.font = '700 13px "Space Grotesk", sans-serif';
      ctx.fillText('F упр', cx + 18, by + dir * forceLen / 2);
    }

    // Вектор mg
    const wLen = Math.min(110, S.m * 9.8 * 2);
    ctx.beginPath();
    ctx.moveTo(cx, by);
    ctx.lineTo(cx, by + wLen);
    ctx.strokeStyle = '#E74C3C';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - 8, by + wLen - 10);
    ctx.lineTo(cx, by + wLen);
    ctx.lineTo(cx + 8, by + wLen - 10);
    ctx.strokeStyle = '#E74C3C';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = '#E74C3C';
    ctx.font = '700 13px "Space Grotesk", sans-serif';
    ctx.fillText('mg', cx + 18, by + wLen / 2);

    // Подписи
    ctx.fillStyle = '#EAF2F8';
    ctx.font = '700 15px "Space Grotesk", sans-serif';
    ctx.fillText(`x = ${S.offset.toFixed(2)} м`, 20, H - 24);
    ctx.fillText(`F = k·x = ${(S.k * Math.abs(S.offset)).toFixed(1)} Н`, 20, H - 50);

    if (S.dragging) {
      ctx.fillStyle = '#F5B041';
      ctx.font = '700 13px Inter, sans-serif';
      ctx.fillText('● отпусти — пружина заколеблется', W - 290, 30);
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

  const tasks = [
    {
      title: 'Жёсткость увеличили в 2 раза',
      text: 'При одной и той же силе упругости жёсткость пружины увеличили в 2 раза. Как изменится удлинение?',
      options: [
        { text: 'Увеличится в 2 раза', correct: false },
        { text: 'Уменьшится в 2 раза', correct: true },
        { text: 'Не изменится', correct: false },
        { text: 'Увеличится в 4 раза', correct: false },
      ],
      explanation: ['Закон Гука: F = k·x, значит x = F/k.', 'При постоянной F удлинение обратно пропорционально жёсткости: x ~ 1/k.', 'k увеличилась в 2 раза → x уменьшится в 2 раза.'],
    },
    {
      title: 'Сила упругости',
      text: 'Пружина жёсткостью 100 Н/м растянута на 5 см. Какая сила упругости возникла?',
      options: [
        { text: '5 Н', correct: true },
        { text: '20 Н', correct: false },
        { text: '100 Н', correct: false },
        { text: '500 Н', correct: false },
      ],
      explanation: ['Переводим удлинение в СИ: 5 см = 0,05 м.', 'F = k·x = 100 · 0,05.', 'F = 5 Н.'],
    },
    {
      title: 'Жёсткость пружины',
      text: 'Под действием силы 20 Н пружина удлинилась на 0,1 м. Какова её жёсткость?',
      options: [
        { text: '2 Н/м', correct: false },
        { text: '20 Н/м', correct: false },
        { text: '200 Н/м', correct: true },
        { text: '2000 Н/м', correct: false },
      ],
      explanation: ['F = k·x → k = F/x.', 'k = 20 / 0,1 = 200.', 'Жёсткость — 200 Н/м.'],
    },
    {
      title: 'Удлинение при двух силах',
      text: 'Силу, растягивающую пружину, увеличили в 3 раза. Как изменится удлинение (пружина ещё не «перегружена»)?',
      options: [
        { text: 'Увеличится в 3 раза', correct: true },
        { text: 'Уменьшится в 3 раза', correct: false },
        { text: 'Не изменится', correct: false },
        { text: 'Увеличится в 9 раз', correct: false },
      ],
      explanation: ['Закон Гука: F = k·x, при постоянной k: x = F/k.', 'Удлинение прямо пропорционально силе: x ~ F.', 'F увеличилась в 3 раза → x тоже в 3 раза.'],
    },
    {
      title: 'Пружина и вес груза',
      text: 'К пружине жёсткостью 200 Н/м подвесили груз. Пружина растянулась на 0,1 м. Каков вес груза?',
      options: [
        { text: '2 Н', correct: false },
        { text: '20 Н', correct: true },
        { text: '200 Н', correct: false },
        { text: '2000 Н', correct: false },
      ],
      explanation: ['В равновесии вес груза равен силе упругости: P = F = k·x.', 'F = 200 · 0,1 = 20.', 'Вес груза — 20 Н.'],
    },
  ];

  createTaskRunner('hooke', tasks);
  renderProgressUI();
  bindResetProgress();
  reset();
  requestAnimationFrame(loop);
})();