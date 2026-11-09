'use client';

import { useSyncExternalStore } from 'react';
import {
	getRenderQuality,
	type RenderQuality,
	subscribeRenderQuality,
} from '@/shared/lib/render-quality';

export function useRenderQuality() {
	return useSyncExternalStore(
		subscribeRenderQuality,
		getRenderQuality,
		getServerRenderQuality,
	);
}

function getServerRenderQuality(): RenderQuality {
	return 'full';
}
