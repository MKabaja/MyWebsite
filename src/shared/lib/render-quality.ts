import { gsap } from '@/shared/lib/gsap';

export type RenderQuality = 'full' | 'lite' | 'static';

type RenderQualityListener = (quality: RenderQuality) => void;
type LowerQualityByQuality = Record<RenderQuality, RenderQuality>;
type NavigatorWithMemory = Navigator & { deviceMemory?: number };

const QUALITY_SEARCH_PARAM = 'quality';
const QUALITY_STORAGE_KEY = 'render-quality';
const LOW_DEVICE_MEMORY_IN_GIGABYTES = 2;
const LOW_LOGICAL_CORE_COUNT = 2;
const SOFTWARE_RENDERER_PATTERN =
	/swiftshader|llvmpipe|softpipe|basic render|software/i;
const WARM_UP_MILLISECONDS = 2500;
const MEASURE_WINDOW_MILLISECONDS = 2000;
const SLOW_FRAME_MILLISECONDS = 40;
const MAX_FRAME_GAP_MILLISECONDS = 1000;

const lowerQualityByQuality: LowerQualityByQuality = {
	full: 'lite',
	lite: 'static',
	static: 'static',
};

const listeners = new Set<RenderQualityListener>();
let currentQuality: RenderQuality | undefined;

/** Zwraca aktualny poziom jakości; wywołuj tylko w przeglądarce (efekty, handlery). */
export function getRenderQuality(): RenderQuality {
	currentQuality ??= readInitialQuality();
	return currentQuality;
}

/** @returns funkcja wyrejestrowująca słuchacza */
export function subscribeRenderQuality(listener: RenderQualityListener) {
	listeners.add(listener);
	return () => {
		listeners.delete(listener);
	};
}

/**
 * Rozpoznaje programowy renderer i mierzy czas klatek: mediana powyżej 40 ms przez 2 s obniża poziom o jeden.
 * Poziom w ramach sesji tylko spada. Parametr `?quality=` wyłącza wykrywanie.
 *
 * @returns funkcja zatrzymująca pomiar
 */
export function startRenderQualityTracking(gl: WebGLRenderingContext) {
	const isForced = readRequestedQuality() !== null;
	if (!isForced && isSoftwareRenderer(gl)) setRenderQuality('static');
	applyQualityAttribute(getRenderQuality());
	if (isForced || getRenderQuality() === 'static') return stopNothing;
	return monitorFrameTimes();
}

function stopNothing() {}

function monitorFrameTimes() {
	let previousTimestamp = performance.now();
	let measureFrom = previousTimestamp + WARM_UP_MILLISECONDS;
	let frameTimes: number[] = [];

	function stop() {
		gsap.ticker.remove(measureFrame);
	}

	function measureFrame() {
		const now = performance.now();
		const frameTime = now - previousTimestamp;
		previousTimestamp = now;
		if (document.hidden || frameTime > MAX_FRAME_GAP_MILLISECONDS) {
			frameTimes = [];
			measureFrom = now + WARM_UP_MILLISECONDS;
			return;
		}
		if (now < measureFrom) return;
		frameTimes.push(frameTime);
		if (now - measureFrom < MEASURE_WINDOW_MILLISECONDS) return;

		const isSlow = getMedian(frameTimes) > SLOW_FRAME_MILLISECONDS;
		frameTimes = [];
		measureFrom = isSlow ? now + WARM_UP_MILLISECONDS : now;
		if (!isSlow) return;
		const lowerQuality = lowerQualityByQuality[getRenderQuality()];
		if (lowerQuality === 'static') stop();
		setRenderQuality(lowerQuality);
	}

	gsap.ticker.add(measureFrame);
	return stop;
}

function getMedian(values: number[]) {
	const sorted = [...values].sort((first, second) => first - second);
	return sorted[Math.floor(sorted.length / 2)];
}

function setRenderQuality(quality: RenderQuality) {
	if (quality === getRenderQuality()) return;
	currentQuality = quality;
	storeQuality(quality);
	applyQualityAttribute(quality);
	for (const listener of listeners) listener(quality);
}

function applyQualityAttribute(quality: RenderQuality) {
	const { dataset } = document.documentElement;
	if (quality === 'full') delete dataset.renderQuality;
	else dataset.renderQuality = quality;
}

function readInitialQuality() {
	return readRequestedQuality() ?? readStoredQuality() ?? estimateFromDevice();
}

function readRequestedQuality() {
	const requested = new URLSearchParams(window.location.search).get(
		QUALITY_SEARCH_PARAM,
	);
	return isRenderQuality(requested) ? requested : null;
}

function readStoredQuality() {
	try {
		const stored = window.sessionStorage.getItem(QUALITY_STORAGE_KEY);
		return isRenderQuality(stored) ? stored : null;
	} catch {
		return null;
	}
}

function storeQuality(quality: RenderQuality) {
	try {
		window.sessionStorage.setItem(QUALITY_STORAGE_KEY, quality);
	} catch {}
}

function estimateFromDevice(): RenderQuality {
	const { deviceMemory, hardwareConcurrency }: NavigatorWithMemory = navigator;
	if (deviceMemory === undefined) return 'full';
	const isLowEnd =
		deviceMemory <= LOW_DEVICE_MEMORY_IN_GIGABYTES ||
		hardwareConcurrency <= LOW_LOGICAL_CORE_COUNT;
	return isLowEnd ? 'lite' : 'full';
}

function isSoftwareRenderer(gl: WebGLRenderingContext) {
	const extension = gl.getExtension('WEBGL_debug_renderer_info');
	const renderer: unknown = gl.getParameter(
		extension ? extension.UNMASKED_RENDERER_WEBGL : gl.RENDERER,
	);
	return (
		typeof renderer === 'string' && SOFTWARE_RENDERER_PATTERN.test(renderer)
	);
}

function isRenderQuality(value: string | null): value is RenderQuality {
	return value === 'full' || value === 'lite' || value === 'static';
}
