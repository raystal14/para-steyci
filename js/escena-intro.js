/* =====================================================================
   js/escena-intro.js
   Intro cinematográfica 3D de 4 segundos:
   - Corazón mullido central siempre de frente con latido doble y halo dorado
   - Rosas jardín 3D esculpidas (26 pétalos curvados en espiral áurea + hojas)
   - Partículas bokeh circulares suaves (sin píxeles cuadrados)
   - Encuadre adaptable móvil/escritorio que deja el título abajo 100% limpio
   - Respaldo elegante en Canvas 2D si WebGL no está disponible
   ===================================================================== */

window.SobreApp = window.SobreApp || {};

window.SobreApp.EscenaIntro = (function () {
  let rafId = null;
  let renderer = null;
  let scene = null;
  let fallbackCanvas = null;
  let active = false;
  let resizeHandler = null;

  // Textura circular suave para partículas y halos (evita cuadrados en WebGL)
  function createGlowTexture(inner, mid, outer) {
    const size = 128;
    const c = document.createElement("canvas");
    c.width = size;
    c.height = size;
    const ctx = c.getContext("2d");
    const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    grad.addColorStop(0, inner || "rgba(255, 244, 214, 1)");
    grad.addColorStop(0.32, mid || "rgba(244, 206, 146, 0.55)");
    grad.addColorStop(1, outer || "rgba(244, 206, 146, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  // Corazón 3D mullido y estilizado (no bloque plano grueso)
  function createHeartGeometry() {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0.24);
    shape.bezierCurveTo(0, 0.56, -0.52, 0.58, -0.54, 0.16);
    shape.bezierCurveTo(-0.56, -0.22, -0.18, -0.50, 0, -0.74);
    shape.bezierCurveTo(0.18, -0.50, 0.56, -0.22, 0.54, 0.16);
    shape.bezierCurveTo(0.52, 0.58, 0, 0.56, 0, 0.24);

    const geo = new THREE.ExtrudeGeometry(shape, {
      curveSegments: 32,
      depth: 0.14,
      bevelEnabled: true,
      bevelSegments: 8,
      steps: 1,
      bevelSize: 0.08,
      bevelThickness: 0.09
    });
    geo.center();
    geo.computeVertexNormals();
    return geo;
  }

  // Geometría de pétalo de rosa real: ancho arriba, copa envolvente y borde rizado
  function createRosePetalGeo(wBase, wMax, h, cup, bowl, curl, ruffle) {
    const nu = 10;
    const nv = 9;
    const geo = new THREE.PlaneGeometry(1, 1, nu, nv);
    const pos = geo.attributes.position;

    for (let idx = 0; idx < pos.count; idx += 1) {
      const u = pos.getX(idx);          // -0.5 .. 0.5
      const v = pos.getY(idx) + 0.5;    //  0.0 .. 1.0 (base -> borde superior)

      let width = wBase + (wMax - wBase) * Math.pow(Math.sin(Math.PI * Math.pow(v, 0.58) * 0.62), 0.9);
      if (v > 0.84) {
        const tTop = (v - 0.84) / 0.16;
        width *= Math.sqrt(Math.max(0.45, 1 - 0.38 * tTop * tTop));
      }

      const x = u * width;
      const arch = (1 - 3.2 * u * u) * 0.045 * v;
      const y = v * h + arch;

      // Curvatura envolvente hacia el centro (-z) y labio superior rizado hacia afuera (+z)
      const zCup = -cup * (4 * u * u) * (0.35 + 0.65 * Math.sin(v * Math.PI * 0.85));
      const zBowl = -bowl * Math.sin(v * Math.PI * 0.82);
      const tCurl = Math.max(0, v - 0.62) / 0.38;
      const zCurl = curl * Math.pow(tCurl, 1.8) * (1 - 0.85 * u * u);
      const zRuf = ruffle * Math.sin(u * Math.PI * 3) * Math.pow(v, 1.8);
      const z = zCup + zBowl + zCurl + zRuf;

      pos.setXYZ(idx, x, y, z);
    }

    geo.computeVertexNormals();
    return geo;
  }

  // Hoja botánica curva y fina (en lugar de conos triangulares)
  function createLeafGeometry() {
    const nu = 5;
    const nv = 7;
    const geo = new THREE.PlaneGeometry(1, 1, nu, nv);
    const pos = geo.attributes.position;

    for (let idx = 0; idx < pos.count; idx += 1) {
      const u = pos.getX(idx);
      const v = pos.getY(idx) + 0.5;
      const width = Math.sin(Math.pow(v, 0.72) * Math.PI) * 0.28;
      const x = u * width;
      const y = v * 0.52;
      // Pliegue central sutil y curvatura suave hacia abajo
      const z = Math.abs(u) * 0.045 + Math.pow(v, 1.8) * 0.08;
      pos.setXYZ(idx, x, y, z);
    }
    geo.computeVertexNormals();
    return geo;
  }

  // Rosa jardín multicapa con gradiente de color del capullo interior al borde aterciopelado
  function createRoseGroup(innerHex, midHex, outerHex, leafGeo) {
    const rose = new THREE.Group();
    const cInner = new THREE.Color(innerHex);
    const cMid = new THREE.Color(midHex);
    const cOuter = new THREE.Color(outerHex);
    const tempColor = new THREE.Color();

    const petalGeoBase = createRosePetalGeo(0.16, 0.48, 0.42, 0.13, 0.065, 0.10, 0.012);
    const nPetals = 24;
    const golden = 2.3999632;

    for (let k = 0; k < nPetals; k += 1) {
      const t = k / (nPetals - 1);
      if (t < 0.45) {
        tempColor.copy(cInner).lerp(cMid, t / 0.45);
      } else {
        tempColor.copy(cMid).lerp(cOuter, (t - 0.45) / 0.55);
      }

      const mat = new THREE.MeshStandardMaterial({
        color: tempColor.clone(),
        roughness: 0.58 - t * 0.1,
        metalness: 0.03,
        emissive: tempColor.clone(),
        emissiveIntensity: 0.08 + t * 0.08,
        side: THREE.DoubleSide
      });

      const theta = k * golden;
      const r = 0.025 + Math.pow(t, 1.06) * 0.19;
      const yOff = 0.03 - t * 0.07;
      const tilt = 0.12 + Math.pow(t, 0.92) * 0.78;
      const sc = 0.62 + t * 0.64;

      const petal = new THREE.Mesh(petalGeoBase, mat);
      petal.rotation.order = "YXZ";
      petal.position.set(Math.sin(theta) * r, yOff, Math.cos(theta) * r);
      petal.rotation.y = theta;
      petal.rotation.x = tilt;
      petal.scale.set(sc * (0.94 + t * 0.18), sc, sc);
      rose.add(petal);
    }

    // Hojas botánicas oscuras discretas en la base
    const leafMat = new THREE.MeshStandardMaterial({
      color: 0x234c36,
      roughness: 0.66,
      metalness: 0.04,
      side: THREE.DoubleSide
    });
    for (let j = 0; j < 3; j += 1) {
      const a = (j * Math.PI * 2) / 3 + 0.35;
      const leaf = new THREE.Mesh(leafGeo, leafMat);
      leaf.rotation.order = "YXZ";
      leaf.position.set(Math.sin(a) * 0.16, -0.09, Math.cos(a) * 0.16);
      leaf.rotation.y = a;
      leaf.rotation.x = 1.24;
      leaf.scale.setScalar(0.95);
      rose.add(leaf);
    }

    return rose;
  }

  function disposeScene() {
    if (resizeHandler) {
      window.removeEventListener("resize", resizeHandler);
      resizeHandler = null;
    }
    if (rafId !== null) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (scene) {
      const disposedGeos = new Set();
      const disposedMats = new Set();
      scene.traverse(function (obj) {
        if (obj.geometry && !disposedGeos.has(obj.geometry)) {
          disposedGeos.add(obj.geometry);
          obj.geometry.dispose();
        }
        if (obj.material) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          mats.forEach(function (m) {
            if (!m || disposedMats.has(m)) return;
            disposedMats.add(m);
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

  function startFallback2D(container, durationMs, onProgress, onComplete) {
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

    const cx = w * 0.5;
    const cy = h * 0.38;
    const orbs = [];
    for (let i = 0; i < 28; i += 1) {
      orbs.push({
        x: Math.random() * w,
        y: Math.random() * h * 0.85,
        r: 2 + Math.random() * 8,
        a: 0.2 + Math.random() * 0.55
      });
    }

    const startTime = performance.now();
    function frame(now) {
      if (!active || !ctx) return;
      const p = Math.min(1, (now - startTime) / durationMs);
      onProgress(p);
      ctx.clearRect(0, 0, w, h);

      orbs.forEach(function (o) {
        const g = ctx.createRadialGradient(o.x, o.y, 0, o.x, o.y, o.r * 2);
        g.addColorStop(0, "rgba(255, 232, 188, " + (o.a * Math.sin(p * Math.PI)) + ")");
        g.addColorStop(1, "rgba(255, 232, 188, 0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(o.x, o.y, o.r * 2, 0, Math.PI * 2);
        ctx.fill();
      });

      // Corazón central brillante
      const pop = 1 - Math.pow(1 - Math.min(1, p * 3), 3);
      const s = pop * Math.min(w, h) * 0.0046 * (1 + Math.sin(p * Math.PI * 6) * 0.05);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(s, s);
      const hg = ctx.createRadialGradient(-8, -10, 4, 0, 0, 56);
      hg.addColorStop(0, "#ff7aa0");
      hg.addColorStop(0.55, "#d82856");
      hg.addColorStop(1, "#7c102e");
      ctx.fillStyle = hg;
      ctx.beginPath();
      ctx.moveTo(0, -14);
      ctx.bezierCurveTo(0, -44, -46, -44, -46, -8);
      ctx.bezierCurveTo(-46, 22, -14, 42, 0, 56);
      ctx.bezierCurveTo(14, 42, 46, 22, 46, -8);
      ctx.bezierCurveTo(46, -44, 0, -44, 0, -14);
      ctx.fill();
      ctx.restore();

      if (p < 1) {
        rafId = window.requestAnimationFrame(frame);
      } else {
        stop();
        onComplete();
      }
    }
    rafId = window.requestAnimationFrame(frame);
  }

  function start(container, durationMs, onProgress, onComplete) {
    stop();
    active = true;
    const ms = durationMs || 4000;

    if (!window.THREE) {
      startFallback2D(container, ms, onProgress, onComplete);
      return;
    }

    try {
      let width = window.innerWidth;
      let height = window.innerHeight;
      let aspect = width / Math.max(1, height);

      scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(42, aspect, 0.1, 100);

      function applyCameraFraming() {
        width = window.innerWidth;
        height = window.innerHeight;
        aspect = width / Math.max(1, height);
        camera.aspect = aspect;
        // Encuadre limpio: deja siempre la zona inferior libre para "Para Steyci"
        if (aspect < 0.78) {
          camera.position.set(0, -0.55, 8.6);
        } else if (aspect > 1.6) {
          camera.position.set(0, -0.42, 6.4);
        } else {
          camera.position.set(0, -0.48, 7.2);
        }
        camera.updateProjectionMatrix();
        if (renderer) renderer.setSize(width, height);
      }

      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.outputEncoding = THREE.sRGBEncoding;
      applyCameraFraming();
      container.innerHTML = "";
      container.appendChild(renderer.domElement);

      resizeHandler = applyCameraFraming;
      window.addEventListener("resize", resizeHandler);

      // Iluminación editorial cálida (resalta pétalos y brillo del corazón)
      scene.add(new THREE.HemisphereLight(0xfff0e8, 0x3b1224, 0.96));
      const key = new THREE.DirectionalLight(0xffe6d0, 1.18);
      key.position.set(3.5, 5, 6);
      scene.add(key);
      const fill = new THREE.PointLight(0xff80a5, 1.05, 26);
      fill.position.set(-4.5, 1.5, 4);
      scene.add(fill);
      const rim = new THREE.PointLight(0xf3d49a, 0.75, 22);
      rim.position.set(2, -1.5, 5);
      scene.add(rim);

      // Grupo principal elevado en la mitad superior
      const bouquet = new THREE.Group();
      bouquet.position.y = aspect < 0.78 ? 0.48 : 0.42;
      scene.add(bouquet);

      // Halo suave dorado detrás del corazón central
      const haloTex = createGlowTexture(
        "rgba(255, 228, 198, 0.65)",
        "rgba(226, 114, 150, 0.25)",
        "rgba(226, 114, 150, 0)"
      );
      const halo = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: haloTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      halo.scale.set(4.6, 4.6, 1);
      halo.position.set(0, 0.22, -0.7);
      bouquet.add(halo);

      // Corazón protagonista mullido (siempre de frente, con suave balanceo)
      const heartGeo = createHeartGeometry();
      const heroHeart = new THREE.Mesh(
        heartGeo,
        new THREE.MeshPhysicalMaterial({
          color: 0xd82857,
          roughness: 0.2,
          metalness: 0.08,
          clearcoat: 0.72,
          clearcoatRoughness: 0.16,
          emissive: 0x620b26,
          emissiveIntensity: 0.3
        })
      );
      heroHeart.position.set(0, 0.24, 0.2);
      bouquet.add(heroHeart);

      // Rosas jardín 3D esculpidas en arco armonioso mirando hacia el frente
      const leafGeo = createLeafGeometry();
      const rosePalettes = [
        [0x4b081b, 0x9c183c, 0xeb6c8d],
        [0x5c0c24, 0xb8224b, 0xf28ba6],
        [0x420618, 0x8a1434, 0xdf587c]
      ];
      const rosePositions = [
        { x: -1.55, y: 0.35, z: -0.25, sc: 0.92, tiltZ: 0.24 },
        { x:  1.55, y: 0.35, z: -0.25, sc: 0.92, tiltZ: -0.24 },
        { x: -2.55, y: -0.05, z: -0.65, sc: 0.76, tiltZ: 0.32 },
        { x:  2.55, y: -0.05, z: -0.65, sc: 0.76, tiltZ: -0.32 },
        { x: -0.95, y: 1.05, z: -0.55, sc: 0.72, tiltZ: 0.14 },
        { x:  0.95, y: 1.05, z: -0.55, sc: 0.72, tiltZ: -0.14 }
      ];

      const animatedItems = [];
      rosePositions.forEach(function (cfg, idx) {
        const pal = rosePalettes[idx % rosePalettes.length];
        const rose = createRoseGroup(pal[0], pal[1], pal[2], leafGeo);
        rose.position.set(cfg.x, cfg.y, cfg.z);
        // Orientar la cara espiral de la rosa suavemente hacia la cámara
        rose.rotation.set(1.12, -cfg.x * 0.14, cfg.tiltZ);
        rose.scale.setScalar(0.01);
        bouquet.add(rose);
        animatedItems.push({
          obj: rose,
          baseX: cfg.x,
          baseY: cfg.y,
          baseRotX: 1.12,
          baseRotY: -cfg.x * 0.14,
          baseRotZ: cfg.tiltZ,
          targetScale: cfg.sc,
          delay: 0.08 + idx * 0.05,
          phase: idx * 1.1,
          isHeart: false
        });
      });

      // Corazoncitos flotantes mullidos (siempre de frente con suave balanceo, cero barras de perfil!)
      const miniConfigs = [
        { x: -1.15, y: -0.35, z: 0.35, sc: 0.30, col: 0xff6b94 },
        { x:  1.15, y: -0.35, z: 0.35, sc: 0.28, col: 0xff9eb8 },
        { x: -2.05, y: 1.00,  z: -0.10, sc: 0.26, col: 0xecc486 },
        { x:  2.05, y: 0.96,  z: -0.10, sc: 0.26, col: 0xff7da2 },
        { x:  0.00, y: 1.38,  z: -0.30, sc: 0.24, col: 0xffb3c6 }
      ];
      miniConfigs.forEach(function (mc, idx) {
        const mesh = new THREE.Mesh(
          heartGeo,
          new THREE.MeshPhysicalMaterial({
            color: mc.col,
            roughness: 0.26,
            metalness: 0.12,
            clearcoat: 0.55,
            emissive: mc.col,
            emissiveIntensity: 0.16
          })
        );
        mesh.position.set(mc.x, mc.y, mc.z);
        mesh.scale.setScalar(0.01);
        bouquet.add(mesh);
        animatedItems.push({
          obj: mesh,
          baseX: mc.x,
          baseY: mc.y,
          baseRotX: 0,
          baseRotY: 0,
          baseRotZ: (idx % 2 === 0 ? -0.16 : 0.16),
          targetScale: mc.sc,
          delay: 0.12 + idx * 0.06,
          phase: idx * 1.45 + 0.4,
          isHeart: true
        });
      });

      // Capa 1: Destellos dorados circulares suaves (NO cuadrados!)
      const sparkleTex = createGlowTexture(
        "rgba(255, 250, 224, 1)",
        "rgba(244, 206, 134, 0.55)",
        "rgba(244, 206, 134, 0)"
      );
      const starGeo = new THREE.BufferGeometry();
      const starCount = 90;
      const starPos = new Float32Array(starCount * 3);
      for (let s = 0; s < starCount; s += 1) {
        starPos[s * 3] = (Math.random() - 0.5) * 11;
        starPos[s * 3 + 1] = (Math.random() - 0.5) * 7.5;
        starPos[s * 3 + 2] = (Math.random() - 0.5) * 5 - 1;
      }
      starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
      const stars = new THREE.Points(
        starGeo,
        new THREE.PointsMaterial({
          map: sparkleTex,
          color: 0xffebb8,
          size: 0.24,
          transparent: true,
          opacity: 0.85,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      );
      scene.add(stars);

      // Capa 2: Bokeh circular rosado-champán de fondo
      const bokehTex = createGlowTexture(
        "rgba(255, 212, 218, 0.45)",
        "rgba(228, 126, 156, 0.18)",
        "rgba(228, 126, 156, 0)"
      );
      const bokehGeo = new THREE.BufferGeometry();
      const bokehCount = 26;
      const bokehPos = new Float32Array(bokehCount * 3);
      for (let b = 0; b < bokehCount; b += 1) {
        bokehPos[b * 3] = (Math.random() - 0.5) * 12;
        bokehPos[b * 3 + 1] = (Math.random() - 0.5) * 6.5;
        bokehPos[b * 3 + 2] = -2.2 - Math.random() * 2.5;
      }
      bokehGeo.setAttribute("position", new THREE.BufferAttribute(bokehPos, 3));
      const bokeh = new THREE.Points(
        bokehGeo,
        new THREE.PointsMaterial({
          map: bokehTex,
          size: 0.92,
          transparent: true,
          opacity: 0.55,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      );
      scene.add(bokeh);

      const startTime = performance.now();
      function animate(now) {
        if (!active || !renderer || !scene) return;
        const elapsed = now - startTime;
        const p = Math.min(1, elapsed / ms);
        onProgress(p);

        // Aparición elástica del corazón protagonista + latido doble suave
        const introPop = Math.min(1, p * 3.0);
        const easePop = 1 - Math.pow(1 - introPop, 3);
        const beatPhase = (elapsed % 1150) / 1150;
        let beat = 1;
        if (beatPhase < 0.14) beat = 1 + Math.sin((beatPhase / 0.14) * Math.PI) * 0.08;
        else if (beatPhase > 0.22 && beatPhase < 0.34) beat = 1 + Math.sin(((beatPhase - 0.22) / 0.12) * Math.PI) * 0.05;

        const baseHeartSc = aspect < 0.78 ? 1.18 : 1.28;
        heroHeart.scale.setScalar(easePop * baseHeartSc * beat);
        // Balanceo romántico siempre de frente (±19°, nunca de perfil!)
        heroHeart.rotation.y = Math.sin(elapsed * 0.0017) * 0.33;
        heroHeart.rotation.x = Math.sin(elapsed * 0.0012) * 0.07;
        heroHeart.rotation.z = Math.sin(elapsed * 0.0014) * 0.04;
        heroHeart.position.y = 0.24 + Math.sin(elapsed * 0.0022) * 0.08;

        halo.scale.setScalar((4.3 + Math.sin(elapsed * 0.0024) * 0.25) * easePop);

        // Animación de rosas y mini corazones
        animatedItems.forEach(function (it) {
          const localP = Math.max(0, Math.min(1, (p - it.delay) / 0.38));
          const easeBloom = 1 - Math.pow(1 - localP, 3);
          const sc = easeBloom * it.targetScale;
          it.obj.scale.setScalar(Math.max(0.001, sc));
          it.obj.position.y = it.baseY + Math.sin(elapsed * 0.002 + it.phase) * 0.12;
          it.obj.position.x = it.baseX * (0.62 + 0.38 * easeBloom);
          if (it.isHeart) {
            it.obj.rotation.y = Math.sin(elapsed * 0.0019 + it.phase) * 0.34;
            it.obj.rotation.z = it.baseRotZ + Math.sin(elapsed * 0.0015 + it.phase) * 0.08;
          } else {
            it.obj.rotation.x = it.baseRotX + Math.sin(elapsed * 0.0016 + it.phase) * 0.08;
            it.obj.rotation.y = it.baseRotY + Math.sin(elapsed * 0.0014 + it.phase) * 0.18;
            it.obj.rotation.z = it.baseRotZ + Math.cos(elapsed * 0.0015 + it.phase) * 0.06;
          }
        });

        stars.position.y = Math.sin(elapsed * 0.0007) * 0.25;
        stars.rotation.z = elapsed * 0.00008;
        bokeh.position.x = Math.sin(elapsed * 0.0004) * 0.35;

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
      disposeScene();
      startFallback2D(container, ms, onProgress, onComplete);
    }
  }

  function stop() {
    active = false;
    disposeScene();
  }

  return {
    start: start,
    stop: stop
  };
})();
