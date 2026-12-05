/* =========================================================
   Плавление — melting.html
   Лёд → вода → пар: нагрев, плавление, кипение, испарение
   ========================================================= */
(function () {
  'use strict';
  const { $, createTaskRunner, renderProgressUI, bindResetProgress } = window.PL;

  const canvas = $('#canvas');
  const ctx = canvas.getContext('2d');

  // ---- Физические константы ----
  const C_ICE = 2100;      // Дж/(кг·°C)
  const C_WATER = 4200;    // Дж/(кг·°C)
  const LAMBDA = 3.3e5;    // Дж/кг — теплота плавления
  const L_VAP = 2.3e6;     // Дж/кг — теплота парообразования
  const T_START = -20;     // °C
  const T_MELT = 0;        // °C
  const T_BOIL = 100;      // °C

  const S = {
    P: 500,
    m: 0.5,
    temp: T_START,
    meltFrac: 0,      // 0 = весь лёд, 1 = вся вода
    evapFrac: 0,      // 0 = вся вода, 1 = весь пар
    heating: false,
    t: 0,
    steamParticles: [], // для анимации пара
  };

  function reset() {
    S.temp = T_START;
    S.meltFrac = 0;
    S.evapFrac = 0;
    S.heating = false;
    S.t = 0;
    S.steamParticles = [];
    $('#heatBtn').textContent = '🔥 Нагревать';
    updateLabels();
  }

  function updateLabels() {
    const tempLive = $('#tempLive');
    const phaseLive = $('#phaseLive');
    const pVal = $('#pVal');
    const mVal = $('#mVal');
    const evapLive = $('#evapLive');
    if (pVal) pVal.textContent = S.P.toFixed(0);
    if (mVal) mVal.textContent = S.m.toFixed(2);
    if (tempLive) tempLive.textContent = S.temp.toFixed(1);
    if (evapLive) evapLive.textContent = Math.round(S.evapFrac * 100);
    if (phaseLive) {
      let phase = 'лёд';
      if (S.evapFrac >= 0.999) phase = 'пар';
      else if (S.evapFrac > 0.001) phase = 'кипение (вода + пар)';
      else if (S.meltFrac >= 0.999) phase = 'вода';
      else if (S.meltFrac > 0.001) phase = 'плавление (лёд + вода)';
      phaseLive.textContent = phase;
    }
  }

  $('#pSlider')?.addEventListener('input', (e) => { S.P = +e.target.value; updateLabels(); });
  $('#mSlider')?.addEventListener('input', (e) => { S.m = +e.target.value; reset(); });
  $('#resetBtn')?.addEventListener('click', reset);
  $('#heatBtn')?.addEventListener('click', () => {
    S.heating = !S.heating;
    $('#heatBtn').textContent = S.heating ? '⏸ Пауза' : '🔥 Нагревать';
  });

  // ---- Физика ----
  function step(dt) {
    if (!S.heating) return;

    if (S.meltFrac < 1) {
      // лёд ещё есть
      if (S.temp < T_MELT) {
        // нагрев льда
        const dT = (S.P * dt) / (C_ICE * S.m);
        S.temp = Math.min(T_MELT, S.temp + dT);
      } else {
        // плавление при 0 °C
        S.temp = T_MELT;
        const dm = (S.P * dt) / LAMBDA;
        S.meltFrac = Math.min(1, S.meltFrac + dm / S.m);
      }
    } else if (S.evapFrac < 1) {
      // вода уже вся — греется до 100
      if (S.temp < T_BOIL) {
        const dT = (S.P * dt) / (C_WATER * S.m);
        S.temp = Math.min(T_BOIL, S.temp + dT);
      } else {
        // кипение при 100 °C — вся энергия на испарение
        S.temp = T_BOIL;
        const dm = (S.P * dt) / L_VAP;
        S.evapFrac = Math.min(1, S.evapFrac + dm / S.m);
        // спавним пар
        if (Math.random() < 0.5) {
          S.steamParticles.push({
            x: 0, y: 0,
            vx: (Math.random() - 0.5) * 20,
            vy: -30 - Math.random() * 20,
            life: 1,
            size: 6 + Math.random() * 8,
          });
        }
      }
    } else {
      // всё испарилось — дальше греть нечего
      S.heating = false;
      $('#heatBtn').textContent = '🔥 Нагревать';
    }

    // обновление пара
    S.steamParticles.forEach((p) => {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt * 0.6;
    });
    S.steamParticles = S.steamParticles.filter((p) => p.life > 0);

    S.t += dt;
    updateLabels();
  }

  // ---- Рисование ----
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

    // ---- Стакан ----
    const cupX = W * 0.28;
    const cupW = 180;
    const cupH = 260;
    const cupTop = (H - cupH) / 2;
    const cupLeft = cupX - cupW / 2;

    ctx.strokeStyle = '#5DA9DD';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cupLeft, cupTop);
    ctx.lineTo(cupLeft, cupTop + cupH);
    ctx.lineTo(cupLeft + cupW, cupTop + cupH);
    ctx.lineTo(cupLeft + cupW, cupTop);
    ctx.stroke();

    // ---- Содержимое ----
    // полезный объём воды = (meltFrac - evapFrac) в долях m
    const liquidFrac = Math.max(0, S.meltFrac - S.evapFrac);
    const iceFrac = Math.max(0, 1 - S.meltFrac);
    const liquidH = cupH * liquidFrac;
    const iceH = cupH * iceFrac;

    // вода
    if (liquidH > 0.5) {
      const waterGrad = ctx.createLinearGradient(0, cupTop + cupH - liquidH, 0, cupTop + cupH);
      waterGrad.addColorStop(0, '#5DA9DD');
      waterGrad.addColorStop(1, '#1F5C8B');
      ctx.fillStyle = waterGrad;
      ctx.fillRect(cupLeft + 2, cupTop + cupH - liquidH, cupW - 4, liquidH - 2);
    }

    // лёд
    if (iceH > 0.5) {
      ctx.fillStyle = 'rgba(200, 230, 250, 0.85)';
      ctx.fillRect(cupLeft + 2, cupTop + 2, cupW - 4, iceH - 2);
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.lineWidth = 1;
      for (let i = 0; i < 6; i++) {
        const lx = cupLeft + 20 + (i * 25) % (cupW - 40);
        const ly = cupTop + 20 + (i * 30) % Math.max(10, iceH - 30);
        ctx.beginPath();
        ctx.moveTo(lx, ly);
        ctx.lineTo(lx + 12, ly - 8);
        ctx.stroke();
      }
    }

    // ---- Пар над стаканом ----
    const steamBaseX = cupX;
    const steamBaseY = cupTop - 6;
    if (S.evapFrac > 0.001) {
      S.steamParticles.forEach((p) => {
        const px = steamBaseX + p.x;
        const py = steamBaseY + p.y;
        const alpha = Math.max(0, Math.min(0.6, p.life)) * 0.7;
        ctx.beginPath();
        ctx.arc(px, py, p.size * (1.5 - p.life * 0.5), 0, Math.PI * 2);
        ctx.fillStyle = `rgba(220,235,245,${alpha})`;
        ctx.fill();
      });
      // надпись «пар»
      ctx.fillStyle = 'rgba(200,220,240,0.85)';
      ctx.font = '600 13px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('пар', cupX, cupTop - 40);
      ctx.textAlign = 'start';
    }

    // ---- Подписи стакана ----
    ctx.fillStyle = '#A8CBE8';
    ctx.font = '600 13px Inter, sans-serif';
    ctx.textAlign = 'center';
    if (iceFrac > 0.05) {
      ctx.fillText('лёд', cupX, cupTop + iceH / 2 + 4);
    }
    if (liquidFrac > 0.05 && liquidH > 20) {
      ctx.fillText('вода', cupX, cupTop + cupH - liquidH / 2 + 4);
    }
    ctx.textAlign = 'start';

    // ---- Термометр ----
    const thermoX = W * 0.72;
    const thermoTop = cupTop;
    const thermoH = cupH;
    const thermoW = 40;

    ctx.fillStyle = 'rgba(168,203,232,0.15)';
    ctx.beginPath();
    ctx.roundRect(thermoX - thermoW / 2, thermoTop, thermoW, thermoH, 20);
    ctx.fill();
    ctx.strokeStyle = '#5DA9DD';
    ctx.lineWidth = 3;
    ctx.stroke();

    const tMin = T_START, tMax = T_BOIL;
    const fillFrac = Math.max(0, Math.min(1, (S.temp - tMin) / (tMax - tMin)));
    const fillH = thermoH * fillFrac;

    const mercuryGrad = ctx.createLinearGradient(0, thermoTop + thermoH - fillH, 0, thermoTop + thermoH);
    if (S.temp < 0) {
      mercuryGrad.addColorStop(0, '#5DA9DD');
      mercuryGrad.addColorStop(1, '#1F5C8B');
    } else if (S.temp < 100) {
      mercuryGrad.addColorStop(0, '#F5B041');
      mercuryGrad.addColorStop(1, '#E67E22');
    } else {
      mercuryGrad.addColorStop(0, '#E74C3C');
      mercuryGrad.addColorStop(1, '#C0392B');
    }
    ctx.fillStyle = mercuryGrad;
    ctx.beginPath();
    ctx.roundRect(thermoX - thermoW / 2 + 6, thermoTop + thermoH - fillH, thermoW - 12, fillH, 14);
    ctx.fill();

    // деления
    ctx.fillStyle = '#A8CBE8';
    ctx.font = '600 12px Inter, sans-serif';
    [100, 0, -20].forEach((tv) => {
      const y = thermoTop + thermoH - ((tv - tMin) / (tMax - tMin)) * thermoH;
      ctx.beginPath();
      ctx.moveTo(thermoX + thermoW / 2 + 4, y);
      ctx.lineTo(thermoX + thermoW / 2 + 14, y);
      ctx.strokeStyle = '#5DA9DD';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillText(`${tv}°C`, thermoX + thermoW / 2 + 20, y + 4);
    });

    // текущая температура
    ctx.fillStyle = '#EAF2F8';
    ctx.font = '700 22px "Space Grotesk", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${S.temp.toFixed(1)} °C`, thermoX, thermoTop - 16);
    ctx.textAlign = 'start';

    // ---- Плашка статуса ----
    ctx.fillStyle = 'rgba(62,146,204,0.15)';
    ctx.beginPath();
    ctx.roundRect(W - 240, H - 104, 220, 84, 12);
    ctx.fill();
    ctx.fillStyle = '#EAF2F8';
    ctx.font = '600 13px Inter, sans-serif';
    ctx.fillText(`m = ${S.m.toFixed(2)} кг`, W - 224, H - 78);
    ctx.fillText(`P = ${S.P.toFixed(0)} Вт`, W - 224, H - 58);
    ctx.fillText(`испарено: ${Math.round(S.evapFrac * 100)}%`, W - 224, H - 38);
    let phase = 'лёд';
    if (S.evapFrac >= 1) phase = 'пар';
    else if (S.evapFrac > 0) phase = 'кипение';
    else if (S.meltFrac >= 1) phase = 'вода';
    else if (S.meltFrac > 0) phase = 'плавление';
    ctx.fillText(`фаза: ${phase}`, W - 224, H - 18);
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

  // ---- Задачи (6 штук) ----
  const tasks = [
    {
      title: 'Что такое плавление?',
      text: 'Что происходит с веществом при плавлении?',
      options: [
        { text: 'Температура растёт, вещество остаётся твёрдым', correct: false },
        { text: 'Твёрдое тело превращается в жидкость при постоянной температуре', correct: true },
        { text: 'Жидкость превращается в пар', correct: false },
        { text: 'Температура падает', correct: false },
      ],
      explanation: [
        'Плавление — переход из твёрдого состояния в жидкое.',
        'Во время плавления температура не меняется: вся энергия идёт на разрушение кристаллической решётки.',
        'Для льда это 0 °C.',
      ],
    },
    {
      title: 'Температура плавления льда',
      text: 'При какой температуре плавится лёд при нормальном атмосферном давлении?',
      options: [
        { text: '−10 °C', correct: false },
        { text: '0 °C', correct: true },
        { text: '100 °C', correct: false },
        { text: 'Зависит от массы', correct: false },
      ],
      explanation: [
        'Температура плавления льда при нормальных условиях — 0 °C.',
        'Она не зависит от массы: и маленькая льдинка, и большой айсберг плавятся при 0 °C.',
      ],
    },
    {
      title: 'Энергия на плавление',
      text: 'Что нужно, чтобы лёд при 0 °C полностью расплавился?',
      options: [
        { text: 'Только довести до 0 °C', correct: false },
        { text: 'Подвести теплоту плавления Q = λ·m', correct: true },
        { text: 'Охладить лёд', correct: false },
        { text: 'Увеличить давление в 2 раза', correct: false },
      ],
      explanation: [
        'Пока весь лёд не расплавится, температура не растёт — держится 0 °C.',
        'Нужно подвести количество теплоты Q = λ·m, где λ ≈ 3,3·10⁵ Дж/кг для льда.',
      ],
    },
    {
      title: 'Расчёт теплоты для нагрева',
      text: 'Сколько теплоты нужно, чтобы нагреть 2 кг воды на 10 °C? (c = 4200 Дж/(кг·°C))',
      options: [
        { text: '4200 Дж', correct: false },
        { text: '8400 Дж', correct: false },
        { text: '84 000 Дж', correct: true },
        { text: '840 000 Дж', correct: false },
      ],
      explanation: [
        'Q = c·m·Δt.',
        'Q = 4200 · 2 · 10 = 84 000 Дж = 84 кДж.',
      ],
    },
    {
      title: 'Сравнение: лёд и вода',
      text: 'Почему при плавлении льда температура не растёт, хотя тепло подводится?',
      options: [
        { text: 'Тепло уходит в воздух', correct: false },
        { text: 'Энергия идёт на разрушение кристаллической решётки, а не на нагрев', correct: true },
        { text: 'Лёд плохо проводит тепло', correct: false },
        { text: 'Температура всё-таки растёт', correct: false },
      ],
      explanation: [
        'Во время плавления подводимая энергия расходуется на разрыв связей между молекулами в кристалле.',
        'Кинетическая энергия молекул (а значит, и температура) не растёт, пока весь лёд не расплавится.',
      ],
    },
    {
      title: 'Кипение воды',
      text: 'Вода уже нагрета до 100 °C. Что происходит с температурой, пока вода кипит?',
      options: [
        { text: 'Температура растёт дальше', correct: false },
        { text: 'Температура стоит на 100 °C, пока вся вода не испарится', correct: true },
        { text: 'Температура падает', correct: false },
        { text: 'Зависит от мощности нагревателя', correct: false },
      ],
      explanation: [
        'Во время кипения при нормальном атмосферном давлении вода держит 100 °C.',
        'Вся подводимая энергия идёт на парообразование: Q = L·m, где L ≈ 2,3·10⁶ Дж/кг.',
        'Температура не растёт, пока вся вода не превратится в пар.',
      ],
    },
  ];

  createTaskRunner('melting', tasks);
  renderProgressUI();
  bindResetProgress();
  reset();
  requestAnimationFrame(loop);
})();