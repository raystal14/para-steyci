/* =====================================================================
   js/ui-detalles.js
   Renderiza "4 cosas que me gustan de ti" en modo Mazo / Cuadrícula,
   soporta swipe táctil y controla el Lightbox de fotos y tarjetas.
   ===================================================================== */

window.SobreApp = window.SobreApp || {};

window.SobreApp.Detalles = (function () {
  let currentIndex = 0;
  let cards = [];
  let deckEl = null;
  let gridEl = null;
  let counterEl = null;
  let lightboxEl = null;
  let lightboxContent = null;

  function buildCardElement(card, clickable) {
    const div = document.createElement("div");
    div.className = "detail-card tone-" + (card.tono || "crema");

    const inner = document.createElement("div");
    inner.className = "detail-card-inner";

    const num = document.createElement("span");
    num.className = "detail-card-num";
    num.textContent = card.numero;

    const quote = document.createElement("p");
    quote.className = "detail-card-quote";
    quote.textContent = "“" + card.frase + "”";

    const ornament = document.createElement("span");
    ornament.className = "detail-card-ornament";

    const foot = document.createElement("span");
    foot.className = "detail-card-foot";
    foot.textContent = card.pie;

    inner.appendChild(num);
    inner.appendChild(quote);
    inner.appendChild(ornament);
    div.appendChild(inner);
    div.appendChild(foot);

    if (clickable) {
      div.addEventListener("click", function () {
        openCardLightbox(card);
      });
    }
    return div;
  }

  function updateDeckPositions() {
    if (!deckEl) return;
    const children = deckEl.children;
    const total = cards.length;
    for (let i = 0; i < children.length; i += 1) {
      const offset = (i - currentIndex + total) % total;
      const el = children[i];
      if (offset === 0) {
        el.style.zIndex = 10;
        el.style.opacity = "1";
        el.style.transform = "translate3d(0, 0, 0) rotate(0deg) scale(1)";
        el.style.pointerEvents = "auto";
      } else if (offset === 1) {
        el.style.zIndex = 8;
        el.style.opacity = "0.94";
        el.style.transform = "translate3d(10px, 8px, 0) rotate(3deg) scale(0.96)";
        el.style.pointerEvents = "none";
      } else if (offset === 2) {
        el.style.zIndex = 6;
        el.style.opacity = "0.86";
        el.style.transform = "translate3d(-10px, 14px, 0) rotate(-3.2deg) scale(0.92)";
        el.style.pointerEvents = "none";
      } else {
        el.style.zIndex = 4;
        el.style.opacity = "0.65";
        el.style.transform = "translate3d(4px, 18px, 0) rotate(1.5deg) scale(0.89)";
        el.style.pointerEvents = "none";
      }
    }
    if (counterEl) {
      counterEl.textContent = (currentIndex + 1) + " / " + total;
    }
  }

  function next() {
    if (!cards.length) return;
    currentIndex = (currentIndex + 1) % cards.length;
    updateDeckPositions();
  }

  function prev() {
    if (!cards.length) return;
    currentIndex = (currentIndex - 1 + cards.length) % cards.length;
    updateDeckPositions();
  }

  function openCardLightbox(card) {
    if (!lightboxEl || !lightboxContent) return;
    lightboxContent.innerHTML = "";
    lightboxContent.appendChild(buildCardElement(card, false));
    lightboxEl.hidden = false;
  }

  function openPhotoLightbox(src, caption) {
    if (!lightboxEl || !lightboxContent) return;
    lightboxContent.innerHTML = "";
    const img = document.createElement("img");
    img.className = "lightbox-photo";
    img.src = src;
    img.alt = caption || "Foto especial";

    const cap = document.createElement("p");
    cap.className = "lightbox-caption";
    cap.textContent = caption || "";

    lightboxContent.appendChild(img);
    lightboxContent.appendChild(cap);
    lightboxEl.hidden = false;
  }

  function closeLightbox() {
    if (!lightboxEl) return;
    lightboxEl.hidden = true;
    if (lightboxContent) lightboxContent.innerHTML = "";
  }

  function init() {
    const cfg = window.SobreApp.CONFIG;
    cards = cfg.tarjetas || [];
    deckEl = document.getElementById("card-deck");
    gridEl = document.getElementById("grid-container");
    counterEl = document.getElementById("deck-counter");
    lightboxEl = document.getElementById("lightbox");
    lightboxContent = document.getElementById("lightbox-content");

    const titleEl = document.getElementById("detalles-title");
    if (titleEl) titleEl.textContent = cfg.tituloDetalles;

    // Renderizar mazo
    if (deckEl) {
      deckEl.innerHTML = "";
      cards.forEach(function (c) {
        deckEl.appendChild(buildCardElement(c, true));
      });
      updateDeckPositions();

      // Soporte swipe táctil horizontal
      let startX = 0;
      deckEl.addEventListener("pointerdown", function (e) { startX = e.clientX; });
      deckEl.addEventListener("pointerup", function (e) {
        const dx = e.clientX - startX;
        if (dx < -45) next();
        else if (dx > 45) prev();
      });
    }

    // Renderizar cuadrícula
    if (gridEl) {
      gridEl.innerHTML = "";
      cards.forEach(function (c) {
        gridEl.appendChild(buildCardElement(c, true));
      });
    }

    const prevBtn = document.getElementById("deck-prev");
    const nextBtn = document.getElementById("deck-next");
    if (prevBtn) prevBtn.addEventListener("click", prev);
    if (nextBtn) nextBtn.addEventListener("click", next);

    // Cambio de modo Mazo / Cuadrícula
    const modeDeck = document.getElementById("mode-deck");
    const modeGrid = document.getElementById("mode-grid");
    const deckContainer = document.getElementById("deck-container");

    if (modeDeck && modeGrid && deckContainer && gridEl) {
      modeDeck.addEventListener("click", function () {
        modeDeck.classList.add("is-active");
        modeDeck.setAttribute("aria-selected", "true");
        modeGrid.classList.remove("is-active");
        modeGrid.setAttribute("aria-selected", "false");
        deckContainer.hidden = false;
        gridEl.hidden = true;
      });
      modeGrid.addEventListener("click", function () {
        modeGrid.classList.add("is-active");
        modeGrid.setAttribute("aria-selected", "true");
        modeDeck.classList.remove("is-active");
        modeDeck.setAttribute("aria-selected", "false");
        deckContainer.hidden = true;
        gridEl.hidden = false;
      });
    }

    // Cierre de Lightbox
    const closeBtn = document.getElementById("lightbox-close");
    if (closeBtn) closeBtn.addEventListener("click", closeLightbox);
    if (lightboxEl) {
      lightboxEl.addEventListener("click", function (e) {
        if (e.target === lightboxEl) closeLightbox();
      });
    }
  }

  return {
    init: init,
    openPhotoLightbox: openPhotoLightbox,
    closeLightbox: closeLightbox
  };
})();
