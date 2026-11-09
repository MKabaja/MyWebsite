'use client';

import { useEffect, useRef } from 'react';
import { gsap } from '@/shared/lib/gsap';
import { matchesMedia, mediaQueries } from '@/shared/lib/media-queries';
import {
	getRenderQuality,
	type RenderQuality,
	startRenderQualityTracking,
	subscribeRenderQuality,
} from '@/shared/lib/render-quality';
import {
	collectShaderCells,
	MAX_SHADER_CELLS,
} from '@/shared/lib/shader-cells';
import { bindFullscreenQuad } from './shader-background.program';
import {
	createShaderRenderer,
	type ShaderRenderer,
} from './shader-background.renderers';

type ShaderSetup = {
	canvas: HTMLCanvasElement;
	gl: WebGLRenderingContext;
	initialRenderer: ShaderRenderer;
	initialQuality: RenderQuality;
};

type PointerPosition = {
	x: number;
	y: number;
};

type DeviceOrientationEventWithPermission = typeof DeviceOrientationEvent & {
	requestPermission?: () => Promise<string>;
};

const CANVAS_SCALE = 0.5;
const MOUSE_FOLLOW_RATE = 0.1;
const TIME_SCALE = 0.6;
const INTRO_START_VALUE = 2;
const INTRO_DURATION_IN_SECONDS = 10;

export function useShaderBackground() {
	const canvasRef = useRef<HTMLCanvasElement>(null);

	useEffect(() => {
		const canvas = canvasRef.current;
		const gl = canvas?.getContext('webgl', {
			antialias: false,
			alpha: false,
			powerPreference: 'low-power',
		});
		if (!canvas || !gl) return;
		const stopTracking = startRenderQualityTracking(gl);
		const initialQuality = getRenderQuality();
		const initialRenderer = createShaderRenderer(gl, initialQuality);
		if (!initialRenderer) {
			stopTracking();
			return;
		}
		const stopBackground = startShaderBackground({
			canvas,
			gl,
			initialRenderer,
			initialQuality,
		});
		return () => {
			stopTracking();
			stopBackground();
		};
	}, []);

	return canvasRef;
}

function startShaderBackground({
	canvas,
	gl,
	initialRenderer,
	initialQuality,
}: ShaderSetup) {
	const buffer = bindFullscreenQuad(gl);
	let renderer = initialRenderer;
	let isStaticQuality = initialQuality === 'static';
	const grain = new Float32Array(MAX_SHADER_CELLS * 4);
	const accent = new Float32Array(MAX_SHADER_CELLS * 4);

	const narrowReducedMotion = window.matchMedia(
		mediaQueries.narrowReducedMotion,
	);
	function isFrozen() {
		return isStaticQuality || narrowReducedMotion.matches;
	}

	const target = { x: 0.5, y: 0.5 };
	const mouse = { x: 0.5, y: 0.5 };
	const stopPointerInput = trackPointerInput(target, isFrozen);

	const intro = { value: isFrozen() ? 0 : INTRO_START_VALUE };
	const introTween = gsap.to(intro, {
		duration: INTRO_DURATION_IN_SECONDS,
		value: 0,
		ease: 'expo.out',
	});

	function render(time: number) {
		if (document.hidden) return;
		resizeCanvas(canvas);
		if (isFrozen()) {
			mouse.x = 0.5;
			mouse.y = 0.5;
		} else {
			mouse.x += (target.x - mouse.x) * MOUSE_FOLLOW_RATE;
			mouse.y += (target.y - mouse.y) * MOUSE_FOLLOW_RATE;
		}
		collectShaderCells(canvas.getBoundingClientRect(), grain, accent);

		renderer.draw({
			width: canvas.width,
			height: canvas.height,
			timeInSeconds: isFrozen() ? 0 : time * TIME_SCALE,
			clockInSeconds: time,
			mouseX: mouse.x,
			mouseY: mouse.y,
			intro: isFrozen() ? 0 : intro.value,
			grain,
			accent,
		});
	}
	gsap.ticker.add(render);

	const stopQualityUpdates = subscribeRenderQuality((quality) => {
		const nextRenderer = createShaderRenderer(gl, quality);
		if (!nextRenderer) return;
		renderer.dispose();
		renderer = nextRenderer;
		isStaticQuality = quality === 'static';
	});

	return () => {
		stopQualityUpdates();
		gsap.ticker.remove(render);
		introTween.kill();
		stopPointerInput();
		gl.deleteBuffer(buffer);
		renderer.dispose();
	};
}

function resizeCanvas(canvas: HTMLCanvasElement) {
	const width = Math.max(1, Math.round(canvas.clientWidth * CANVAS_SCALE));
	const height = Math.max(1, Math.round(canvas.clientHeight * CANVAS_SCALE));
	if (canvas.width !== width) canvas.width = width;
	if (canvas.height !== height) canvas.height = height;
}

function trackPointerInput(target: PointerPosition, isFrozen: () => boolean) {
	let isTracking = true;

	function handleMouseMove(event: MouseEvent) {
		if (isFrozen()) return;
		target.x = event.clientX / window.innerWidth;
		target.y = event.clientY / window.innerHeight;
	}

	function handleOrientation(event: DeviceOrientationEvent) {
		if (isFrozen()) return;
		if (event.gamma === null || event.beta === null) return;
		target.x = gsap.utils.clamp(0, 1, 0.5 + event.gamma / 60);
		target.y = gsap.utils.clamp(0, 1, 0.5 + (event.beta - 45) / 60);
	}

	const orientationEvent =
		window.DeviceOrientationEvent as DeviceOrientationEventWithPermission;

	function askForOrientationPermission() {
		if (isFrozen()) return;
		orientationEvent
			.requestPermission?.()
			.then((state) => {
				if (isTracking && state === 'granted' && !isFrozen()) {
					window.addEventListener('deviceorientation', handleOrientation);
				}
			})
			.catch(() => undefined);
	}

	window.addEventListener('mousemove', handleMouseMove, { passive: true });

	if (matchesMedia(mediaQueries.coarsePointer) && orientationEvent) {
		if (orientationEvent.requestPermission) {
			window.addEventListener('touchend', askForOrientationPermission, {
				once: true,
			});
		} else {
			window.addEventListener('deviceorientation', handleOrientation);
		}
	}

	return () => {
		isTracking = false;
		window.removeEventListener('mousemove', handleMouseMove);
		window.removeEventListener('deviceorientation', handleOrientation);
		window.removeEventListener('touchend', askForOrientationPermission);
	};
}
