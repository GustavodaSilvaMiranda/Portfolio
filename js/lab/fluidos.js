// Laboratório: fluido em uma grade, pelo método "Stable Fluids", de Jos Stam.
// Cada célula guarda a velocidade do fluido e a quantidade de tinta.
(function () {
    const CELLS = 14000;      // Total aproximado de células: mais detalhe, mais conta
    const PRESSURE_STEPS = 20;
    const IDLE_TIME = 3;      // Segundos sem ninguém mexer até sair um jato sozinho
    const COLORS = [[91, 155, 213], [143, 193, 238], [241, 243, 245], [62, 111, 158]];

    const image = document.createElement('canvas'); // Um pixel por célula, ampliado no desenho
    const imageContext = image.getContext('2d');

    let columns = 0; // Com uma borda de uma célula de cada lado
    let rows = 0;
    let vx, vy, oldVx, oldVy, pressure, divergence, spare, pixels;
    let dye = []; // Vermelho, verde e azul
    let idle = 0;
    let splashes = 0;

    const lab = createLab({ onResize: resize, onFrame: frame });
    const { canvas, ctx } = lab;

    function resize() {
        const size = Math.sqrt(lab.width * lab.height / CELLS);
        const newColumns = Math.max(Math.round(lab.width / size), 8) + 2;
        const newRows = Math.max(Math.round(lab.height / size), 8) + 2;
        // No celular, a barra do navegador muda a altura da tela: sem mudança na grade, nada se perde
        if (newColumns !== columns || newRows !== rows) {
            columns = newColumns;
            rows = newRows;
            image.width = columns - 2;
            image.height = rows - 2;
            pixels = imageContext.createImageData(columns - 2, rows - 2);
            clear();
            start();
        }
        draw();
    }

    function clear() {
        const grid = () => new Float32Array(columns * rows);
        [vx, vy, oldVx, oldVy, pressure, divergence, spare] = Array.from({ length: 7 }, grid);
        dye = [grid(), grid(), grid()];
    }

    // ---------- Tinta e empurrão ----------
    // x e y vão de 0 a 1; a força é em células por segundo
    function push(x, y, forceX, forceY, color, amount) {
        const centerX = 1 + x * (columns - 2);
        const centerY = 1 + y * (rows - 2);
        const radius = Math.max(columns, rows) * 0.035;
        const reach = Math.ceil(radius * 2.5);
        for (let j = Math.max(1, Math.floor(centerY - reach)); j <= Math.min(rows - 2, centerY + reach); j++) {
            for (let i = Math.max(1, Math.floor(centerX - reach)); i <= Math.min(columns - 2, centerX + reach); i++) {
                const weight = Math.exp(-((i - centerX) ** 2 + (j - centerY) ** 2) / (radius * radius));
                const index = j * columns + i;
                vx[index] += forceX * weight;
                vy[index] += forceY * weight;
                dye.forEach((channel, c) => {
                    channel[index] = Math.min(channel[index] + color[c] * amount * weight, 255);
                });
            }
        }
    }

    function splash(x, y, angle) {
        const force = 90 * lab.value('force') / 100;
        push(x, y, Math.cos(angle) * force, Math.sin(angle) * force, COLORS[splashes % COLORS.length], 1);
        splashes++;
    }

    function randomSplash() {
        const x = 0.15 + Math.random() * 0.7;
        const y = 0.2 + Math.random() * 0.6;
        // Aponta mais ou menos para o centro, para não morrer na borda
        splash(x, y, Math.atan2(0.5 - y, 0.5 - x) + (Math.random() - 0.5) * 1.5);
    }

    function start() {
        splashes = 0;
        // Já aparece em movimento, mesmo pausado: jatos dos lados, que se encontram no meio
        for (let i = 0; i < 90; i++) {
            if (i % 10 === 0 && i < 60) {
                splash(0.22, 0.42, 0.15);
                splash(0.78, 0.58, Math.PI + 0.15);
            }
            step(1 / 60);
        }
    }

    // ---------- Física ----------
    // Nas paredes, a velocidade que entraria nelas é invertida
    function walls(field, flipX, flipY) {
        for (let j = 0; j < rows; j++) {
            field[j * columns] = field[j * columns + 1] * flipX;
            field[j * columns + columns - 1] = field[j * columns + columns - 2] * flipX;
        }
        for (let i = 0; i < columns; i++) {
            field[i] = field[columns + i] * flipY;
            field[(rows - 1) * columns + i] = field[(rows - 2) * columns + i] * flipY;
        }
    }

    // O valor de cada célula vem de onde o fluido estava um instante antes
    function carry(target, source, speedX, speedY, time, keep) {
        for (let j = 1; j < rows - 1; j++) {
            for (let i = 1; i < columns - 1; i++) {
                const index = j * columns + i;
                const x = Math.min(Math.max(i - speedX[index] * time, 0.5), columns - 1.5);
                const y = Math.min(Math.max(j - speedY[index] * time, 0.5), rows - 1.5);
                const left = Math.floor(x);
                const top = Math.floor(y);
                const right = x - left;
                const down = y - top;
                const corner = top * columns + left;
                target[index] = keep * (
                    (source[corner] * (1 - right) + source[corner + 1] * right) * (1 - down)
                    + (source[corner + columns] * (1 - right) + source[corner + columns + 1] * right) * down);
            }
        }
    }

    // Um líquido não se comprime: o que entra em uma célula tem que sair dela
    function balance() {
        for (let j = 1; j < rows - 1; j++) {
            for (let i = 1; i < columns - 1; i++) {
                const index = j * columns + i;
                divergence[index] = (vx[index + 1] - vx[index - 1] + vy[index + columns] - vy[index - columns]) / 2;
            }
        }
        for (let k = 0; k < PRESSURE_STEPS; k++) {
            for (let j = 1; j < rows - 1; j++) {
                for (let i = 1; i < columns - 1; i++) {
                    const index = j * columns + i;
                    pressure[index] = (pressure[index - 1] + pressure[index + 1]
                        + pressure[index - columns] + pressure[index + columns] - divergence[index]) / 4;
                }
            }
            walls(pressure, 1, 1);
        }
        for (let j = 1; j < rows - 1; j++) {
            for (let i = 1; i < columns - 1; i++) {
                const index = j * columns + i;
                vx[index] -= (pressure[index + 1] - pressure[index - 1]) / 2;
                vy[index] -= (pressure[index + columns] - pressure[index - columns]) / 2;
            }
        }
        walls(vx, -1, 1);
        walls(vy, 1, -1);
    }

    function step(time) {
        balance();
        [vx, oldVx] = [oldVx, vx];
        [vy, oldVy] = [oldVy, vy];
        const slow = Math.exp(-0.25 * time);
        carry(vx, oldVx, oldVx, oldVy, time, slow);
        carry(vy, oldVy, oldVx, oldVy, time, slow);
        walls(vx, -1, 1);
        walls(vy, 1, -1);

        const fade = Math.exp(-time / lab.value('life'));
        dye = dye.map((channel) => {
            const target = spare;
            carry(target, channel, vx, vy, time, fade);
            walls(target, 1, 1);
            spare = channel;
            return target;
        });
    }

    // ---------- Desenho ----------
    function draw() {
        const [red, green, blue] = dye;
        const { data } = pixels;
        let pixel = 0;
        for (let j = 1; j < rows - 1; j++) {
            for (let i = 1; i < columns - 1; i++) {
                const index = j * columns + i;
                // A cor fica sempre viva; a quantidade de tinta vira transparência
                const strongest = Math.max(red[index], green[index], blue[index], 0.001);
                data[pixel] = red[index] / strongest * 255;
                data[pixel + 1] = green[index] / strongest * 255;
                data[pixel + 2] = blue[index] / strongest * 255;
                data[pixel + 3] = strongest;
                pixel += 4;
            }
        }
        imageContext.putImageData(pixels, 0, 0);
        ctx.clearRect(0, 0, lab.width, lab.height);
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(image, 0, 0, lab.width, lab.height);
    }

    function frame(elapsed) {
        idle += elapsed;
        if (idle > IDLE_TIME) {
            idle = 0;
            randomSplash();
        }
        step(elapsed);
        draw();
    }

    // ---------- Controles ----------
    // Com o mouse basta passar por cima. No toque, só tocar: arrastar continua rolando a página
    let last = null;
    canvas.addEventListener('pointermove', (event) => {
        if (event.pointerType !== 'mouse' || lab.paused) return;
        const { x, y } = lab.point(event);
        if (last) {
            const force = 2.5 * lab.value('force') / 100;
            const limit = (value) => Math.min(Math.max(value * force, -120), 120);
            push(x / lab.width, y / lab.height, limit(x - last.x), limit(y - last.y),
                COLORS[Math.floor(performance.now() / 1500) % COLORS.length], 0.25);
            idle = 0;
        }
        last = { x, y };
    });
    canvas.addEventListener('pointerleave', () => { last = null; });
    canvas.addEventListener('click', (event) => {
        const { x, y } = lab.point(event);
        splash(x / lab.width, y / lab.height, Math.random() * Math.PI * 2);
        idle = 0;
        draw();
    });

    document.getElementById('splash').addEventListener('click', () => {
        randomSplash();
        idle = 0;
        draw();
    });
    document.getElementById('clear').addEventListener('click', () => {
        clear();
        idle = 0;
        draw();
    });

    lab.start();
})();
