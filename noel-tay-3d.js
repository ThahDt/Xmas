(() => {
    'use strict';
    const visionUrl = new URL('./vision_bundle.js', document.baseURI).href;
    const wasmUrl = new URL('.', document.baseURI).href;
    const modelUrl = new URL('./hand_landmarker.task', document.baseURI).href;

    function distance(a, b, aspect) {
        return Math.hypot((a.x - b.x) * aspect, a.y - b.y);
    }

    function classify(hand, held, aspect, palm) {
        const wrist = hand[0];
        const reach = tip => (distance(hand[tip], wrist, aspect) - distance(hand[tip - 2], wrist, aspect)) / palm;
        // In a fist the thumb and index may touch. Check the curled fingers before the pinch distance.
        const curled = [8, 12, 16, 20].filter(tip => reach(tip) < 0.08).length;
        if (curled >= 3 && reach(8) < 0.08 && distance(hand[8], wrist, aspect) < palm * 1.22) return 'fist';
        const pinch = distance(hand[4], hand[8], aspect) / palm;
        if (pinch < (held === 'pinch' ? 0.48 : 0.30)) return 'pinch';
        return 'open';
    }

    window.createSpatialHands = function ({ onFrame, onRelease, onState }) {
        let current = null;

        function stop(message = '') {
            const session = current;
            if (!session) return;
            current = null;
            cancelAnimationFrame(session.frame);
            session.stream?.getTracks().forEach(track => track.stop());
            session.video.pause();
            session.video.srcObject = null;
            session.video.remove();
            session.model?.close();
            onRelease?.();
            onState?.('off', message);
        }

        function sample(session, hand, now) {
            if (!hand) {
                if (session.tracking) onRelease?.();
                session.tracking = false;
                return;
            }
            const palm = hand[9];
            // Keep the fingertips inside the video when the cursor reaches the scene edges.
            const x = Math.min(1, Math.max(-1, (1 - 2 * palm.x) * 1.3));
            const y = Math.min(1, Math.max(-1, (1 - 2 * palm.y) * 1.3));
            const video = session.video;
            const aspect = video.videoWidth / video.videoHeight || 1;
            const span = Math.max(distance(hand[0], palm, aspect), distance(hand[5], hand[17], aspect), 0.001);
            const gesture = classify(hand, session.tracking ? session.gesture : null, aspect, span);
            if (!session.tracking) {
                session.x = x;
                session.y = y;
                session.palmSpan = span;
                session.candidate = session.gesture = gesture;
                session.candidateSince = now;
                session.tracking = true;
            } else {
                const blend = 1 - Math.exp(-(now - session.lastHandTime) / 64);
                session.x += blend * (x - session.x);
                session.y += blend * (y - session.y);
                session.palmSpan += blend * (span - session.palmSpan);
                if (gesture !== session.candidate) {
                    session.candidate = gesture;
                    session.candidateSince = now;
                }
                if (now - session.candidateSince >= 45) session.gesture = gesture;
            }
            session.lastHandTime = now;
            onFrame?.({x: session.x, y: session.y, palmSpan: session.palmSpan, gesture: session.gesture});
        }

        function tick(session, now) {
            if (current !== session) return;
            const video = session.video;
            if (video.readyState >= 2 && video.currentTime !== session.lastVideoTime && now - session.lastSample >= 32) {
                session.lastSample = now;
                session.lastVideoTime = video.currentTime;
                let hand;
                try {
                    hand = session.model.detectForVideo(video, now).landmarks[0];
                } catch {
                    stop('Nhận diện đã dừng. Bạn có thể thử lại hoặc chọn dùng chuột và cảm ứng.');
                    return;
                }
                sample(session, hand, now);
            }
            if (current === session) session.frame = requestAnimationFrame(time => tick(session, time));
        }

        async function start() {
            if (current) return;
            if (!navigator.mediaDevices?.getUserMedia) {
                const message = 'Camera chưa khả dụng. Bạn có thể chọn dùng chuột và cảm ứng.';
                onState?.('off', message);
                return;
            }
            const video = document.createElement('video');
            video.playsInline = true;
            video.muted = true;
            video.setAttribute('aria-hidden', 'true');
            video.style.cssText = 'position:fixed;left:-10px;top:0;width:1px;height:1px;opacity:0;pointer-events:none';
            const session = {video, frame: 0, lastSample: -Infinity, lastVideoTime: -1, tracking: false};
            current = session;
            document.body.append(video);
            onState?.('starting', 'Cho phép dùng camera để mở quà và xem ảnh bằng tay.');
            try {
                const stream = await navigator.mediaDevices.getUserMedia({
                    audio: false,
                    video: {facingMode: 'user', width: {ideal: 640}, height: {ideal: 480}}
                });
                if (current !== session) {
                    stream.getTracks().forEach(track => track.stop());
                    return;
                }
                session.stream = stream;
                for (const track of stream.getVideoTracks()) {
                    track.addEventListener('ended', () => {
                        if (current === session) stop('Camera đã tắt.');
                    }, {once: true});
                }
                video.srcObject = stream;
                await video.play();
                if (current !== session) return;
                onState?.('starting', 'Đang chuẩn bị nhận diện bàn tay…');
                const {FilesetResolver, HandLandmarker} = await import(visionUrl);
                if (current !== session) return;
                const files = await FilesetResolver.forVisionTasks(wasmUrl);
                if (current !== session) return;
                const createModel = delegate => HandLandmarker.createFromOptions(files, {
                    baseOptions: {modelAssetPath: modelUrl, delegate}, runningMode: 'VIDEO', numHands: 1
                });
                let model;
                try {
                    model = await createModel('GPU');
                } catch (error) {
                    if (current !== session) return;
                    model = await createModel('CPU');
                }
                if (current !== session) {
                    model.close();
                    return;
                }
                session.model = model;
                onState?.('ready');
                session.frame = requestAnimationFrame(time => tick(session, time));
            } catch (error) {
                if (current !== session) return;
                const messages = {
                    NotAllowedError: 'Camera chưa được cấp quyền.',
                    NotFoundError: 'Chưa tìm thấy camera.',
                    NotReadableError: 'Camera đang bận.'
                };
                stop((messages[error?.name] || 'Chưa bật được nhận diện.') + ' Bạn có thể thử lại hoặc chọn dùng chuột và cảm ứng.');
            }
        }

        window.addEventListener('pagehide', () => stop());
        return {start, stop};
    };
})();
