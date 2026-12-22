/* =====================================================================
   js/petalos.js
   Lluvia continua de pétalos de rosa realistas dibujados en Canvas 2D
   con curvas Bézier, nervadura sutil, profundidad en capas y volteo 3D.
   ===================================================================== */

window.SobreApp = window.SobreApp || {};

window.SobreApp.Petalos = (function () {
  let canvas = null;
  let ctx = null;
  let rafId = null;
  let width = 0;
  let height = 0;
  let petals = [];
  let running = false;

  const palettes = [
    ["#b32b50", "#6c132d"],
    ["#d15172", "#8f2442"],
    ["#e68ca1", "#b44a67"],
    ["#f2b9c5", "#cd7289"],
    ["#dc6a84", "#962442"]
  ];

  function createPetal(randomY, burst) {
    const depth = 0.55 + Math.random() * 0.85;
    const palette = palettes[Math.floor(Math.random() * palettes.length)];
    return {
      x: burst ? width * 0.5 + (Math.random() - 0.5) * width * 0.55 : Math.random() * width,
      y: burst ? height * 0.45 + (Math.random() - 0.5) * 80 : (randomY ? Math.random() * height : -34 - Math.random() * 80),
      size: (10 + Math.random() * 11) * depth,
      speedY: (0.45 + Math.random() * 0.8) * depth + (burst ? Math.random() * 1.1 : 0),
      speedX: burst ? (Math.random() - 0.5) * 3.8 : (Math.random() - 0.5) * 0.45,
      swayAmp: 0.4 + Math.random() * 0.9,
      swayFreq: 0.008 + Math.random() * 0.014,
      phase: Math.random() * Math.PI * 2,
      rot: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * 0.022,
      flip: Math.random() * Math.PI * 2,
      flipSpeed: 0.011 + Math.random() * 0.02,
      opacity: Math.min(0.92, 0.40 + depth * 0.40),
      colors: palette,
      burst: Boolean(burst)
    };
  }

  function resize() {
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    if (ctx) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  }

  function drawPetal(p) {
    const scaleX = 0.45 + Math.abs(Math.cos(p.flip)) * 0.55;
    const scaleY = 0.65 + Math.abs(Math.sin(p.flip * 0.8)) * 0.35;
    const s = p.size;

    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.scale(scaleX, scaleY);
    ctx.globalAlpha = p.opacity;

    const grad = ctx.createRadialGradient(-s * 0.22, -s * 0.32, s * 0.08, 0, 0, s * 1.25);
    grad.addColorStop(0, p.colors[0]);
    grad.addColorStop(1, p.colors[1]);

    ctx.beginPath();
    ctx.moveTo(0, s * 0.92);
    ctx.bezierCurveTo(-s * 1.08, s * 0.35, -s * 0.98, -s * 0.72, -s * 0.24, -s * 0.92);
    ctx.quadraticCurveTo(0, -s * 0.64, s * 0.24, -s * 0.92);
    ctx.bezierCurveTo(s * 0.98, -s * 0.72, s * 1.08, s * 0.35, 0, s * 0.92);
    ctx.closePath();

    ctx.fillStyle = grad;
    ctx.fill();

    // Brillo sedoso en el borde
    ctx.strokeStyle = "rgba(255, 228, 236, 0.28)";
    ctx.lineWidth = 0.7;
    ctx.stroke();

    // Nervadura central sutil
    ctx.beginPath();
    ctx.moveTo(0, s * 0.75);
    ctx.quadraticCurveTo(s * 0.06, 0, 0, -s * 0.5);
    ctx.strokeStyle = "rgba(255, 232, 238, 0.16)";
    ctx.lineWidth = 0.6;
    ctx.stroke();

    ctx.restore();
  }

  function tick() {
    if (!running || !ctx) return;
    if (!document.hidden) {
      ctx.clearRect(0, 0, width, height);
      for (let i = petals.length - 1; i >= 0; i -= 1) {
        const p = petals[i];
        p.phase += p.swayFreq;
        p.x += p.speedX + Math.sin(p.phase) * p.swayAmp;
        p.y += p.speedY;
        p.rot += p.rotSpeed;
        p.flip += p.flipSpeed;

        if (p.burst) {
          p.speedX *= 0.985;
          p.opacity -= 0.0025;
        }

        drawPetal(p);

        if (p.y > height + 40 || p.x < -50 || p.x > width + 50 || p.opacity <= 0.02) {
          if (p.burst) {
            petals.splice(i, 1);
          } else {
            petals[i] = createPetal(false, false);
          }
        }
      }
    }
    rafId = window.requestAnimationFrame(tick);
  }

  function init() {
    canvas = document.getElementById("petals-canvas");
    if (!canvas) return;
    try {
      const reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (reduced) return;
      ctx = canvas.getContext("2d");
      if (!ctx) return;
      resize();
      const count = width < 640 ? 24 : 36;
      petals = [];
      for (let i = 0; i < count; i += 1) {
        petals.push(createPetal(true, false));
      }
      window.addEventListener("resize", resize);
      running = true;
      tick();
    } catch (e) {
      running = false;
    }
  }

  function burst(amount) {
    if (!running) return;
    const total = amount || 20;
    for (let i = 0; i < total; i += 1) {
      petals.push(createPetal(false, true));
    }
  }

  return {
    init: init,
    burst: burst
  };
})();
