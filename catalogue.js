(() => {
  const normalize = text => text.toLowerCase().normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

  document.querySelectorAll('.packs').forEach(section => {
    const field = section.querySelector('input');
    const status = section.querySelector('[role="status"]');
    const reset = section.querySelector('.results button');
    const filters = [...section.querySelectorAll('[data-filter]')];
    const cards = [...section.querySelectorAll('.card')].map(card => ({
      card,
      categories: card.dataset.cat.split(' '),
      text: normalize([card.textContent, card.dataset.cat, card.dataset.search].join(' '))
    }));
    let active = section.id;

    function update() {
      const words = normalize(field.value).split(' ');
      let count = 0;
      for (const {card, categories, text} of cards) {
        card.hidden = (active !== section.id && !categories.includes(active))
          || !words.every(word => text.includes(word));
        if (!card.hidden) count++;
      }
      for (const link of filters) {
        if (link.dataset.filter === active) link.setAttribute('aria-current', 'true');
        else link.removeAttribute('aria-current');
      }
      status.textContent = count
        ? count + ' of ' + cards.length + ' packs'
        : 'No matches. Try a shorter search or show all packs.';
      reset.hidden = active === section.id && !field.value;
    }

    function followLink() {
      const route = location.hash.slice(1);
      if (filters.some(link => link.dataset.filter === route)) {
        active = route;
        field.value = '';
      } else if (!route) {
        active = section.id;
      }
      update();
    }

    field.addEventListener('input', update);
    window.addEventListener('hashchange', followLink);
    // Same-hash clicks do not emit hashchange.
    section.querySelector('.filters').addEventListener('click', event => {
      if (event.target.hash === location.hash) followLink();
    });
    reset.addEventListener('click', () => {
      field.value = '';
      active = section.id;
      history.replaceState(null, '', '#' + active);
      update();
      field.focus();
    });
    section.classList.add('filterable');
    followLink();
  });
})();
