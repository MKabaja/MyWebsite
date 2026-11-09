import { vertexShader } from './shader-background.shaders';

const FULLSCREEN_QUAD_VERTICES = [-1, -1, 1, -1, -1, 1, 1, -1, 1, 1, -1, 1];
const POSITION_ATTRIBUTE_LOCATION = 0;

export const FULLSCREEN_QUAD_VERTEX_COUNT = 6;

/** Kompiluje i linkuje program tła; błędy kompilacji trafiają do konsoli, a funkcja zwraca wtedy `null`. */
export function createProgram(
	gl: WebGLRenderingContext,
	fragmentShader: string,
) {
	const vertex = createShader(gl, gl.VERTEX_SHADER, vertexShader);
	const fragment = createShader(gl, gl.FRAGMENT_SHADER, fragmentShader);
	const program = gl.createProgram();
	if (!vertex || !fragment || !program) return null;
	gl.attachShader(program, vertex);
	gl.attachShader(program, fragment);
	gl.bindAttribLocation(program, POSITION_ATTRIBUTE_LOCATION, 'position');
	gl.linkProgram(program);
	if (gl.getProgramParameter(program, gl.LINK_STATUS)) return program;
	console.error(gl.getProgramInfoLog(program));
	gl.deleteProgram(program);
	return null;
}

export function bindFullscreenQuad(gl: WebGLRenderingContext) {
	const buffer = gl.createBuffer();
	gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
	gl.bufferData(
		gl.ARRAY_BUFFER,
		new Float32Array(FULLSCREEN_QUAD_VERTICES),
		gl.STATIC_DRAW,
	);
	gl.enableVertexAttribArray(POSITION_ATTRIBUTE_LOCATION);
	gl.vertexAttribPointer(POSITION_ATTRIBUTE_LOCATION, 2, gl.FLOAT, false, 0, 0);
	return buffer;
}

export function activateProgram(
	gl: WebGLRenderingContext,
	program: WebGLProgram,
) {
	// biome-ignore lint/correctness/useHookAtTopLevel: to metoda WebGL, nie hook Reacta
	gl.useProgram(program);
}

function createShader(gl: WebGLRenderingContext, type: number, source: string) {
	const shader = gl.createShader(type);
	if (!shader) return null;
	gl.shaderSource(shader, source);
	gl.compileShader(shader);
	if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
	console.error(gl.getShaderInfoLog(shader));
	gl.deleteShader(shader);
	return null;
}
