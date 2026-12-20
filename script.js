(function () {
  'use strict';

  function init() {
  const motionQuery = window.matchMedia
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : null;
  const finePointerQuery = window.matchMedia
    ? window.matchMedia('(pointer: fine)')
    : null;
  const mobileQuery = window.matchMedia
    ? window.matchMedia('(max-width: 768px)')
    : null;

  function prefersReducedMotion() {
    return Boolean(motionQuery && motionQuery.matches);
  }

  function isFinePointer() {
    return Boolean(finePointerQuery && finePointerQuery.matches);
  }

  function getFocusableElements(container) {
    if (!container) return [];
    const selector = [
      'a[href]',
      'button:not([disabled])',
      'input:not([disabled])',
      'select:not([disabled])',
      'textarea:not([disabled])',
      '[tabindex]:not([tabindex="-1"])'
    ].join(',');
    return Array.from(container.querySelectorAll(selector)).filter(
      (el) => !el.hasAttribute('hidden') && el.offsetParent !== null
    );
  }

  function trapFocus(e, container) {
    if (e.key !== 'Tab' || !container) return;
    const focusable = getFocusableElements(container);
    if (focusable.length === 0) {
      e.preventDefault();
      return;
    }
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }

  // =========================================================================
  // 1. Top Scroll Ruler + 2. Floating Menu Button Visibility
  // =========================================================================
  const scrollRuler = document.getElementById('scroll-ruler');
  const rulerThumb = scrollRuler
    ? scrollRuler.querySelector('.ruler-thumb')
    : document.querySelector('.ruler-thumb');
  const floatingMenuBtn = document.getElementById('floating-menu-btn');

  let scrollTicking = false;

  function updateScrollUI() {
    scrollTicking = false;
    const scrollY = window.scrollY || window.pageYOffset || 0;

    if (rulerThumb) {
      const maxScroll = Math.max(
        0,
        document.documentElement.scrollHeight - window.innerHeight
      );
      const progress =
        maxScroll > 0 ? Math.min(1, Math.max(0, scrollY / maxScroll)) : 0;
      const pct = (progress * 100).toFixed(3);
      rulerThumb.style.width = `${pct}%`;
      if (scrollRuler) {
        scrollRuler.style.setProperty('--scroll-progress', String(progress));
        scrollRuler.setAttribute('aria-valuenow', String(Math.round(progress * 100)));
      }
    }

    if (floatingMenuBtn) {
      const isMobile = Boolean(mobileQuery && mobileQuery.matches);
      const shouldShow = scrollY > 180 || isMobile;
      floatingMenuBtn.classList.toggle('is-visible', shouldShow);
    }
  }

  function requestScrollUpdate() {
    if (!scrollTicking) {
      scrollTicking = true;
      window.requestAnimationFrame(updateScrollUI);
    }
  }

  // =========================================================================
  // Shared Drawer Scroll Lock & Escape Coordination
  // =========================================================================
  const navDrawer = document.getElementById('nav-drawer');
  const drawerBackdrop = document.getElementById('drawer-backdrop');
  const drawerClose = document.getElementById('drawer-close');

  const projectDrawer = document.getElementById('project-drawer');
  const projectBackdrop = document.getElementById('project-drawer-backdrop');
  const projectClose = document.getElementById('drawer-project-close');

  const navUsesHidden = Boolean(navDrawer && navDrawer.hasAttribute('hidden'));
  const navBackdropUsesHidden = Boolean(
    drawerBackdrop && drawerBackdrop.hasAttribute('hidden')
  );
  const projectUsesHidden = Boolean(
    projectDrawer && projectDrawer.hasAttribute('hidden')
  );
  const projectBackdropUsesHidden = Boolean(
    projectBackdrop && projectBackdrop.hasAttribute('hidden')
  );

  let isNavOpen = false;
  let isProjectOpen = false;
  let lastNavTrigger = null;
  let lastProjectTrigger = null;

  function syncBodyLock() {
    document.body.style.overflow = isNavOpen || isProjectOpen ? 'hidden' : '';
  }

  const drawerCloseTimers = new WeakMap();

  function openDrawerElement(drawer, backdrop, useHiddenDrawer, useHiddenBackdrop) {
    if (!drawer) return;
    const pendingTimer = drawerCloseTimers.get(drawer);
    if (pendingTimer) {
      window.clearTimeout(pendingTimer);
      drawerCloseTimers.delete(drawer);
    }
    if (useHiddenDrawer) drawer.removeAttribute('hidden');
    if (backdrop && useHiddenBackdrop) backdrop.removeAttribute('hidden');
    drawer.setAttribute('aria-hidden', 'false');

    // Allow hidden removal to paint before applying transition class.
    window.requestAnimationFrame(() => {
      drawer.classList.add('is-open');
      if (backdrop) backdrop.classList.add('is-open');
    });
  }

  function closeDrawerElement(drawer, backdrop, useHiddenDrawer, useHiddenBackdrop) {
    if (!drawer) return;
    drawer.classList.remove('is-open');
    if (backdrop) backdrop.classList.remove('is-open');
    drawer.setAttribute('aria-hidden', 'true');

    if (useHiddenDrawer || useHiddenBackdrop) {
      const delay = prefersReducedMotion() ? 0 : 280;
      const timerId = window.setTimeout(() => {
        drawerCloseTimers.delete(drawer);
        if (!drawer.classList.contains('is-open')) {
          if (useHiddenDrawer) drawer.setAttribute('hidden', '');
          if (backdrop && useHiddenBackdrop) backdrop.setAttribute('hidden', '');
        }
      }, delay);
      drawerCloseTimers.set(drawer, timerId);
    }
  }

  function openNavDrawer(trigger) {
    if (!navDrawer || isNavOpen) return;
    if (isProjectOpen) closeProjectDrawer(false);

    lastNavTrigger =
      trigger instanceof HTMLElement
        ? trigger
        : document.activeElement instanceof HTMLElement
          ? document.activeElement
          : floatingMenuBtn;

    isNavOpen = true;
    openDrawerElement(
      navDrawer,
      drawerBackdrop,
      navUsesHidden,
      navBackdropUsesHidden
    );
    if (floatingMenuBtn) {
      floatingMenuBtn.setAttribute('aria-expanded', 'true');
    }
    syncBodyLock();

    const focusTarget = drawerClose || getFocusableElements(navDrawer)[0];
    if (focusTarget) {
      window.requestAnimationFrame(() => focusTarget.focus({ preventScroll: true }));
    }
  }

  function closeNavDrawer(restoreFocus = true) {
    if (!navDrawer || !isNavOpen) return;
    isNavOpen = false;
    closeDrawerElement(
      navDrawer,
      drawerBackdrop,
      navUsesHidden,
      navBackdropUsesHidden
    );
    if (floatingMenuBtn) {
      floatingMenuBtn.setAttribute('aria-expanded', 'false');
    }
    syncBodyLock();

    if (restoreFocus && lastNavTrigger && typeof lastNavTrigger.focus === 'function') {
      lastNavTrigger.focus({ preventScroll: true });
    }
  }

  if (floatingMenuBtn && navDrawer) {
    floatingMenuBtn.addEventListener('click', () => {
      if (isNavOpen) {
        closeNavDrawer(true);
      } else {
        openNavDrawer(floatingMenuBtn);
      }
    });
  }

  if (drawerClose) {
    drawerClose.addEventListener('click', () => closeNavDrawer(true));
  }

  if (drawerBackdrop) {
    drawerBackdrop.addEventListener('click', () => closeNavDrawer(true));
  }

  if (navDrawer) {
    navDrawer.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => {
        closeNavDrawer(false);
      });
    });
  }

  // =========================================================================
  // 3. Floating Cobalt "View" Cursor on .flagship-card
  // =========================================================================
  const viewCursor = document.getElementById('view-cursor');
  const flagshipCards = document.querySelectorAll('.flagship-card');

  let hideViewCursorGlobal = () => {};

  if (viewCursor && flagshipCards.length > 0) {
    let cursorActive = false;
    let targetX = 0;
    let targetY = 0;
    let currentX = 0;
    let currentY = 0;
    let cursorRafId = null;

    function applyCursorPosition(x, y) {
      viewCursor.style.left = `${x.toFixed(2)}px`;
      viewCursor.style.top = `${y.toFixed(2)}px`;
      viewCursor.style.setProperty('--cursor-x', `${x.toFixed(2)}px`);
      viewCursor.style.setProperty('--cursor-y', `${y.toFixed(2)}px`);
    }

    function stepViewCursor() {
      currentX += (targetX - currentX) * 0.2;
      currentY += (targetY - currentY) * 0.2;
      applyCursorPosition(currentX, currentY);

      const settled =
        Math.abs(targetX - currentX) < 0.25 && Math.abs(targetY - currentY) < 0.25;

      if (cursorActive || !settled) {
        cursorRafId = window.requestAnimationFrame(stepViewCursor);
      } else {
        cursorRafId = null;
      }
    }

    function showViewCursor(e) {
      if (!isFinePointer() || prefersReducedMotion() || e.pointerType === 'touch') {
        return;
      }
      if (!cursorActive) {
        currentX = e.clientX;
        currentY = e.clientY;
        applyCursorPosition(currentX, currentY);
      }
      targetX = e.clientX;
      targetY = e.clientY;
      cursorActive = true;
      viewCursor.classList.add('is-visible', 'is-active');
      if (cursorRafId === null) {
        cursorRafId = window.requestAnimationFrame(stepViewCursor);
      }
    }

    function moveViewCursor(e) {
      if (!cursorActive || !isFinePointer() || prefersReducedMotion()) return;
      targetX = e.clientX;
      targetY = e.clientY;
      if (cursorRafId === null) {
        cursorRafId = window.requestAnimationFrame(stepViewCursor);
      }
    }

    function hideViewCursor() {
      cursorActive = false;
      viewCursor.classList.remove('is-visible', 'is-active');
    }
    hideViewCursorGlobal = hideViewCursor;

    flagshipCards.forEach((card) => {
      card.addEventListener('pointerenter', showViewCursor);
      card.addEventListener('pointermove', moveViewCursor);
      card.addEventListener('pointerleave', hideViewCursor);
      card.addEventListener('pointercancel', hideViewCursor);
    });

    window.addEventListener('blur', hideViewCursor);
  }

  // =========================================================================
  // 4. Magnetic Circular Buttons (.magnetic-btn)
  // =========================================================================
  const magneticButtons = document.querySelectorAll('.magnetic-btn');
  const MAGNETIC_STRENGTH = 0.22;

  magneticButtons.forEach((btn) => {
    btn.addEventListener('pointermove', (e) => {
      if (prefersReducedMotion() || e.pointerType === 'touch') return;
      const rect = btn.getBoundingClientRect();
      const dx = e.clientX - (rect.left + rect.width / 2);
      const dy = e.clientY - (rect.top + rect.height / 2);
      btn.style.transition = 'transform 0.08s cubic-bezier(0.22, 1, 0.36, 1)';
      btn.style.transform = `translate3d(${(dx * MAGNETIC_STRENGTH).toFixed(2)}px, ${(dy * MAGNETIC_STRENGTH).toFixed(2)}px, 0)`;
    });

    const resetMagnet = () => {
      btn.style.transition = '';
      btn.style.transform = '';
    };

    btn.addEventListener('pointerleave', resetMagnet);
    btn.addEventListener('pointercancel', resetMagnet);
  });

  // =========================================================================
  // 5. Rauno-Style Deterministic Glyph Scramble (.work-row -> .scramble-title)
  // =========================================================================
  const SCRAMBLE_GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#$%&*+-_';
  const SCRAMBLE_DURATION_MS = 260;
  const scrambleFrames = new WeakMap();

  function triggerScramble(titleEl, seedOffset) {
    if (!titleEl || prefersReducedMotion()) return;
    if (!titleEl.dataset.originalText) {
      titleEl.dataset.originalText = titleEl.textContent || '';
    }
    const original = titleEl.dataset.originalText;
    const len = original.length;
    if (len === 0) return;

    const prevRaf = scrambleFrames.get(titleEl);
    if (prevRaf) {
      window.cancelAnimationFrame(prevRaf);
    }

    const startTime = performance.now();
    let frameIndex = 0;

    function tick(now) {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / SCRAMBLE_DURATION_MS);
      const lockedCount = Math.floor(progress * len);
      frameIndex += 1;

      if (progress >= 1) {
        titleEl.textContent = original;
        scrambleFrames.delete(titleEl);
        return;
      }

      let output = '';
      for (let i = 0; i < len; i += 1) {
        const ch = original[i];
        if (i < lockedCount || ch === ' ') {
          output += ch;
        } else {
          const glyphIdx =
            (i * 17 + frameIndex * 7 + seedOffset * 13) % SCRAMBLE_GLYPHS.length;
          output += SCRAMBLE_GLYPHS[glyphIdx];
        }
      }
      titleEl.textContent = output;
      const nextRaf = window.requestAnimationFrame(tick);
      scrambleFrames.set(titleEl, nextRaf);
    }

    const initialRaf = window.requestAnimationFrame(tick);
    scrambleFrames.set(titleEl, initialRaf);
  }

  document.querySelectorAll('.work-row').forEach((row, index) => {
    const titleEl = row.querySelector('.scramble-title');
    if (!titleEl) return;
    titleEl.dataset.originalText = titleEl.textContent || '';

    row.addEventListener('pointerenter', (e) => {
      if (e.pointerType === 'touch') return;
      triggerScramble(titleEl, index + 1);
    });

    row.addEventListener('focusin', (e) => {
      if (e.relatedTarget instanceof Node && row.contains(e.relatedTarget)) {
        return;
      }
      triggerScramble(titleEl, index + 1);
    });
  });

  // =========================================================================
  // 6. Project Filtering (.filter-pill[data-filter] + .work-row[data-category])
  // =========================================================================
  const filterPills = document.querySelectorAll('.filter-pill[data-filter]');
  const workRows = document.querySelectorAll('.work-row[data-category]');

  if (filterPills.length > 0 && workRows.length > 0) {
    filterPills.forEach((pill) => {
      pill.addEventListener('click', () => {
        const selected = (pill.getAttribute('data-filter') || 'all').trim();

        filterPills.forEach((btn) => {
          const isActive = btn === pill;
          btn.classList.toggle('is-active', isActive);
          btn.classList.toggle('active', isActive);
          btn.setAttribute('aria-pressed', String(isActive));
        });

        workRows.forEach((row) => {
          const raw = (row.getAttribute('data-category') || '').trim();
          const categories = raw ? raw.split(/[\s,]+/) : [];
          const matches = selected === 'all' || categories.includes(selected);
          row.hidden = !matches;
        });
      });
    });
  }

  // =========================================================================
  // 7. Slide-Over Project Detail Drawer (.open-project[data-project])
  // =========================================================================
  const PROJECT_DATA = {
    'blood-donor': {
      title: 'BloodBridge (AI Blood Donor Platform)',
      meta: 'PostgreSQL, Node.js / Express Modular Monolith, React, Vite',
      live: 'https://blood-bank-frontend-chi.vercel.app/',
      github: 'https://github.com/dev878/blood_bank',
      problem:
        'Regional blood banks and hospitals lose critical turnaround time when donor eligibility, component shelf-life tracking, and cross-match reservations live in fragmented tools.',
      flow:
        'Donor Screening & 56-Day Eligibility -> Component Collection (Whole Blood / PRBC / Platelets / FFP) & TTI Quarantine -> Transactional FIFO Reservation & Dispatch Traceability.',
      decisions: [
        'Modeled a normalized PostgreSQL schema with checksum-tracked idempotent migrations (001–014) covering component shelf lives, wastage audits, and dispatch logs.',
        'Enforced transactional row locks (FOR UPDATE) for FIFO unit reservation, overdue SLA guards, mandatory hemoglobin thresholds, and strict role-scoped access control.',
        'Built an editorial three-portal clinical UI (Donor Hub with QR card, Hospital Live Stock Explorer, and Blood Bank Operations) deployed across Vercel and Render.'
      ]
    },
    'expense-analyzer': {
      title: 'Smart Expense Analyzer',
      meta: 'Python, Streamlit, Pandas, Scikit-learn, Plotly',
      github: 'https://github.com/dev878/smart-expense-analyzer',
      problem:
        'Users exporting raw bank CSV files struggle to spot spending leaks, normalize inconsistent merchant strings, and detect unusual transactions in flat spreadsheets.',
      flow:
        'CSV Upload & Column Detection -> Pandas Cleaning -> Rule + TF-IDF Categorization -> K-Means Clustering & Anomaly Checks -> Interactive Plotly Charts & PDF Export.',
      decisions: [
        'Structured a multi-page Streamlit workflow separating CSV ingestion, visual analytics, and downloadable PDF report generation.',
        'Combined deterministic rules with TF-IDF text vectorization and K-Means clustering to group messy transaction descriptions reliably.',
        'Paired interactive Plotly breakdowns with outlier flagging so high-variance expenses stand out immediately.'
      ]
    },
    'diabetes-app': {
      title: 'Diabetes Prediction Application',
      meta: 'Python, Scikit-learn, Streamlit',
      github: 'https://github.com/dev878',
      problem:
        'Offline machine learning notebooks are inaccessible to non-technical users who need a clean way to enter clinical measurements and interpret predictions.',
      flow:
        '8-Parameter Clinical Input Form -> Feature Scaling & Validation -> Logistic Regression / SVM Inference -> Prediction & Accuracy Context Display.',
      decisions: [
        'Trained and evaluated supervised classifiers (Logistic Regression and SVM) on 700+ clinical records achieving >80% accuracy.',
        'Organized 8 clinical parameters into a focused single-screen Streamlit form with clear units and bounds.',
        'Displayed model output alongside validation accuracy context so predictions remain transparent and easy to interpret.'
      ]
    },
    'nav-monitor': {
      title: 'Mutual Fund NAV Monitor',
      meta: 'Python, REST APIs, PostgreSQL, SQLAlchemy',
      github: 'https://github.com/dev878/nav.git',
      problem:
        'Manually tracking daily mutual fund Net Asset Value (NAV) updates and comparing them against 90-day historical benchmarks is repetitive and error-prone.',
      flow:
        'MFAPI JSON Ingestion -> Schema Normalization -> PostgreSQL Time-Series Storage (SQLAlchemy) -> 90-Day Rolling Analytics -> Threshold Alert Dispatch.',
      decisions: [
        'Persisted daily NAV time-series records in PostgreSQL via SQLAlchemy to compute rolling 90-day low, average, and high benchmarks.',
        'Implemented automated condition-triggered alerts with duplicate suppression to prevent repeated notifications for the same threshold.',
        'Added defensive parsing and error handling around external MFAPI responses for dependable daily runs.'
      ]
    }
  };

  const projectTitleEl = document.getElementById('drawer-project-title');
  const projectMetaEl = document.getElementById('drawer-project-meta');
  const projectBodyEl = document.getElementById('drawer-project-body');
  const projectGithubEl = document.getElementById('drawer-project-github');
  const projectLiveEl = document.getElementById('drawer-project-live');
  const projectFootEl = projectGithubEl
    ? projectGithubEl.closest('.project-drawer-foot')
    : null;

  function isSafeExternalUrl(rawUrl) {
    try {
      const parsed = new URL(rawUrl, window.location.origin);
      return parsed.protocol === 'https:';
    } catch (_err) {
      return false;
    }
  }

  function renderProjectBody(project) {
    if (!projectBodyEl) return;
    projectBodyEl.replaceChildren();

    const sections = [
      { heading: 'Problem', text: project.problem },
      { heading: 'Architecture & Flow', text: project.flow },
      { heading: 'Key Decisions', items: project.decisions }
    ];

    sections.forEach((section) => {
      const block = document.createElement('section');
      block.className = 'drawer-section';

      const h3 = document.createElement('h3');
      h3.textContent = section.heading;
      block.appendChild(h3);

      if (section.text) {
        const p = document.createElement('p');
        p.textContent = section.text;
        block.appendChild(p);
      }

      if (Array.isArray(section.items)) {
        const ul = document.createElement('ul');
        section.items.forEach((item) => {
          const li = document.createElement('li');
          li.textContent = item;
          ul.appendChild(li);
        });
        block.appendChild(ul);
      }

      projectBodyEl.appendChild(block);
    });
  }

  const RESUME_OPTIONS = [
    {
      role: 'Data Scientist',
      focus: 'ML Modeling · EDA · Streamlit & Power BI',
      href: 'assets/Devansh_Gupta_Data_Scientist_2027.pdf'
    },
    {
      role: 'Data Engineer',
      focus: 'ETL Pipelines · 3NF SQL · Fabric & AWS S3',
      href: 'assets/Devansh_Gupta_Data_Engineer_2027.pdf'
    },
    {
      role: 'Software Engineer',
      focus: 'Python · C++ · REST APIs · MySQL & DSA',
      href: 'assets/Devansh_Gupta_Software_Engineer_2027.pdf'
    }
  ];

  const ALLOWED_PDF_PATHS = new Set(RESUME_OPTIONS.map((item) => item.href));

  function openResumeDrawer(trigger) {
    if (!projectDrawer) return;
    if (isNavOpen) closeNavDrawer(false);
    hideViewCursorGlobal();

    lastProjectTrigger =
      trigger instanceof HTMLElement
        ? trigger
        : document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;

    if (projectTitleEl) projectTitleEl.textContent = 'Resumes';
    if (projectMetaEl) {
      projectMetaEl.textContent = '';
      projectMetaEl.hidden = true;
    }
    if (projectGithubEl) {
      projectGithubEl.hidden = true;
    }
    if (projectFootEl) {
      projectFootEl.hidden = true;
    }

    if (projectBodyEl) {
      projectBodyEl.replaceChildren();

      const list = document.createElement('div');
      list.className = 'resume-option-list';

      RESUME_OPTIONS.forEach((item) => {
        if (!ALLOWED_PDF_PATHS.has(item.href)) return;

        const link = document.createElement('a');
        link.className = 'resume-option-link';
        link.setAttribute('href', item.href);
        link.setAttribute('target', '_blank');
        link.setAttribute('rel', 'noopener noreferrer');

        const info = document.createElement('div');
        info.className = 'resume-option-info';

        const title = document.createElement('div');
        title.className = 'resume-option-title';
        title.textContent = item.role;

        const sub = document.createElement('div');
        sub.className = 'resume-option-sub';
        sub.textContent = item.focus;

        info.appendChild(title);
        info.appendChild(sub);

        const arrow = document.createElement('span');
        arrow.className = 'resume-option-arrow';
        arrow.textContent = 'Open PDF \u2197';

        link.appendChild(info);
        link.appendChild(arrow);
        list.appendChild(link);
      });

      projectBodyEl.appendChild(list);
    }

    isProjectOpen = true;
    openDrawerElement(
      projectDrawer,
      projectBackdrop,
      projectUsesHidden,
      projectBackdropUsesHidden
    );
    syncBodyLock();

    const focusTarget = projectClose || getFocusableElements(projectDrawer)[0];
    if (focusTarget) {
      window.requestAnimationFrame(() => focusTarget.focus({ preventScroll: true }));
    }
  }

  function openProjectDrawer(projectId, trigger) {
    if (!projectDrawer) return;
    const project = PROJECT_DATA[projectId];
    if (!project) return;

    if (isNavOpen) closeNavDrawer(false);
    hideViewCursorGlobal();

    lastProjectTrigger =
      trigger instanceof HTMLElement
        ? trigger
        : document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;

    if (projectTitleEl) projectTitleEl.textContent = project.title;
    if (projectMetaEl) {
      projectMetaEl.hidden = false;
      projectMetaEl.textContent = project.meta;
    }
    if (projectLiveEl) {
      if (project.live && isSafeExternalUrl(project.live)) {
        projectLiveEl.hidden = false;
        projectLiveEl.setAttribute('href', project.live);
      } else {
        projectLiveEl.hidden = true;
        projectLiveEl.removeAttribute('href');
      }
    }
    if (projectGithubEl) {
      projectGithubEl.hidden = false;
      const safeHref = isSafeExternalUrl(project.github)
        ? project.github
        : 'https://github.com/dev878';
      projectGithubEl.setAttribute('href', safeHref);
    }
    if (projectFootEl) {
      projectFootEl.hidden = false;
    }
    renderProjectBody(project);

    isProjectOpen = true;
    openDrawerElement(
      projectDrawer,
      projectBackdrop,
      projectUsesHidden,
      projectBackdropUsesHidden
    );
    syncBodyLock();

    const focusTarget = projectClose || getFocusableElements(projectDrawer)[0];
    if (focusTarget) {
      window.requestAnimationFrame(() => focusTarget.focus({ preventScroll: true }));
    }
  }

  function closeProjectDrawer(restoreFocus = true) {
    if (!projectDrawer || !isProjectOpen) return;
    isProjectOpen = false;
    closeDrawerElement(
      projectDrawer,
      projectBackdrop,
      projectUsesHidden,
      projectBackdropUsesHidden
    );
    syncBodyLock();

    if (
      restoreFocus &&
      lastProjectTrigger &&
      typeof lastProjectTrigger.focus === 'function'
    ) {
      lastProjectTrigger.focus({ preventScroll: true });
    }
  }

  document.querySelectorAll('.open-project[data-project]').forEach((trigger) => {
    const activate = (e) => {
      if (trigger.tagName === 'A') {
        e.preventDefault();
      }
      const projectId = trigger.getAttribute('data-project');
      if (projectId) {
        openProjectDrawer(projectId, trigger);
      }
    };

    trigger.addEventListener('click', activate);
    trigger.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        activate(e);
      }
    });
  });

  document.querySelectorAll('.open-resumes').forEach((trigger) => {
    trigger.addEventListener('click', (e) => {
      e.preventDefault();
      openResumeDrawer(trigger);
    });
  });

  if (projectClose) {
    projectClose.addEventListener('click', () => closeProjectDrawer(true));
  }

  if (projectBackdrop) {
    projectBackdrop.addEventListener('click', () => closeProjectDrawer(true));
  }

  // Global keyboard handler for Escape & drawer focus trapping
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (isProjectOpen) {
        closeProjectDrawer(true);
        return;
      }
      if (isNavOpen) {
        closeNavDrawer(true);
        return;
      }
    }

    if (isProjectOpen && projectDrawer) {
      trapFocus(e, projectDrawer);
    } else if (isNavOpen && navDrawer) {
      trapFocus(e, navDrawer);
    }
  });

  // =========================================================================
  // 8. Copy Email (#copy-email-btn) & Auto Visitor Local Clock (#ist-clock)
  // =========================================================================
  const copyEmailBtn = document.getElementById('copy-email-btn');
  const EMAIL_ADDRESS = 'devansh.gupta176@gmail.com';

  function fallbackCopyText(text) {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.select();
    try {
      document.execCommand('copy');
    } finally {
      document.body.removeChild(textarea);
    }
  }

  if (copyEmailBtn) {
    const originalCopyLabel = copyEmailBtn.textContent.trim() || 'Copy email';
    let copyResetTimer = null;

    copyEmailBtn.addEventListener('click', async () => {
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(EMAIL_ADDRESS);
        } else {
          fallbackCopyText(EMAIL_ADDRESS);
        }
      } catch (_err) {
        try {
          fallbackCopyText(EMAIL_ADDRESS);
        } catch (_fallbackErr) {
          // Ignore clipboard denial in restricted environments
        }
      }

      copyEmailBtn.textContent = 'Copied \u2713';
      if (copyResetTimer !== null) {
        window.clearTimeout(copyResetTimer);
      }
      copyResetTimer = window.setTimeout(() => {
        copyEmailBtn.textContent = originalCopyLabel;
        copyResetTimer = null;
      }, 2200);
    });
  }

  const localTimeLabelEl = document.getElementById('local-time-label');
  const istClockEl = document.getElementById('ist-clock');
  if (istClockEl) {
    const resolvedTimeZone = (() => {
      try {
        return Intl.DateTimeFormat().resolvedOptions().timeZone || '';
      } catch (_err) {
        return '';
      }
    })();

    const TIMEZONE_REGION_LABELS = {
      'Asia/Kolkata': 'India',
      'Asia/Calcutta': 'India',
      'Asia/Katmandu': 'Kathmandu',
      'America/Argentina/Buenos_Aires': 'Buenos Aires',
      'America/Indiana/Indianapolis': 'Indianapolis'
    };

    function formatLocationLabel(tz) {
      if (!tz || tz === 'UTC' || tz === 'Etc/UTC') return 'Local Time';
      if (TIMEZONE_REGION_LABELS[tz]) {
        return `${TIMEZONE_REGION_LABELS[tz]} Local Time`;
      }
      const rawSegment = tz.split('/').pop();
      if (!rawSegment) return 'Local Time';
      return `${rawSegment.replace(/_/g, ' ')} Local Time`;
    }

    if (localTimeLabelEl) {
      localTimeLabelEl.textContent = formatLocationLabel(resolvedTimeZone);
    }

    const isIndiaTz =
      resolvedTimeZone === 'Asia/Kolkata' || resolvedTimeZone === 'Asia/Calcutta';
    const clockLocale = isIndiaTz ? 'en-IN' : undefined;
    const baseClockOptions = {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
      timeZoneName: 'short'
    };

    let localClockFormatter;
    try {
      const options = resolvedTimeZone
        ? { ...baseClockOptions, timeZone: resolvedTimeZone }
        : baseClockOptions;
      localClockFormatter = new Intl.DateTimeFormat(clockLocale, options);
    } catch (_err) {
      localClockFormatter = new Intl.DateTimeFormat(undefined, baseClockOptions);
    }

    function updateLocalClock() {
      istClockEl.textContent = localClockFormatter.format(new Date());
    }

    updateLocalClock();
    window.setInterval(updateLocalClock, 1000);
  }

  // =========================================================================
  // Global Listeners & Reduced-Motion Reset
  // =========================================================================
  window.addEventListener('scroll', requestScrollUpdate, { passive: true });
  window.addEventListener('resize', requestScrollUpdate, { passive: true });

  if (motionQuery && typeof motionQuery.addEventListener === 'function') {
    motionQuery.addEventListener('change', () => {
      if (prefersReducedMotion()) {
        magneticButtons.forEach((btn) => {
          btn.style.transform = '';
          btn.style.transition = '';
        });
        if (viewCursor) {
          viewCursor.classList.remove('is-visible', 'is-active');
        }
      }
    });
  }

  updateScrollUI();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
