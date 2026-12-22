/* Browser-local guide filtering only: no fare/availability API or affiliate code. */
(() => {
  'use strict';
  const form = document.getElementById('route-form');
  if (!form) return;
  const origin = document.getElementById('origin');
  const destination = document.getElementById('destination');
  const cards = Array.from(document.querySelectorAll('.route-card'));
  const filters = Array.from(document.querySelectorAll('[data-region-filter]'));
  const status = document.getElementById('route-status');
  const error = document.getElementById('route-error');
  const empty = document.getElementById('empty-routes');
  const zh = document.documentElement.lang.startsWith('zh');
  let region = 'all';
  const cityName = select => select.selectedOptions[0].textContent;
  // Reverse searches, including single-city searches, get a direction-matched official link. The
  // canonical guide and the static forward offer are not rewritten.
  const routeViews = new Map(cards.map(card => {
    const heading = card.querySelector('h3');
    return [card, {
      heading, first: heading.firstChild.nodeValue, last: heading.lastChild.nodeValue,
      links: Array.from(card.querySelectorAll('[data-reverse-href]'), link => ({
        link, href: link.getAttribute('href'), label: link.textContent
      })),
      forwardOffer: card.querySelector('.eurostar-purchase')
    }];
  }));
  function showDirection(card, reversed) {
    const view = routeViews.get(card);
    view.heading.firstChild.nodeValue = reversed ? (origin.value ? cityName(origin) : view.last.trim()) + ' ' : view.first;
    view.heading.lastChild.nodeValue = reversed ? ' ' + (destination.value ? cityName(destination) : view.first.trim()) : view.last;
    view.links.forEach(({ link, href, label }) => {
      link.setAttribute('href', reversed ? link.dataset.reverseHref : href);
      if (link.dataset.reverseLabel) link.textContent = reversed ? link.dataset.reverseLabel : label;
    });
    if (view.forwardOffer) view.forwardOffer.hidden = reversed;
  }
  function clearError() {
    error.hidden = true;
    origin.removeAttribute('aria-invalid');
    destination.removeAttribute('aria-invalid');
  }
  function showRoutes({ scroll = false, expand = false } = {}) {
    const from = origin.value;
    const to = destination.value;
    if (from && from === to) {
      cards.forEach(card => {
        showDirection(card, false);
        card.hidden = true;
        card.querySelector('details').open = false;
      });
      status.hidden = true;
      empty.hidden = true;
      error.textContent = zh ? '出发城市和到达城市不能相同，请选择不同的城市。' : 'Choose different departure and arrival cities.';
      error.hidden = false;
      destination.setAttribute('aria-invalid', 'true');
      destination.focus();
      return;
    }
    clearError();
    status.hidden = false;
    let visible = [];
    cards.forEach(card => {
      const a = card.dataset.from, b = card.dataset.to;
      const match = (!from || from === a || from === b) && (!to || to === a || to === b) && (region === 'all' || card.dataset.region === region);
      showDirection(card, match && (from === b || to === a));
      card.hidden = !match;
      if (match) visible.push(card);
      else card.querySelector('details').open = false;
    });
    filters.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.regionFilter === region)));
    const query = from && to ? `${cityName(origin)} → ${cityName(destination)} · ` : from ? `${cityName(origin)} · ` : to ? `${cityName(destination)} · ` : '';
    status.textContent = query + (zh ? `显示 ${visible.length} 条路线（共 ${cards.length} 条）` : `${visible.length} of ${cards.length} routes shown`);
    empty.hidden = visible.length !== 0;
    if (expand && visible.length === 1) visible[0].querySelector('details').open = true;
    if (scroll) {
      const section = document.getElementById('routes');
      section.scrollIntoView({ block: 'start' });
      document.getElementById('routes-title').setAttribute('tabindex', '-1');
      document.getElementById('routes-title').focus({ preventScroll: true });
    }
  }
  function resetRoutes(scroll = false) {
    origin.value = ''; destination.value = ''; region = 'all';
    cards.forEach(card => { card.querySelector('details').open = false; });
    showRoutes({scroll});
  }
  form.addEventListener('submit', event => { event.preventDefault(); region = 'all'; showRoutes({scroll: true, expand: true}); });
  document.getElementById('swap-route').addEventListener('click', () => {
    [origin.value, destination.value] = [destination.value, origin.value];
    clearError();
  });
  [origin, destination].forEach(select => select.addEventListener('change', clearError));
  document.querySelectorAll('[data-preset]').forEach(button => button.addEventListener('click', () => {
    [origin.value, destination.value] = button.dataset.preset.split(',');
    region = 'all'; showRoutes({scroll: true, expand: true});
  }));
  filters.forEach(button => button.addEventListener('click', () => {
    origin.value = ''; destination.value = ''; region = button.dataset.regionFilter;
    cards.forEach(card => { card.querySelector('details').open = false; });
    showRoutes();
  }));
  document.getElementById('reset-routes').addEventListener('click', () => resetRoutes());
  document.getElementById('empty-reset').addEventListener('click', () => resetRoutes(true));
  function revealReservation() {
    if (window.location.hash === '#reservation-guide') document.querySelector('#reservation-guide details').open = true;
  }
  window.addEventListener('hashchange', revealReservation);
  document.querySelectorAll('a[href="#reservation-guide"]').forEach(link => link.addEventListener('click', () => {
    document.querySelector('#reservation-guide details').open = true;
  }));
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') document.querySelectorAll('.language-menu[open]').forEach(menu => { menu.open = false; menu.querySelector('summary').focus(); });
  });
  form.hidden = false;
  document.getElementById('route-filters').hidden = false;
  document.getElementById('reset-routes').hidden = false;
  status.hidden = false;
  showRoutes(); revealReservation();
})();
