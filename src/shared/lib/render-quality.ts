export type RenderQuality = 'full' | 'lite' | 'static';

const QUALITY_SEARCH_PARAM = 'quality';

export function getRenderQuality(): RenderQuality {
	const requested = new URLSearchParams(window.location.search).get(
		QUALITY_SEARCH_PARAM,
	);
	return isRenderQuality(requested) ? requested : 'full';
}

function isRenderQuality(value: string | null): value is RenderQuality {
	return value === 'full' || value === 'lite' || value === 'static';
}
