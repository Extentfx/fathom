// add pool vert and frag
// and change placeholder 
import vertSrc from "./pool.vert?raw";
import fragSrc from "./pool.frag?raw";
import ".style.css";

const canvas = document.querySelector("#pool");
const fail = document.querySelector("#fail");

if (!canvas || !fail) {
    throw new Error("Missing canvas or fail element");
}

const gl = canvas.getContext("webgl2", {
    alpha: false,
    antialias: false,
    powerPreference: "high-performance",
});

if (!gl) {
    fail.hidden =false;
} else {
    start(canvas, gl, fail);
}

function compile(gl, type, src) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        const log = gl.getShaderInfoLog(shader) || "the shader failed broski";
        gl.deleteShader(shader);
        throw new Error(log);
    }
    return shader;
}

function start(canvas, gl, fail) {
    let vert;
    let frag;
    try {
        vert = compile(gl, gl.VERTEX_SHADER, vertSrc);
        frag = compile(gl, gl.FRAGMENT_SHADER, fragSrc);
    } catch (e) {
        fail.hidden = false;
        fail.textContent = error instanceof Error ? e.message : "the shader has failed us for the last time";   
        return;
    }
    if (!vert || !frag) {
        fail.hidden = false;
        return;
    }

    const program = gl.createProgram();
    if (!program) {
        fail.hidden = false;
        return;
    }
    gl.attachShader(program, vert);
    gl.attachShader(program, frag);
    gl.bindAttribLocation(program, 0, "a");
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        fail.hidden = false;
        fail.textContent = gl.getProgramInfoLog(program) || "the program failed to link";
        return;
    }

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.useProgram(program);

    const uRes = gl.getUniformLocation(program, "u_res");
    const uTime = gl.getUniformLocation(program, "u_time");
    const uSun = gl.getUniformLocation(program, "u_sun");
    const uStill = gl.getUniformLocation(program, "u_still");

    const sun = { x: 0.72, y: 0.28 };
    let dragging = false;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");

    function setSun(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    sun.x = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width))
    sun.y = Math.min(1, Math.max(0, 1 - (clientY - rect.top) / rect.height))
    }

    canvas.addEventListener("pointerdown", (event) => {
        dragging = true;
        canvas.setPointerCapture(event.pointerId);
        setSun(event.clientX, event.clientY);
    });
    canvas.addEventListener("pointermove", (event) => {
        if (!dragging) return;
        setSun(event.clientX, event.clientY);
    });
    canvas.addEventListener("pointerup", (event) => {
        dragging = false;
    });
    canvas.addEventListener("pointercancel", (event) => {
        dragging = false;
    });

    function resize() {
        const dpr = Math.min(window.devicePixelRatio || 1,2);
        const w = Math.max(1, Math.floor(canvas.clientWidth * dpr));
        const h = Math.max(1, Math.floor(canvas.clientHeight * dpr));
        if (canvas.width !== w || canvas.height !== h) {
            canvas.width = w;
            canvas.height = h;
        }
        gl.viewport(0,0, canvas.width, canvas.height);
    }

    const t0 = performance.now();
    function frame(now) {
        resize();
        gl.uniform2f(uRes, canvas.width, canvas.height);
        gl.uniform1f(uTime, (now - t0) * 0.001);
        gl.uniform2f(uSun, sun.x, sun.y);
        gl.uniform1f(uStill, still.matches ? 1 : 0);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
    // the end
}