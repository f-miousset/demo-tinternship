// System / Light / Dark, remembered per browser. Runs before paint (it is the
// first script in <head>), so a returning reader who chose dark never sees a
// white flash. `data-theme` on <html> is the one thing the stylesheet reads.
(function () {
  var KEY = "tinternship-guide-theme";
  function read() {
    try { return localStorage.getItem(KEY) || "system"; } catch (e) { return "system"; }
  }
  function apply(choice) {
    var dark = choice === "dark" || (choice === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
    document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
    document.documentElement.setAttribute("data-choice", choice);
    // Say what the CSS shows: which position is on, and what Auto resolves to.
    document.querySelectorAll("[data-set-theme]").forEach(function (button) {
      var value = button.getAttribute("data-set-theme");
      button.setAttribute("aria-pressed", String(value === choice));
      if (value === "system") button.setAttribute("aria-label", "Auto, currently " + (dark ? "dark" : "light"));
    });
  }
  apply(read());
  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", function () { apply(read()); });
  document.addEventListener("DOMContentLoaded", function () {
    apply(read()); // the buttons exist now; the first apply() ran before they did
    document.querySelectorAll("[data-set-theme]").forEach(function (button) {
      button.addEventListener("click", function () {
        var choice = button.getAttribute("data-set-theme");
        try { localStorage.setItem(KEY, choice); } catch (e) { /* private mode */ }
        apply(choice);
      });
    });
  });
})();
