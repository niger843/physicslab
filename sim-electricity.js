/* =========================================================
   Электричество — electricity.html
   ========================================================= */
(function () {
  'use strict';
  const { $, createTaskRunner, renderProgressUI, bindResetProgress } = window.PL;

  const canvas = $('#canvas');
  const ctx = canvas.getContext('2d');

  const S = {
    U: 12,
    R: 4,
    count: 1, 
    type: 'serial',
    currentPhase: 0, 
  };

  function updateLabels() {
    const uVal = $('#uVal'), rVal = $('#rVal');
    const iLive = $('#iLive'), pLive = $('#pLive');
    
    if (uVal) uVal.textContent = S.U.toFixed(1);
    if (rVal) rVal.textContent = S.R.toFixed(1);

    let totalR = S.R;
    if (S.count > 0) {
      totalR = S.type === 'serial' ? S.R * S.count : S.R / S.count;
    }

    const I = S.U / totalR;
    const P = S.U * I;

    if (iLive) iLive.textContent = I.toFixed(2);
    if (pLive) pLive.textContent = P.toFixed(1);
  }

  $('#uSlider')?.addEventListener('input', (e) => { S.U = +e.target.value; updateLabels(); });
  $('#rSlider')?.addEventListener('input', (e) => { S.R = +e.target.value; updateLabels(); });

  $('#addResBtn')?.addEventListener('click', () => { if (S.count < 2) S.count++; updateLabels(); });
  $('#remResBtn')?.addEventListener('click', () => { if (S.count > 0) S.count--; updateLabels(); });

  $('#serialBtn')?.addEventListener('click', () => {
    S.type = 'serial';
    $('#serialBtn').classList.add('active');
    $('#parallelBtn').classList.remove('active');
    updateLabels();
  });
  $('#parallelBtn')?.addEventListener('click', () => {
    S.type = 'parallel';
    $('#parallelBtn').classList.add('active');
    $('#serialBtn').classList.remove('active');
    updateLabels();
  });

  $('#resetBtn')?.addEventListener('click', () => {
    S.U = 12; S.R = 4; S.count = 1; S.type = 'serial';
    $('#uSlider').value = 12; $('#rSlider').value = 4;
    $('#serialBtn').classList.add('active');
    $('#parallelBtn').classList.remove('active');
    updateLabels();
  });

  function drawGrid(W, H) {
    ctx.fillStyle = '#0A1A2F';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(62,146,204,0.10)';
    ctx.lineWidth = 1;
    const gs = 32;
    for (let x = 0; x <= W; x += gs) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 0; y <= H; y += gs) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  }

  function drawWire(x1, y1, x2, y2) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.strokeStyle = '#5DA9DD';
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  function drawResistor(x, y, w, h, label) {
    ctx.fillStyle = '#13293D';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#A8CBE8';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, h);
    
    ctx.beginPath();
    ctx.moveTo(x, y + h/2);
    const segs = 4;
    const segW = w / segs;
    for (let i = 0; i < segs; i++) {
      ctx.lineTo(x + i*segW + segW/2, y + (i%2===0 ? 4 : h-4));
    }
    ctx.lineTo(x + w, y + h/2);
    ctx.strokeStyle = '#5DA9DD';
    ctx.stroke();

    ctx.fillStyle = '#EAF2F8';
    ctx.font = '600 13px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, x + w / 2, y - 8);
    ctx.textAlign = 'start';
  }

  function drawNode(x, y) {
    ctx.beginPath();
    ctx.arc(x, y, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#5DA9DD';
    ctx.fill();
    ctx.strokeStyle = '#EAF2F8';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  function drawCurrentArrows(x1, y1, x2, y2, phase) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const dist = Math.sqrt(dx*dx + dy*dy);
    if (dist < 20) return; 

    const angle = Math.atan2(dy, dx);
    const spacing = 40; 
    const arrowSize = 5;
    const offset = (phase * spacing) % spacing;
    
    for (let d = offset; d < dist - 10; d += spacing) {
      if (d < 10) continue;
      const px = x1 + (d / dist) * dx;
      const py = y1 + (d / dist) * dy;
      
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(angle);
      ctx.fillStyle = '#F5B041';
      ctx.beginPath();
      ctx.moveTo(-arrowSize, -arrowSize);
      ctx.lineTo(arrowSize, 0);
      ctx.lineTo(-arrowSize, arrowSize);
      ctx.fill();
      ctx.restore();
    }
  }

  function draw() {
    const W = canvas.width, H = canvas.height;
    drawGrid(W, H);

    const cx = W / 2;
    const cy = H / 2;
    
    const left = 100;
    const right = W - 100;
    const top = 60;
    const bottom = H - 80;

    S.currentPhase += 0.02;
    if (S.currentPhase > 1) S.currentPhase -= 1;

    if (S.type === 'serial') {
      drawWire(left, cy, left, top);
      drawWire(left, top, right, top);
      drawWire(right, top, right, bottom);
      drawWire(right, bottom, left, bottom);
      drawWire(left, bottom, left, cy);

      ctx.fillStyle = '#A8CBE8';
      ctx.fillRect(left - 15, cy - 30, 8, 60);
      ctx.fillRect(left - 25, cy - 10, 6, 20);
      ctx.fillStyle = '#EAF2F8';
      ctx.font = '600 14px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('U', left - 40, cy + 5);
      ctx.textAlign = 'start';

      const resW = 60, resH = 24;
      
      if (S.count === 0) {
        drawCurrentArrows(left, top, right, top, S.currentPhase);
      } else {
        const gap = (right - left - S.count * resW) / (S.count + 1);
        let startX = left + gap;

        drawCurrentArrows(left, top, left + gap, top, S.currentPhase);

        for (let i = 0; i < S.count; i++) {
          drawResistor(startX, top - resH/2, resW, resH, `R${i+1}`);
          drawCurrentArrows(startX, top, startX + resW, top, S.currentPhase);
          startX += resW;
          if (i < S.count - 1) {
            drawCurrentArrows(startX, top, startX + gap, top, S.currentPhase);
            startX += gap;
          }
        }
        drawCurrentArrows(startX, top, right, top, S.currentPhase);
      }

      drawCurrentArrows(right, top, right, bottom, S.currentPhase);
      drawCurrentArrows(right, bottom, left, bottom, S.currentPhase);
      drawCurrentArrows(left, bottom, left, top, S.currentPhase);

    } else {
      // ----- ПАРАЛЛЕЛЬНОЕ -----
      drawWire(left, cy, left, bottom);
      drawWire(left, bottom, cx - 30, bottom); 
      drawWire(cx + 30, bottom, right, bottom); 
      drawWire(right, bottom, right, cy);

      ctx.fillStyle = '#A8CBE8';
      ctx.fillRect(cx - 15, bottom - 4, 8, 20);
      ctx.fillRect(cx - 5, bottom, 6, 12);
      ctx.fillStyle = '#EAF2F8';
      ctx.font = '600 14px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('U', cx, bottom + 25);
      ctx.textAlign = 'start';

      drawCurrentArrows(left, cy, left, bottom, S.currentPhase);
      drawCurrentArrows(right, cy, right, bottom, S.currentPhase);
      drawCurrentArrows(left, bottom, cx - 15, bottom, S.currentPhase);
      drawCurrentArrows(cx + 15, bottom, right, bottom, S.currentPhase);

      const resW = 70, resH = 24;
      const node1X = left + 60; 
      const node2X = right - 60; 

      // Верхний контур
      drawWire(left, cy, left, top);
      drawWire(left, top, node1X, top);
      drawWire(node2X, top, right, top);
      drawWire(right, top, right, cy);

      drawCurrentArrows(left, cy, left, top, S.currentPhase);
      drawCurrentArrows(left, top, node1X, top, S.currentPhase);
      drawCurrentArrows(node2X, top, right, top, S.currentPhase);
      drawCurrentArrows(right, top, right, cy, S.currentPhase);

      if (S.count === 0) {
        // 0 резисторов - ровная линия
        drawWire(node1X, top, node2X, top);
        drawCurrentArrows(node1X, top, node2X, top, S.currentPhase);
      } else if (S.count === 1) {
        // 1 резистор - прямо по центру
        drawWire(node1X, top, cx - resW/2, top);
        drawResistor(cx - resW/2, top - resH/2, resW, resH, `R1`);
        drawWire(cx + resW/2, top, node2X, top);
        drawCurrentArrows(node1X, top, cx - resW/2, top, S.currentPhase);
        drawCurrentArrows(cx + resW/2, top, node2X, top, S.currentPhase);
      } else if (S.count === 2) {
        // 2 резистора - "Восьмерка": один выше, другой ниже
        const offsetY = 35; // Насколько высоко/низко уходят ветки
        const nodeY = top + offsetY;

        // Опускаем узлы, чтобы образовать развилку
        drawWire(node1X, top, node1X, nodeY);
        drawWire(node2X, top, node2X, nodeY);

        // Верхняя ветка (R1)
        const yTop = top - offsetY;
        drawWire(node1X, nodeY, node1X, yTop);
        drawWire(node1X, yTop, cx - resW/2, yTop);
        drawResistor(cx - resW/2, yTop - resH/2, resW, resH, `R1`);
        drawWire(cx + resW/2, yTop, node2X, yTop);
        drawWire(node2X, yTop, node2X, nodeY);

        // Нижняя ветка (R2)
        const yBot = nodeY + offsetY;
        drawWire(node1X, nodeY, node1X, yBot);
        drawWire(node1X, yBot, cx - resW/2, yBot);
        drawResistor(cx - resW/2, yBot - resH/2, resW, resH, `R2`);
        drawWire(cx + resW/2, yBot, node2X, yBot);
        drawWire(node2X, yBot, node2X, nodeY);

        // Стрелки
        drawCurrentArrows(node1X, nodeY, node1X, yTop, S.currentPhase);
        drawCurrentArrows(node1X, yTop, cx - resW/2, yTop, S.currentPhase);
        drawCurrentArrows(cx + resW/2, yTop, node2X, yTop, S.currentPhase);
        drawCurrentArrows(node2X, yTop, node2X, nodeY, S.currentPhase);

        drawCurrentArrows(node1X, nodeY, node1X, yBot, S.currentPhase);
        drawCurrentArrows(node1X, yBot, cx - resW/2, yBot, S.currentPhase);
        drawCurrentArrows(cx + resW/2, yBot, node2X, yBot, S.currentPhase);
        drawCurrentArrows(node2X, yBot, node2X, nodeY, S.currentPhase);

        // Рисуем узлы
        drawNode(node1X, nodeY);
        drawNode(node2X, nodeY);
      }
    }

    let totalR = S.count === 0 ? S.R : (S.type === 'serial' ? S.R * S.count : S.R / S.count);
    const I = S.U / totalR;
    const P = S.U * I;

    ctx.fillStyle = 'rgba(62,146,204,0.3)';
    ctx.fillRect(W - 200, H - 100, 180, 80);
    ctx.fillStyle = '#EAF2F8';
    ctx.font = '600 14px Inter, sans-serif';
    ctx.fillText(`Тип: ${S.type === 'serial' ? 'Послед.' : 'Паралл.'}`, W - 190, H - 74);
    ctx.fillText(`R = ${totalR.toFixed(1)} Ом`, W - 190, H - 54);
    ctx.fillText(`I = ${I.toFixed(2)} А`, W - 190, H - 34);
    ctx.fillText(`P = ${P.toFixed(1)} Вт`, W - 190, H - 14);
  }

  let last = null;
  function loop(ts) {
    if (last === null) last = ts;
    let dt = (ts - last) / 1000;
    last = ts;
    if (dt > 0.05) dt = 0.05;
    draw();
    requestAnimationFrame(loop);
  }

  const tasks = [
    {
      title: 'Последовательное соединение',
      text: 'Два резистора по 4 Ом соединены последовательно. Чему равно общее сопротивление?',
      options: [
        { text: '2 Ом', correct: false },
        { text: '4 Ом', correct: false },
        { text: '8 Ом', correct: true },
        { text: '16 Ом', correct: false },
      ],
      explanation: ['При последовательном соединении сопротивления складываются: R = R1 + R2.', 'R = 4 + 4 = 8 Ом.'],
    },
    {
      title: 'Параллельное соединение',
      text: 'Два резистора по 4 Ом соединены параллельно. Чему равно общее сопротивление?',
      options: [
        { text: '2 Ом', correct: true },
        { text: '4 Ом', correct: false },
        { text: '8 Ом', correct: false },
        { text: '16 Ом', correct: false },
      ],
      explanation: ['При параллельном соединении двух одинаковых резисторов R = R1 / 2.', 'R = 4 / 2 = 2 Ом.'],
    },
    {
      title: 'Закон Ома',
      text: 'Напряжение на участке цепи 12 В, сопротивление 4 Ом. Какова сила тока?',
      options: [
        { text: '0.3 А', correct: false },
        { text: '3 А', correct: true },
        { text: '48 А', correct: false },
        { text: '8 А', correct: false },
      ],
      explanation: ['По закону Ома: I = U / R.', 'I = 12 / 4 = 3 А.'],
    },
    {
      title: 'Мощность тока',
      text: 'Сила тока в цепи 2 А, напряжение 10 В. Какова мощность?',
      options: [
        { text: '5 Вт', correct: false },
        { text: '12 Вт', correct: false },
        { text: '20 Вт', correct: true },
        { text: '0.2 Вт', correct: false },
      ],
      explanation: ['Мощность вычисляется по формуле: P = U · I.', 'P = 10 · 2 = 20 Вт.'],
    },
  ];

  createTaskRunner('electricity', tasks);
  renderProgressUI();
  bindResetProgress();
  updateLabels();
  requestAnimationFrame(loop);
})();