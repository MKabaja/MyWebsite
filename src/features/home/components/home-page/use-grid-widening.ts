'use client';

import { useEffect } from 'react';
import { gsap, isDesktop } from '@/shared/lib/gsap';
import { matchesMedia, mediaQueries } from '@/shared/lib/media-queries';
import { getRenderQuality } from '@/shared/lib/render-quality';

const DESKTOP_START_WIDTH_PIXELS = 1280;
const TOUCH_TABLET_GUTTER_PIXELS = 32;
const MOBILE_START_SCALE = 0.74;
const MOBILE_SCROLL_VIEWPORT_RATIO = 1.4;

export function useGridWidening() {
	useEffect(() => {
		const media = gsap.matchMedia();
		media.add(mediaQueries.wide, widenGridOnScroll);
		media.add(mediaQueries.narrowFullMotion, scaleFrameOnScroll);
		return () => media.revert();
	}, []);
}

function widenGridOnScroll() {
	const root = document.documentElement;
	const hasSmoothScroll = isDesktop();
	if (hasSmoothScroll && window.innerWidth <= DESKTOP_START_WIDTH_PIXELS)
		return;
	if (!hasSmoothScroll && matchesMedia(mediaQueries.reducedMotion)) return;
	const state = { progress: 0 };
	const frames = gsap.utils.toArray<HTMLElement>('.grid-frame');

	function getStartWidthInPixels() {
		return hasSmoothScroll
			? DESKTOP_START_WIDTH_PIXELS
			: window.innerWidth - TOUCH_TABLET_GUTTER_PIXELS;
	}

	function getCurrentWidth() {
		const width =
			getStartWidthInPixels() +
			(window.innerWidth - getStartWidthInPixels()) * state.progress;
		return `${width}px`;
	}

	function writeRootWidth() {
		root.style.setProperty('--grid-w', getCurrentWidth());
	}

	function applyGridWidth() {
		if (getRenderQuality() === 'full') {
			writeRootWidth();
			return;
		}
		const width = getCurrentWidth();
		for (const frame of frames) frame.style.width = width;
		setShaderWidthOnCanvas(width);
	}

	writeRootWidth();
	applyGridWidth();
	gsap.to(state, {
		progress: 1,
		ease: 'none',
		onUpdate: applyGridWidth,
		scrollTrigger: {
			trigger: document.body,
			start: '20px top',
			end: hasSmoothScroll ? '+=300%' : '+=100%',
			scrub: true,
		},
	});
	window.addEventListener('resize', applyGridWidth);
	return () => {
		window.removeEventListener('resize', applyGridWidth);
		root.style.removeProperty('--grid-w');
		for (const frame of frames) frame.style.removeProperty('width');
		setShaderWidthOnCanvas(null);
	};
}

function scaleFrameOnScroll() {
	const root = document.documentElement;
	const frame = document.querySelector<HTMLElement>('[data-m-frame]');
	if (!frame) return;
	const state = { scale: MOBILE_START_SCALE };

	function getCurrentShaderWidth() {
		return `${window.innerWidth * state.scale}px`;
	}

	function writeRootShaderWidth() {
		root.style.setProperty('--shader-w', getCurrentShaderWidth());
	}

	function applyShaderWidth() {
		if (getRenderQuality() === 'full') {
			writeRootShaderWidth();
			return;
		}
		setShaderWidthOnCanvas(getCurrentShaderWidth());
	}

	const timeline = gsap.timeline({
		defaults: { ease: 'none' },
		scrollTrigger: {
			trigger: frame,
			start: 'top top',
			end: () => `+=${window.innerHeight * MOBILE_SCROLL_VIEWPORT_RATIO}`,
			scrub: 0.5,
			invalidateOnRefresh: true,
			toggleClass: { targets: frame, className: 'will-change-transform' },
		},
	});
	timeline
		.fromTo(
			frame,
			{ scale: MOBILE_START_SCALE, transformOrigin: '50% 0%' },
			{ scale: 1 },
			0,
		)
		.fromTo(
			state,
			{ scale: MOBILE_START_SCALE },
			{ scale: 1, onUpdate: applyShaderWidth },
			0,
		);
	writeRootShaderWidth();
	applyShaderWidth();
	window.addEventListener('resize', applyShaderWidth);
	return () => {
		window.removeEventListener('resize', applyShaderWidth);
		root.style.removeProperty('--shader-w');
		setShaderWidthOnCanvas(null);
	};
}

function setShaderWidthOnCanvas(width: string | null) {
	document.querySelector('canvas')?.style.setProperty('--shader-w', width);
}
