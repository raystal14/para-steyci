/* =====================================================================
   js/escena-rosas.js
   Floración / apertura de rosas jardín en 3D durante 2 segundos
   al abrir el sobre. Libera WebGL al finalizar e incluye respaldo Canvas 2D.
   ===================================================================== */

window.SobreApp = window.SobreApp || {};

window.SobreApp.EscenaRosas = (function () {
  let rafId = null;
  let renderer = null;
  let scene = null;
  let fallbackCanvas = null;
  let active = false;

  function createGlowTexture(inner, mid, outer) {
    const size = 96;
    const c = document.createElement("canvas");
    c.width = size;
    c.height = size;
    const ctx = c.getContext("2d");
    const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    grad.addColorStop(0, inner);
    grad.addColorStop(0.35, mid);
    grad.addColorStop(1, outer);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  function createRosePetalGeo(wBase, wMax, h, cup, bowl, curl, ruffle) {
    const geo = new THREE.PlaneGeometry(1, 1, 9, 8);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i += 1) {
      const u = pos.getX(i);
      const v = pos.getY(i) + 0.5;
      let width = wBase + (wMax - wBase) * Math.pow(Math.sin(Math.PI * Math.pow(v, 0.58) * 0.62), 0.9);
      if (v > 0.84) {
        const tTop = (v - 0.84) / 0.16;
        width *= Math.sqrt(Math.max(0.45, 1 - 0.38 * tTop * tTop));
      }
      const x = u * width;
      const y = v * h + (1 - 3.2 * u * u) * 0.045 * v;
      const zCup = -cup * (4 * u * u) * (0.35 + 0.65 * Math.sin(v * Math.PI * 0.85));
      const zBowl = -bowl * Math.sin(v * Math.PI * 0.82);
      const zCurl = curl * Math.pow(Math.max(0, v - 0.62) / 0.38, 1.8) * (1 - 0.85 * u * u);
      const zRuf = ruffle * Math.sin(u * Math.PI * 3) * Math.pow(v, 1.8);
      pos.setXYZ(i, x, y, zCup + zBowl + zCurl + zRuf);
    }
    geo.computeVertexNormals();
    return geo;
  }

  function createLeafGeo() {
    const geo = new THREE.PlaneGeometry(1, 1, 5, 6);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i += 1) {
      const u = pos.getX(i);
      const v = pos.getY(i) + 0.5;
      const w = Math.sin(Math.pow(v, 0.72) * Math.PI) * 0.28;
      pos.setXYZ(i, u * w, v * 0.5, Math.abs(u) * 0.045 + Math.pow(v, 1.8) * 0.08);
    }
    geo.computeVertexNormals();
    return geo;
  }

  function buildGardenRose(innerHex, midHex, outerHex, petalGeo, leafGeo) {
    const group = new THREE.Group();
    const cIn = new THREE.Color(innerHex);
    const cMid = new THREE.Color(midHex);
    const cOut = new THREE.Color(outerHex);
    const temp = new THREE.Color();
    const golden = 2.3999632;
    const total = 22;

    for (let k = 0; k < total; k += 1) {
      const t = k / (total - 1);
      if (t < 0.45) temp.copy(cIn).lerp(cMid, t / 0.45);
      else temp.copy(cMid).lerp(cOut, (t - 0.45) / 0.55);
      const mat = new THREE.MeshStandardMaterial({
        color: temp.clone(),
        roughness: 0.56 - t * 0.08,
        metalness: 0.03,
        emissive: temp.clone(),
        emissiveIntensity: 0.1 + t * 0.08,
        transparent: true,
        opacity: 1,
        side: THREE.DoubleSide
      });
      const theta = k * golden;
      const r = 0.025 + Math.pow(t, 1.06) * 0.19;
      const petal = new THREE.Mesh(petalGeo, mat);
      petal.rotation.order = "YXZ";
      petal.position.set(Math.sin(theta) * r, 0.03 - t * 0.07, Math.cos(theta) * r);
      petal.rotation.y = theta;
      petal.rotation.x = 0.12 + Math.pow(t, 0.92) * 0.78;
      const sc = 0.62 + t * 0.62;
      petal.scale.set(sc * (0.94 + t * 0.16), sc, sc);
      group.add(petal);
    }

    const leafMat = new THREE.MeshStandardMaterial({
      color: 0x244e37,
      roughness: 0.66,
      transparent: true,
      opacity: 1,
      side: THREE.DoubleSide
    });
    for (let j = 0; j < 3; j += 1) {
      const a = (j * Math.PI * 2) / 3 + 0.4;
      const leaf = new THREE.Mesh(leafGeo, leafMat);
      leaf.rotation.order = "YXZ";
      leaf.position.set(Math.sin(a) * 0.16, -0.09, Math.cos(a) * 0.16);
      leaf.rotation.y = a;
      leaf.rotation.x = 1.24;
      group.add(leaf);
    }
    return group;
  }

  function dispose() {
    if (rafId !== null) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (scene) {
      const geos = new Set();
      const mats = new Set();
      scene.traverse(function (obj) {
        if (obj.geometry && !geos.has(obj.geometry)) {
          geos.add(obj.geometry);
          obj.geometry.dispose();
        }
        if (obj.material) {
          const list = Array.isArray(obj.material) ? obj.material : [obj.material];
          list.forEach(function (m) {
            if (!m || mats.has(m)) return;
            mats.add(m);
            if (m.map && typeof m.map.dispose === "function") m.map.dispose();
            if (typeof m.dispose === "function") m.dispose();
          });
        }
      });
      scene = null;
    }
    if (renderer) {
      try {
        renderer.dispose();
        if (typeof renderer.forceContextLoss === "function") renderer.forceContextLoss();
        if (renderer.domElement && renderer.domElement.parentNode) {
          renderer.domElement.parentNode.removeChild(renderer.domElement);
        }
      } catch (e) {}
      renderer = null;
    }
    if (fallbackCanvas && fallbackCanvas.parentNode) {
      fallbackCanvas.parentNode.removeChild(fallbackCanvas);
      fallbackCanvas = null;
    }
  }

  function startFallback(container, durationMs, onComplete) {
    fallbackCanvas = document.createElement("canvas");
    fallbackCanvas.style.width = "100%";
    fallbackCanvas.style.height = "100%";
    container.innerHTML = "";
    container.appendChild(fallbackCanvas);
    const ctx = fallbackCanvas.getContext("2d");
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    fallbackCanvas.width = Math.floor(w * dpr);
    fallbackCanvas.height = Math.floor(h * dpr);
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const buds = [];
    for (let i = 0; i < 10; i += 1) {
      const a = (i / 10) * Math.PI * 2;
      buds.push({
        angle: a,
        dist: Math.min(w, h) * (0.2 + Math.random() * 0.24),
        size: 16 + Math.random() * 14,
        color: i % 2 === 0 ? "#a92347" : "#e37e98"
      });
    }

    const startTime = performance.now();
    function frame(now) {
      if (!active || !ctx) return;
      const p = Math.min(1, (now - startTime) / durationMs);
      ctx.clearRect(0, 0, w, h);

      buds.forEach(function (b) {
        const x = w * 0.5 + Math.cos(b.angle) * b.dist * p;
        const y = h * 0.45 + Math.sin(b.angle) * b.dist * p - Math.sin(p * Math.PI) * 32;
        ctx.save();
        ctx.translate(x, y);
        ctx.globalAlpha = Math.max(0, 1 - Math.pow(p, 1.9));
        ctx.fillStyle = b.color;
        for (let k = 0; k < 6; k += 1) {
          ctx.rotate((Math.PI * 2) / 6);
          ctx.beginPath();
          ctx.ellipse(0, -b.size * 0.52, b.size * 0.42, b.size * 0.62, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = "#5c0c24";
        ctx.beginPath();
        ctx.arc(0, 0, b.size * 0.34, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      if (p < 1) {
        rafId = window.requestAnimationFrame(frame);
      } else {
        stop();
        onComplete();
      }
    }
    rafId = window.requestAnimationFrame(frame);
  }

  function start(container, durationMs, onComplete) {
    stop();
    active = true;
    const ms = durationMs || 2000;

    if (!window.THREE) {
      startFallback(container, ms, onComplete);
      return;
    }

    try {
      const width = window.innerWidth;
      const height = window.innerHeight;
      scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(44, width / Math.max(1, height), 0.1, 100);
      camera.position.set(0, 0, 6.8);

      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(width, height);
      renderer.outputEncoding = THREE.sRGBEncoding;
      container.innerHTML = "";
      container.appendChild(renderer.domElement);

      scene.add(new THREE.HemisphereLight(0xfff0ea, 0x3b1224, 0.96));
      const key = new THREE.DirectionalLight(0xffe6cf, 1.25);
      key.position.set(3, 4, 6);
      scene.add(key);

      const petalGeo = createRosePetalGeo(0.16, 0.48, 0.42, 0.13, 0.065, 0.10, 0.012);
      const leafGeo = createLeafGeo();

      const palettes = [
        [0x4c091d, 0xa21b40, 0xec6f90],
        [0x5d0e26, 0xba254e, 0xf290aa],
        [0x400718, 0x8b1536, 0xe15c7f]
      ];
      const roses = [];
      for (let i = 0; i < 8; i += 1) {
        const angle = (i / 8) * Math.PI * 2 + 0.35;
        const pal = palettes[i % palettes.length];
        const rose = buildGardenRose(pal[0], pal[1], pal[2], petalGeo, leafGeo);
        const rx = Math.cos(angle) * (1.75 + (i % 2) * 0.85);
        const ry = Math.sin(angle) * (1.28 + (i % 2) * 0.38);
        rose.position.set(0, -0.2, 0);
        rose.rotation.set(1.18, -rx * 0.12, -Math.cos(angle) * 0.25);
        rose.scale.setScalar(0.01);
        scene.add(rose);
        roses.push({ obj: rose, tx: rx, ty: ry, tz: (i % 3) * 0.4 - 0.3, baseRotZ: -Math.cos(angle) * 0.25 });
      }

      // Chispas circulares doradas expandiéndose
      const sparkTex = createGlowTexture(
        "rgba(255, 250, 224, 1)",
        "rgba(244, 206, 134, 0.55)",
        "rgba(244, 206, 134, 0)"
      );
      const sparkGeo = new THREE.BufferGeometry();
      const sCount = 48;
      const sPos = new Float32Array(sCount * 3);
      for (let s = 0; s < sCount; s += 1) {
        const a = Math.random() * Math.PI * 2;
        const rad = 0.8 + Math.random() * 2.8;
        sPos[s * 3] = Math.cos(a) * rad;
        sPos[s * 3 + 1] = Math.sin(a) * rad * 0.72;
        sPos[s * 3 + 2] = (Math.random() - 0.5) * 2;
      }
      sparkGeo.setAttribute("position", new THREE.BufferAttribute(sPos, 3));
      const sparkMat = new THREE.PointsMaterial({
        map: sparkTex,
        color: 0xffebb8,
        size: 0.28,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const sparks = new THREE.Points(sparkGeo, sparkMat);
      scene.add(sparks);

      const startTime = performance.now();
      function animate(now) {
        if (!active || !renderer || !scene) return;
        const p = Math.min(1, (now - startTime) / ms);
        const easeOut = 1 - Math.pow(1 - p, 3);
        const scaleCurve = p < 0.65 ? easeOut * 1.05 : Math.max(0.01, (1 - (p - 0.65) / 0.35) * 1.05);
        const fade = p < 0.62 ? 1 : Math.max(0, 1 - (p - 0.62) / 0.38);

        roses.forEach(function (r, idx) {
          r.obj.position.set(r.tx * easeOut, r.ty * easeOut + Math.sin(p * Math.PI) * 0.28, r.tz * easeOut);
          r.obj.scale.setScalar(scaleCurve);
          r.obj.rotation.z = r.baseRotZ + Math.sin(p * Math.PI * 2 + idx) * 0.14;
          r.obj.traverse(function (ch) {
            if (ch.material && typeof ch.material.opacity === "number") ch.material.opacity = fade;
          });
        });

        sparks.scale.setScalar(0.55 + easeOut * 0.95);
        sparkMat.opacity = fade * 0.9;

        renderer.render(scene, camera);

        if (p < 1) {
          rafId = window.requestAnimationFrame(animate);
        } else {
          stop();
          onComplete();
        }
      }

      rafId = window.requestAnimationFrame(animate);
    } catch (e) {
      dispose();
      startFallback(container, ms, onComplete);
    }
  }

  function stop() {
    active = false;
    dispose();
  }

  return {
    start: start,
    stop: stop
  };
})();
