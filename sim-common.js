/* =========================================================
   PhysicsLab — общие утилиты, прогресс, грамоты
   ========================================================= */
(function (global) {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  function getCanvasPos(canvas, evt) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (evt.clientX - rect.left) * scaleX,
      y: (evt.clientY - rect.top) * scaleY,
    };
  }

  function isInside(x, y, cx, cy, r) {
    const dx = x - cx, dy = y - cy;
    return dx * dx + dy * dy <= r * r;
  }

  // ---- ЕДИНЫЙ ИСТОЧНИК ПРАВДЫ О ТЕМАХ ----
  const ALL_TOPICS = [
    { id: 'pendulum', title: 'Маятник' },
    { id: 'hooke',    title: 'Закон Гука' },
    { id: 'fall',     title: 'Свободное падение' },
    { id: 'melting',  title: 'Плавление' },
    { id: 'electricity', title: 'Электричество' },
  ];
  const ALL_TOPIC_IDS = ALL_TOPICS.map((t) => t.id);

  // ---- ПРОГРЕСС ----
  const STORAGE_KEY = 'physicslab_progress';

  function loadProgress() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch { return []; }
  }
  function saveProgress(arr) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(arr)); } catch {}
  }

  function renderProgressList() {
    $$('.progress-list').forEach((list) => {
      list.innerHTML = '';
      ALL_TOPICS.forEach(({ id, title }) => {
        const li = document.createElement('li');
        li.dataset.topic = id;
        li.innerHTML = `<span class="dot"></span> ${title} <span class="check">✓</span>`;
        list.appendChild(li);
      });
    });
  }

  function checkFullProgress() {
    const done = loadProgress();
    if (done.length === ALL_TOPIC_IDS.length) {
      if (!localStorage.getItem('physicslab_full_cert_shown')) {
        localStorage.setItem('physicslab_full_cert_shown', 'true');
        setTimeout(() => showCertificate('full'), 1500);
      }
    }
  }

  function markTopicDone(topic) {
    const arr = loadProgress();
    if (!arr.includes(topic)) {
      arr.push(topic);
      saveProgress(arr);
    }
    renderProgressUI();
    checkFullProgress();
  }

  function renderProgressUI() {
    renderProgressList();
    const done = loadProgress();
    const doneEl = $('#progressDone');
    const totalEl = $('#progressTotal');
    const fillEl = $('#progressFill');
    if (doneEl) doneEl.textContent = done.length;
    if (totalEl) totalEl.textContent = ALL_TOPIC_IDS.length;
    if (fillEl) fillEl.style.width = (done.length / ALL_TOPIC_IDS.length * 100) + '%';
    $$('.progress-list li').forEach((li) => {
      li.classList.toggle('done', done.includes(li.dataset.topic));
    });
  }

  function bindResetProgress() {
    const btn = $('#resetProgressBtn');
    if (btn) btn.addEventListener('click', () => {
      saveProgress([]);
      localStorage.removeItem('physicslab_full_cert_shown');
      ALL_TOPIC_IDS.forEach((id) => {
        localStorage.removeItem(`physicslab_task_cert_${id}`);
      });
      renderProgressUI();
    });
  }

  // ---- ГРАМОТЫ ----
  function showCertificate(type) {
    let modal = document.getElementById('certModal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'certModal';
      modal.className = 'cert-modal';
      modal.innerHTML = `
        <div class="cert-card">
          <button class="cert-close" onclick="document.getElementById('certModal').classList.remove('show')">×</button>
          <div class="cert-icon" id="certIcon">🏆</div>
          <div class="cert-title" id="certTitle">Грамота</div>
          <div class="cert-text" id="certText">Вы успешно справились с заданием!</div>
          <div class="cert-name" id="certName">Ученик 9 класса</div>
          <div class="cert-date" id="certDate"></div>
          <div class="cert-seal">PhysicsLab<br>2026</div>
        </div>
      `;
      document.body.appendChild(modal);
      modal.addEventListener('click', (e) => {
        if (e.target === modal) modal.classList.remove('show');
      });
    }

    const iconEl = document.getElementById('certIcon');
    const titleEl = document.getElementById('certTitle');
    const textEl = document.getElementById('certText');
    const dateEl = document.getElementById('certDate');

    const today = new Date().toLocaleDateString('ru-RU', { year: 'numeric', month: 'long', day: 'numeric' });

    if (type === 'full') {
      iconEl.textContent = '👑';
      titleEl.textContent = 'Абсолютный чемпион';
      titleEl.style.color = '#27AE60';
      textEl.textContent = 'Вы прошли все лаборатории PhysicsLab и освоили все темы! Отличная работа!';
      dateEl.textContent = `Выдано: ${today}`;
    } else {
      iconEl.textContent = '🏆';
      titleEl.textContent = 'Отличная работа!';
      titleEl.style.color = '#E67E22';
      textEl.textContent = 'Вы без ошибок решили все задачи в этой лаборатории. Так держать!';
      dateEl.textContent = `Выдано: ${today}`;
    }

    modal.classList.add('show');
  }

  // ---- ЗАДАЧИ ----
  function createTaskRunner(topic, tasks) {
    let idx = 0;
    let correctCount = 0;
    
    const titleEl = $('#taskTitle');
    const textEl = $('#taskText');
    const optionsEl = $('#taskOptions');
    const feedbackEl = $('#taskFeedback');
    const nextBtn = $('#taskNext');
    
    if (!titleEl || !optionsEl) return { render: () => {} };

    // Создаем кнопку "Повторить", если её нет
    let retryBtn = $('#taskRetry');
    if (!retryBtn) {
      retryBtn = document.createElement('button');
      retryBtn.id = 'taskRetry';
      retryBtn.className = 'btn btn--small';
      retryBtn.style.cssText = 'background: #E74C3C; color: #fff; margin-right: 10px; display: none;';
      retryBtn.textContent = 'Повторить';
      nextBtn.parentNode.insertBefore(retryBtn, nextBtn);
    }

    function render() {
      const data = tasks[idx];
      titleEl.textContent = data.title;
      textEl.textContent = data.text;
      feedbackEl.className = 'task__feedback';
      feedbackEl.innerHTML = '';
      nextBtn.classList.remove('show');
      retryBtn.style.display = 'none';
      optionsEl.innerHTML = '';

      data.options.forEach((opt, i) => {
        const btn = document.createElement('button');
        btn.className = 'option';
        btn.textContent = opt.text;
        btn.addEventListener('click', () => onAnswer(i, data, optionsEl, feedbackEl, nextBtn, retryBtn));
        optionsEl.appendChild(btn);
      });
    }

    function onAnswer(chosenIdx, data, optionsEl, feedbackEl, nextBtn, retryBtn) {
      const buttons = $$('.option', optionsEl);
      
      // Если ответ правильный
      if (data.options[chosenIdx].correct) {
        buttons.forEach((b, i) => {
          b.disabled = true;
          if (data.options[i].correct) b.classList.add('correct');
        });
        
        feedbackEl.classList.add('show', 'task__feedback--ok');
        feedbackEl.innerHTML = `<h4>✓ Верно!</h4>
          <ol>${data.explanation.map((e) => `<li>${e}</li>`).join('')}</ol>`;
        
        correctCount++;
        
        // Если это была последняя задача - засчитываем прогресс
        if (correctCount === tasks.length) {
          markTopicDone(topic);
          const certKey = `physicslab_task_cert_${topic}`;
          if (!localStorage.getItem(certKey)) {
            localStorage.setItem(certKey, 'true');
            setTimeout(() => showCertificate('task'), 500);
          }
        }
        
        nextBtn.classList.add('show');
        retryBtn.style.display = 'none';
        
      } else {
        // Если ответ неправильный - НЕ показываем правильный
        buttons[chosenIdx].classList.add('wrong');
        
        feedbackEl.classList.add('show', 'task__feedback--fail');
        
        // Формируем подсказку (как решать)
        let hintText = '<h4>✕ Ошибка. Давай разберемся:</h4><ol>';
        data.explanation.forEach(step => {
          // Немного скрываем сам ответ в тексте (опционально)
          hintText += `<li>${step}</li>`;
        });
        hintText += '</ol><p style="margin-top:10px; font-weight:bold; color:#E74C3C;">Попробуй решить еще раз, используя эти шаги.</p>';
        
        feedbackEl.innerHTML = hintText;
        
        // Показываем кнопку "Повторить"
        retryBtn.style.display = 'inline-flex';
        nextBtn.classList.remove('show');
        
        // Блокируем кнопки, чтобы нельзя было спамить
        buttons.forEach(b => b.disabled = true);
      }
    }

    // Обработчик для кнопки "Повторить"
    retryBtn.addEventListener('click', () => {
      render(); // Просто перерисовываем ту же задачу
    });

    nextBtn?.addEventListener('click', () => {
      idx = (idx + 1) % tasks.length;
      render();
    });

    render();
    return { render };
  }

  global.PL = {
    $, $$,
    ALL_TOPICS, ALL_TOPIC_IDS,
    getCanvasPos, isInside,
    renderProgressList,
    markTopicDone, renderProgressUI, bindResetProgress,
    createTaskRunner,
  };
})(window);