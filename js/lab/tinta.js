// Tinta dos fluidos na placa de vídeo, na resolução da tela.
// O movimento vem pronto da grade de js/lab/fluidos.js. Devolve null se o navegador não tiver o necessário.
function createInk() {
    const canvas = document.createElement('canvas');
    // Sem placa de vídeo de verdade, o navegador imita uma no processador, e fica lento demais
    const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, depth: false, failIfMajorPerformanceCaveat: true });
    // Números quebrados: com só 256 tons, a tinta fraca nunca terminaria de sumir
    if (!gl || !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) return null;
    const names = gl.getExtension('WEBGL_debug_renderer_info');
    const card = gl.getParameter(names ? names.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
    if (/swiftshader|llvmpipe|software|basic render/i.test(card)) return null; // Alguns navegadores não avisam

    const VERTEX = `#version 300 es
        out vec2 spot;
        void main() { // Um triângulo que cobre a tela toda
            spot = vec2(gl_VertexID == 1 ? 2.0 : 0.0, gl_VertexID == 2 ? 2.0 : 0.0);
            gl_Position = vec4(spot * 2.0 - 1.0, 0.0, 1.0);
        }`;
    const START = `#version 300 es
        precision highp float;
        in vec2 spot;
        out vec4 result;
        uniform sampler2D ink;
        uniform sampler2D moved;
        uniform sampler2D flow;
        uniform vec2 cells; // Células visíveis; a grade tem uma borda a mais de cada lado
        uniform float time;
        vec2 speed(vec2 place) { return texture(flow, (place * cells + 1.0) / (cells + 2.0)).xy / cells; }
        // Onde a tinta deste ponto estava. Olhar a velocidade no meio do caminho acerta melhor as curvas
        vec2 before(vec2 place, float span) { return place - span * speed(place - 0.5 * span * speed(place)); }`;
    const SHADERS = {
        carry: `${START}
        void main() { result = texture(ink, before(spot, time)); }`,
        // Vai, volta e corrige metade do erro, sem passar dos valores vizinhos (método de MacCormack)
        correct: `${START}
        uniform vec2 size;
        uniform float fade;
        uniform float stripes;
        void main() {
            vec2 from = before(spot, time);
            vec4 value = texture(moved, spot) + 0.5 * (texture(ink, spot) - texture(moved, before(spot, -time)));
            // Os quatro pontos em volta, lidos bem no meio de cada um
            // (texelFetch e textureSize seriam mais diretos, mas devolvem zero em algumas placas)
            vec2 corner = (floor(from * size - 0.5) + 0.5) / size;
            vec2 next = 1.0 / size;
            vec4 a = texture(ink, corner);
            vec4 b = texture(ink, corner + vec2(next.x, 0.0));
            vec4 c = texture(ink, corner + vec2(0.0, next.y));
            vec4 d = texture(ink, corner + next);
            result = clamp(value, min(min(a, b), min(c, d)), max(max(a, b), max(c, d))) * fade;
            if (stripes > 0.0 && spot.x < 0.012) { // Fios de fumaça do túnel
                float band = spot.y * stripes;
                float edge = fwidth(band);
                float on = smoothstep(0.25 - edge, 0.25 + edge, fract(band)) * (1.0 - smoothstep(0.75 - edge, 0.75 + edge, fract(band)));
                int kind = int(band) % 3;
                vec3 color = kind == 0 ? vec3(0.357, 0.647, 0.941) : kind == 1 ? vec3(1.0, 0.784, 0.341) : vec3(0.882, 0.925, 0.973);
                result = vec4(color * on, 1.0);
            }
        }`,
        splat: `${START}
        uniform vec2 center;
        uniform vec2 radius;
        uniform vec4 color;
        void main() {
            vec2 far = (spot - center) / radius;
            result = vec4(color.rgb, min(color.a * exp(-dot(far, far)), 1.0));
        }`,
        copy: `${START}
        void main() { result = texture(ink, spot); }`,
        // A cor fica sempre viva; a quantidade de tinta vira transparência
        show: `${START}
        void main() {
            vec3 color = max(texture(ink, vec2(spot.x, 1.0 - spot.y)).rgb, 0.0);
            float strongest = min(max(max(color.r, color.g), max(color.b, 0.0001)), 1.0);
            float alpha = 1.0 - (1.0 - strongest) * (1.0 - strongest);
            result = vec4(min(color / strongest, 1.0) * alpha, alpha);
        }`
    };

    function compile(type, source) {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        return shader;
    }
    const programs = {};
    for (const [name, source] of Object.entries(SHADERS)) {
        const program = gl.createProgram();
        gl.attachShader(program, compile(gl.VERTEX_SHADER, VERTEX));
        gl.attachShader(program, compile(gl.FRAGMENT_SHADER, source));
        gl.linkProgram(program);
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
        const places = {};
        ['ink', 'moved', 'flow', 'cells', 'time', 'fade', 'stripes', 'center', 'radius', 'color', 'size']
            .forEach((uniform) => { places[uniform] = gl.getUniformLocation(program, uniform); });
        programs[name] = { program, places };
    }

    function texture() {
        const made = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, made);
        [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach((name) => gl.texParameteri(gl.TEXTURE_2D, name, gl.LINEAR));
        [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach((name) => gl.texParameteri(gl.TEXTURE_2D, name, gl.CLAMP_TO_EDGE));
        return made;
    }

    function target(width, height) {
        const made = { texture: texture(), frame: gl.createFramebuffer(), width, height };
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, width, height, 0, gl.RGBA, gl.HALF_FLOAT, null);
        gl.bindFramebuffer(gl.FRAMEBUFFER, made.frame);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, made.texture, 0);
        gl.clearColor(0, 0, 0, 1);
        gl.clear(gl.COLOR_BUFFER_BIT);
        return made;
    }

    const flow = texture();
    let speeds = new Float32Array(0);
    let [ink, moved, spare] = [null, null, null];

    // values: números e vetores; textures: nome -> textura
    function run(name, to, textures, values = {}) {
        const { program, places } = programs[name];
        gl.useProgram(program);
        gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.frame : null);
        gl.viewport(0, 0, to ? to.width : canvas.width, to ? to.height : canvas.height);
        Object.entries(textures).forEach(([key, value], unit) => {
            gl.activeTexture(gl.TEXTURE0 + unit);
            gl.bindTexture(gl.TEXTURE_2D, value);
            gl.uniform1i(places[key], unit);
        });
        Object.entries(values).forEach(([key, value]) => {
            if (typeof value === 'number') gl.uniform1f(places[key], value);
            else gl[`uniform${value.length}fv`](places[key], value);
        });
        gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    return {
        canvas,

        // Muda de tamanho sem perder o desenho
        resize(width, height) {
            if (canvas.width === width && canvas.height === height && ink) return;
            const old = [ink, moved, spare];
            canvas.width = width;
            canvas.height = height;
            [ink, moved, spare] = old.map(() => target(width, height));
            if (old[0]) run('copy', ink, { ink: old[0].texture });
            old.forEach((made) => {
                if (!made) return;
                gl.deleteTexture(made.texture);
                gl.deleteFramebuffer(made.frame);
            });
        },

        // Uma cor em cada metade, ou nada
        clear(left = [0, 0, 0], right = left) {
            gl.bindFramebuffer(gl.FRAMEBUFFER, ink.frame);
            gl.enable(gl.SCISSOR_TEST);
            [left, right].forEach((color, side) => {
                const half = Math.round(ink.width / 2);
                gl.scissor(side * half, 0, ink.width, ink.height);
                gl.clearColor(...color.map((value) => value / 255), 1);
                gl.clear(gl.COLOR_BUFFER_BIT);
            });
            gl.disable(gl.SCISSOR_TEST);
        },

        splat(x, y, radiusX, radiusY, color, amount) {
            gl.enable(gl.BLEND);
            gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
            run('splat', ink, {}, { center: [x, y], radius: [radiusX, radiusY], color: [...color.map((value) => value / 255), amount] });
            gl.disable(gl.BLEND);
        },

        move({ vx, vy, columns, rows }, time, fade, stripes) {
            if (speeds.length !== columns * rows * 4) speeds = new Float32Array(columns * rows * 4);
            for (let j = 0; j < rows; j++) {
                for (let i = 0; i < columns; i++) {
                    const index = j * columns + i;
                    // Nas divisas a velocidade é de cada lado; aqui, a do meio da célula
                    speeds[index * 4] = (vx[index] + vx[i < columns - 1 ? index + 1 : index]) / 2;
                    speeds[index * 4 + 1] = (vy[index] + vy[j < rows - 1 ? index + columns : index]) / 2;
                }
            }
            gl.bindTexture(gl.TEXTURE_2D, flow);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, columns, rows, 0, gl.RGBA, gl.FLOAT, speeds);
            const cells = [columns - 2, rows - 2];
            run('carry', moved, { ink: ink.texture, flow }, { cells, time });
            run('correct', spare, { ink: ink.texture, moved: moved.texture, flow }, { cells, time, fade, stripes, size: [ink.width, ink.height] });
            [ink, spare] = [spare, ink];
        },

        // Quem chama copia o canvas logo em seguida
        render() {
            gl.bindFramebuffer(gl.FRAMEBUFFER, null);
            gl.clearColor(0, 0, 0, 0);
            gl.clear(gl.COLOR_BUFFER_BIT);
            run('show', null, { ink: ink.texture });
            return canvas;
        }
    };
}
