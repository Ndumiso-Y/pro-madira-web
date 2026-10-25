// Pro Madira Solutions — progressive enhancements only; the page works without JS.
(() => {
  const header = document.querySelector('[data-header]');
  const toggle = document.querySelector('[data-nav-toggle]');
  const nav = document.querySelector('[data-nav]');
  const mobileNav = window.matchMedia('(max-width: 1023px)');

  /* ---- Mobile navigation ---- */
  const setOpen = (open, { focusToggle = false } = {}) => {
    header.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    if (open) nav.querySelector('a')?.focus();
    else if (focusToggle) toggle.focus();
  };
  toggle.addEventListener('click', () => setOpen(toggle.getAttribute('aria-expanded') !== 'true'));
  nav.addEventListener('click', (e) => { if (e.target.closest('a') && mobileNav.matches) setOpen(false); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && header.classList.contains('is-open')) setOpen(false, { focusToggle: true });
  });
  document.addEventListener('click', (e) => {
    if (header.classList.contains('is-open') && !header.contains(e.target)) setOpen(false);
  });
  mobileNav.addEventListener('change', () => setOpen(false));

  /* ---- Header background once the page scrolls ---- */
  const onScroll = () => header.classList.toggle('is-scrolled', window.scrollY > 24);
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  /* ---- Highlight the nav item for the section in view ---- */
  const links = [...document.querySelectorAll('.site-nav__list a')];
  const targets = links.map((a) => document.querySelector(a.getAttribute('href'))).filter(Boolean);
  const setCurrent = (id) => links.forEach((a) => {
    if (a.getAttribute('href') === `#${id}`) a.setAttribute('aria-current', 'true');
    else a.removeAttribute('aria-current');
  });
  const spy = () => {
    const line = window.innerHeight * 0.35;
    let current = targets[0];
    for (const t of targets) if (t.getBoundingClientRect().top <= line) current = t;
    // a section shorter than the viewport may never reach the line at the page end
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) current = targets[targets.length - 1];
    setCurrent(current.id);
  };
  spy();
  window.addEventListener('scroll', spy, { passive: true });
  window.addEventListener('resize', spy);

  /* ---- Enquiry form: preview only, never sends ---- */
  const form = document.querySelector('[data-enquiry]');
  const status = document.querySelector('[data-enquiry-status]');
  if (form) {
    const messages = {
      name: 'Please enter your name.',
      email: 'Please enter a valid email address.',
      message: 'Please tell us what you need.',
    };
    const showError = (field, msg) => {
      const id = `${field.id}-error`;
      let el = document.getElementById(id);
      if (msg) {
        if (!el) {
          el = document.createElement('p');
          el.id = id;
          el.className = 'field__error';
          field.insertAdjacentElement('afterend', el);
        }
        el.textContent = msg;
        field.setAttribute('aria-invalid', 'true');
        field.setAttribute('aria-describedby', id);
      } else {
        el?.remove();
        field.removeAttribute('aria-invalid');
        field.removeAttribute('aria-describedby');
      }
    };
    form.addEventListener('input', (e) => {
      if (e.target.getAttribute('aria-invalid') === 'true' && e.target.checkValidity()) showError(e.target, '');
    });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      let firstInvalid = null;
      for (const field of form.querySelectorAll('[required]')) {
        const valid = field.value.trim() !== '' && field.checkValidity();
        showError(field, valid ? '' : messages[field.name]);
        if (!valid && !firstInvalid) firstInvalid = field;
      }
      status.classList.add('is-notice');
      if (firstInvalid) {
        status.textContent = 'Please complete the highlighted fields.';
        firstInvalid.focus();
        return;
      }
      status.textContent = 'Preview only — nothing has been sent. This form is not connected yet. Please email info@promadirasolutions.co.za or call +27 14 880 0550.';
    });
  }

  /* ---- Footer year ---- */
  const year = document.querySelector('[data-year]');
  if (year) year.textContent = String(new Date().getFullYear());
})();
