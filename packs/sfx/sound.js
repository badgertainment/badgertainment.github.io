(() => {
  const audio = document.querySelector('#audio');
  const sequence = document.querySelector('#sequence');
  const samples = [...document.querySelectorAll('.sample')];
  const status = document.querySelector('#status');
  const trailer = document.querySelector('#trailer');
  const dialog = document.querySelector('dialog');
  const video = document.querySelector('#video');
  let current;
  let continuous = false;

  function setSequence(enabled) {
    continuous = enabled;
    sequence.querySelector('span').textContent = enabled ? 'Stop all' : 'Play all';
    sequence.querySelector('use').setAttribute('href', enabled ? '#stop' : '#play');
  }

  function updateButton() {
    const verb = audio.paused ? 'Play' : 'Pause';
    current.querySelector('use').setAttribute('href', audio.paused ? '#play' : '#pause');
    current.setAttribute('aria-label', verb + ' ' + current.dataset.title + ' sample');
  }

  function stop() {
    if (current) {
      audio.pause();
      updateButton();
      current.classList.remove('active');
      current.style.removeProperty('--progress');
      current = null;
    }
    setSequence(false);
    status.textContent = '';
  }

  async function play(sample) {
    if (current !== sample) {
      const next = continuous;
      stop();
      setSequence(next);
      current = sample;
      audio.src = sample.href;
    }
    current.classList.add('active');
    status.classList.remove('error');
    try {
      await audio.play();
      if (current === sample) {
        updateButton();
        status.textContent = 'Playing ' + sample.dataset.title;
      }
    } catch (error) {
      if (current !== sample || error.name === 'AbortError') return;
      stop();
      status.textContent = 'This preview could not play. Check your connection and try again.';
      status.classList.add('error');
    }
  }

  audio.ontimeupdate = () => {
    if (current && audio.duration) {
      current.style.setProperty('--progress', 100 * audio.currentTime / audio.duration + '%');
    }
  };
  audio.onended = () => {
    const next = samples[samples.indexOf(current) + 1];
    if (continuous && next) play(next);
    else stop();
  };
  audio.onpause = () => {
    if (current && !audio.ended && audio.paused) updateButton();
  };

  for (const sample of samples) {
    const svg = sample.querySelector('.wave svg');
    svg.after(svg.cloneNode(true));
    sample.onclick = event => {
      event.preventDefault();
      setSequence(false);
      if (sample === current && !audio.paused) {
        audio.pause();
        updateButton();
        status.textContent = 'Paused ' + sample.dataset.title;
      } else play(sample);
    };
  }

  sequence.hidden = false;
  sequence.onclick = () => {
    if (continuous) return stop();
    stop();
    setSequence(true);
    play(samples[0]);
  };

  trailer.onclick = event => {
    if (!dialog.showModal) return;
    event.preventDefault();
    stop();
    dialog.showModal();
    video.currentTime = 0;
    video.play().catch(() => { /* Native controls and the Vimeo link stay available. */ });
  };
  dialog.onclose = () => video.pause();
  dialog.onclick = event => {
    if (event.target === dialog) dialog.close();
  };
})();
