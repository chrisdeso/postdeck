// Classic-script entry: sets window.postdeck and starts on DOMContentLoaded.
import api from "./postdeck.js";

if (!window.postdeck) {
  window.postdeck = api;
  if (document.readyState == "loading") document.addEventListener("DOMContentLoaded", () => api.init());
  else api.init();
}
