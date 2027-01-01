// Laboratório: fluido em uma grade, a partir do método "Stable Fluids", de Jos Stam.
// Cada célula guarda tinta e pressão. A velocidade fica nas divisas entre as células:
// vx na divisa da esquerda e vy na de cima. Tudo se mede em células e segundos.
(function () {
    const IDLE_TIME = 3;       // Segundos sem ninguém mexer até sair um jato sozinho
    const PRESSURE_STEPS = 22;
    const LEAVES = 900;
    const TURN = Math.PI * 2;
    const [WALL, FLUID, OPEN] = [0, 1, 2];
    const BLUE = [91, 165, 240];
    const GOLD = [255, 200, 87];
    const WHITE = [225, 236, 248];
    const DEEP = [42, 96, 190];
    const COLORS = [BLUE, GOLD, WHITE, DEEP];
    const LIQUIDS = { water: 0, oil: 0.004, honey: 0.12 }; // Quanto uma célula arrasta as vizinhas

    const byId = (id) => document.getElementById(id);
    const sceneSelect = byId('scene');
    const viewSelect = byId('view');
    const liquidSelect = byId('liquid');
    const shapeSelect = byId('shape');
    const fingerButton = byId('finger');
    const image = document.createElement('canvas'); // Um pixel por célula, ampliado no desenho
    const imageContext = image.getContext('2d');
    const larger = [0, 1].map(() => document.createElement('canvas')); // Passos da ampliação

    let ink = createInk(); // Tinta na placa de vídeo. Sem ela, a tinta usa a mesma grade do movimento
    let inkQuality = 1;
    let quality = 1;
    let columns = 0; // Com uma borda de uma célula de cada lado
    let rows = 0;
    let kind, vx, vy, nextVx, nextVy, freeX, freeY, fixedX, fixedY; // free: a divisa não encosta em parede
    let pressure, divergence, share, curl, base, pixels;
    let dye = []; // Vermelho, verde e azul
    let ahead, back, moved, returned;
    let leaves = [];
    let time = 0;
    let idle = 0;
    let splashes = 0;
    let slowness = 0; // Tempo médio de conta por quadro, em milissegundos
    let wait = 0;     // Tempo médio entre um quadro e outro
    let obstacle = { x: 0.27, y: 0.5, speedX: 0, speedY: 0 }; // De 0 a 1; as velocidades, em células
    let drag = null;

    const lab = createLab({ onResize: resize, onFrame: frame });
    const { canvas, ctx } = lab;
    const scene = () => sceneSelect.value;
    const wind = () => rows * 0.9 * lab.value('wind') / 100;

    // ---------- Grade ----------
    function resize() {
        resizeInk();
        const cells = (lab.width < 500 ? 10000 : 24000) * quality;
        const size = Math.sqrt(lab.width * lab.height / cells);
        const newColumns = Math.max(Math.round(lab.width / size), 8) + 2;
        const newRows = Math.max(Math.round(lab.height / size), 8) + 2;
        // No celular, a barra do navegador muda a altura da tela: sem mudança na grade, nada se perde
        if (newColumns !== columns || newRows !== rows) {
            columns = newColumns;
            rows = newRows;
            image.width = columns - 2;
            image.height = rows - 2;
            pixels = imageContext.createImageData(columns - 2, rows - 2);
            restart();
        }
        draw();
    }

    function resizeInk() {
        if (!ink || !lab.width) return;
        const detail = Math.min(window.devicePixelRatio || 1, 1.5) * inkQuality;
        ink.resize(Math.round(lab.width * detail), Math.round(lab.height * detail));
    }

    // A fumaça sobe pela tinta da grade, então ali ela é levada também
    const cellInk = () => !ink || scene() === 'smoke';

    function clear() {
        if (ink) ink.clear();
        const size = columns * rows;
        const grid = () => new Float32Array(size);
        [vx, vy, nextVx, nextVy, fixedX, fixedY, pressure, divergence, share, curl, base, moved, returned] = Array.from({ length: 13 }, grid);
        [kind, freeX, freeY] = Array.from({ length: 3 }, () => new Uint8Array(size));
        dye = [grid(), grid(), grid(), grid()]; // O último é rascunho
        [ahead, back] = [0, 1].map(() => ({ corner: new Int32Array(size), right: grid(), down: grid() }));
        leaves = Array.from({ length: lab.width < 500 ? LEAVES / 2 : LEAVES }, newLeaf);
    }

    // Diz o que é parede e com que velocidade cada parede se mexe
    function build() {
        const tunnel = scene() === 'tunnel';
        const flow = tunnel ? wind() : 0;
        for (let j = 0; j < rows; j++) {
            for (let i = 0; i < columns; i++) {
                const index = j * columns + i;
                const edge = i === 0 || j === 0 || i === columns - 1 || j === rows - 1;
                kind[index] = edge ? WALL : FLUID;
                if (tunnel && i === columns - 1 && j > 0 && j < rows - 1) kind[index] = OPEN;
                const corner = (i === 0 || i === columns - 1) && (j === 0 || j === rows - 1);
                if (scene() === 'smoke' && edge && !corner && j < rows - 1) kind[index] = OPEN; // Só o chão é fechado
                if (!edge && tunnel && inside(i + 0.5, j + 0.5)) kind[index] = WALL;
            }
        }
        for (let j = 0; j < rows; j++) {
            for (let i = 0; i < columns; i++) {
                const index = j * columns + i;
                const outer = i <= 1 || j === 0 || j === rows - 1;
                freeX[index] = i > 0 && kind[index] && kind[index - 1] ? 1 : 0;
                freeY[index] = j > 0 && kind[index] && kind[index - columns] ? 1 : 0;
                fixedX[index] = outer ? flow : obstacle.speedX * (tunnel ? 1 : 0); // O ar entra pela esquerda
                fixedY[index] = i === 0 || i === columns - 1 || j <= 1 || j === rows - 1 ? 0 : obstacle.speedY * (tunnel ? 1 : 0);
                let around = 0;
                if (kind[index] === FLUID) {
                    [index - 1, index + 1, index - columns, index + columns].forEach((next) => { if (kind[next]) around++; });
                } else {
                    pressure[index] = 0;
                }
                share[index] = around ? 1 / around : 0;
            }
        }
        hold();
    }

    // Nas paredes, a velocidade é a da parede
    function hold() {
        for (let index = 0; index < vx.length; index++) {
            if (!freeX[index]) vx[index] = fixedX[index];
            if (!freeY[index]) vy[index] = fixedY[index];
        }
    }

    // ---------- Obstáculo ----------
    // Meia espessura de um perfil de asa (NACA de quatro dígitos), de 0 a 1 no comprimento
    const profile = (x, thickness) => 5 * thickness
        * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x ** 2 + 0.2843 * x ** 3 - 0.1036 * x ** 4);
    const BODIES = {
        circle: { radius: 0.12 },
        wing: { length: 0.62, thickness: 0.15 },
        square: { half: 0.11 },
        drop: { length: 0.5, thickness: 0.42 } // A gota é uma asa bem gorda
    };
    const tilt = () => (shapeSelect.value === 'wing' ? lab.value('angle') * Math.PI / 180 : 0);

    function inside(x, y) {
        const { radius, half, length, thickness } = BODIES[shapeSelect.value];
        const dx = (x - 1 - obstacle.x * (columns - 2)) / rows;
        const dy = (y - 1 - obstacle.y * (rows - 2)) / rows;
        if (radius) return dx * dx + dy * dy < radius * radius;
        if (half) return Math.abs(dx) < half && Math.abs(dy) < half;
        const [cos, sin] = [Math.cos(tilt()), Math.sin(tilt())];
        const along = (dx * cos + dy * sin) / length + 0.4;
        return along > 0 && along < 1 && Math.abs(dy * cos - dx * sin) / length < profile(along, thickness);
    }

    function drawObstacle() {
        const { radius, half, length, thickness } = BODIES[shapeSelect.value];
        const unit = rows / (rows - 2) * lab.height;
        ctx.save();
        ctx.translate(obstacle.x * lab.width, obstacle.y * lab.height);
        ctx.rotate(tilt());
        ctx.beginPath();
        if (radius) ctx.arc(0, 0, radius * unit, 0, TURN);
        else if (half) ctx.rect(-half * unit, -half * unit, half * 2 * unit, half * 2 * unit);
        else {
            for (let i = 0; i <= 80; i++) {
                const along = Math.abs(1 - i / 40) ** 2; // Mais pontos na frente, que é redonda
                ctx.lineTo((along - 0.4) * length * unit, profile(along, thickness) * length * unit * (i < 40 ? -1 : 1));
            }
        }
        ctx.closePath();
        ctx.fillStyle = '#3a4652';
        ctx.strokeStyle = '#cfd6dd';
        ctx.lineWidth = 2.5;
        ctx.fill();
        ctx.stroke();
        ctx.restore();
    }

    // Vai até o ponteiro com um limite, porque um salto daria um soco no ar
    function moveObstacle(elapsed) {
        const before = [obstacle.x, obstacle.y];
        if (drag) {
            const limit = 1.2 * elapsed;
            const near = (from, to) => from + Math.min(Math.max(to - from, -limit), limit);
            obstacle.x = Math.min(Math.max(near(obstacle.x, drag.x), 0.15), 0.8);
            obstacle.y = Math.min(Math.max(near(obstacle.y, drag.y), 0.2), 0.8);
        }
        const speedX = (obstacle.x - before[0]) * columns / elapsed;
        const speedY = (obstacle.y - before[1]) * rows / elapsed;
        if (!speedX && !speedY && !obstacle.speedX && !obstacle.speedY) return;
        Object.assign(obstacle, { speedX, speedY });
        build();
    }

    // ---------- Tinta e empurrão ----------
    // x e y vão de 0 a 1; a força é em alturas da tela por segundo
    function push(x, y, forceX, forceY, color, amount) {
        const centerX = x * (columns - 2) + 0.5;
        const centerY = y * (rows - 2) + 0.5;
        const radius = Math.max(columns, rows) * 0.035;
        const reach = Math.ceil(radius * 2.5);
        if (ink && amount) ink.splat(x, y, radius / (columns - 2), radius / (rows - 2), color, amount);
        for (let j = Math.max(1, Math.floor(centerY - reach)); j <= Math.min(rows - 2, centerY + reach); j++) {
            for (let i = Math.max(1, Math.floor(centerX - reach)); i <= Math.min(columns - 2, centerX + reach); i++) {
                const weight = Math.exp(-((i - centerX) ** 2 + (j - centerY) ** 2) / (radius * radius));
                const index = j * columns + i;
                if (freeX[index]) vx[index] += forceX * rows * weight;
                if (freeY[index]) vy[index] += forceY * rows * weight;
                if (!amount || !cellInk() || kind[index] !== FLUID) continue;
                for (let c = 0; c < 3; c++) dye[c][index] += (color[c] - dye[c][index]) * Math.min(amount * weight, 1);
            }
        }
    }

    function splash(x, y, angle) {
        const force = 0.9 * lab.value('force') / 100;
        push(x, y, Math.cos(angle) * force, Math.sin(angle) * force, COLORS[splashes % COLORS.length], scene() === 'free' ? 1 : 0);
        splashes++;
    }

    function randomSplash() {
        const x = 0.15 + Math.random() * 0.7;
        const y = 0.2 + Math.random() * 0.6;
        // Aponta mais ou menos para o centro, para não morrer na borda
        splash(x, y, Math.atan2(0.5 - y, 0.5 - x) + (Math.random() - 0.5) * 1.5);
    }

    // ---------- Cenas ----------
    function restart() {
        clear();
        time = 0;
        idle = 0;
        splashes = 0;
        build();
        if (scene() === 'tunnel') {
            vx.fill(wind());
            for (let index = 0; index < vy.length; index++) vy[index] = 0;
            hold();
        }
        if (scene() === 'mix' && ink) ink.clear(GOLD, BLUE);
        if (scene() === 'mix' && !ink) {
            for (let j = 1; j < rows - 1; j++) {
                for (let i = 1; i < columns - 1; i++) {
                    const color = i < columns / 2 ? GOLD : BLUE;
                    for (let c = 0; c < 3; c++) dye[c][j * columns + i] = color[c];
                }
            }
        }
        // Já aparece em movimento, mesmo pausado
        for (let i = 0; i < 50; i++) {
            if (scene() === 'free' && i % 8 === 0 && i < 40) { // Jatos dos lados, que se encontram no meio
                push(0.2, 0.4, 0.95, 0.15, BLUE, 1);
                push(0.8, 0.6, -0.95, -0.15, GOLD, 1);
            }
            if (scene() === 'mix' && i < 12) {
                push(0.5, 0.3, 0.18, 0, WHITE, 0);
                push(0.5, 0.7, -0.18, 0, WHITE, 0);
            }
            step(1 / 50);
        }
    }

    // A grade pode recomeçar sozinha, ao mudar de tamanho; aí o obstáculo fica onde a pessoa deixou
    function reset() {
        obstacle = { x: 0.27, y: 0.5, speedX: 0, speedY: 0 };
        drag = null;
        restart();
        draw();
    }

    // O que cada cena faz o tempo todo
    function feed(elapsed) {
        time += elapsed;
        if (scene() === 'tunnel') {
            // Fios de fumaça, como em um túnel de verdade
            const stripe = rows / 15;
            for (let j = 1; j < rows - 1 && !ink; j++) {
                const band = Math.floor(j / stripe);
                const on = j / stripe - band > 0.3 && j / stripe - band < 0.8;
                for (let i = 0; i < 3; i++) {
                    for (let c = 0; c < 3; c++) dye[c][j * columns + i] = on ? COLORS[band % 3][c] : 0;
                }
            }
            // Um sopro bem leve quebra a simetria, como sempre acontece no ar de verdade
            const index = Math.floor(rows / 2) * columns + 4;
            if (freeY[index]) vy[index] += wind() * 0.05 * Math.sin(time * 7);
        }
        if (scene() === 'smoke') {
            const lift = rows * 1.6 * elapsed / 255;
            const hot = dye[0];
            for (let index = columns * 2; index < vy.length - columns; index++) {
                if (freeY[index]) vy[index] -= (hot[index] + hot[index - columns]) / 2 * lift;
            }
            push(0.5 + 0.012 * Math.sin(time * 2.3), 0.93, 0.03 * Math.sin(time * 5.1), 0, GOLD, 0.35);
        }
    }

    // ---------- Física ----------
    // Para onde olhar atrás (ou à frente) de cada célula
    function trace(target, elapsed) {
        const [width, height, speedX, speedY] = [columns, rows, vx, vy];
        const { corner, right, down } = target;
        for (let j = 1; j < height - 1; j++) {
            for (let i = 1; i < width - 1; i++) {
                const index = j * width + i;
                let x = i - (speedX[index] + speedX[index + 1]) / 2 * elapsed;
                let y = j - (speedY[index] + speedY[index + width]) / 2 * elapsed;
                x = x < 0.5 ? 0.5 : x > width - 1.5 ? width - 1.5 : x;
                y = y < 0.5 ? 0.5 : y > height - 1.5 ? height - 1.5 : y;
                const left = x | 0;
                const top = y | 0;
                corner[index] = top * width + left;
                right[index] = x - left;
                down[index] = y - top;
            }
        }
    }

    function gather(target, source, { corner, right, down }) {
        const width = columns; // Cópias locais: o navegador faz a conta bem mais rápido
        for (let j = 1; j < rows - 1; j++) {
            for (let index = j * width + 1, end = index + width - 2; index < end; index++) {
                const from = corner[index];
                const a = right[index];
                const b = down[index];
                target[index] = (source[from] * (1 - a) + source[from + 1] * a) * (1 - b)
                    + (source[from + width] * (1 - a) + source[from + width + 1] * a) * b;
            }
        }
    }

    // Leva a tinta. Só ir borra tudo; por isso ela vai, volta e corrige metade do erro (método de MacCormack)
    function carryDye(elapsed) {
        const [width, height] = [columns, rows];
        const { corner } = ahead;
        const seconds = scene() === 'free' ? lab.value('life') : { tunnel: 12, smoke: 2.4, mix: Infinity }[scene()];
        const fade = Math.exp(-elapsed / seconds);
        if (ink) ink.move({ vx, vy, columns, rows }, elapsed, fade, scene() === 'tunnel' ? 15 : 0);
        if (!cellInk()) return;
        trace(ahead, elapsed);
        trace(back, -elapsed);
        for (let c = 0; c < (ink ? 1 : 3); c++) {
            const source = dye[c];
            const target = dye[3];
            edges(source);
            gather(moved, source, ahead);
            edges(moved);
            gather(returned, moved, back);
            for (let j = 1; j < height - 1; j++) {
                for (let index = j * width + 1, end = index + width - 2; index < end; index++) {
                    const from = corner[index];
                    let low = source[from];
                    let high = low;
                    for (let k = 1; k < 4; k++) {
                        const near = source[from + (k & 1) + (k >> 1) * width];
                        if (near < low) low = near;
                        if (near > high) high = near;
                    }
                    const value = moved[index] + (source[index] - returned[index]) / 2;
                    target[index] = kind[index] === FLUID ? fade * (value < low ? low : value > high ? high : value) : 0;
                }
            }
            dye[c] = target;
            dye[3] = source;
        }
    }

    // Na borda, a tinta repete a da célula vizinha
    function edges(field) {
        for (let j = 0; j < rows; j++) {
            field[j * columns] = field[j * columns + 1];
            field[j * columns + columns - 1] = field[j * columns + columns - 2];
        }
        for (let i = 0; i < columns; i++) {
            field[i] = field[columns + i];
            field[(rows - 1) * columns + i] = field[(rows - 2) * columns + i];
        }
    }

    function sample(field, x, y) {
        x = x < 0 ? 0 : x > columns - 1.001 ? columns - 1.001 : x;
        y = y < 0 ? 0 : y > rows - 1.001 ? rows - 1.001 : y;
        const left = x | 0;
        const top = y | 0;
        const a = x - left;
        const b = y - top;
        const from = top * columns + left;
        return (field[from] * (1 - a) + field[from + 1] * a) * (1 - b)
            + (field[from + columns] * (1 - a) + field[from + columns + 1] * a) * b;
    }

    // A velocidade também é levada pela corrente
    function carrySpeed(elapsed) {
        for (let j = 1; j < rows; j++) {
            for (let i = 1; i < columns; i++) {
                const index = j * columns + i;
                if (freeX[index]) {
                    const cross = (vy[index] + vy[index - 1] + (j < rows - 1 ? vy[index + columns] + vy[index + columns - 1] : 0)) / 4;
                    nextVx[index] = sample(vx, i - vx[index] * elapsed, j - cross * elapsed);
                }
                if (freeY[index]) {
                    const cross = (vx[index] + vx[index - columns] + (i < columns - 1 ? vx[index + 1] + vx[index - columns + 1] : 0)) / 4;
                    nextVy[index] = sample(vy, i - cross * elapsed, j - vy[index] * elapsed);
                }
            }
        }
        [vx, nextVx] = [nextVx, vx];
        [vy, nextVy] = [nextVy, vy];
        hold();
        // Nas saídas, o que passou continua igual
        if (scene() === 'tunnel') for (let j = 1; j < rows; j++) vy[j * columns + columns - 1] = vy[j * columns + columns - 2];
        if (scene() === 'smoke') {
            for (let i = 1; i < columns; i++) vx[i] = vx[columns + i];
            for (let j = 1; j < rows; j++) {
                vy[j * columns] = vy[j * columns + 1];
                vy[j * columns + columns - 1] = vy[j * columns + columns - 2];
            }
        }
    }

    function measureCurl() {
        const [width, height, speedX, speedY, spin] = [columns, rows, vx, vy, curl];
        for (let j = 1; j < height; j++) {
            for (let i = 1; i < width; i++) {
                const index = j * width + i;
                spin[index] = speedY[index] - speedY[index - 1] - speedX[index] + speedX[index - width];
            }
        }
    }

    // A grade apaga redemoinhos pequenos cedo demais; aqui eles recebem de volta um pouco da força
    function keepSwirls(elapsed) {
        const [width, height, speedX, speedY, spin] = [columns, rows, vx, vy, curl];
        const amount = 5 * elapsed;
        for (let j = 6; j < height - 6; j++) { // Longe das bordas, onde ele só criaria tremidos
            for (let i = 6; i < width - 6; i++) {
                const index = j * width + i;
                const slopeX = Math.abs(spin[index + 1]) - Math.abs(spin[index - 1]);
                const slopeY = Math.abs(spin[index + width]) - Math.abs(spin[index - width]);
                const size = Math.sqrt(slopeX * slopeX + slopeY * slopeY) + 0.01;
                if (freeX[index]) speedX[index] += slopeY / size * spin[index] * amount;
                if (freeY[index]) speedY[index] -= slopeX / size * spin[index] * amount;
            }
        }
    }

    // Um líquido grosso: cada ponto arrasta os vizinhos, e as diferenças somem
    function thicken(field, free, amount) {
        const [width, height] = [columns, rows];
        base.set(field);
        const total = 1 / (1 + 4 * amount);
        for (let k = 0; k < 28; k++) { // Em xadrez, como na pressão
            for (let j = 1; j < height - 1; j++) {
                for (let index = j * width + 1 + (j + k) % 2, end = j * width + width - 1; index < end; index += 2) {
                    if (!free[index]) continue;
                    field[index] = (base[index] + amount * (field[index - 1] + field[index + 1] + field[index - width] + field[index + width])) * total;
                }
            }
        }
    }

    // Um líquido não se comprime: o que entra em uma célula tem que sair dela
    function balance() {
        const [width, height, speedX, speedY, force, extra, part] = [columns, rows, vx, vy, pressure, divergence, share];
        for (let j = 1; j < height - 1; j++) {
            for (let index = j * width + 1, end = index + width - 2; index < end; index++) {
                extra[index] = speedX[index + 1] - speedX[index] + speedY[index + width] - speedY[index];
            }
        }
        // Em xadrez: primeiro as casas de uma cor, depois as da outra. Assim nenhuma espera a vizinha
        for (let k = 0; k < PRESSURE_STEPS * 2; k++) {
            for (let j = 1; j < height - 1; j++) {
                for (let index = j * width + 1 + (j + k) % 2, end = j * width + width - 1; index < end; index += 2) {
                    if (!part[index]) continue; // Nas paredes e saídas, a pressão é zero e não entra na conta
                    const value = (force[index - 1] + force[index + 1]
                        + force[index - width] + force[index + width] - extra[index]) * part[index];
                    force[index] += 1.7 * (value - force[index]); // Passar um pouco do ponto chega antes
                }
            }
        }
        for (let j = 1; j < height; j++) {
            for (let i = 1; i < width; i++) {
                const index = j * width + i;
                if (freeX[index]) speedX[index] -= force[index] - force[index - 1];
                if (freeY[index]) speedY[index] -= force[index] - force[index - width];
            }
        }
    }

    function step(elapsed) {
        feed(elapsed);
        carrySpeed(elapsed);
        const thick = LIQUIDS[liquidSelect.value] * rows * rows * elapsed;
        measureCurl();
        if (thick) {
            thicken(vx, freeX, thick);
            thicken(vy, freeY, thick);
        } else {
            keepSwirls(elapsed);
        }
        balance();
        carryDye(elapsed);
    }

    // ---------- Folhinhas ----------
    function newLeaf() {
        return { x: 1 + Math.random() * (columns - 2), y: 1 + Math.random() * (rows - 2), age: Math.random() * 3 };
    }

    function moveLeaves(elapsed) {
        leaves.forEach((leaf, index) => {
            leaf.speedX = sample(vx, leaf.x, leaf.y - 0.5);
            leaf.speedY = sample(vy, leaf.x - 0.5, leaf.y);
            leaf.x += leaf.speedX * elapsed;
            leaf.y += leaf.speedY * elapsed;
            leaf.age += elapsed;
            const out = leaf.x < 1 || leaf.y < 1 || leaf.x > columns - 1 || leaf.y > rows - 1;
            if (out || leaf.age > 3.5 || kind[(leaf.y | 0) * columns + (leaf.x | 0)] !== FLUID) {
                leaves[index] = newLeaf();
                leaves[index].age = 0;
                if (scene() === 'tunnel' && out) leaves[index].x = 1.5;
            }
        });
    }

    // ---------- Desenho ----------
    // Do parado ao rápido: escuro, azul, branco e dourado
    const HEAT = [[20, 32, 48], [45, 105, 185], [150, 200, 240], [255, 250, 235], [255, 205, 90]];
    const heat = Array.from({ length: 256 }, (_, value) => {
        const place = value / 255 * (HEAT.length - 1);
        const from = Math.min(Math.floor(place), HEAT.length - 2);
        return HEAT[from].map((channel, c) => channel + (HEAT[from + 1][c] - channel) * (place - from));
    });
    const fastest = () => (scene() === 'tunnel' ? wind() * 1.7 + 0.01 : rows * 0.55);

    function paintCells() {
        const view = viewSelect.value;
        const [red, green, blue] = dye;
        const { data } = pixels;
        const scale = view === 'speed' ? 255 / fastest() : 255 * 5 / fastest();
        let pixel = 0;
        for (let j = 1; j < rows - 1; j++) {
            for (let i = 1; i < columns - 1; i++, pixel += 4) {
                const index = j * columns + i;
                if (view === 'speed') {
                    const speed = Math.hypot(vx[index] + vx[index + 1], vy[index] + vy[index + columns]) / 2;
                    const color = heat[Math.min(speed * scale, 255) | 0];
                    data[pixel] = color[0];
                    data[pixel + 1] = color[1];
                    data[pixel + 2] = color[2];
                    data[pixel + 3] = kind[index] === FLUID ? 255 : 0;
                } else if (view === 'spin') {
                    const color = curl[index] > 0 ? GOLD : BLUE;
                    data[pixel] = color[0];
                    data[pixel + 1] = color[1];
                    data[pixel + 2] = color[2];
                    data[pixel + 3] = Math.min(Math.max(Math.abs(curl[index]) * scale - 14, 0), 255);
                } else {
                    // A cor fica sempre viva; a quantidade de tinta vira transparência
                    const strongest = Math.max(red[index], green[index], blue[index], 0.001);
                    data[pixel] = red[index] / strongest * 255;
                    data[pixel + 1] = green[index] / strongest * 255;
                    data[pixel + 2] = blue[index] / strongest * 255;
                    const amount = 1 - strongest / 255;
                    data[pixel + 3] = 255 * (1 - amount * amount); // Realça a tinta fraca
                }
            }
        }
        imageContext.putImageData(pixels, 0, 0);
        // Ampliar de uma vez deixa as células à mostra. Dobrando aos poucos, as curvas ficam lisas
        const smooth = larger.reduce((from, to) => {
            if (to.width !== from.width * 2 || to.height !== from.height * 2) {
                to.width = from.width * 2;
                to.height = from.height * 2;
            }
            const context = to.getContext('2d');
            context.clearRect(0, 0, to.width, to.height);
            context.drawImage(from, 0, 0, to.width, to.height);
            return to;
        }, image);
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(smooth, 0, 0, lab.width, lab.height);
    }

    function drawLeaves() {
        const unitX = lab.width / (columns - 2);
        const unitY = lab.height / (rows - 2);
        const limit = fastest();
        ctx.lineCap = 'round';
        ctx.lineWidth = 2;
        // Agrupadas por velocidade, para desenhar em poucos traços
        [[0, 0.3, '#4d7fae'], [0.3, 0.66, '#8fc1ee'], [0.66, 9e9, '#ffd97a']].forEach(([from, to, color]) => {
            ctx.beginPath();
            leaves.forEach(({ x, y, speedX = 0, speedY = 0 }) => {
                const speed = Math.hypot(speedX, speedY);
                if (speed / limit < from || speed / limit >= to) return;
                const long = Math.min(0.09, 22 / (speed + 1) / unitX + 0.01);
                ctx.moveTo((x - 1) * unitX, (y - 1) * unitY);
                ctx.lineTo((x - 1 - speedX * long) * unitX - 1, (y - 1 - speedY * long) * unitY);
            });
            ctx.strokeStyle = color;
            ctx.stroke();
        });
    }

    function drawFlame() {
        const [x, y] = [lab.width / 2, lab.height];
        const size = lab.height * 0.1 * (1 + 0.06 * Math.sin(time * 11));
        [['#ff9a4d', 1], ['#ffe9b0', 0.55]].forEach(([color, part]) => {
            ctx.beginPath();
            for (let i = -16; i <= 16; i++) { // Da base esquerda à ponta, e da ponta à base direita
                const down = Math.abs(i) / 16; // 0 na ponta, 1 na base
                const half = size * part * (0.2 * down + 0.7 * down * (1 - down));
                ctx.lineTo(x + Math.sign(i) * half + Math.sin(time * 6) * 3 * (1 - down), y - size * part * (1 - down));
            }
            ctx.closePath();
            ctx.fillStyle = color;
            ctx.fill();
        });
    }

    function draw() {
        ctx.clearRect(0, 0, lab.width, lab.height);
        if (viewSelect.value === 'leaves') drawLeaves();
        else if (viewSelect.value === 'ink' && ink) ctx.drawImage(ink.render(), 0, 0, lab.width, lab.height);
        else paintCells();
        if (scene() === 'smoke') drawFlame();
        if (scene() === 'tunnel') drawObstacle();
    }

    function frame(passed) {
        const elapsed = Math.min(Math.max(passed, 0.001), 1 / 30); // O primeiro quadro pode vir negativo
        const begin = performance.now();
        idle += elapsed;
        if (idle > IDLE_TIME && scene() === 'free') {
            idle = 0;
            randomSplash();
        }
        if (scene() === 'tunnel') moveObstacle(elapsed);
        step(elapsed);
        if (viewSelect.value === 'leaves') moveLeaves(elapsed);
        draw();
        // Em um aparelho lento, a grade diminui, para o movimento não engasgar
        slowness += (performance.now() - begin - slowness) * 0.03;
        if (slowness > 14 && quality > 0.6) {
            quality *= 0.75;
            slowness = 0;
            resize();
        }
        // Se a placa de vídeo não acompanha, a tinta perde detalhe; se nem assim, volta para a grade
        wait += (Math.max(passed, 0) - wait) * 0.03;
        if (ink && viewSelect.value === 'ink' && wait > 0.04) {
            wait = 0;
            if (inkQuality > 0.6) {
                inkQuality *= 0.75;
                resizeInk();
            } else {
                dropInk();
            }
        }
    }

    function dropInk() {
        ink = null;
        restart();
        draw();
    }
    // O navegador pode tomar a placa de vídeo de volta
    if (ink) ink.canvas.addEventListener('webglcontextlost', dropInk);

    // ---------- Controles ----------
    const fingerOn = () => fingerButton.getAttribute('aria-pressed') === 'true';

    // Cada cena mostra só o que usa
    function showControls() {
        document.querySelectorAll('[data-scenes]').forEach((element) => {
            element.hidden = !element.dataset.scenes.split(' ').includes(scene());
        });
        byId('angle-box').hidden = scene() !== 'tunnel' || shapeSelect.value !== 'wing';
        fingerButton.hidden = !window.matchMedia('(any-pointer: coarse)').matches;
    }

    // Com o mouse basta passar por cima. No toque, arrastar rola a página, a não ser com o botão ligado
    let last = null;
    const place = (event) => {
        const { x, y } = lab.point(event);
        return { x: x / lab.width, y: y / lab.height };
    };
    const follows = (event) => event.pointerType === 'mouse' || fingerOn();
    let handled = false; // O gesto já fez o serviço do clique

    canvas.addEventListener('pointerdown', (event) => {
        handled = false;
        if (!follows(event) || event.button !== 0) return;
        const point = place(event);
        last = event.pointerType === 'mouse' ? last : null;
        const near = Math.hypot((point.x - obstacle.x) * lab.width, (point.y - obstacle.y) * lab.height) < lab.height * 0.2;
        if (scene() !== 'tunnel' || !near || lab.paused) return;
        drag = { x: point.x, y: point.y, fromX: point.x - obstacle.x, fromY: point.y - obstacle.y, pointer: event.pointerId };
        drag.x -= drag.fromX;
        drag.y -= drag.fromY;
        handled = true;
        canvas.setPointerCapture(event.pointerId);
    });
    canvas.addEventListener('pointermove', (event) => {
        if (!follows(event) || lab.paused) return;
        const point = place(event);
        if (drag) {
            if (event.pointerId !== drag.pointer) return;
            drag.x = point.x - drag.fromX;
            drag.y = point.y - drag.fromY;
            return;
        }
        if (last) {
            const force = 11 * lab.value('force') / 100;
            const limit = (value) => Math.min(Math.max(value * force, -1.2), 1.2);
            push(point.x, point.y, limit((point.x - last.x) * lab.width / lab.height), limit(point.y - last.y),
                COLORS[Math.floor(performance.now() / 1500) % COLORS.length], scene() === 'free' ? 0.4 : 0);
            idle = 0;
            if (event.pointerType !== 'mouse') handled = true;
        }
        last = point;
    });
    const release = () => {
        drag = null;
        last = null;
    };
    ['pointerup', 'pointercancel'].forEach((type) => canvas.addEventListener(type, release));
    canvas.addEventListener('pointerleave', () => { last = null; });
    canvas.addEventListener('click', (event) => {
        if (handled) return;
        const { x, y } = place(event);
        splash(x, y, Math.random() * TURN);
        idle = 0;
        draw();
    });

    function setScene(value) {
        sceneSelect.value = value;
        showControls();
        reset();
    }

    function setFinger(on) {
        fingerButton.setAttribute('aria-pressed', String(on));
        canvas.style.touchAction = on ? 'none' : '';
    }

    sceneSelect.addEventListener('change', () => setScene(scene()));
    viewSelect.addEventListener('change', draw);
    shapeSelect.addEventListener('change', () => {
        showControls();
        build();
        draw();
    });
    ['angle', 'wind'].forEach((id) => byId(id).addEventListener('input', () => {
        build();
        draw();
    }));
    fingerButton.addEventListener('click', () => {
        setFinger(!fingerOn());
        if (fingerOn()) canvas.scrollIntoView({ block: 'nearest' }); // O quadro fica acima dos botões
    });
    byId('splash').addEventListener('click', () => {
        randomSplash();
        idle = 0;
        draw();
    });
    byId('clear').addEventListener('click', reset);

    // Botões da explicação: cena, jeito de ver, líquido e obstáculo
    document.querySelectorAll('[data-try]').forEach((button) => button.addEventListener('click', () => {
        const [newScene, view, liquid, shape] = button.dataset.try.split(' ');
        canvas.scrollIntoView({ block: 'nearest' }); // No celular, o quadro está longe
        viewSelect.value = view;
        liquidSelect.value = liquid;
        if (shape) shapeSelect.value = shape;
        if (shape === 'wing') lab.setValue('angle', 12);
        setScene(newScene);
    }));

    showControls();
    lab.start();
})();
