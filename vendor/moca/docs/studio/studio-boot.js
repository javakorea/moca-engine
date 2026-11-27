/* MOCA Web Studio startup: independent of Monaco and the generated bundle.
 * Loaded first so module failures and slow startup cannot strand the overlay.
 * Progress is supplied by completed startup stages, never a simulated timer.
 */
(function () {
	'use strict';
	const root = document.getElementById('boot');
	if (!root) return;
	const studio = document.getElementById('studio');
	const canvas = document.getElementById('bootCanvas');
	const message = document.getElementById('bootMsg');
	const number = document.getElementById('bootPercent');
	const track = document.getElementById('bootProgress');
	const fill = document.getElementById('bootFill');
	const phase = document.getElementById('bootPhase');
	const actions = document.getElementById('bootActions');
	const began = performance.now();
	const MIN_INTRO = 2000, EXIT_MS = 900, FADE_MS = 450;
	let ctx = null, width = 0, height = 0, cx = 0, cy = 0;
	let particles = [], stars = [], frame = 0, lastFrame = -Infinity;
	let target = 8, shown = 0, exitAt = null, stopped = false, failed = false;
	let closeTimer = 0, exitTimer = 0, observer = null;
	const events = [];
	function listen(element, name, fn, capture) {
		element.addEventListener(name, fn, capture);
		events.push(() => element.removeEventListener(name, fn, capture));
	}
	function progress(value, text) {
		if (stopped || failed || exitAt !== null) return;
		if (Number.isFinite(value)) target = Math.max(target, Math.min(96, value));
		if (text) message.textContent = text;
		phase.textContent = target < 34 ? '01 / IGNITION' : target < 68 ? '02 / CONNECTION' : '03 / WORKSPACE';
	}
	function close() {
		if (stopped) return;
		stopped = true;
		cancelAnimationFrame(frame);
		clearTimeout(watchdog); clearTimeout(exitTimer); clearTimeout(closeTimer);
		if (observer) observer.disconnect();
		events.splice(0).forEach(fn => fn());
		studio.inert = false;
		studio.removeAttribute('aria-busy');
		if (root.contains(document.activeElement)) {
			const focusTarget = studio.querySelector('button:not([hidden]):not([disabled])');
			if (focusTarget) focusTarget.focus();
		}
		root.remove();
		particles = []; stars = [];
	}
	function dismiss() {
		if (stopped) return;
		root.classList.add('done');
		closeTimer = setTimeout(close, FADE_MS);
	}
	function finish() {
		if (stopped || exitAt !== null) return;
		failed = false;
		root.classList.remove('boot-error');
		actions.hidden = true;
		clearTimeout(watchdog);
		target = 100;
		message.textContent = '준비 완료 — 아이디어를 펼쳐보세요';
		phase.textContent = '04 / READY TO CREATE';
		exitAt = Math.max(performance.now(), began + MIN_INTRO);
		// Independent timers release the overlay even in a background tab (rAF is suspended there).
		exitTimer = setTimeout(dismiss, Math.max(0, exitAt - performance.now()) + EXIT_MS);
	}
	function fail(text) {
		if (stopped || exitAt !== null) return;
		failed = true;
		clearTimeout(watchdog);
		root.classList.add('boot-error');
		message.textContent = text || '스튜디오를 시작하지 못했습니다. 다시 시도해 주세요.';
		phase.textContent = 'STARTUP / CHECK';
		actions.hidden = false;
		track.removeAttribute('aria-valuenow');
		track.setAttribute('aria-valuetext', '시작 확인 필요');
	}
	function reportCanvasFailure() {
		ctx = null;
		root.classList.remove('has-canvas');
	}
	function resize() {
		if (stopped || !ctx) return;
		width = root.clientWidth; height = root.clientHeight;
		if (!width || !height) return;
		cx = width / 2; cy = height * .43;
		const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
		canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr);
		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		const mask = document.createElement('canvas');
		mask.width = width; mask.height = height;
		const mc = mask.getContext('2d');
		if (!mc) { reportCanvasFailure(); return; }
		const wordSize = Math.min(width * .225, 210, height * .27);
		root.style.setProperty('--boot-word-size', wordSize + 'px');
		mc.font = '800 ' + wordSize + 'px "Segoe UI", sans-serif';
		mc.textAlign = 'center'; mc.textBaseline = 'middle'; mc.fillStyle = '#fff';
		mc.fillText('MOCA', cx, cy);
		const pixels = mc.getImageData(0, 0, width, height).data;
		const gap = width < 500 ? 4 : 6;
		particles = [];
		for (let y = Math.max(0, Math.floor(cy - wordSize)); y < Math.min(height, cy + wordSize); y += gap) {
			for (let x = 0; x < width; x += gap) {
				if (pixels[(y * width + x) * 4 + 3] > 110) particles.push({ x, y, a: Math.random() * Math.PI * 2, r: Math.max(width, height) * (.45 + Math.random() * .6), z: Math.random(), size: .8 + Math.random() * 1.2, delay: Math.random() * .22 });
			}
		}
		stars = Array.from({ length: width < 500 ? 80 : 150 }, () => ({ a: Math.random() * Math.PI * 2, r: Math.random(), speed: .5 + Math.random(), size: .3 + Math.random() * 1.3 }));
		root.classList.toggle('has-canvas', particles.length > 0);
	}
	const ease = n => n * n * (3 - 2 * n);
	function draw(now) {
		if (!ctx || !width || !height) return;
		const age = (now - began) / 3000;
		const t = !failed ? age : .75;
		const assembled = ease(Math.max(0, Math.min(1, (t - .16) / .36)));
		const burst = exitAt !== null ? Math.max(0, (now - exitAt) / EXIT_MS) : 0;
		const rgb = '125,245,226', secondary = '110,144,255';
		ctx.clearRect(0, 0, width, height);
		ctx.globalCompositeOperation = 'lighter';
		for (const s of stars) {
			const travel = (s.r + t * s.speed * (1 + burst * 3)) % 1;
			const radius = 28 + Math.pow(travel, 1.8) * Math.max(width, height) * .85;
			const a = s.a + t * .15;
			const x = cx + Math.cos(a) * radius, y = cy + Math.sin(a) * radius * .7;
			const length = (5 + travel * 50) * (1 - assembled * .68 + burst * 4);
			ctx.strokeStyle = 'rgba(' + (s.size > 1 ? rgb : secondary) + ',' + (.1 + travel * .48) + ')'; ctx.lineWidth = s.size;
			ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * length, y + Math.sin(a) * length * .7); ctx.stroke();
		}
		const opacity = Math.max(0, (1 - burst) * (.28 - assembled * .09));
		for (let ring = 0; ring < 5 && opacity > 0; ring++) {
			ctx.beginPath();
			for (let j = 0; j <= 80; j++) {
				const a = j / 80 * Math.PI * 1.65 + t * (2 + ring * .35) + ring;
				const px = Math.cos(a) * width * (.29 + ring * .07), py = Math.sin(a) * height * (.13 + ring * .023), tilt = -.35 + ring * .15;
				const x = cx + px * Math.cos(tilt) - py * Math.sin(tilt), y = cy + px * Math.sin(tilt) + py * Math.cos(tilt);
				if (!j) ctx.moveTo(x, y); else ctx.lineTo(x, y);
			}
			ctx.strokeStyle = 'rgba(' + (ring % 2 ? secondary : rgb) + ',' + opacity + ')'; ctx.lineWidth = ring === 2 ? 1.6 : .7; ctx.stroke();
		}
		for (const p of particles) {
			const local = ease(Math.max(0, Math.min(1, (t - .12 - p.delay) / .34)));
			const angle = p.a + t * (2 + p.z) * 2.1;
			const sx = cx + Math.cos(angle) * p.r, sy = cy + Math.sin(angle) * p.r * .68;
			let x = sx + (p.x - sx) * local, y = sy + (p.y - sy) * local;
			if (burst > 0) { x += (p.x - cx) * burst * 5 + Math.cos(p.a) * burst * 180; y += (p.y - cy) * burst * 5 + Math.sin(p.a) * burst * 180; }
			const alpha = Math.min(1, .22 + local * .78) * Math.max(0, 1 - burst * .65);
			ctx.fillStyle = 'rgba(' + (p.z > .18 ? rgb : secondary) + ',' + alpha + ')';
			const size = p.size + (local > .95 ? .45 : 0); ctx.fillRect(x, y, size, size);
			if (local < .96) {
				ctx.strokeStyle = 'rgba(' + rgb + ',' + alpha * .24 + ')'; ctx.lineWidth = .65;
				ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (sx - x) * .035, y + (sy - y) * .035); ctx.stroke();
			}
		}
		if (!failed) for (const q of [(t - .52) / .25, burst]) {
			if (q > 0 && q < 1) {
				ctx.beginPath(); ctx.ellipse(cx, cy, 30 + q * width * .85, 12 + q * height * .62, 0, 0, Math.PI * 2);
				ctx.strokeStyle = 'rgba(' + rgb + ',' + (1 - q) * .7 + ')'; ctx.lineWidth = 1.5 + (1 - q) * 2; ctx.stroke();
			}
		}
		ctx.globalCompositeOperation = 'source-over';
	}
	function tick(now) {
		if (stopped) return;
		if (now - lastFrame >= 32) {
			lastFrame = now;
			shown += (target - shown) * .18;
			const value = target === 100 && target - shown < 1 ? 100 : Math.floor(shown);
			number.textContent = String(value).padStart(2, '0');
			if (!failed) { track.setAttribute('aria-valuenow', String(value)); track.removeAttribute('aria-valuetext'); }
			fill.style.transform = 'scaleX(' + value / 100 + ')';
			root.classList.toggle('formed', now - began > 1250 || failed);
			root.classList.toggle('impact', now - began > 1560);
			root.classList.toggle('launch', exitAt !== null && now >= exitAt);
			try { draw(now); } catch (e) { reportCanvasFailure(); }
		}
		if (!document.hidden) frame = requestAnimationFrame(tick);
	}
	const watchdog = setTimeout(() => fail('시작이 지연되고 있습니다. 계속 기다리거나 다시 시도해 주세요.'), 15000);
	window.MocaStudioBoot = { progress, finish, fail, close };
	studio.inert = true;
	studio.setAttribute('aria-busy', 'true');
	listen(document.getElementById('bootRetry'), 'click', () => location.reload());
	listen(document.getElementById('bootDismiss'), 'click', close);
	listen(document, 'visibilitychange', () => {
		cancelAnimationFrame(frame);
		if (!document.hidden && !stopped) frame = requestAnimationFrame(tick);
	});
	listen(window, 'pagehide', close);
	listen(window, 'error', event => {
		const src = event.target && event.target.src;
		if ((src && /(?:studio(?:-boot)?\.js|moca-studio\.js|\/vs\/loader\.js)(?:\?|$)/.test(src)) || event.error) fail();
	}, true);
	try {
		ctx = canvas.getContext('2d');
		resize();
		if (window.ResizeObserver) { observer = new ResizeObserver(resize); observer.observe(root); }
		else listen(window, 'resize', resize);
	} catch (e) { reportCanvasFailure(); }
	frame = requestAnimationFrame(tick);
})();
