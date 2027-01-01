// Figuras que explicam o Jogo da Vida. Usa js/lab/figuras.js.
(function () {
    const BLUE = '#8fc1ee';
    const DEEP = '#4d8cc7';
    const WHITE = '#f1f3f5';
    const MUTED = '#b9c0c7';
    const GOLD = '#ffd97a';
    const RED = '#ffb4ab';

    function dot(ctx, x, y, radius, color) {
        if (radius <= 0) return;
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();
    }

    function grid(ctx, left, top, columns, rows, side) {
        ctx.beginPath();
        for (let x = 0; x <= columns; x++) {
            ctx.moveTo(left + x * side, top);
            ctx.lineTo(left + x * side, top + rows * side);
        }
        for (let y = 0; y <= rows; y++) {
            ctx.moveTo(left, top + y * side);
            ctx.lineTo(left + columns * side, top + y * side);
        }
        ctx.strokeStyle = 'rgba(185, 192, 199, 0.16)';
        ctx.lineWidth = 1;
        ctx.stroke();
    }

    // As gerações seguintes de um desenho, cada uma como um conjunto de "coluna,linha"
    function generations(start, amount) {
        const list = [new Set(start.map((place) => place.join()))];
        while (list.length <= amount) {
            const alive = list[list.length - 1];
            const neighbors = new Map();
            alive.forEach((key) => {
                const [x, y] = key.split(',').map(Number);
                for (let dy = -1; dy <= 1; dy++) {
                    for (let dx = -1; dx <= 1; dx++) {
                        if (dx || dy) neighbors.set(`${x + dx},${y + dy}`, (neighbors.get(`${x + dx},${y + dy}`) || 0) + 1);
                    }
                }
            });
            list.push(new Set([...neighbors].filter(([key, total]) => total === 3 || (total === 2 && alive.has(key))).map(([key]) => key)));
        }
        return list;
    }

    // Passa de uma geração à outra: quem nasce cresce, quem morre encolhe
    function drawCells(ctx, now, next, change, left, top, side) {
        new Set([...now, ...next]).forEach((key) => {
            const [x, y] = key.split(',').map(Number);
            const size = now.has(key) ? (next.has(key) ? 1 : 1 - change) : change;
            const color = now.has(key) ? (next.has(key) ? BLUE : DEEP) : WHITE;
            dot(ctx, left + (x + 0.5) * side, top + (y + 0.5) * side, side * 0.42 * size, color);
        });
    }

    // ---------- Figura 1: as regras ----------
    // Vizinhas em volta do centro, se o centro começa vivo, se termina vivo
    const CASES = [
        [[[0, 0]], true, false, 'Até 1 vizinha', 'morre sozinha'],
        [[[0, 0], [2, 1]], true, true, '2 ou 3', 'continua viva'],
        [[[0, 0], [2, 0], [0, 2], [2, 1]], true, false, '4 ou mais', 'morre apertada'],
        [[[1, 0], [0, 2], [2, 2]], false, true, 'Vazia com 3', 'nasce']
    ];

    function drawRules(ctx, width, height, time) {
        const across = width < 480 ? 2 : 4;
        const boxWidth = width / across;
        const boxHeight = height / (4 / across);
        const side = Math.min(boxWidth * 0.22, (boxHeight - 66) / 3);

        CASES.forEach(([neighbors, before, after, title, result], index) => {
            const start = index * 1.1;
            const left = boxWidth * (index % across + 0.5) - side * 1.5;
            const top = boxHeight * Math.floor(index / across) + (boxHeight - side * 3 - 48) / 2;
            const middle = left + side * 1.5;
            const change = figurePart(time, start + 0.9, 0.7);
            grid(ctx, left, top, 3, 3, side);
            neighbors.forEach(([x, y], order) => dot(ctx, left + (x + 0.5) * side, top + (y + 0.5) * side,
                side * 0.4 * figurePart(time, start + order * 0.12, 0.35), BLUE));
            const size = before ? (after ? 1 : 1 - change) : change;
            dot(ctx, middle, top + side * 1.5, side * 0.4 * size, before ? (after ? GOLD : RED) : WHITE);
            ctx.strokeStyle = GOLD; // A casa que está sendo julgada
            ctx.lineWidth = 2;
            ctx.strokeRect(left + side, top + side, side, side);
            figureLabel(ctx, title, middle, top + side * 3 + 24, WHITE);
            ctx.globalAlpha = change;
            figureLabel(ctx, result, middle, top + side * 3 + 45, after ? GOLD : RED);
            ctx.globalAlpha = 1;
        });
    }

    // ---------- Figura 2: o planador ----------
    const WALK = 12;
    const PACE = 0.65;
    const glider = generations([[1, 0], [2, 1], [0, 2], [1, 2], [2, 2]], WALK);

    function drawGlider(ctx, width, height, time) {
        const side = Math.min((height - 50) / 7, (width - 32) / 7);
        const left = (width - side * 7) / 2;
        const now = Math.min(Math.floor(time / PACE), WALK);
        const change = now === WALK ? 0 : figurePart(time, now * PACE + PACE * 0.5, PACE * 0.5);
        grid(ctx, left, 14, 7, 7, side);
        ctx.setLineDash([4, 4]);
        ctx.strokeStyle = MUTED; // Onde ele começou
        ctx.lineWidth = 1;
        ctx.strokeRect(left, 14, side * 3, side * 3);
        ctx.setLineDash([]);
        drawCells(ctx, glider[now], glider[Math.min(now + 1, WALK)], change, left, 14, side);
        figureLabel(ctx, `Geração ${now}`, width / 2, height - 14, now % 4 ? MUTED : GOLD); // A cada 4, o mesmo desenho
    }

    // ---------- Figura 3: dois planadores que se cancelam ----------
    const crossing = generations([[1, 0], [2, 1], [0, 2], [1, 2], [2, 2], [10, 4], [11, 5], [12, 3], [12, 5], [11, 4]], 40);
    const empty = crossing.findIndex((alive) => !alive.size);
    const PULSE = 0.24;

    function drawSignals(ctx, width, height, time) {
        const places = crossing.flatMap((alive) => [...alive].map((key) => key.split(',').map(Number)));
        const [xs, ys] = [0, 1].map((axis) => places.map((place) => place[axis]));
        const columns = Math.max(...xs) - Math.min(...xs) + 3;
        const rows = Math.max(...ys) - Math.min(...ys) + 3;
        const side = Math.min((width - 24) / columns, (height - 56) / rows);
        const left = (width - columns * side) / 2;
        const top = (height - 40 - rows * side) / 2;
        const now = Math.min(Math.floor(time / PULSE), empty);
        const change = now === empty ? 0 : figurePart(time, now * PULSE, PULSE);
        grid(ctx, left, top, columns, rows, side);
        const startX = left + (1 - Math.min(...xs)) * side;
        const startY = top + (1 - Math.min(...ys)) * side;
        // Rastro: por onde os dois passaram, até sumirem
        const passed = new Set(crossing.slice(0, now + 1).flatMap((alive) => [...alive]));
        passed.forEach((key) => {
            const [x, y] = key.split(',').map(Number);
            dot(ctx, startX + (x + 0.5) * side, startY + (y + 0.5) * side, side * 0.36, 'rgba(91, 155, 213, 0.2)');
        });
        drawCells(ctx, crossing[now], crossing[Math.min(now + 1, empty)], change, startX, startY, side);
        ctx.globalAlpha = figurePart(time, empty * PULSE, 0.5);
        figureLabel(ctx, 'sinal + sinal = nada', width / 2, height - 14, GOLD);
        ctx.globalAlpha = 1;
    }

    // ---------- Figura 4: fogo em uma floresta ----------
    const BURN = 6; // Segundos
    let forest = null;

    // Guarda em que passo cada árvore pega fogo; -1 = não pega, null = sem árvore
    function plant(columns, rows) {
        let seed = 7; // Sorteio repetível, para a figura ser sempre a mesma
        const random = () => {
            seed = seed * 16807 % 2147483647;
            return seed / 2147483647;
        };
        const trees = Array.from({ length: columns * rows }, () => (random() < 0.66 ? -1 : null));
        let burning = [];
        for (let y = 0; y < rows; y++) {
            if (trees[y * columns] === -1) {
                trees[y * columns] = 0;
                burning.push([0, y]);
            }
        }
        let step = 0;
        while (burning.length) {
            step++;
            const next = [];
            burning.forEach(([x, y]) => [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => {
                const [nearX, nearY] = [x + dx, y + dy];
                if (nearX < 0 || nearY < 0 || nearX >= columns || nearY >= rows || trees[nearY * columns + nearX] !== -1) return;
                trees[nearY * columns + nearX] = step;
                next.push([nearX, nearY]);
            }));
            burning = next;
        }
        return { columns, rows, trees, steps: step };
    }

    function drawFire(ctx, width, height, time) {
        const side = width < 480 ? 11 : 14;
        const columns = Math.floor((width - 16) / side);
        const rows = Math.floor((height - 16) / side);
        if (!forest || forest.columns !== columns || forest.rows !== rows) forest = plant(columns, rows);
        const left = (width - columns * side) / 2;
        const top = (height - rows * side) / 2;
        const now = (time - 0.6) / BURN * (forest.steps + 3);
        forest.trees.forEach((step, index) => {
            if (step === null) return;
            const age = now - step;
            const color = step < 0 || age < 0 ? '#4f8a45' : age < 1 ? '#ffe08a' : age < 2.5 ? '#f0883a' : '#4a3a34';
            dot(ctx, left + (index % columns + 0.5) * side, top + (Math.floor(index / columns) + 0.5) * side,
                side * (step >= 0 && age >= 2.5 ? 0.26 : 0.42), color);
        });
    }

    createFigures([
        ['life-rules', drawRules, 5.2],
        ['life-glider', drawGlider, WALK * PACE],
        ['life-signals', drawSignals, empty * PULSE + 0.6],
        ['life-fire', drawFire, BURN + 0.7]
    ]);
})();
