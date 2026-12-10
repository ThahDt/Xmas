(() => {
  'use strict';
  const el = id => document.getElementById(id);
  const canvas = el('tree-canvas');
  const page = el('christmas-scene');
  const hint = el('space-hint');
  const gesture = el('gesture-control');
  const handCursor = el('hand-cursor');
  const help = el('help');
  const audio = el('carol');
  const music = el('music-control');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const intro = el('winter-intro');
  const introStart = performance.now();
  let startCameraOnReveal;
  let ready = false, skipped = false;
  function reveal(instant = false) {
    if (!intro.isConnected) return;
    page.inert = false;
    if (startCameraOnReveal) {
      const activate = startCameraOnReveal;
      startCameraOnReveal = null;
      activate();
    }
    if (instant || reduce.matches) intro.remove();
    else {
      intro.classList.add('leaving');
      setTimeout(() => intro.remove(), 2000);
    }
  }
  function skipIntro() {
    skipped = true;
    if (ready) reveal(true);
  }
  intro.addEventListener('click', skipIntro);
  document.addEventListener('keydown', e => {
    if (!page.inert || !['Enter',' ','Escape'].includes(e.key)) return;
    e.preventDefault(); e.stopImmediatePropagation(); skipIntro();
  }, true);
  function firstFrameReady() {
    ready = true;
    if (skipped) reveal(true);
    else setTimeout(() => reveal(), Math.max(0, (reduce.matches ? 500 : 1500) - (performance.now()-introStart)));
  }
  let statusTimer;
  function status(message) {
    clearTimeout(statusTimer);
    el('scene-status').textContent = message;
    if (message) statusTimer = setTimeout(() => { el('scene-status').textContent = ''; }, 6400);
  }
  audio.volume = .55;
  function play() { audio.play().catch(() => { if (audio.paused) status('Chưa phát được nhạc. Bạn thử bấm Play Music lần nữa nhé.'); }); }
  function syncMusic() {
    const active = !audio.paused && !audio.ended;
    const label = active ? 'Tắt nhạc' : 'Bật nhạc';
    music.setAttribute('aria-pressed', String(active));
    music.setAttribute('aria-label', label);
    music.title = label;
    music.querySelector('use').setAttribute('href', active ? '#pause' : '#note');
    music.querySelector('span').textContent = active ? 'Pause Music' : 'Play Music';
  }
  music.addEventListener('click', () => {
    if (audio.paused) play(); else audio.pause();
  });
  for (const name of ['play','pause','ended','error']) audio.addEventListener(name,syncMusic);

  async function start() {
    const T = window.THREE;
    const renderer = new T.WebGLRenderer({canvas, alpha:true, antialias:true, powerPreference:'high-performance'});
    renderer.setClearColor(0x081222, 0);
    renderer.outputColorSpace = T.SRGBColorSpace;
    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(48, 1, .15, 1200);
    const world = new T.Group();
    scene.add(world);
    const art = window.createChristmasWorld({THREE:T, world, scene});
    const photos = [];
    const album = window.createSpatialAlbum({
      THREE:T, scene, group:world, camera, photos,
      onFocus: updateUI,
      onLoadError: index => status('Chưa đọc được ảnh ' + (index + 1) + '. Bạn có thể xem ảnh kế tiếp.')
    });
    const clamp = T.MathUtils.clamp;
    const starPosition = new T.Vector3();
    const star = el('star-trigger');
    const touches = new Map();
    const wishes = window.NoelWishes;
    const manualButton = el('manual-control'), manualShortcut = el('manual-shortcut');
    const cameraButton = el('open-gift'), treeHint = el('invite-hint');
    treeHint.setAttribute('aria-live', 'polite');
    let controls = 'hand', cameraState = 'off', cameraMessage = '';
    let openPalmSince = null, fistSince = null;
    let expanded = false, progress = 0, azimuth = 0, pitch = 0, wantedPitch = 0;
    let turnRate = 0, zoom = 1, distance = 93, homeDistance = 93;
    let importAngle = null;
    let width = 1, height = 1, hand = null, heldByHand = false, palmBase = null, baseZoom = 1;
    let requestId = 0, lastTime = 0, time = 0, pointer = null, pinchDistance = 0;

    function updateUI() {
      const index = album.focusedIndex;
      const view = index !== null ? 'photo' : expanded ? 'space' : 'tree';
      const handMode = controls === 'hand';
      const cameraActive = cameraState !== 'off';
      const needsCamera = handMode && cameraState !== 'ready';
      if (page.dataset.view !== view || page.dataset.controls !== controls) {
        canvas.classList.remove('over-photo', 'over-gift');
      }
      page.dataset.controls = controls;
      page.dataset.camera = cameraState;
      page.dataset.view = view;
      star.hidden = handMode || view !== 'tree';
      canvas.tabIndex = handMode ? -1 : 0;
      cameraButton.hidden = !handMode || cameraActive;
      manualButton.hidden = !handMode;
      manualShortcut.hidden = !handMode || cameraState === 'ready';
      treeHint.hidden = false;
      const cameraLabel = cameraActive ? 'Tắt camera' : 'Bật điều khiển bằng tay';
      gesture.title = cameraLabel;
      gesture.setAttribute('aria-label', cameraLabel);
      gesture.setAttribute('aria-pressed', String(cameraActive));
      gesture.setAttribute('aria-busy', String(cameraState === 'starting'));
      el('tree-actions').hidden = view !== 'tree' && !needsCamera;
      el('space-actions').hidden = view !== 'space' || needsCamera;
      el('photo-actions').hidden = view !== 'photo' || needsCamera;
      el('gather').hidden = handMode;
      for (const id of ['previous-photo', 'next-photo', 'release-photo']) el(id).hidden = handMode;
      if (view === 'photo') {
        el('photo-count').textContent = (index + 1) + ' / ' + album.count;
      }
      if (!handMode) treeHint.textContent = 'Chạm vào hộp quà để đọc thiệp, hoặc ngôi sao để xem ảnh.';
      else if (cameraState === 'off') treeHint.textContent = cameraMessage || 'Bật camera để mở quà và xem ảnh bằng cử chỉ.';
      else if (cameraState === 'starting') treeHint.textContent = cameraMessage;
      else treeHint.textContent = 'Chụm ngón vào hộp quà để đọc thiệp. Xòe tay ở nửa trên cây để xem ảnh.';
      hint.textContent = handMode ? 'Đưa tay sang hai bên để xoay · Chụm ngón giữ ảnh · Nắm tay để về cây' :
        matchMedia('(pointer: coarse)').matches ? 'Vuốt để xoay · Dùng hai ngón để thu phóng · Chạm ảnh để xem' :
        'Kéo để xoay · Cuộn để thu phóng · Bấm vào ảnh để xem';
    }
    function space(value) {
      if (value && album.count === 0) {
        el("import-photos").hidden = false;
        return;
      }
      if (!value && album.focusedIndex !== null) album.release();
      if (expanded === value) return;
      expanded = value;
      if (!value) {
        heldByHand = false; wantedPitch = 0; zoom = 1; palmBase = null;
        importAngle = 0; turnRate = 0;
      }
      help.open = false;
      updateUI();
    }
    function zoomBy(factor) {
      if (album.focusedIndex !== null) album.setZoom(album.zoom * factor);
      else zoom = clamp(zoom * factor, .58, 2.55);
      palmBase = null;
    }
    function ndc(clientX,clientY) {
      const bounds = canvas.getBoundingClientRect();
      return {x:2*(clientX-bounds.left)/bounds.width-1, y:1-2*(clientY-bounds.top)/bounds.height};
    }
    function rotate(dx,dy) {
      azimuth += dx / width * Math.PI * 2;
      wantedPitch = clamp(wantedPitch + dy / height * 1.72, -.48, .55);
      turnRate = 0; importAngle = null;
    }
    function resize() {
      width = page.clientWidth; height = page.clientHeight;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      homeDistance = Math.max(93, 35 / (2*Math.tan(T.MathUtils.degToRad(24))*camera.aspect));
      if (!lastTime) distance = homeDistance;
      renderer.setPixelRatio(Math.min(devicePixelRatio || 1, width < 720 ? 1.5 : 1.65));
      renderer.setSize(width, height, false);
    }
    function frame(now) {
      requestId = 0;
      if (document.hidden) return;
      const dt = Math.min(.08, (now-lastTime)/1000 || 1/60);
      lastTime = now;
      const ease = rate => reduce.matches ? 1 : 1 - Math.exp(-rate*dt);
      if (!reduce.matches) time += dt;
      progress += ((expanded ? 1 : 0) - progress) * ease(3.1);
      if (Math.abs(progress-(expanded ? 1 : 0)) < .0005) progress = expanded ? 1 : 0;
      const zoomDistance = T.MathUtils.lerp(homeDistance, 69, progress) / zoom;
      distance += (zoomDistance-distance) * ease(5.8);
      pitch += (wantedPitch-pitch) * ease(6);
      const free = expanded && album.focusedIndex === null && !touches.size && !wishes.isOpen;
      const steering = hand && hand.gesture === 'open' && Math.abs(hand.x) > .18 ?
        Math.sign(hand.x) * (Math.abs(hand.x)-.18) * 2.9 : 0;
      turnRate += ((free ? steering : 0)-turnRate) * ease(7);
      azimuth += turnRate * dt;
      if (importAngle !== null) {
        const delta = Math.atan2(Math.sin(importAngle-azimuth),Math.cos(importAngle-azimuth));
        azimuth += delta * ease(5);
        if (Math.abs(delta) < .005) importAngle = null;
      }
      world.rotation.y = azimuth;
      const centerY = T.MathUtils.lerp(14.3, 18.4, progress);
      camera.position.set(0, centerY + Math.sin(pitch)*distance, Math.cos(pitch)*distance);
      camera.lookAt(0, centerY + Math.sin(pitch)*12, 0);
      camera.updateMatrixWorld();
      world.updateWorldMatrix(true, false);
      art.update(time,dt,progress);
      album.update(dt,progress);
      if (!expanded) {
        art.star.getWorldPosition(starPosition).project(camera);
        star.style.left = ((starPosition.x+1)*50) + '%';
        star.style.top = ((1-starPosition.y)*50) + '%';
      }
      renderer.render(scene,camera);
      if (!ready) firstFrameReady();
      requestId = requestAnimationFrame(frame);
    }
    function resume() {
      if (!document.hidden && !requestId) { lastTime = performance.now(); requestId = requestAnimationFrame(frame); }
    }
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { cancelAnimationFrame(requestId); requestId = 0; }
      else resume();
    });
    resize(); updateUI(); resume();
    new ResizeObserver(resize).observe(page);

    star.addEventListener('click', () => { if (controls === 'pointer') { space(true); canvas.focus({preventScroll:true}); } });
    el('gather').addEventListener('click', () => { space(false); star.focus({preventScroll:true}); });
    el('previous-photo').addEventListener('click', () => { heldByHand = false; album.next(-1); });
    el('next-photo').addEventListener('click', () => { heldByHand = false; album.next(1); });
    el('release-photo').addEventListener('click', () => { heldByHand = false; album.release(); canvas.focus({preventScroll:true}); });
    el("import-photos").addEventListener("click", () => el("photo-input").click());
    el('import-button').addEventListener('click', () => el('photo-input').click());
    function addFiles(files) {
      if (wishes.isOpen) return;
      const first = album.add(files);
      if (first === null) return;
      el("import-photos").hidden = true;
      heldByHand = false; album.release(); space(true); help.open = false;
      importAngle = -album.getOrbitAngle(first);
      turnRate = 0; wantedPitch = 0; zoom = 1;
    }
    el('photo-input').addEventListener('change', e => { addFiles(e.target.files); e.target.value = ''; });
    window.addEventListener('dragover', e => { if (e.dataTransfer.types.includes('Files')) e.preventDefault(); });
    window.addEventListener('drop', e => { if (e.dataTransfer.files.length) { e.preventDefault(); addFiles(e.dataTransfer.files); } });
    document.addEventListener('pointerdown', e => { if (help.open && !help.contains(e.target)) help.open = false; });

    function separation() {
      const [a,b] = touches.values();
      return a && b ? Math.hypot(a.x-b.x, a.y-b.y) : 0;
    }
    canvas.addEventListener('pointerdown', e => {
      if (controls !== 'pointer' || wishes.isOpen || e.button !== 0) return;
      canvas.setPointerCapture(e.pointerId);
      canvas.focus({preventScroll:true});
      touches.set(e.pointerId,{x:e.clientX,y:e.clientY});
      pointer = touches.size === 1 ? {id:e.pointerId,x:e.clientX,y:e.clientY,moved:false} : null;
      pinchDistance = separation();
    });
    canvas.addEventListener('pointermove', e => {
      if (controls !== 'pointer' || wishes.isOpen) return;
      const prev = touches.get(e.pointerId);
      if (!prev) {
        if (e.pointerType === 'mouse') {
          const at = ndc(e.clientX,e.clientY);
          const hit = expanded ? album.pick(at.x,at.y) : art.pickGift(at.x,at.y,camera);
          canvas.classList.toggle('over-photo', expanded && hit !== null);
          canvas.classList.toggle('over-gift', !expanded && hit !== null);
        }
        return;
      }
      touches.set(e.pointerId,{x:e.clientX,y:e.clientY});
      if (touches.size > 1) {
        const span = separation();
        if (pinchDistance > 4 && span > 4) zoomBy(span/pinchDistance);
        pinchDistance = span;
      } else if (pointer) {
        if (Math.hypot(e.clientX-pointer.x,e.clientY-pointer.y)>5) pointer.moved = true;
        if (pointer.moved && album.focusedIndex === null) rotate(e.clientX-prev.x,e.clientY-prev.y);
      }
    });
    function finishPointer(e) {
      if (!touches.delete(e.pointerId)) return;
      if (e.type === 'pointerup' && pointer?.id === e.pointerId && !pointer.moved) {
        if (!expanded) {
          const at = ndc(e.clientX,e.clientY), gift = art.pickGift(at.x,at.y,camera);
          if (gift !== null) wishes.open(gift,canvas);
        }
        else if (album.focusedIndex !== null) { heldByHand = false; album.release(); }
        else {
          const at = ndc(e.clientX,e.clientY), index = album.pick(at.x,at.y);
          if (index !== null) album.focus(index);
        }
      }
      pointer = null; pinchDistance = 0;
    }
    for (const name of ['pointerup','pointercancel','lostpointercapture']) canvas.addEventListener(name,finishPointer);
    canvas.addEventListener('wheel', e => {
      if (controls !== 'pointer' || wishes.isOpen) return;
      e.preventDefault();
      const delta = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? height : 1);
      zoomBy(Math.exp(clamp(-delta*.0013,-.5,.5)));
    }, {passive:false});
    document.addEventListener('keydown', e => {
      if (wishes.isOpen) return;
      if (e.key === 'Escape') {
        if (help.open) help.open=false;
        else if (controls !== 'pointer') return;
        else if (album.focusedIndex !== null) { heldByHand=false; album.release(); canvas.focus(); }
        else if (expanded) { space(false); star.focus(); }
        return;
      }
      if (controls !== 'pointer' || help.open || e.altKey || e.ctrlKey || e.metaKey || (e.target !== canvas && e.target !== document.body)) return;
      switch (e.key) {
        case 'ArrowLeft': case 'ArrowRight': {
          const sign = e.key === 'ArrowLeft' ? -1 : 1;
          if (album.focusedIndex !== null) album.next(sign); else rotate(sign*width*.045,0);
          break;
        }
        case 'ArrowUp': case 'ArrowDown': rotate(0,(e.key==='ArrowUp' ? 1 : -1)*height*.04); break;
        case '+': case '=': zoomBy(1.15); break;
        case '-': zoomBy(1/1.15); break;
        case 'Enter':
          if (!expanded) space(true);
          else if (album.focusedIndex !== null) album.release();
          else album.focus(album.pick(0,0) ?? 0);
          break;
        default: return;
      }
      e.preventDefault();
    });

    function releaseGrip() {
      if (heldByHand) { heldByHand = false; album.release(); }
    }
    const hands = window.createSpatialHands({
      onState(state, message = '') {
        cameraState = state;
        cameraMessage = message;
        updateUI();
      },
      onFrame(sample) {
        if (controls !== 'hand') return;
        const newPinch = sample.gesture === 'pinch' && hand?.gesture !== 'pinch';
        hand = sample;
        const now = performance.now();
        if (wishes.isOpen) {
          handCursor.hidden = true;
          if (sample.gesture !== 'fist') fistSince = null;
          else if (fistSince === null) fistSince = now;
          else if (now - fistSince >= 350) wishes.close();
          return;
        }
        handCursor.hidden = false;
        handCursor.style.left = ((sample.x+1)*50) + '%';
        handCursor.style.top = ((1-sample.y)*50) + '%';
        handCursor.dataset.shape = sample.gesture;
        if (!expanded) {
          const gift = art.pickGift(sample.x,sample.y,camera);
          handCursor.dataset.hit = String(gift !== null);
          if (gift !== null && newPinch) {
            wishes.open(gift,gesture);
            handCursor.hidden = true;
          }
          // Opening the album is deliberate so the user can aim at the presents below.
          if (sample.gesture !== 'open' || sample.y < .04 || gift !== null) openPalmSince = null;
          else if (openPalmSince === null) openPalmSince = now;
          else if (now - openPalmSince >= 450) {
            openPalmSince = null;
            space(true);
          }
          return;
        }
        if (sample.gesture !== 'pinch') releaseGrip();
        if (sample.gesture === 'open') {
          if (album.focusedIndex === null && sample.palmSpan > 0) {
            if (!palmBase) { palmBase=sample.palmSpan; baseZoom=zoom; }
            zoom = clamp(baseZoom*Math.pow(sample.palmSpan/palmBase,.95),.58,2.55);
          }
        } else {
          palmBase = null;
          if (sample.gesture === 'fist') {
            space(false);
            return;
          }
        }
        if (sample.gesture !== 'pinch' && album.focusedIndex === null) wantedPitch = sample.y*.46;
        const index = album.pick(sample.x,sample.y);
        handCursor.dataset.hit = String(index !== null || heldByHand);
        if (sample.gesture === 'pinch' && index !== null && !heldByHand) {
          heldByHand = true; album.focus(index);
        }
      },
      onRelease() {
        releaseGrip(); hand = palmBase = openPalmSince = fistSince = null; handCursor.hidden = true;
      }
    });
    window.addEventListener('noel:wish-close', () => {
      openPalmSince = fistSince = null;
      handCursor.hidden = true;
    });
    function enableHands() {
      controls = 'hand';
      touches.clear(); pointer = null; pinchDistance = 0;
      heldByHand = false;
      album.release();
      if (!expanded) { zoom = 1; wantedPitch = 0; importAngle = 0; }
      updateUI();
      hands.start();
    }
    function usePointer() {
      controls = 'pointer';
      hands.stop();
      help.open = false;
      updateUI();
      canvas.focus({preventScroll:true});
    }
    manualButton.addEventListener('click', usePointer);
    manualShortcut.addEventListener('click', usePointer);
    cameraButton.addEventListener('click', enableHands);
    gesture.addEventListener('click', () => {
      if (cameraState === 'off') enableHands();
      else hands.stop();
    });
    startCameraOnReveal = enableHands;
  }
  start().catch(error => {
    reveal(true);
    page.dataset.view = 'error';
    for (const id of ['open-gift', 'manual-control', 'manual-shortcut', 'import-button', 'star-trigger']) el(id).hidden = true;
    gesture.disabled = true;
    el('invite-hint').hidden = false;
    el('invite-hint').textContent = error?.message?.includes('WebGL') ?
      'Trình duyệt chưa mở được WebGL. Hãy bật tăng tốc đồ họa rồi tải lại trang.' :
      'Chưa mở được không gian 3D. Hãy thử tải lại trang.';
    console.error(error);
  });
})();
