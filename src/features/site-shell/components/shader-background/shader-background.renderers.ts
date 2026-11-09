import type { RenderQuality } from '@/shared/lib/render-quality';
import {
	activateProgram,
	createProgram,
	FULLSCREEN_QUAD_VERTEX_COUNT,
} from './shader-background.program';
import {
	bakeFragmentShader,
	compositeFragmentShader,
	fullFragmentShader,
} from './shader-background.shaders';

export type ShaderFrame = {
	width: number;
	height: number;
	timeInSeconds: number;
	clockInSeconds: number;
	mouseX: number;
	mouseY: number;
	intro: number;
	grain: Float32Array;
	accent: Float32Array;
};

export type ShaderRenderer = {
	draw: (frame: ShaderFrame) => void;
	dispose: () => void;
};

type BakeSettings = {
	scale: number;
	intervalInSeconds: number;
};

type BakedResources = {
	bakeProgram: WebGLProgram;
	compositeProgram: WebGLProgram;
	texture: WebGLTexture;
	framebuffer: WebGLFramebuffer;
};

type RenderTarget = {
	texture: WebGLTexture;
	framebuffer: WebGLFramebuffer;
	width: number;
	height: number;
};

type SceneUniforms = ReturnType<typeof getSceneUniforms>;
type CellUniforms = ReturnType<typeof getCellUniforms>;

type RendererFactory = (gl: WebGLRenderingContext) => ShaderRenderer | null;
type RendererFactoryByQuality = Record<RenderQuality, RendererFactory>;

const liteBakeSettings: BakeSettings = {
	scale: 0.5,
	intervalInSeconds: 1 / 8,
};
const staticBakeSettings: BakeSettings = {
	scale: 1,
	intervalInSeconds: Number.POSITIVE_INFINITY,
};

const rendererFactoryByQuality: RendererFactoryByQuality = {
	full: createFullRenderer,
	lite: (gl) => createBakedRenderer(gl, liteBakeSettings),
	static: (gl) => createBakedRenderer(gl, staticBakeSettings),
};

export function createShaderRenderer(
	gl: WebGLRenderingContext,
	quality: RenderQuality,
) {
	return rendererFactoryByQuality[quality](gl);
}

function createFullRenderer(gl: WebGLRenderingContext): ShaderRenderer | null {
	const program = createProgram(gl, fullFragmentShader);
	if (!program) return null;
	activateProgram(gl, program);
	const scene = getSceneUniforms(gl, program);
	const cells = getCellUniforms(gl, program);

	return {
		draw(frame) {
			gl.viewport(0, 0, frame.width, frame.height);
			applySceneUniforms(gl, scene, frame);
			gl.uniform2f(scene.resolution, frame.width, frame.height);
			applyCellUniforms(gl, cells, frame);
			gl.drawArrays(gl.TRIANGLES, 0, FULLSCREEN_QUAD_VERTEX_COUNT);
		},
		dispose() {
			gl.deleteProgram(program);
		},
	};
}

function createBakedRenderer(
	gl: WebGLRenderingContext,
	settings: BakeSettings,
): ShaderRenderer | null {
	const bakeProgram = createProgram(gl, bakeFragmentShader);
	const compositeProgram = createProgram(gl, compositeFragmentShader);
	const texture = gl.createTexture();
	const framebuffer = gl.createFramebuffer();
	if (!bakeProgram || !compositeProgram || !texture || !framebuffer) {
		return null;
	}
	return assembleBakedRenderer(
		gl,
		{ bakeProgram, compositeProgram, texture, framebuffer },
		settings,
	);
}

