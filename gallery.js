(() => {
  const dialog = document.querySelector('dialog.lb');
  if (!dialog || typeof dialog.showModal !== 'function') return;
  const image = dialog.querySelector('img');
  const items = [...document.querySelectorAll('[data-lb]')];
  let index = 0;
  function show(next) {
    index = (next + items.length) % items.length;
    const item = items[index];
    const thumbnail = item.querySelector('img');
    image.alt = thumbnail.alt;
    image.onerror = () => {
      image.onerror = null;
      image.src = thumbnail.src;
    };
    image.src = item.href;
    if (!dialog.open) dialog.showModal();
  }
  items.forEach((link, i) => link.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    show(i);
  }));
  dialog.querySelector('.lb-x').onclick = () => dialog.close();
  dialog.querySelector('.lb-p').onclick = () => show(index - 1);
  dialog.querySelector('.lb-n').onclick = () => show(index + 1);
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
  dialog.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft') show(index - 1);
    if (event.key === 'ArrowRight') show(index + 1);
  });
})();
