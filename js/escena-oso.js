/* =====================================================================
   js/escena-oso.js
   Oso de peluche 3D articulado con movimiento real de abrazo (2.2s),
   latido lub-dub, parpadeo, ojos felices (^ ^), rubor en mejillas,
   rotación táctil y ráfaga de corazones. Respaldo automático en SVG.
   ===================================================================== */

window.SobreApp = window.SobreApp || {};

window.SobreApp.EscenaOso = (function () {
  let rafId = null;
  let renderer = null;
  let scene = null;
  let stageEl = null;
  let svgWrap = null;
  let active = false;

  // Referencias a las articulaciones del oso
  let bearRoot = null;
  let bodyPivot = null;
  let headPivot = null;
  let leftArmPivot = null;
  let rightArmPivot = null;
  let heartGroup = null;
  let openEyesGroup = null;
  let happyEyesGroup = null;
  let blushMats = [];
  let burstHearts = [];
  let heartGeoShared = null;

  // Estado de animación
  let hugging = false;
  let hugStart = 0;
  let hugDuration = 2200;
  let vibeFired = false;
  let onSubtitleChange = null;
  let pointerState = { down: false, startX: 0, startY: 0, lastX: 0, rotY: 0, rotX: 0 };

  function easeInOut(t) {
    return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  }

  function createHeartGeo() {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0.25);
    shape.bezierCurveTo(0, 0.56, -0.5, 0.56, -0.5, 0.16);
    shape.bezierCurveTo(-0.5, -0.22, -0.1, -0.54, 0, -0.78);
    shape.bezierCurveTo(0.1, -0.54, 0.5, -0.22, 0.5, 0.16);
    shape.bezierCurveTo(0.5, 0.56, 0, 0.56, 0, 0.25);

    const geo = new THREE.ExtrudeGeometry(shape, {
      curveSegments: 28,
      depth: 0.14,
      bevelEnabled: true,
      bevelSegments: 7,
      steps: 1,
      bevelSize: 0.075,
      bevelThickness: 0.08
    });
    geo.center();
    return geo;
  }

  function spawnHeartBurst(count) {
    if (!scene || !heartGeoShared) return;
    const colors = [0xff4b7e, 0xff86aa, 0xffd0dd, 0xf2b574];
    for (let i = 0; i < count; i += 1) {
      const mat = new THREE.MeshStandardMaterial({
        color: colors[i % colors.length],
        roughness: 0.3,
        emissive: colors[i % colors.length],
        emissiveIntensity: 0.28,
        transparent: true,
        opacity: 1
      });
      const mesh = new THREE.Mesh(heartGeoShared, mat);
      const angle = (Math.random() * Math.PI * 2);
      const sc = 0.16 + Math.random() * 0.14;
      mesh.scale.setScalar(sc);
      mesh.position.set(Math.cos(angle) * 0.35, 0.2 + Math.random() * 0.4, 0.55);
      scene.add(mesh);
      burstHearts.push({
        mesh: mesh,
        vx: Math.cos(angle) * (0.025 + Math.random() * 0.03),
        vy: 0.038 + Math.random() * 0.035,
        vz: (Math.random() - 0.3) * 0.028,
        life: 1
      });
    }
  }

  function setSubtitle(text) {
    if (typeof onSubtitleChange === "function") onSubtitleChange(text);
  }

  function triggerHug() {
    const cfg = window.SobreApp.CONFIG;
    if (svgWrap) {
      svgWrap.classList.remove("is-hugging");
      void svgWrap.offsetWidth;
      svgWrap.classList.add("is-hugging");
      setSubtitle(cfg.subtituloOsoAbrazo);
      try { if (navigator.vibrate) navigator.vibrate([30, 50, 45]); } catch (e) {}
      window.setTimeout(function () {
        if (svgWrap) svgWrap.classList.remove("is-hugging");
        setSubtitle(cfg.subtituloOsoReposo);
      }, hugDuration);
      return;
    }

    if (!active) return;
    hugging = true;
    hugStart = performance.now();
    vibeFired = false;
    setSubtitle(cfg.subtituloOsoAbrazo);
    spawnHeartBurst(14);
  }

  function bindPointerEvents(el) {
    function onDown(e) {
      pointerState.down = true;
      pointerState.startX = e.clientX;
      pointerState.startY = e.clientY;
      pointerState.lastX = e.clientX;
    }
    function onMove(e) {
      if (!pointerState.down) return;
      const dx = e.clientX - pointerState.lastX;
      pointerState.lastX = e.clientX;
      pointerState.rotY += dx * 0.011;
    }
    function onUp(e) {
      if (!pointerState.down) return;
      pointerState.down = false;
      const dist = Math.hypot(e.clientX - pointerState.startX, e.clientY - pointerState.startY);
      // Solo activa el abrazo si fue un toque (<= 8px), no un arrastre para girar
      if (dist <= 8) {
        triggerHug();
      }
    }
    el.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return function cleanup() {
      el.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }

  let cleanupPointers = null;

  function mountFallbackSVG(container) {
    container.innerHTML = "";
    svgWrap = document.createElement("div");
    svgWrap.className = "bear-svg-wrap";
    svgWrap.innerHTML =
      '<svg viewBox="0 0 260 280" xmlns="http://www.w3.org/2000/svg">' +
      '  <g class="svg-body-group">' +
      '    <circle cx="82" cy="54" r="24" fill="#df9b66"/><circle cx="82" cy="54" r="13" fill="#f6e4d2"/>' +
      '    <circle cx="178" cy="54" r="24" fill="#df9b66"/><circle cx="178" cy="54" r="13" fill="#f6e4d2"/>' +
      '    <ellipse cx="130" cy="196" rx="64" ry="68" fill="#df9b66"/>' +
      '    <ellipse cx="130" cy="202" rx="40" ry="44" fill="#f6e4d2"/>' +
      '    <circle cx="96" cy="252" r="24" fill="#df9b66"/><circle cx="164" cy="252" r="24" fill="#df9b66"/>' +
      '    <circle cx="130" cy="96" r="56" fill="#df9b66"/>' +
      '    <ellipse cx="130" cy="112" rx="26" ry="20" fill="#f6e4d2"/>' +
      '    <ellipse cx="130" cy="104" rx="10" ry="7" fill="#3a1c17"/>' +
      '    <circle cx="106" cy="86" r="5" fill="#2c1614"/><circle cx="154" cy="86" r="5" fill="#2c1614"/>' +
      '    <g class="svg-arm-left"><ellipse cx="74" cy="176" rx="24" ry="38" fill="#d9905a" transform="rotate(24 74 176)"/></g>' +
      '    <g class="svg-arm-right"><ellipse cx="186" cy="176" rx="24" ry="38" fill="#d9905a" transform="rotate(-24 186 176)"/></g>' +
      '    <g class="svg-heart"><path d="M130 222 C96 196 76 174 76 150 C76 130 92 118 108 118 C120 118 126 125 130 132 C134 125 140 118 152 118 C168 118 184 130 184 150 C184 174 164 196 130 222 Z" fill="#e92c5c"/></g>' +
      '  </g>' +
      '</svg>';
    svgWrap.addEventListener("click", triggerHug);
    container.appendChild(svgWrap);
  }

  function start(container, subtitleCallback) {
    stop();
    active = true;
    stageEl = container;
    onSubtitleChange = subtitleCallback;
    pointerState = { down: false, startX: 0, startY: 0, lastX: 0, rotY: 0, rotX: 0 };

    if (!window.THREE) {
      mountFallbackSVG(container);
      return;
    }

    try {
      const width = container.clientWidth || window.innerWidth;
      const height = container.clientHeight || Math.floor(window.innerHeight * 0.56);

      scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
      camera.position.set(0, 0.25, 5.4);

      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(width, height);
      renderer.outputEncoding = THREE.sRGBEncoding;
      container.innerHTML = "";
      container.appendChild(renderer.domElement);

      // Iluminación cálida para resaltar volumen del peluche y brillo del corazón
      scene.add(new THREE.HemisphereLight(0xffeef0, 0x3b1526, 0.92));
      const mainLight = new THREE.DirectionalLight(0xfff0dd, 1.1);
      mainLight.position.set(3, 5, 6);
      scene.add(mainLight);
      const pinkRim = new THREE.PointLight(0xff7ba0, 0.95, 16);
      pinkRim.position.set(-3, 0.5, 3);
      scene.add(pinkRim);

      // Materiales
      const furMat = new THREE.MeshStandardMaterial({ color: 0xdf9862, roughness: 0.78, metalness: 0.04 });
      const creamMat = new THREE.MeshStandardMaterial({ color: 0xf7e5d2, roughness: 0.85, metalness: 0.02 });
      const darkMat = new THREE.MeshStandardMaterial({ color: 0x2a1412, roughness: 0.2, metalness: 0.2 });
      const bowMat = new THREE.MeshStandardMaterial({ color: 0x8d1b38, roughness: 0.48, metalness: 0.12 });
      const goldMat = new THREE.MeshStandardMaterial({ color: 0xdfb96d, roughness: 0.28, metalness: 0.78 });
      const heartMat = new THREE.MeshPhysicalMaterial({
        color: 0xe92659,
        roughness: 0.18,
        metalness: 0.06,
        clearcoat: 0.65,
        clearcoatRoughness: 0.15,
        emissive: 0x7a0d2a,
        emissiveIntensity: 0.28
      });

      bearRoot = new THREE.Group();
      bearRoot.position.y = -0.18;
      scene.add(bearRoot);

      // Torso y pancita
      bodyPivot = new THREE.Group();
      bearRoot.add(bodyPivot);

      const torso = new THREE.Mesh(new THREE.SphereGeometry(0.76, 26, 22), furMat);
      torso.scale.set(1.04, 1.08, 0.9);
      torso.position.y = -0.15;
      bodyPivot.add(torso);

      const belly = new THREE.Mesh(new THREE.SphereGeometry(0.54, 22, 18), creamMat);
      belly.scale.set(0.95, 1.04, 0.48);
      belly.position.set(0, -0.22, 0.46);
      bodyPivot.add(belly);

      // Patitas
      [-0.42, 0.42].forEach(function (xPos) {
        const leg = new THREE.Mesh(new THREE.SphereGeometry(0.32, 20, 18), furMat);
        leg.scale.set(0.95, 0.88, 1.15);
        leg.position.set(xPos, -0.92, 0.32);
        bodyPivot.add(leg);
      });

      // Moño vino con detalle dorado
      const bowGroup = new THREE.Group();
      bowGroup.position.set(0, 0.46, 0.56);
      [-0.18, 0.18].forEach(function (side) {
        const wing = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.32, 10), bowMat);
        wing.position.x = side;
        wing.rotation.z = side < 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
        bowGroup.add(wing);
      });
      bowGroup.add(new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 12), goldMat));
      bodyPivot.add(bowGroup);

      // Cabeza articulada
      headPivot = new THREE.Group();
      headPivot.position.set(0, 0.56, 0.04);
      bodyPivot.add(headPivot);

      const head = new THREE.Mesh(new THREE.SphereGeometry(0.68, 28, 24), furMat);
      head.scale.set(1.08, 0.96, 0.96);
      head.position.y = 0.42;
      headPivot.add(head);

      // Orejas
      [-0.5, 0.5].forEach(function (xPos) {
        const ear = new THREE.Mesh(new THREE.SphereGeometry(0.24, 18, 16), furMat);
        ear.position.set(xPos, 0.94, -0.02);
        headPivot.add(ear);
        const earIn = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 12), creamMat);
        earIn.scale.set(1, 1, 0.45);
        earIn.position.set(xPos, 0.94, 0.16);
        headPivot.add(earIn);
      });

      // Hocico y nariz
      const snout = new THREE.Mesh(new THREE.SphereGeometry(0.28, 20, 16), creamMat);
      snout.scale.set(1.15, 0.85, 0.72);
      snout.position.set(0, 0.28, 0.56);
      headPivot.add(snout);

      const nose = new THREE.Mesh(new THREE.SphereGeometry(0.095, 16, 12), darkMat);
      nose.scale.set(1.2, 0.82, 0.9);
      nose.position.set(0, 0.36, 0.74);
      headPivot.add(nose);

      // Ojos abiertos con brillo
      openEyesGroup = new THREE.Group();
      headPivot.add(openEyesGroup);
      [-0.24, 0.24].forEach(function (xPos) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.068, 14, 14), darkMat);
        eye.position.set(xPos, 0.52, 0.6);
        openEyesGroup.add(eye);
        const shine = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }));
        shine.position.set(xPos + 0.022, 0.545, 0.655);
        openEyesGroup.add(shine);
      });

      // Ojos felices cerrados (^ ^) para cuando abraza
      happyEyesGroup = new THREE.Group();
      happyEyesGroup.visible = false;
      headPivot.add(happyEyesGroup);
      [-0.24, 0.24].forEach(function (xPos) {
        const arc = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.018, 8, 16, Math.PI), darkMat);
        arc.position.set(xPos, 0.50, 0.61);
        happyEyesGroup.add(arc);
      });

      // Rubor en mejillas
      blushMats = [];
      [-0.36, 0.36].forEach(function (xPos) {
        const bMat = new THREE.MeshBasicMaterial({ color: 0xff7096, transparent: true, opacity: 0.22 });
        blushMats.push(bMat);
        const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 12), bMat);
        cheek.scale.set(1.2, 0.68, 0.35);
        cheek.position.set(xPos, 0.34, 0.56);
        headPivot.add(cheek);
      });

      // Brazos articulados en los hombros
      function buildArm(side) {
        const pivot = new THREE.Group();
        pivot.position.set(side * 0.62, 0.32, 0.12);
        const arm = new THREE.Mesh(new THREE.SphereGeometry(0.24, 20, 18), furMat);
        arm.scale.set(0.9, 1.85, 0.92);
        arm.position.set(side * 0.1, -0.36, 0.16);
        arm.rotation.z = side * -0.25;
        pivot.add(arm);

        const paw = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 12), creamMat);
        paw.scale.set(1, 0.85, 0.5);
        paw.position.set(side * 0.18, -0.68, 0.32);
        pivot.add(paw);
        return pivot;
      }
      leftArmPivot = buildArm(-1);
      rightArmPivot = buildArm(1);
      bodyPivot.add(leftArmPivot);
      bodyPivot.add(rightArmPivot);

      // Corazón protagonista en el pecho
      heartGeoShared = createHeartGeo();
      heartGroup = new THREE.Group();
      heartGroup.position.set(0, -0.02, 0.72);
      const bigHeart = new THREE.Mesh(heartGeoShared, heartMat);
      bigHeart.scale.setScalar(1.06);
      heartGroup.add(bigHeart);
      bodyPivot.add(heartGroup);

      // Pequeños corazones orbitando suavemente
      const orbitHearts = [];
      const orbitColors = [0xff5482, 0xff9bb6, 0xf2d1a0, 0xff7099];
      for (let i = 0; i < 8; i += 1) {
        const hMesh = new THREE.Mesh(
          heartGeoShared,
          new THREE.MeshStandardMaterial({
            color: orbitColors[i % orbitColors.length],
            roughness: 0.3,
            metalness: 0.15
          })
        );
        const ang = (i / 8) * Math.PI * 2;
        const rad = 1.65 + (i % 2) * 0.38;
        hMesh.scale.setScalar(0.18 + (i % 3) * 0.05);
        scene.add(hMesh);
        orbitHearts.push({ mesh: hMesh, ang: ang, rad: rad, yOff: (i % 3 - 1) * 0.45, speed: 0.4 + (i % 2) * 0.25 });
      }

      burstHearts = [];
      cleanupPointers = bindPointerEvents(container);

      const startTime = performance.now();
      let blinkTimer = 2800;

      function animate(now) {
        if (!active || !renderer || !scene) return;
        const t = now - startTime;

        // Latido doble realista (lub-dub)
        const beatPhase = (t % 1200) / 1200;
        let heartPulse = 1;
        if (beatPhase < 0.14) heartPulse = 1 + Math.sin((beatPhase / 0.14) * Math.PI) * 0.09;
        else if (beatPhase > 0.22 && beatPhase < 0.34) heartPulse = 1 + Math.sin(((beatPhase - 0.22) / 0.12) * Math.PI) * 0.06;

        // Coreografía real de abrazo en 4 fases (2.2s)
        let lZ = -0.34, rZ = 0.34, lX = -0.35, rX = -0.35;
        let bodyZ = 0, bodyY = Math.sin(t * 0.0022) * 0.04;
        let headX = Math.sin(t * 0.0018) * 0.04, headZ = 0;
        let heartZ = 0.72, heartScale = heartPulse;
        let blushOp = 0.22;

        if (hugging) {
          const elapsed = now - hugStart;
          const p = Math.min(1, elapsed / hugDuration);

          if (p < 0.18) {
            // Fase 1: apertura amplia de brazos
            const k = easeInOut(p / 0.18);
            lZ = -0.34 - k * 0.92;
            rZ = 0.34 + k * 0.92;
            lX = -0.35 - k * 0.25;
            rX = -0.35 - k * 0.25;
            headX = -0.1 * k;
            heartScale = heartPulse * (1 + k * 0.08);
          } else if (p < 0.39) {
            // Fase 2: abrazo envolvente y apretón
            const k = easeInOut((p - 0.18) / 0.21);
            lZ = -1.26 + k * 1.62;
            rZ = 1.26 - k * 1.62;
            lX = -0.60 - k * 0.36;
            rX = -0.60 - k * 0.36;
            heartZ = 0.72 - k * 0.09;
            heartScale = heartPulse * (1.08 + k * 0.12);
            blushOp = 0.22 + k * 0.46;
            openEyesGroup.visible = false;
            happyEyesGroup.visible = true;
            if (!vibeFired) {
              vibeFired = true;
              try { if (navigator.vibrate) navigator.vibrate([30, 50, 45]); } catch (e) {}
            }
          } else if (p < 0.80) {
            // Fase 3: balanceo cariñoso (~±9°)
            const k = (p - 0.39) / 0.41;
            const sway = Math.sin(k * Math.PI * 4) * 0.16;
            lZ = 0.36;
            rZ = -0.36;
            lX = -0.96;
            rX = -0.96;
            bodyZ = sway;
            bodyY += Math.abs(Math.sin(k * Math.PI * 4)) * 0.06;
            headZ = -sway * 0.55;
            heartZ = 0.63;
            heartScale = heartPulse * 1.18;
            blushOp = 0.68;
            openEyesGroup.visible = false;
            happyEyesGroup.visible = true;
          } else {
            // Fase 4: retorno suave a reposo
            const k = easeInOut((p - 0.80) / 0.20);
            lZ = 0.36 - k * 0.70;
            rZ = -0.36 + k * 0.70;
            lX = -0.96 + k * 0.61;
            rX = -0.96 + k * 0.61;
            heartZ = 0.63 + k * 0.09;
            heartScale = heartPulse * (1.18 - k * 0.18);
            blushOp = 0.68 - k * 0.46;
            if (p >= 0.99) {
              hugging = false;
              openEyesGroup.visible = true;
              happyEyesGroup.visible = false;
              setSubtitle(window.SobreApp.CONFIG.subtituloOsoReposo);
            }
          }
        } else {
          // Parpadeo natural en reposo
          if (t > blinkTimer && t < blinkTimer + 140) {
            openEyesGroup.scale.y = 0.12;
          } else {
            openEyesGroup.scale.y = 1;
            if (t >= blinkTimer + 140) blinkTimer = t + 2600 + Math.random() * 2400;
          }
        }

        // Aplicar transformaciones
        leftArmPivot.rotation.set(lX, 0, lZ);
        rightArmPivot.rotation.set(rX, 0, rZ);
        bodyPivot.rotation.z = bodyZ;
        bodyPivot.position.y = bodyY;
        headPivot.rotation.x = headX;
        headPivot.rotation.z = headZ;
        heartGroup.position.z = heartZ;
        heartGroup.scale.setScalar(heartScale);
        blushMats.forEach(function (m) { m.opacity = blushOp; });

        // Rotación suave interactiva
        bearRoot.rotation.y += (pointerState.rotY - bearRoot.rotation.y) * 0.12;

        // Órbita de corazoncitos
        orbitHearts.forEach(function (h) {
          const a = h.ang + t * 0.00045 * h.speed;
          h.mesh.position.set(Math.cos(a) * h.rad, h.yOff + Math.sin(t * 0.002 + h.ang) * 0.25, Math.sin(a) * 0.95);
          h.mesh.rotation.y = Math.sin(t * 0.0018 + h.ang) * 0.36;
        });

        // Actualizar corazones de ráfaga del abrazo
        for (let i = burstHearts.length - 1; i >= 0; i -= 1) {
          const b = burstHearts[i];
          b.mesh.position.x += b.vx;
          b.mesh.position.y += b.vy;
          b.mesh.position.z += b.vz;
          b.mesh.rotation.y += 0.05;
          b.life -= 0.015;
          b.mesh.material.opacity = Math.max(0, b.life);
          if (b.life <= 0) {
            scene.remove(b.mesh);
            b.mesh.material.dispose();
            burstHearts.splice(i, 1);
          }
        }

        renderer.render(scene, camera);
        rafId = window.requestAnimationFrame(animate);
      }

      rafId = window.requestAnimationFrame(animate);
    } catch (e) {
      stop();
      mountFallbackSVG(container);
    }
  }

  function stop() {
    active = false;
    hugging = false;
    if (cleanupPointers) {
      cleanupPointers();
      cleanupPointers = null;
    }
    if (rafId !== null) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (scene) {
      scene.traverse(function (obj) {
        if (obj.geometry && typeof obj.geometry.dispose === "function") obj.geometry.dispose();
        if (obj.material) {
          if (Array.isArray(obj.material)) {
            obj.material.forEach(function (m) { if (m && m.dispose) m.dispose(); });
          } else if (obj.material.dispose) {
            obj.material.dispose();
          }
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
    if (svgWrap && svgWrap.parentNode) {
      svgWrap.parentNode.removeChild(svgWrap);
      svgWrap = null;
    }
    burstHearts = [];
    heartGeoShared = null;
    blushMats = [];
  }

  return {
    start: start,
    stop: stop,
    triggerHug: triggerHug
  };
})();
