/* =========================================================
   Электричество — electricity.html
   ========================================================= */
(function () {
  'use strict';
  const { $, createTaskRunner, renderProgressUI, bindResetProgress } = window.PL;

  const canvas = $('#canvas');
  const ctx = canvas.getContext('2d');

  const S = {
    U: 12, R: 4, count: 1, type: 'serial', currentPhase: 0,
  };

  function updateLabels() {
    const uVal = $('#uVal'), rVal = $('#rVal'), iLive = $('#iLive'), pLive = $('#pLive');
    if (uVal) uVal.textContent = S.U.toFixed(1);
    if (rVal) rVal.textContent = S.R.toFixed(1);

    let totalR = S.count === 0 ? S.R : (S.type === 'serial' ? S.R * S.count : S.R / S.count);
    const I = S.U / totalR;
    const P = S.U * I;

    if (iLive) iLive.textContent = I.toFixed(2);
    if (pLive) pLive.textContent = P.toFixed(1);
  }

  $('#uSlider')?.addEventListener('input', (e) => { S.U = +e.target.value; updateLabels(); });
  $('#rSlider')?.addEventListener('input', (e) => { S.R = +e.target.value; updateLabels(); });
  
  $('#addResBtn')?.addEventListener('click', () => { if (S.count < 2) S.count++; updateLabels(); });
  $('#remResBtn')?.addEventListener('click', () => { if (S.count > 0) S.count--; updateLabels(); });

  $('#serialBtn')?.addEventListener('click', () => { S.type = 'serial'; $('#serialBtn').classList.add('active'); $('#parallelBtn').classList.remove('active'); updateLabels(); });
  $('#parallelBtn')?.addEventListener('click', () => { S.type = 'parallel'; $('#parallelBtn').classList.add('active'); $('#serialBtn').classList.remove('active'); updateLabels(); });
  
  $('#resetBtn')?.addEventListener('click', () => {
    S.U = 12; S.R = 4; S.count = 1; S.type = 'serial';
    $('#uSlider').value = 12; $('#rSlider').value = 4;
    $('#serialBtn').classList.add('active'); $('#parallelBtn').classList.remove('active');
    updateLabels();
  });

  // ---- Отрисовка ----
  function drawGrid(W, H) {
    ctx.fillStyle = '#0A1A2F'; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(62,146,204,0.10)'; ctx.lineWidth = 1;
    for (let x = 0; x <= W; x += 32) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 0; y <= H; y += 32) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  }

  function drawWire(x1, y1, x2, y2) {
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
    ctx.strokeStyle = '#5DA9DD'; ctx.lineWidth = 3; ctx.stroke();
  }

  function drawResistor(x, y, w, h, label) {
    ctx.fillStyle = '#0F2542'; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#A8CBE8'; ctx.lineWidth = 2; ctx.strokeRect(x, y, w, h);
    ctx.beginPath(); ctx.moveTo(x, y + h/2);
    const segs = 4, segW = w / segs;
    for (let i = 0; i < segs; i++) ctx.lineTo(x + i*segW + segW/2, y + (i%2===0 ? 4 : h-4));
    ctx.lineTo(x + w, y + h/2); ctx.strokeStyle = '#5DA9DD'; ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = '600 13px Inter, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(label, x + w / 2, y - 8); ctx.textAlign = 'start';
  }

  function drawCurrentArrows(x1, y1, x2, y2, phase) {
    const dx = x2 - x1, dy = y2 - y1;
    const dist = Math.sqrt(dx*dx + dy*dy);
    if (dist < 20) return; 
    const angle = Math.atan2(dy, dx);
    const spacing = 35, arrowSize = 5;
    const offset = (phase * spacing) % spacing;
    
    for (let d = offset; d < dist; d += spacing) {
      if (d < 10 || d > dist - 10) continue;
      const px = x1 + (d / dist) * dx, py = y1 + (d / dist) * dy;
      ctx.save(); ctx.translate(px, py); ctx.rotate(angle);
      ctx.fillStyle = '#F5B041';
      ctx.beginPath(); ctx.moveTo(-arrowSize, -arrowSize); ctx.lineTo(arrowSize, 0); ctx.lineTo(-arrowSize, arrowSize); ctx.fill();
      ctx.restore();
    }
  }

  function drawNode(x, y) {
    ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fillStyle = '#5DA9DD'; ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
  }

  function draw() {
    const W = canvas.width, H = canvas.height;
    drawGrid(W, H);

    const cx = W / 2, cy = H / 2;
    const left = 100, right = W - 100, top = 80, bottom = H - 80;
    
    S.currentPhase += 0.02;
    if (S.currentPhase > 1) S.currentPhase -= 1;

    // --- Батарейка (слева) ---
    ctx.fillStyle = '#A8CBE8'; 
    ctx.fillRect(left - 15, cy - 30, 8, 60); 
    ctx.fillRect(left - 25, cy - 10, 6, 20);
    ctx.fillStyle = '#fff'; ctx.font = '600 14px Inter, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('U', left - 40, cy + 5); ctx.textAlign = 'start';

    if (S.type === 'serial') {
      // --- ПОСЛЕДОВАТЕЛЬНОЕ ---
      drawWire(left, cy, left, top); drawWire(left, top, right, top);
      drawWire(right, top, right, bottom); drawWire(right, bottom, left, bottom);
      drawWire(left, bottom, left, cy);

      const resW = 60, resH = 24;
      
      drawCurrentArrows(left, top, right, top, S.currentPhase);
      drawCurrentArrows(right, top, right, bottom, S.currentPhase);
      drawCurrentArrows(right, bottom, left, bottom, S.currentPhase);
      drawCurrentArrows(left, bottom, left, top, S.currentPhase);

      if (S.count === 1) {
        drawResistor(cx - resW/2, top - resH/2, resW, resH, `R1`);
      } else if (S.count === 2) {
        const gap = 40;
        drawResistor(cx - resW - gap/2, top - resH/2, resW, resH, `R1`);
        drawResistor(cx + gap/2, top - resH/2, resW, resH, `R2`);
      }

    } else {
      // --- ПАРАЛЛЕЛЬНОЕ ---
      const resW = 70, resH = 24;
      
      const node1X = cx - 100;
      const node2X = cx + 100;
      const lineY = top; // Верхняя линия

      // Внешний контур
      drawWire(left, cy, left, top); 
      drawWire(left, top, node1X, top); // Линия слева до узла
      drawWire(node2X, top, right, top); // Линия справа от узла
      drawWire(right, top, right, bottom);
      drawWire(right, bottom, left, bottom);
      drawWire(left, bottom, left, cy);

      // Стрелки на внешнем контуре (одно направление - по часовой)
      drawCurrentArrows(left, top, node1X, top, S.currentPhase);
      drawCurrentArrows(node2X, top, right, top, S.currentPhase);
      drawCurrentArrows(right, top, right, bottom, S.currentPhase);
      drawCurrentArrows(right, bottom, left, bottom, S.currentPhase);
      drawCurrentArrows(left, bottom, left, top, S.currentPhase);

      if (S.count === 0) {
        // Просто прямая
        drawWire(node1X, lineY, node2X, lineY);
        drawCurrentArrows(node1X, lineY, node2X, lineY, S.currentPhase);
        
      } else if (S.count === 1) {
        // 1 РЕЗИСТОР: прямо на линии
        drawWire(node1X, lineY, cx - resW/2, lineY);
        drawResistor(cx - resW/2, lineY - resH/2, resW, resH, `R1`);
        drawWire(cx + resW/2, lineY, node2X, lineY);
        
        drawCurrentArrows(node1X, lineY, cx - resW/2, lineY, S.currentPhase);
        drawCurrentArrows(cx + resW/2, lineY, node2X, lineY, S.currentPhase);

      } else if (S.count === 2) {
        // 2 РЕЗИСТОРА: один СВЕРХУ, другой СНИЗУ от центральной оси (как на схеме)
        const offsetY = 35; 
        const yTop = lineY - offsetY; 
        const yBot = lineY + offsetY; // Спускаем второй резистор вниз

        // Вертикальные перемычки от узлов к веткам
        drawWire(node1X, lineY, node1X, yTop); 
        drawWire(node1X, lineY, node1X, yBot);
        
        drawWire(node2X, lineY, node2X, yTop); 
        drawWire(node2X, lineY, node2X, yBot);

        // Ток на левых перемычках
        drawCurrentArrows(node1X, lineY, node1X, yTop, S.currentPhase);
        drawCurrentArrows(node1X, lineY, node1X, yBot, S.currentPhase);

        // Верхняя ветка (R1)
        drawWire(node1X, yTop, cx - resW/2, yTop); 
        drawResistor(cx - resW/2, yTop - resH/2, resW, resH, `R1`); 
        drawWire(cx + resW/2, yTop, node2X, yTop);
        
        drawCurrentArrows(node1X, yTop, cx - resW/2, yTop, S.currentPhase); 
        drawCurrentArrows(cx + resW/2, yTop, node2X, yTop, S.currentPhase);

        // Нижняя ветка (R2)
        drawWire(node1X, yBot, cx - resW/2, yBot); 
        drawResistor(cx - resW/2, yBot - resH/2, resW, resH, `R2`); 
        drawWire(cx + resW/2, yBot, node2X, yBot);
        
        drawCurrentArrows(node1X, yBot, cx - resW/2, yBot, S.currentPhase); 
        drawCurrentArrows(cx + resW/2, yBot, node2X, yBot, S.currentPhase);

        // Точки-узлы
        drawNode(node1X, lineY); 
        drawNode(node2X, lineY);
      }
    }

    // Итоги
    let totalR = S.count === 0 ? S.R : (S.type === 'serial' ? S.R * S.count : S.R / S.count);
    const I = S.U / totalR, P = S.U * I;
    ctx.fillStyle = 'rgba(15,37,66,0.9)'; ctx.fillRect(W - 200, H - 100, 180, 80);
    ctx.fillStyle = '#fff'; ctx.font = '600 14px Inter, sans-serif';
    ctx.fillText(`Тип: ${S.type === 'serial' ? 'Послед.' : 'Паралл.'}`, W - 190, H - 74);
    ctx.fillText(`R = ${totalR.toFixed(1)} Ом`, W - 190, H - 54);
    ctx.fillText(`I = ${I.toFixed(2)} А`, W - 190, H - 34);
    ctx.fillText(`P = ${P.toFixed(1)} Вт`, W - 190, H - 14);
  }

  let last = null;
  function loop(ts) {
    if (last === null) last = ts;
    let dt = (ts - last) / 1000; last = ts;
    if (dt > 0.05) dt = 0.05;
    draw(); requestAnimationFrame(loop);
  }

  const tasks = [
    { title: 'Последовательное', text: 'Два резистора по 4 Ом последовательно. Чему равно R общ?', options: [{text:'2 Ом', correct:false},{text:'4 Ом',correct:false},{text:'8 Ом',correct:true},{text:'16 Ом',correct:false}], explanation: ['R = R1 + R2.', 'R = 4 + 4 = 8 Ом.'] },
    { title: 'Параллельное', text: 'Два резистора по 4 Ом параллельно. Чему равно R общ?', options: [{text:'2 Ом',correct:true},{text:'4 Ом',correct:false},{text:'8 Ом',correct:false},{text:'16 Ом',correct:false}], explanation: ['R = R1 / 2.', 'R = 4 / 2 = 2 Ом.'] },
    { title: 'Закон Ома', text: 'U=12В, R=4Ом. Чему равно I?', options: [{text:'0.3 А', correct:false},{text:'3 А',correct:true},{text:'48 А',correct:false},{text:'8 А',correct:false}], explanation: ['I = U / R.', 'I = 12 / 4 = 3 А.'] },
  ];

  createTaskRunner('electricity', tasks);
  renderProgressUI();
  bindResetProgress();
  updateLabels();
  requestAnimationFrame(loop);
})();