function assembleBakedRenderer(
	gl: WebGLRenderingContext,
	{ bakeProgram, compositeProgram, texture, framebuffer }: BakedResources,
	{ scale, intervalInSeconds }: BakeSettings,
): ShaderRenderer {
	const scene = getSceneUniforms(gl, bakeProgram);
	const compositeResolution = gl.getUniformLocation(
		compositeProgram,
		'iResolution',
	);
	const cells = getCellUniforms(gl, compositeProgram);
	configureTexture(gl, texture);

	let bakedWidth = 0;
	let bakedHeight = 0;
	let lastBakeInSeconds = Number.NEGATIVE_INFINITY;

	function bake(frame: ShaderFrame, width: number, height: number) {
		gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
		gl.viewport(0, 0, width, height);
		activateProgram(gl, bakeProgram);
		applySceneUniforms(gl, scene, frame);
		gl.uniform2f(scene.resolution, width, height);
		gl.drawArrays(gl.TRIANGLES, 0, FULLSCREEN_QUAD_VERTEX_COUNT);
		gl.bindFramebuffer(gl.FRAMEBUFFER, null);
	}

	function composite(frame: ShaderFrame) {
		gl.viewport(0, 0, frame.width, frame.height);
		activateProgram(gl, compositeProgram);
		gl.uniform2f(compositeResolution, frame.width, frame.height);
		applyCellUniforms(gl, cells, frame);
		gl.drawArrays(gl.TRIANGLES, 0, FULLSCREEN_QUAD_VERTEX_COUNT);
	}

	return {
		draw(frame) {
			const width = Math.max(1, Math.round(frame.width * scale));
			const height = Math.max(1, Math.round(frame.height * scale));
			const isResized = width !== bakedWidth || height !== bakedHeight;
			if (isResized) {
				allocateTarget(gl, { texture, framebuffer, width, height });
				bakedWidth = width;
				bakedHeight = height;
			}
			const isDue =
				frame.clockInSeconds - lastBakeInSeconds >= intervalInSeconds;
			if (isResized || isDue) {
				bake(frame, width, height);
				lastBakeInSeconds = frame.clockInSeconds;
			}
			composite(frame);
		},
		dispose() {
			gl.deleteProgram(bakeProgram);
			gl.deleteProgram(compositeProgram);
			gl.deleteTexture(texture);
			gl.deleteFramebuffer(framebuffer);
		},
	};
}

function configureTexture(gl: WebGLRenderingContext, texture: WebGLTexture) {
	gl.bindTexture(gl.TEXTURE_2D, texture);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
}

function allocateTarget(
	gl: WebGLRenderingContext,
	{ texture, framebuffer, width, height }: RenderTarget,
) {
	gl.bindTexture(gl.TEXTURE_2D, texture);
	gl.texImage2D(
		gl.TEXTURE_2D,
		0,
		gl.RGBA,
		width,
		height,
		0,
		gl.RGBA,
		gl.UNSIGNED_BYTE,
		null,
	);
	gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
	gl.framebufferTexture2D(
		gl.FRAMEBUFFER,
		gl.COLOR_ATTACHMENT0,
		gl.TEXTURE_2D,
		texture,
		0,
	);
	gl.bindFramebuffer(gl.FRAMEBUFFER, null);
}

function getSceneUniforms(gl: WebGLRenderingContext, program: WebGLProgram) {
	return {
		time: gl.getUniformLocation(program, 'iTime'),
		resolution: gl.getUniformLocation(program, 'iResolution'),
		mouse: gl.getUniformLocation(program, 'iMouse'),
		intro: gl.getUniformLocation(program, 'iIntro'),
	};
}

function getCellUniforms(gl: WebGLRenderingContext, program: WebGLProgram) {
	return {
		grain: gl.getUniformLocation(program, 'iGrainCells'),
		accent: gl.getUniformLocation(program, 'iAccentCells'),
	};
}

function applySceneUniforms(
	gl: WebGLRenderingContext,
	uniforms: SceneUniforms,
	frame: ShaderFrame,
) {
	gl.uniform1f(uniforms.time, frame.timeInSeconds);
	gl.uniform2f(uniforms.mouse, frame.mouseX, frame.mouseY);
	gl.uniform1f(uniforms.intro, frame.intro);
}

function applyCellUniforms(
	gl: WebGLRenderingContext,
	uniforms: CellUniforms,
	frame: ShaderFrame,
) {
	gl.uniform4fv(uniforms.grain, frame.grain);
	gl.uniform4fv(uniforms.accent, frame.accent);
}
