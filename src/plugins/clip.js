/*
 * postdeck clip plugin: an audio player drawn over a spectrogram image.
 * <figure class="pd-clip" data-audio="call.mp3"><img src="call.png" alt="..."><figcaption>...</figcaption></figure>
 * Click the image to play from that point. In present mode, A plays or pauses the clip.
 * Works without postdeck too. MIT.
 */
(() => {
  let current, n = 0;
  const label = (fig, btn, on) => {
    fig.classList.toggle("pd-playing", on);
    btn.setAttribute("aria-label", on ? "Pause clip" : "Play clip");
  };

  function setup(fig) {
    const img = fig.querySelector("img"), src = fig.getAttribute("data-audio");
    if (fig.pdClip || !img || !src) return;
    const box = document.createElement("div");
    box.className = "pd-clip-spec";
    img.before(box);
    box.append(img);
    box.insertAdjacentHTML("beforeend", '<span class="pd-clip-head"></span><button type="button" class="pd-clip-btn" aria-label="Play clip"></button>');
    const head = box.children[1], btn = box.children[2], audio = new Audio(), cap = fig.querySelector("figcaption");
    // Every button is "Play clip"; the caption tells them apart.
    if (cap) btn.setAttribute("aria-describedby", (cap.id ||= "pd-clip-" + ++n));
    audio.preload = "metadata";
    audio.src = src;
    fig.pdClip = audio;
    fig.setAttribute("data-noadvance", "");
    fig.setAttribute("data-play", "");
    const tick = () => {
      if (audio.duration) head.style.left = (audio.currentTime / audio.duration) * 100 + "%";
      if (!audio.paused) requestAnimationFrame(tick);
    };
    const play = () => audio.play().catch(() => label(fig, btn, false));
    const toggle = () => (audio.paused ? play() : audio.pause());
    audio.onplay = () => {
      if (current && current != audio) current.pause();
      current = audio;
      label(fig, btn, true);
      tick();
    };
    audio.onpause = () => label(fig, btn, false);
    audio.onended = () => ((audio.currentTime = 0), (head.style.left = 0));
    audio.onerror = () => {
      fig.classList.add("pd-clip-missing");
      btn.remove();
      const note = fig.getAttribute("data-missing");
      if (note && cap) cap.append(" ", Object.assign(document.createElement("em"), { textContent: note }));
    };
    btn.onclick = (e) => (e.stopPropagation(), toggle());
    box.onclick = (e) => {
      if (fig.classList.contains("pd-clip-missing")) return;
      const r = box.getBoundingClientRect();
      if (audio.duration) audio.currentTime = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * audio.duration;
      // While playing, the running tick() loop moves the head; do not start a second one.
      if (audio.paused) play();
    };
    fig.addEventListener("postdeck:play", (e) => (e.preventDefault(), toggle()));
  }

  const init = () => document.querySelectorAll("figure.pd-clip[data-audio]").forEach(setup);
  // Stop the clip when its slide is left or the presentation ends.
  document.addEventListener("postdeck:change", (e) => {
    const fig = current && [...document.querySelectorAll("figure.pd-clip")].find((f) => f.pdClip == current);
    if (fig && !e.detail.slide.contains(fig)) current.pause();
  });
  document.addEventListener("postdeck:exit", () => current && current.pause());
  if (document.readyState == "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
