/* Host page for one Pixel Arcade game module. Provides the small App API the
   games expect; the game files themselves are shipped unchanged. */
(function () {
  "use strict";
  var id = document.documentElement.getAttribute("data-game");
  var stage = document.getElementById("game-stage");
  var toasts = document.getElementById("toast-area");
  var modal = document.getElementById("modal");
  var cleanup = null;
  var game = null;

  function toast(message, type) {
    var el = document.createElement("div");
    el.className = "toast " + (type || "info");
    el.textContent = message;
    toasts.appendChild(el);
    setTimeout(function () {
      el.remove();
    }, 2600);
  }
  function close() {
    modal.hidden = true;
  }
  function showModal(title, body, actions) {
    document.getElementById("modal-title").textContent = title;
    document.getElementById("modal-body").innerHTML = body;
    var bar = document.getElementById("modal-actions");
    bar.textContent = "";
    (actions && actions.length ? actions : [{ label: "Close" }]).forEach(
      function (a) {
        var button = document.createElement("button");
        button.className = "btn " + (a.class || (a.primary ? "primary" : ""));
        button.textContent = a.label || a.text || "OK";
        button.onclick = function () {
          close();
          var run = a.onClick || a.action || a.onclick;
          if (typeof run === "function") run();
        };
        bar.appendChild(button);
      },
    );
    modal.hidden = false;
  }
  // Scores, messages and notes go beside the board; the rest is the board.
  // Games may redraw the whole stage, so this runs again when they do.
  function arrange() {
    var kids = [].slice.call(stage.children);
    var loose = kids.filter(function (e) {
      return (
        !/^(STYLE|SCRIPT)$/.test(e.tagName) && !/^stage-/.test(e.className)
      );
    });
    if (!loose.length) return;
    var focused = document.activeElement;
    var parts = ["side", "main", "note"].map(function (name) {
      var part = stage.querySelector(":scope > .stage-" + name);
      if (!part) {
        part = document.createElement("div");
        part.className = "stage-" + name;
        stage.append(part);
        if (name === "main") {
          resized.disconnect();
          resized.observe(part);
        }
      }
      return part;
    });
    loose.forEach(function (e) {
      parts[
        e.matches(".scoreboard, .status") ? 0 : e.matches(".hint") ? 2 : 1
      ].append(e);
    });
    parts.forEach(function (part) {
      part.hidden = !part.children.length;
    });
    [
      ["cw-pick", "Coin"],
      ["cw-hl", "Heavy or light"],
      ["es-in", "Your estimate"],
    ].forEach(function (pair) {
      var field = document.getElementById(pair[0]);
      if (field) field.setAttribute("aria-label", pair[1]);
    });
    if (focused && stage.contains(focused)) focused.focus();
  }
  new MutationObserver(arrange).observe(stage, { childList: true });

  // Boards have fixed sizes, so zoom them to the frame: up on large screens,
  // down on phones. Games read the pointer relative to the drawn size.
  var resized = new ResizeObserver(fit);
  function fit() {
    var main = stage.querySelector(":scope > .stage-main");
    if (!main || main.hidden) return;
    var before = main.style.zoom || "1";
    main.style.zoom = "1";
    var wide = matchMedia("(min-width: 860px)").matches;
    var frame = main.parentElement.parentElement;
    var zoom = 1;
    if (wide) {
      var style = getComputedStyle(frame);
      var column = parseFloat(style.gridTemplateColumns);
      zoom = Math.min(
        column / main.offsetWidth,
        (innerHeight - 40) / main.offsetHeight,
        1.35,
      );
    } else if (main.scrollWidth > main.clientWidth + 1) {
      zoom = main.clientWidth / main.scrollWidth;
    }
    // Smaller than this is hard to tap; the panel scrolls instead.
    zoom = Math.floor(Math.max(zoom, 0.7) * 50) / 50;
    // Ignore the small changes that come from text inside the board.
    if (Math.abs(zoom - before) < 0.05 && zoom >= before) zoom = before;
    main.style.zoom = String(zoom);
    // Themes place things beside the board when there is room.
    var width = main.getBoundingClientRect().width;
    frame.style.setProperty("--w-board-w", width + "px");
    frame.toggleAttribute(
      "data-roomy",
      wide &&
        parseFloat(getComputedStyle(frame).gridTemplateColumns) > width + 110,
    );
  }
  addEventListener("resize", fit);

  function mount() {
    if (typeof cleanup === "function") cleanup();
    close();
    stage.innerHTML = "";
    cleanup = game.mount(stage, {
      App: window.App,
      AudioFX: window.AudioFX,
      Storage: window.Storage,
    });
  }

  window.App = {
    currentGame: null,
    toast: toast,
    showModal: showModal,
    closeModal: close,
    restart: mount,
    announce: function () {},
    recordResult: function (won, score) {
      if (score !== undefined && score !== null)
        window.Storage.submitScore(id, score);
      var n = Number(score);
      if (window.Utilora)
        window.Utilora.emit("result", {
          won: !!won,
          score: isFinite(n) ? n : undefined,
        });
    },
    passTurn: function (label, ready) {
      if (ready) ready();
    },
  };

  window.addEventListener("DOMContentLoaded", function () {
    game = window.GameRegistry.get(id);
    if (!game) throw new Error("game did not register: " + id);
    window.App.currentGame = game;

    var variants = document.getElementById("variants");
    if (Array.isArray(game.variants) && game.variants.length > 1) {
      var select = document.createElement("select");
      select.className = "variant-select";
      select.setAttribute("aria-label", "Difficulty");
      game.variants.forEach(function (v) {
        var option = document.createElement("option");
        option.value = v.key;
        option.textContent = v.label;
        select.appendChild(option);
      });
      select.value =
        window.Storage.getVariant(id, game.variants[0].key) ||
        game.variants[0].key;
      select.onchange = function () {
        window.Storage.setVariant(id, select.value);
        mount();
      };
      variants.appendChild(select);
    }
    ["help", "hint", "solve"].forEach(function (action) {
      var button = document.getElementById("do-" + action);
      // Peg solitaire's solve() leaves the board unchanged, so it gets no button.
      var broken = action === "solve" && id === "pegsolitaire";
      if (broken || typeof game[action] !== "function") return button.remove();
      button.onclick = function () {
        game[action]();
      };
    });
    document.getElementById("do-new").onclick = mount;
    modal.addEventListener("click", function (e) {
      if (e.target === modal) close();
    });
    window.addEventListener("keydown", function (e) {
      if (e.key === "Escape") close();
    });
    mount();
  });
})();
