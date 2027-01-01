// Figuras que explicam os fluidos. Usa js/lab/figuras.js.
(function () {
    const TURN = Math.PI * 2;
    const BLUE = '#8fc1ee';
    const GOLD = '#ffd97a';
    const WHITE = '#f1f3f5';
    const MUTED = '#b9c0c7';
    const RED = '#ff8f80';

    const mix = (from, to, part) => from + (to - from) * part;

    function dot(ctx, x, y, radius, color) {
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, TURN);
        ctx.fillStyle = color;
        ctx.fill();
    }

    function arrow(ctx, x, y, toX, toY, color) {
        const long = Math.hypot(toX - x, toY - y);
        if (long < 2) return;
        const angle = Math.atan2(toY - y, toX - x);
        const head = Math.min(9, long * 0.6);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(toX, toY);
        [2.6, -2.6].forEach((turn) => {
            ctx.moveTo(toX, toY);
            ctx.lineTo(toX + Math.cos(angle + turn) * head, toY + Math.sin(angle + turn) * head);
        });
        ctx.strokeStyle = color;
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.stroke();
    }

    // Linha que passa por pontos, com value(x) dando a altura
    function curve(ctx, from, to, color, thick, value) {
        ctx.beginPath();
        for (let x = from; x <= to; x += 2) ctx.lineTo(x, value(x));
        ctx.strokeStyle = color;
        ctx.lineWidth = thick;
        ctx.stroke();
    }

    // ---------- Figura 1: sólido, líquido e gás ----------
    const GRAINS = Array.from({ length: 36 }, (_, index) => [index % 6, Math.floor(index / 6), index * 0.618034 % 1, index * 0.754878 % 1]);

    function drawStates(ctx, width, height, time) {
        const third = width / 3;
        const box = Math.min(third - 20, 170);
        const top = 34;
        const tall = height - 90;
        const grain = box / 18;
        ['Sólido', 'Líquido', 'Gás'].forEach((name, index) => {
            const left = third * index + (third - box) / 2;
            const free = figurePart(time, 0.6 + index * 0.4, 2);
            const across = Math.floor((box - 4) / (grain * 1.85)); // Quantos cabem lado a lado no fundo
            GRAINS.forEach(([column, row, a, b], place) => {
                const step = grain * 1.9;
                const x = left + box / 2 + (column - 2.5) * step;
                const solidY = top + tall - grain - (5 - row) * step; // O bloco já está no fundo
                let [toX, toY] = [x, solidY];
                if (index === 1) { // Escorre e ocupa o fundo todo
                    const line = Math.floor(place / across);
                    const spot = (place % across + (line % 2 ? 0.75 : 0.25)) / across;
                    toX = left + grain + spot * (box - grain * 2) + Math.sin(time * 2 + line) * 2;
                    toY = top + tall - grain - line * grain * 1.7 + Math.sin(time * 3 + spot * 6) * 1.5;
                }
                if (index === 2) {
                    toX = left + grain + (0.5 + 0.5 * Math.sin(a * 40 + time * (0.5 + b))) * (box - grain * 2);
                    toY = top + grain + (0.5 + 0.5 * Math.cos(b * 50 + time * (0.5 + a))) * (tall - grain * 2);
                }
                dot(ctx, mix(x, toX, free), mix(solidY, toY, free), grain * 0.85, [MUTED, BLUE, GOLD][index]);
            });
            ctx.beginPath();
            ctx.moveTo(left, top);
            ctx.lineTo(left, top + tall);
            ctx.lineTo(left + box, top + tall);
            ctx.lineTo(left + box, top);
            if (index === 2) ctx.closePath(); // O gás precisa de tampa
            ctx.strokeStyle = WHITE;
            ctx.lineWidth = 2.5;
            ctx.stroke();
            figureLabel(ctx, name, left + box / 2, height - 22, WHITE);
        });
    }

    // ---------- Figura 2: aperta, acelera ----------
    function drawPipe(ctx, width, height, time) {
        const middle = height * 0.44;
        const half = (x) => 74 - 48 * Math.exp(-(((x / width - 0.5) / 0.17) ** 2));
        // Tempo para chegar a cada ponto: no estreito, a velocidade sobe na mesma proporção
        const arrive = [0];
        for (let x = 1; x <= width; x++) arrive.push(arrive[x - 1] + half(x) / 74);
        const total = arrive[width | 0];
        const where = (moment) => arrive.findIndex((value) => value >= moment);
        ctx.fillStyle = 'rgba(91, 155, 213, 0.22)';
        ctx.beginPath();
        for (let x = 0; x <= width; x += 2) ctx.lineTo(x, middle - half(x));
        for (let x = width; x >= 0; x -= 2) ctx.lineTo(x, middle + half(x));
        ctx.fill();
        [-1, 1].forEach((side) => curve(ctx, 0, width, WHITE, 3, (x) => middle + half(x) * side));
        for (let i = 0; i < 14; i++) {
            const x = where((i / 14 * total + time * 55) % total);
            [-0.66, -0.22, 0.22, 0.66].forEach((row) => dot(ctx, x, middle + half(x) * row, 4, half(x) < 45 ? GOLD : BLUE));
        }
        const show = figurePart(time, 0.5, 0.8);
        arrow(ctx, width * 0.1, height - 52, width * 0.1 + 24 * show, height - 52, BLUE);
        arrow(ctx, width * 0.5 - 35, height - 52, width * 0.5 - 35 + 70 * show, height - 52, GOLD);
        arrow(ctx, width * 0.84, height - 52, width * 0.84 + 24 * show, height - 52, BLUE);
        figureLabel(ctx, 'devagar', width * 0.14, height - 20, BLUE);
        figureLabel(ctx, 'rápido', width * 0.5, height - 20, GOLD);
        figureLabel(ctx, 'devagar', width * 0.87, height - 20, BLUE);
    }

    // ---------- Figura 3: liso ou bagunçado ----------
    function drawKinds(ctx, width, height, time) {
        const left = 14;
        const right = width - 14;
        figureLabel(ctx, 'Devagar: liso', left, 26, BLUE, 'left');
        for (let i = 0; i < 5; i++) {
            const y = 48 + i * 18;
            curve(ctx, left, right, 'rgba(143, 193, 238, 0.55)', 2, () => y);
            for (let k = 0; k < 4; k++) dot(ctx, left + (k / 4 + time * 0.07) % 1 * (right - left), y, 4, BLUE);
        }
        figureLabel(ctx, 'Rápido: bagunçado', left, 170, GOLD, 'left');
        for (let i = 0; i < 5; i++) {
            const y = 196 + i * 18;
            const path = (x) => {
                const far = (x - left) / (right - left);
                const messy = 24 * far ** 1.4;
                const wave = Math.sin(far * 17 - time * 3 + i * 1.3) * 0.6 + Math.sin(far * 31 - time * 5 + i * 2.7) * 0.4;
                return Math.min(Math.max(y + messy * wave, 182), height - 8);
            };
            curve(ctx, left, right, 'rgba(255, 217, 122, 0.55)', 2, path);
            for (let k = 0; k < 4; k++) {
                const x = left + (k / 4 + time * 0.24 + i * 0.07) % 1 * (right - left);
                dot(ctx, x, path(x), 4, GOLD);
            }
        }
    }

    // ---------- Figura 4: a asa ----------
    function drawWing(ctx, width, height, time) {
        const long = Math.min(width * 0.42, 250);
        const front = width * 0.5 - long * 0.55;
        const middle = height * 0.46;
        const slope = 0.2;
        const thick = (part) => 5 * 0.15 * (0.2969 * Math.sqrt(part) - 0.126 * part - 0.3516 * part ** 2 + 0.2843 * part ** 3 - 0.1036 * part ** 4);
        const wingY = (part) => middle + (part - 0.35) * long * slope;
        // Depois da asa, o ar segue para baixo. As linhas mais distantes desviam menos
        const line = (row) => (x) => {
            const part = (x - front) / long;
            const near = Math.exp(-Math.abs(row) / 2.6);
            const rise = -26 * Math.exp(-(((part - 0.05) / 0.45) ** 2)) * near * (row < 0 ? 1 : 0.35);
            const fall = 46 * near / (1 + Math.exp(-(part - 0.85) * 5));
            let y = middle + row * 27 + rise + fall;
            if (part > 0 && part < 1) {
                const edge = wingY(part) + (row < 0 ? -1 : 1) * (thick(part) * long + 5);
                y = row < 0 ? Math.min(y, edge) : Math.max(y, edge);
            }
            return y;
        };
        [-3.5, -2.5, -1.5, -0.5, 0.5, 1.5, 2.5].forEach((row) => curve(ctx, 0, width, 'rgba(143, 193, 238, 0.45)', 2, line(row)));

        // Dois pedacinhos de ar saem juntos: o de cima chega antes
        const run = time < 6 ? time % 3 : 2.1;
        const speed = width / 2.9;
        const travel = (fast) => {
            const flat = run * speed;
            const over = Math.min(Math.max(flat - front, 0), long);
            return flat + over * (fast - 1);
        };
        dot(ctx, travel(1.3), line(-0.5)(travel(1.3)), 7, GOLD);
        dot(ctx, travel(0.9), line(0.5)(travel(0.9)), 7, WHITE);

        ctx.beginPath();
        for (let i = 0; i <= 60; i++) {
            const part = (1 - i / 30) ** 2;
            ctx.lineTo(front + part * long, wingY(part) + thick(part) * long * (i < 30 ? -1 : 1));
        }
        ctx.closePath();
        ctx.fillStyle = '#4a5560';
        ctx.strokeStyle = '#cfd6dd';
        ctx.lineWidth = 2.5;
        ctx.fill();
        ctx.stroke();

        const show = figurePart(time, 0.6, 0.9);
        const center = front + long * 0.35;
        arrow(ctx, center, middle - 34, center, middle - 34 - 62 * show, GOLD);
        const behind = Math.min(front + long * 1.3, width - 40);
        arrow(ctx, behind, middle + 64, behind + 8, middle + 64 + 46 * show, BLUE);
        figureLabel(ctx, 'a asa sobe', center, 26, GOLD);
        figureLabel(ctx, 'o ar desce', Math.min(behind, width - 50), height - 14, BLUE);
    }

    // ---------- Figura 5: a conta do computador ----------
    function drawSteps(ctx, width, height, time) {
        const narrow = width < 480;
        const third = width / 3;
        const cell = narrow ? 22 : 42;
        const size = cell * 4;
        const top = narrow ? 80 : 40;
        const alpha = 0.32;
        ['Empurra', 'Leva', 'Equilibra'].forEach((name, index) => {
            const left = third * index + (third - size) / 2;
            const part = figurePart(time, index * 2, 1.6);
            const square = (column, row, strength, color = '255, 217, 122') => {
                ctx.fillStyle = `rgba(${color}, ${strength})`;
                ctx.fillRect(left + column * cell, top + row * cell, cell, cell);
            };
            if (index === 1) { // A tinta muda de células
                [[1, 0.85], [2, 0.5]].forEach(([row, strength]) => {
                    square(0, row, strength * (1 - part));
                    square(1, row, strength * (1 - Math.abs(part * 2 - 1)));
                    square(2, row, strength * part * 0.75);
                    square(3, row, strength * part * 0.25);
                });
            }
            if (index === 2) square(1, 1, 0.55 * (1 - part), '255, 143, 128');
            ctx.beginPath();
            for (let line = 0; line <= 4; line++) {
                ctx.moveTo(left + line * cell, top);
                ctx.lineTo(left + line * cell, top + size);
                ctx.moveTo(left, top + line * cell);
                ctx.lineTo(left + size, top + line * cell);
            }
            ctx.strokeStyle = `rgba(143, 193, 238, ${alpha})`;
            ctx.lineWidth = 1.5;
            ctx.stroke();
            const at = (column, row) => [left + (column + 0.5) * cell, top + (row + 0.5) * cell];
            if (index < 2) {
                for (let row = 1; row < 3; row++) {
                    for (let column = 0; column < 4; column++) {
                        const [x, y] = at(column, row);
                        const long = cell * 0.32 * (index ? 1 : figurePart(time, 0.2 + column * 0.25, 0.7));
                        arrow(ctx, x - long, y, x + long, y, index ? 'rgba(143, 193, 238, 0.7)' : BLUE);
                    }
                }
            } else {
                // Entrava ar demais em uma célula; o que sobra sai pelos lados
                const [x, y] = [left + 1.5 * cell, top + 1.5 * cell];
                const reach = cell * 0.95;
                arrow(ctx, x - reach, y, x - cell * 0.35, y, BLUE);
                if (part < 0.5) arrow(ctx, x + reach, y, x + cell * 0.35, y, RED);
                else arrow(ctx, x + cell * 0.35, y, x + cell * 0.35 + cell * 0.6 * (part * 2 - 1), y, BLUE);
                arrow(ctx, x, y - cell * 0.35, x, y - cell * 0.35 - cell * 0.5 * part, BLUE);
                arrow(ctx, x, y + cell * 0.35, x, y + cell * 0.35 + cell * 0.5 * part, BLUE);
            }
            figureLabel(ctx, narrow ? name : `${index + 1}. ${name}`, left + size / 2, top + size + 34, WHITE);
        });
        if (!narrow) figureLabel(ctx, 'e tudo de novo, 60 vezes por segundo', width / 2, height - 14, MUTED);
        else figureLabel(ctx, 'e tudo de novo, sem parar', width / 2, height - 40, MUTED);
    }

    createFigures([
        ['fluid-states', drawStates, 6],
        ['fluid-pipe', drawPipe, 9],
        ['fluid-kinds', drawKinds, 9],
        ['fluid-wing', drawWing, 6.1],
        ['fluid-steps', drawSteps, 5.8]
    ]);
})();
