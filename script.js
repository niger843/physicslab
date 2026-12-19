/* =========================================================
   PhysicsLab — скрипты главной страницы
   ========================================================= */
document.addEventListener('DOMContentLoaded', () => {
  
  // 1. Плавный скролл по якорям
  document.querySelectorAll('a[href^="#"]').forEach((link) => {
    link.addEventListener('click', (e) => {
      const id = link.getAttribute('href');
      if (id.length > 1) {
        const target = document.querySelector(id);
        if (target) {
          e.preventDefault();
          target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }
    });
  });

  // 2. Анимация появления блоков при скролле
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.1, rootMargin: "0px 0px -50px 0px" });

  document.querySelectorAll('.exp-card, .flow__step, .compare__item, .hero__text, .hero__visual').forEach(el => {
    el.classList.add('fade-in-up');
    observer.observe(el);
  });

  // 3. Кнопка "Наверх"
  const scrollTopBtn = document.createElement('button');
  scrollTopBtn.innerHTML = '↑';
  scrollTopBtn.className = 'scroll-top-btn';
  scrollTopBtn.title = 'Наверх';
  document.body.appendChild(scrollTopBtn);

  window.addEventListener('scroll', () => {
    if (window.scrollY > 400) scrollTopBtn.classList.add('show');
    else scrollTopBtn.classList.remove('show');
  });

  scrollTopBtn.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  // 4. Кнопка "Мне повезёт" (добавляется динамически)
  const heroActions = document.querySelector('.hero__actions');
  if (heroActions && !document.getElementById('randomBtn')) {
    const randomBtn = document.createElement('button');
    randomBtn.id = 'randomBtn';
    randomBtn.className = 'btn btn--ghost';
    randomBtn.style.marginLeft = '10px';
    randomBtn.innerHTML = '🎲 Мне повезёт';
    heroActions.appendChild(randomBtn);

    randomBtn.addEventListener('click', () => {
      // Отмечаем клик для бейджа "Счастливчик"
      localStorage.setItem('physicslab_random_clicked', 'true');
      
      const labs = ['pendulum.html', 'hooke.html', 'fall.html', 'melting.html', 'electricity.html'];
      const randomLab = labs[Math.floor(Math.random() * labs.length)];
      window.location.href = randomLab;
    });
  }

  // 5. Переключатель тем
  const toggleBtn = document.getElementById('themeToggle');
  if (toggleBtn) {
    const currentTheme = localStorage.getItem('theme');
    if (currentTheme === 'light') {
      document.body.classList.add('light-theme');
      toggleBtn.textContent = '🌙';
    } else {
      toggleBtn.textContent = '☀️';
    }

    toggleBtn.addEventListener('click', () => {
      document.body.classList.toggle('light-theme');
      if (document.body.classList.contains('light-theme')) {
        localStorage.setItem('theme', 'light');
        toggleBtn.textContent = '🌙';
      } else {
        localStorage.setItem('theme', 'dark');
        toggleBtn.textContent = '☀️';
      }
    });
  }

  // 6. Защита от случайного закрытия страницы
  let hasUnsavedProgress = false;
  document.body.addEventListener('click', (e) => {
    if (e.target.classList.contains('option')) hasUnsavedProgress = true;
  });
  window.addEventListener('beforeunload', (e) => {
    if (hasUnsavedProgress) {
      e.preventDefault();
      e.returnValue = '';
    }
  });
});