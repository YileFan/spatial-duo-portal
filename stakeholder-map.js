// System map (#stakeholders): the stakeholder film.
// At rest the reader sees the still and our own play button. The browser's controls
// come in once the film is playing, and the still comes back when it ends.
(() => {
  const film = document.querySelector('#stakeholders .film');
  const video = film?.querySelector('video'), button = film?.querySelector('.film-play');
  if (!video || !button) return;
  const rest = () => { video.controls = false; button.hidden = false; };
  const start = () => { button.hidden = true; video.controls = true; video.play().catch(rest); };
  rest();
  button.addEventListener('click', start);
  video.addEventListener('click', () => { if (!video.controls) start(); });
  video.addEventListener('ended', () => { video.load(); rest(); });
})();
