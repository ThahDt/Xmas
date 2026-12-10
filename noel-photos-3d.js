(() => {
  'use strict';

  window.createSpatialAlbum = function createSpatialAlbum({
    THREE, group, scene, camera, photos, onFocus, onLoadError
  }) {
    const album = [];
    const faces = [];
    const rays = new THREE.Raycaster();
    const hits = [];
    const cursor = new THREE.Vector2();
    const position = new THREE.Vector3();
    const targetPosition = new THREE.Vector3();
    const cameraRotation = new THREE.Quaternion();
    const groupInverse = new THREE.Quaternion();
    const sceneInverse = new THREE.Quaternion();
    const targetRotation = new THREE.Quaternion();
    const axis = new THREE.Vector3(0, 0, 1);
    const geometry = new THREE.PlaneGeometry(1, 1);
    const gold = new THREE.MeshBasicMaterial({color: 0xb39760, side: THREE.DoubleSide, toneMapped: false});
    const paper = new THREE.MeshBasicMaterial({color: 0xf1e7cd, toneMapped: false});
    const backing = new THREE.MeshBasicMaterial({color: 0x233a34, side: THREE.BackSide, toneMapped: false});
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const levels = [16, 26, 11, 32, 7, 20, 29, 13, 23, 7, 34, 17, 25, 10, 20];
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    let focused = null;
    let zoom = 1;
    let progress = 0;
    let activeLoads = 0;
    let loadCursor = 0;
    let disposed = false;

    function sizeFrame(card, ratio) {
      const longSide = 13.8;
      const w = longSide * Math.min(1, ratio);
      const h = longSide * Math.min(1, 1 / ratio);
      card.width = w + .66;
      card.height = h + .72;
      card.rim.scale.set(card.width, card.height, 1);
      card.mat.scale.set(w + .48, h + .54, 1);
      card.picture.scale.set(w, h, 1);
      card.back.scale.set(w + .48, h + .54, 1);
    }

    function putCard(photo) {
      const index = album.length;
      const angle = index * goldenAngle;
      const y = levels[index % levels.length];
      const radius = 27 + ((index * 11) % 17);
      const homeRadius = 2 + 14 * (1 - (y + 5) / 45);
      const root = new THREE.Group();
      const faceMaterial = new THREE.MeshBasicMaterial({color: 0x29483d, toneMapped: false});
      const rim = new THREE.Mesh(geometry, gold);
      const mat = new THREE.Mesh(geometry, paper);
      const back = new THREE.Mesh(geometry, backing);
      const picture = new THREE.Mesh(geometry, faceMaterial);
      rim.userData.albumIndex = index;
      mat.position.z = .025;
      picture.position.set(0, .025, .05);
      back.position.z = -.025;
      root.add(rim, mat, picture, back);
      const card = {
        index, root, rim, mat, back, picture, faceMaterial, photo,
        home: new THREE.Vector3(Math.sin(angle) * homeRadius, y, Math.cos(angle) * homeRadius),
        orbit: new THREE.Vector3(Math.sin(angle) * radius, y, Math.cos(angle) * radius),
        slant: new THREE.Quaternion().setFromAxisAngle(axis, Math.sin(angle) * .08),
        thumbnail: null, detail: null, loading: false, failed: false, returning: false
      };
      sizeFrame(card, .82);
      root.position.copy(card.home);
      root.scale.setScalar(.001);
      root.visible = false;
      group.add(root);
      album.push(card);
      faces.push(rim);
      return index;
    }
    photos.forEach(putCard);

    function makeTexture(image, limit) {
      const ratio = Math.min(1, limit / Math.max(image.naturalWidth, image.naturalHeight));
      let source = image;
      if (ratio < 1) {
        source = document.createElement('canvas');
        source.width = Math.max(1, Math.round(image.naturalWidth * ratio));
        source.height = Math.max(1, Math.round(image.naturalHeight * ratio));
        const brush = source.getContext('2d');
        brush.imageSmoothingQuality = 'high';
        brush.drawImage(image, 0, 0, source.width, source.height);
      }
      const texture = new THREE.Texture(source);
      if (THREE.SRGBColorSpace) texture.colorSpace = THREE.SRGBColorSpace;
      else texture.encoding = THREE.sRGBEncoding;
      texture.generateMipmaps = false;
      texture.minFilter = THREE.LinearFilter;
      texture.needsUpdate = true;
      return texture;
    }

    function displayTexture(card, texture) {
      const material = card.faceMaterial;
      if (!material.map) material.needsUpdate = true;
      material.color.setHex(0xffffff);
      material.map = texture;
    }

    function pumpLoads() {
      if (disposed || progress <= .01) return;
      while (activeLoads < 2 && loadCursor < album.length) {
        const card = album[loadCursor++];
        if (!card.thumbnail && !card.loading && !card.failed) load(card);
      }
    }

    function load(card) {
      if (disposed || card.loading || card.failed || (card.thumbnail && (focused !== card || card.detail))) return;
      card.loading = true;
      activeLoads++;
      const img = new Image();
      img.decoding = 'async';
      function finish() {
        card.loading = false;
        activeLoads--;
        img.onload = img.onerror = null;
        pumpLoads();
      }
      img.onload = () => {
        try {
          if (disposed) return;
          sizeFrame(card, img.naturalWidth / img.naturalHeight);
          if (!card.thumbnail) card.thumbnail = makeTexture(img, 448);
          if (focused === card) card.detail = makeTexture(img, 1600);
          displayTexture(card, card.detail || card.thumbnail);
        } catch {
          card.failed = true;
          onLoadError?.(card.index);
        } finally { finish(); }
      };
      img.onerror = () => {
        card.failed = true;
        if (!disposed) onLoadError?.(card.index);
        finish();
      };
      img.src = card.photo.src;
    }

    function returnToGroup(card) {
      group.attach(card.root);
      card.returning = true;
      if (card.detail) {
        displayTexture(card, card.thumbnail);
        card.detail.dispose();
        card.detail = null;
      }
    }

    function focus(index) {
      const card = album[index];
      if (disposed || !card) return false;
      if (card === focused) return true;
      if (focused) returnToGroup(focused);
      // attach preserves the world transform even while the containing scene is rotating.
      scene.attach(card.root);
      card.returning = false;
      card.root.visible = true;
      focused = card;
      zoom = 1;
      load(card);
      onFocus?.(index);
      return true;
    }

    function release() {
      if (!focused) return;
      returnToGroup(focused);
      focused = null;
      zoom = 1;
      onFocus?.(null);
    }

    function next(step = 1) {
      if (!album.length) return false;
      const n = album.length;
      const target = focused ? (focused.index + step) % n : step < 0 ? n - 1 : 0;
      return focus((target + n) % n);
    }

    function update(dt, expandedProgress) {
      if (disposed) return;
      progress = Math.max(0, Math.min(1, expandedProgress));
      if (progress > .01) pumpLoads();
      const ease = reduced.matches ? 1 : 1 - Math.exp(-8 * Math.min(Math.max(dt, 0), .12));
      camera.updateWorldMatrix(true, false);
      camera.getWorldQuaternion(cameraRotation);
      group.getWorldQuaternion(groupInverse).invert();
      for (const card of album) {
        if (card === focused) continue;
        targetPosition.lerpVectors(card.home, card.orbit, progress);
        targetRotation.copy(groupInverse).multiply(cameraRotation).multiply(card.slant);
        let scale = Math.max(.001, progress);
        if (card.returning) {
          card.root.position.lerp(targetPosition, ease);
          card.root.quaternion.slerp(targetRotation, ease);
          scale = THREE.MathUtils.lerp(card.root.scale.x, scale, ease);
          if (card.root.position.distanceToSquared(targetPosition) < .002 &&
              Math.abs(card.root.scale.x - progress) < .006) card.returning = false;
        } else {
          card.root.position.copy(targetPosition);
          card.root.quaternion.copy(targetRotation);
        }
        card.root.scale.setScalar(scale);
        card.root.visible = scale > .012;
      }
      if (!focused) return;
      const distance = Math.max(7, camera.near * 12);
      const height = 2 * distance * Math.tan(THREE.MathUtils.degToRad(camera.getEffectiveFOV() * .5));
      const width = height * camera.aspect;
      const fit = Math.min(.80 * width / focused.width, .66 * height / focused.height);
      // Keep clear space near both the postcard heading and lower interaction controls.
      position.set(0, .015 * height / zoom, -distance / zoom).applyMatrix4(camera.matrixWorld);
      scene.worldToLocal(position);
      scene.getWorldQuaternion(sceneInverse).invert();
      targetRotation.copy(sceneInverse).multiply(cameraRotation);
      focused.root.position.lerp(position, ease);
      focused.root.quaternion.slerp(targetRotation, ease);
      focused.root.scale.setScalar(THREE.MathUtils.lerp(focused.root.scale.x, fit, ease));
    }

    function pick(x, y) {
      if (focused || disposed || progress < .12 || !Number.isFinite(x) || !Number.isFinite(y)) return null;
      camera.updateWorldMatrix(true, false);
      group.updateWorldMatrix(true, true);
      rays.setFromCamera(cursor.set(x, y), camera);
      hits.length = 0;
      rays.intersectObjects(faces, false, hits);
      for (const hit of hits) {
        const index = hit.object.userData.albumIndex;
        if (album[index].root.visible) return index;
      }
      return null;
    }

    function add(files) {
      if (disposed) return null;
      let first = null;
      for (const file of files) {
        if (!file.type.startsWith('image/') && (file.type || !/\.(avif|gif|jpe?g|png|webp)$/i.test(file.name))) continue;
        const index = putCard({src: URL.createObjectURL(file), localFile: true});
        if (first === null) first = index;
      }
      pumpLoads();
      return first;
    }

    function dispose() {
      if (disposed) return;
      disposed = true;
      for (const card of album) {
        card.root.removeFromParent();
        card.thumbnail?.dispose();
        card.detail?.dispose();
        card.faceMaterial.dispose();
        if (card.photo.localFile) URL.revokeObjectURL(card.photo.src);
      }
      geometry.dispose();
      gold.dispose();
      paper.dispose();
      backing.dispose();
    }
    return {
      update, pick, focus, release, next, add, dispose,
      setZoom(value) { if (Number.isFinite(value)) zoom = THREE.MathUtils.clamp(value, .8, 2); },
      get zoom() { return zoom; },
      getPhoto(index) { return album[index]?.photo; },
      getOrbitAngle(index) {
        const position = album[index].orbit;
        return Math.atan2(position.x, position.z);
      },
      get focusedIndex() { return focused?.index ?? null; },
      get count() { return album.length; }
    };
  };
})();
