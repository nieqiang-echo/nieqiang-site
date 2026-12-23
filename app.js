(() => {
  const viewer = document.getElementById('viewer');
  const viewerBody = viewer.querySelector('.viewer-body');
  const positionEl = document.getElementById('position');
  const feedbackEl = document.getElementById('feedback');
  const closeBtn = document.getElementById('close');
  const prevBtn = document.getElementById('prev');
  const nextBtn = document.getElementById('next');
  const copyBtn = document.getElementById('copy');
  const moreBtn = document.getElementById('more');

  const picks = Array.from(document.querySelectorAll('.pick'));
  const captions = Array.from(document.querySelectorAll('.caption'));
  const filterBtns = Array.from(document.querySelectorAll('.filters button'));
  const projects = Array.from(document.querySelectorAll('details.project'));

  const INITIAL_VISIBLE = 8;
  let activeCategory = 'all';
  let expandedAll = false;
  let currentId = null;

  // --- Blister pack rack selector ---
  function selectPick(id, updateHash = false) {
    picks.forEach((p) => {
      const match = p.dataset.pick === id;
      p.setAttribute('aria-pressed', String(match));
    });
    captions.forEach((c) => {
      c.hidden = c.id !== `product-${id}`;
    });
    if (updateHash) {
      history.replaceState(null, '', `#projects/${id}`);
    }
  }

  picks.forEach((pick) => {
    const id = pick.dataset.pick;
    pick.addEventListener('mouseenter', () => selectPick(id));
    pick.addEventListener('focus', () => selectPick(id));
    pick.addEventListener('click', (e) => {
      e.preventDefault();
      selectPick(id);
      openProject(id);
    });
  });

  // Caption links also open the matching modal
  captions.forEach((cap) => {
    const link = cap.querySelector('a[data-open]');
    if (!link) return;
    link.addEventListener('click', (e) => {
      e.preventDefault();
      openProject(link.dataset.open);
    });
  });

  // Inline bio / honours project links
  document.querySelectorAll('a[data-open]').forEach((link) => {
    if (link.closest('.caption')) return;
    link.addEventListener('click', (e) => {
      e.preventDefault();
      openProject(link.dataset.open);
    });
  });

  // Default selected blister item
  if (picks.length) {
    selectPick(picks[0].dataset.pick);
  }

  // --- Category filtering & expand toggle ---
  function getVisibleProjects() {
    return projects.filter((p) => !p.hidden);
  }

  function applyFilter() {
    let matched = 0;
    let shown = 0;

    projects.forEach((card) => {
      const cats = (card.dataset.category || '').split('|').map((s) => s.trim());
      const matches = activeCategory === 'all' || cats.includes(activeCategory);
      if (!matches) {
        card.hidden = true;
        return;
      }
      matched++;
      const shouldShow = activeCategory !== 'all' || expandedAll || matched <= INITIAL_VISIBLE;
      card.hidden = !shouldShow;
      if (shouldShow) shown++;
    });

    if (activeCategory === 'all' && matched > INITIAL_VISIBLE && !expandedAll) {
      moreBtn.hidden = false;
      moreBtn.textContent = `Show all ${matched} projects`;
    } else if (activeCategory === 'all' && expandedAll && matched > INITIAL_VISIBLE) {
      moreBtn.hidden = false;
      moreBtn.textContent = 'Show fewer projects';
    } else {
      moreBtn.hidden = true;
    }
  }

  filterBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      activeCategory = btn.dataset.filter;
      filterBtns.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
      applyFilter();
    });
  });

  moreBtn.addEventListener('click', () => {
    expandedAll = !expandedAll;
    applyFilter();
  });

  // --- Project Modal Viewer ---
  function findProject(id) {
    return projects.find((p) => p.id === `projects/${id}`);
  }

  function getOrderedIds() {
    const visible = getVisibleProjects();
    const list = visible.length ? visible : projects;
    return list.map((p) => p.id.replace('projects/', ''));
  }

  function renderModal(id) {
    const card = findProject(id);
    if (!card) return false;

    currentId = id;
    const ids = getOrderedIds();
    const idx = ids.indexOf(id);
    const total = idx === -1 ? projects.length : ids.length;
    const displayIdx = idx === -1 ? projects.indexOf(card) + 1 : idx + 1;

    positionEl.textContent = `${displayIdx} / ${total}`;
    feedbackEl.textContent = '';

    const sampleEl = card.querySelector('.sample').cloneNode(true);
    const plus = sampleEl.querySelector('.plus');
    if (plus) plus.remove();

    const infoClone = card.querySelector('.info').cloneNode(true);
    const titleEl = infoClone.querySelector('h3');
    if (titleEl) titleEl.id = 'project-name';

    // Set tile color on cloned sample
    sampleEl.dataset.color = card.dataset.color || '0';

    viewerBody.innerHTML = '';
    const wrap = document.createElement('div');
    wrap.className = 'info';

    if (titleEl) wrap.appendChild(titleEl);
    wrap.appendChild(sampleEl);

    while (infoClone.firstChild) {
      wrap.appendChild(infoClone.firstChild);
    }

    viewerBody.appendChild(wrap);
    return true;
  }

  function openProject(id) {
    if (!renderModal(id)) return;
    if (!viewer.open) {
      viewer.showModal();
    }
    history.replaceState(null, '', `#projects/${id}`);
  }

  function closeModal() {
    if (viewer.open) viewer.close();
    currentId = null;
    feedbackEl.textContent = '';
    if (location.hash.startsWith('#projects/')) {
      history.replaceState(null, '', '#projects');
    }
  }

  function stepModal(delta) {
    if (!currentId) return;
    const ids = getOrderedIds();
    const idx = ids.indexOf(currentId);
    const base = idx === -1 ? 0 : idx;
    const nextIdx = (base + delta + ids.length) % ids.length;
    openProject(ids[nextIdx]);
  }

  // Intercept <details> clicks to open polished modal instead
  projects.forEach((card) => {
    const summary = card.querySelector('summary');
    summary.addEventListener('click', (e) => {
      e.preventDefault();
      const id = card.id.replace('projects/', '');
      openProject(id);
    });
  });

  closeBtn.addEventListener('click', closeModal);
  prevBtn.addEventListener('click', () => stepModal(-1));
  nextBtn.addEventListener('click', () => stepModal(1));

  viewer.addEventListener('click', (e) => {
    if (e.target === viewer) closeModal();
  });

  viewer.addEventListener('cancel', (e) => {
    e.preventDefault();
    closeModal();
  });

  viewer.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') { e.preventDefault(); stepModal(-1); }
    if (e.key === 'ArrowRight') { e.preventDefault(); stepModal(1); }
  });

  copyBtn.addEventListener('click', async () => {
    if (!currentId) return;
    const url = `${location.origin}${location.pathname}#projects/${currentId}`;
    try {
      await navigator.clipboard.writeText(url);
      feedbackEl.textContent = 'Project link copied';
    } catch {
      feedbackEl.textContent = url;
    }
    setTimeout(() => {
      if (feedbackEl.textContent === 'Project link copied') feedbackEl.textContent = '';
    }, 2200);
  });

  // Initial filter + hash deep link
  applyFilter();

  if (location.hash.startsWith('#projects/')) {
    const id = location.hash.slice('#projects/'.length);
    if (findProject(id)) {
      openProject(id);
    }
  }
})();
