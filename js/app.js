/* =====================================================================
   js/app.js
   Coordinador principal de la experiencia.
   Garantiza que solo haya un contexto WebGL activo a la vez y maneja
   la secuencia: Intro 3D (4s) -> Sobre -> Rosas 3D (2s) -> Carta -> Oso.
   ===================================================================== */

window.SobreApp = window.SobreApp || {};

(function () {
  function stopAll3D() {
    try { window.SobreApp.EscenaIntro.stop(); } catch (e) {}
    try { window.SobreApp.EscenaRosas.stop(); } catch (e) {}
    try { window.SobreApp.EscenaOso.stop(); } catch (e) {}
  }

  function applyConfig() {
    const cfg = window.SobreApp.CONFIG;
    document.title = "Para " + cfg.nombre + " 💌";

    const introTitle = document.getElementById("intro-title");
    const envRecipient = document.getElementById("envelope-recipient");
    const peekTitle = document.getElementById("peek-title");
    const sealInitial = document.getElementById("seal-initial");
    const letterTitle = document.getElementById("letter-title");
    const letterBody = document.getElementById("letter-body");
    const letterPd = document.getElementById("letter-pd");
    const letterClosing = document.getElementById("letter-closing");
    const loveText = document.getElementById("btn-love-text");
    const photoEl = document.getElementById("letter-photo");
    const photoCaption = document.getElementById("letter-photo-caption");
    const fallbackEl = document.getElementById("letter-photo-fallback");

    if (introTitle) introTitle.textContent = "Para " + cfg.nombre;
    if (envRecipient) envRecipient.textContent = cfg.nombre;
    if (peekTitle) peekTitle.textContent = cfg.tituloCarta;
    if (sealInitial) sealInitial.textContent = cfg.inicialSello;
    if (letterTitle) letterTitle.textContent = cfg.tituloCarta;
    if (letterBody) {
      letterBody.innerHTML = "";
      const paragraphs = Array.isArray(cfg.mensajeCarta)
        ? cfg.mensajeCarta
        : String(cfg.mensajeCarta || "").split(/\n\s*\n/);
      paragraphs.forEach(function (text) {
        const clean = String(text || "").trim();
        if (!clean) return;
        const p = document.createElement("p");
        p.textContent = clean;
        letterBody.appendChild(p);
      });
    }
    if (letterPd) letterPd.textContent = cfg.postdata;
    if (letterClosing) letterClosing.textContent = cfg.cierreCarta;
    if (loveText) loveText.textContent = cfg.textoBotonAmor;
    if (photoCaption) photoCaption.textContent = cfg.pieFoto;

    if (photoEl && fallbackEl) {
      photoEl.addEventListener("error", function () {
        photoEl.hidden = true;
        fallbackEl.hidden = false;
      });
      photoEl.addEventListener("load", function () {
        photoEl.hidden = false;
        fallbackEl.hidden = true;
      });
      photoEl.src = cfg.rutaFoto;
    }
  }


  function init() {
    const cfg = window.SobreApp.CONFIG;
    applyConfig();
    window.SobreApp.Petalos.init();
    window.SobreApp.Detalles.init();

    const introOverlay = document.getElementById("intro-overlay");
    const introStage = document.getElementById("intro-stage");
    const introBar = document.getElementById("intro-progress-bar");
    const btnSkipIntro = document.getElementById("btn-skip-intro");
    const btnReplayIntro = document.getElementById("btn-replay-intro");

    const rosesOverlay = document.getElementById("roses-overlay");
    const rosesStage = document.getElementById("roses-stage");

    const envelopeView = document.getElementById("envelope-view");
    const envelopeBtn = document.getElementById("envelope-btn");
    const envelope3d = document.getElementById("envelope-3d");
    const openedExp = document.getElementById("opened-experience");
    const bottomNav = document.getElementById("bottom-nav");

    const tabCarta = document.getElementById("tab-carta");
    const tabDetalles = document.getElementById("tab-detalles");
    const viewCarta = document.getElementById("view-carta");
    const viewDetalles = document.getElementById("view-detalles");
    const btnCloseEnvelope = document.getElementById("btn-close-envelope");

    const polaroidBtn = document.getElementById("polaroid-open-btn");
    const photoEl = document.getElementById("letter-photo");

    const btnLove = document.getElementById("btn-love");
    const bearModal = document.getElementById("bear-modal");
    const bearStage = document.getElementById("bear-stage");
    const bearSubtitle = document.getElementById("bear-subtitle");
    const btnHug = document.getElementById("btn-hug");
    const btnBearBack = document.getElementById("btn-bear-back");

    let openingBusy = false;

    function finishIntro() {
      window.SobreApp.EscenaIntro.stop();
      if (introOverlay) introOverlay.classList.add("is-hidden");
      if (introBar) introBar.style.width = "100%";
    }

    function playIntro() {
      stopAll3D();
      if (bearModal) bearModal.hidden = true;
      if (rosesOverlay) rosesOverlay.classList.remove("is-active");
      if (introOverlay) introOverlay.classList.remove("is-hidden");
      if (introBar) introBar.style.width = "0%";

      window.SobreApp.EscenaIntro.start(
        introStage,
        cfg.duracionIntroMs,
        function (progress) {
          if (introBar) introBar.style.width = Math.round(progress * 100) + "%";
        },
        finishIntro
      );
    }

    // Iniciar intro 3D al cargar la web
    playIntro();

    if (btnSkipIntro) btnSkipIntro.addEventListener("click", finishIntro);
    if (btnReplayIntro) btnReplayIntro.addEventListener("click", playIntro);


    function switchTab(target) {
      const showCarta = target === "carta";
      if (viewCarta) viewCarta.hidden = !showCarta;
      if (viewDetalles) viewDetalles.hidden = showCarta;
      if (tabCarta) tabCarta.classList.toggle("is-active", showCarta);
      if (tabDetalles) tabDetalles.classList.toggle("is-active", !showCarta);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }

    if (tabCarta) tabCarta.addEventListener("click", function () { switchTab("carta"); });
    if (tabDetalles) tabDetalles.addEventListener("click", function () { switchTab("detalles"); });

    // Abrir el sobre -> ráfaga de pétalos y rosas 3D por 2 segundos
    if (envelopeBtn && envelope3d) {
      envelopeBtn.addEventListener("click", function () {
        if (openingBusy) return;
        openingBusy = true;
        envelope3d.classList.add("is-opening");
        window.SobreApp.Petalos.burst(22);

        window.setTimeout(function () {
          document.body.classList.add("is-opened");
          if (envelopeView) envelopeView.hidden = true;
          if (openedExp) openedExp.hidden = false;
          if (bottomNav) bottomNav.hidden = false;
          switchTab("carta");

          // Lanzar floración de rosas 3D por 2 segundos
          stopAll3D();
          if (rosesOverlay && rosesStage) {
            rosesOverlay.classList.add("is-active");
            window.SobreApp.EscenaRosas.start(rosesStage, cfg.duracionRosasMs, function () {
              rosesOverlay.classList.remove("is-active");
              openingBusy = false;
            });
          } else {
            openingBusy = false;
          }
        }, 720);
      });
    }

    // Volver al sobre
    if (btnCloseEnvelope) {
      btnCloseEnvelope.addEventListener("click", function () {
        stopAll3D();
        if (rosesOverlay) rosesOverlay.classList.remove("is-active");
        document.body.classList.remove("is-opened");
        if (openedExp) openedExp.hidden = true;
        if (bottomNav) bottomNav.hidden = true;
        if (envelope3d) envelope3d.classList.remove("is-opening");
        if (envelopeView) envelopeView.hidden = false;
        window.scrollTo({ top: 0, behavior: "smooth" });
        openingBusy = false;
      });
    }

    // Ampliar foto Polaroid en Lightbox
    if (polaroidBtn && photoEl) {
      polaroidBtn.addEventListener("click", function () {
        if (!photoEl.hidden) {
          window.SobreApp.Detalles.openPhotoLightbox(photoEl.src, cfg.pieFoto);
        }
      });
    }

    // Abrir modal del Oso 3D articulado
    if (btnLove && bearModal && bearStage) {
      btnLove.addEventListener("click", function () {
        stopAll3D();
        if (rosesOverlay) rosesOverlay.classList.remove("is-active");
        if (bearSubtitle) bearSubtitle.textContent = cfg.subtituloOsoReposo;
        bearModal.hidden = false;
        window.SobreApp.EscenaOso.start(bearStage, function (msg) {
          if (bearSubtitle) bearSubtitle.textContent = msg;
        });
      });
    }

    if (btnHug) {
      btnHug.addEventListener("click", function () {
        window.SobreApp.EscenaOso.triggerHug();
      });
    }

    if (btnBearBack && bearModal) {
      btnBearBack.addEventListener("click", function () {
        window.SobreApp.EscenaOso.stop();
        bearModal.hidden = true;
      });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
