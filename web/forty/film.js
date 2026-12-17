const movie = document.querySelector('video');
const play = document.querySelector('button');
const status = document.querySelector('output');
function ready() {
  play.hidden = false;
  movie.controls = false;
}
function failed() {
  play.hidden = true;
  movie.controls = true;
  status.textContent = 'ما قدرناش نشغّلو الفيديو';
}
movie.addEventListener('error', failed);
movie.addEventListener('play', () => {
  play.hidden = true;
  movie.controls = true;
  status.textContent = 'الإعلان التشويقي';
});
movie.addEventListener('ended', () => {
  ready();
  play.setAttribute('aria-label', 'عاود تفرّج');
  status.textContent = 'عاود تفرّج';
});
play.addEventListener('click', async () => {
  try { await movie.play(); }
  catch { failed(); }
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) movie.pause();
});
if (movie.error) failed();
else ready();