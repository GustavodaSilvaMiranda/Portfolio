// Figuras que explicam o som. Usa js/lab/figuras.js.
(function () {
    const TURN = Math.PI * 2;
    const BLUE = '#8fc1ee';
    const GOLD = '#ffd97a';
    const WHITE = '#f1f3f5';
    const MUTED = '#b9c0c7';

    function dot(ctx, x, y, radius, color) {
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, TURN);
        ctx.fillStyle = color;
        ctx.fill();
    }

    // value recebe o lugar, de 0 a 1, e devolve a altura, de -1 a 1
    function curve(ctx, left, width, middle, size, color, thick, value) {
        ctx.beginPath();
        for (let x = 0; x <= width; x++) ctx.lineTo(left + x, middle - value(x / width) * size);
        ctx.strokeStyle = color;
        ctx.lineWidth = thick;
        ctx.lineJoin = 'round';
        ctx.stroke();
    }

    // ---------- Figura 1: o ar vai e volta, o empurrão viaja ----------
    const PUFFS = Array.from({ length: 700 }, (_, index) => [(index * 0.618034) % 1, (index * 0.754878) % 1]);

    function drawAir(ctx, width, height, time) {
        const cycles = width < 480 ? 2 : 3.5;
        const turn = (x) => (x * cycles - time * 0.5) * TURN;
        const amount = 0.6 / (cycles * TURN);
        const top = 30;
        const size = height * 0.5;
        ctx.fillStyle = '#6f8ba6';
        PUFFS.slice(0, width < 480 ? 330 : 700).forEach(([x, y]) => {
            ctx.beginPath();
            ctx.arc((x + Math.cos(turn(x)) * amount) * width, top + y * size, 2, 0, TURN);
            ctx.fill();
        });
        // Um pontinho marcado, com o caminho dele
        const home = 0.5;
        const y = top + size / 2;
        ctx.strokeStyle = GOLD;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo((home - amount) * width, y + 18);
        ctx.lineTo((home + amount) * width, y + 18);
        ctx.stroke();
        dot(ctx, (home + Math.cos(turn(home)) * amount) * width, y, 7, GOLD);
        // Um empurrão, que atravessa o quadro
        const crest = (0.25 + time * 0.5) % Math.ceil(cycles) / cycles;
        ctx.beginPath();
        ctx.moveTo(crest * width, top + size + 8);
        ctx.lineTo(crest * width - 7, top + size + 20);
        ctx.lineTo(crest * width + 7, top + size + 20);
        ctx.fillStyle = BLUE;
        ctx.fill();
        figureLabel(ctx, 'o ar vai e volta', width * 0.27, height - 42, GOLD);
        figureLabel(ctx, 'o empurrão viaja', width * 0.73, height - 42, BLUE);
        curve(ctx, 0, width, height - 18, 11, 'rgba(143, 193, 238, 0.6)', 2, (x) => Math.sin(turn(x)));
    }

    // ---------- Figura 2: o que muda na onda ----------
    const KINDS = [['Grave', 1.5, 0.8, BLUE], ['Agudo', 6, 0.8, BLUE], ['Fraco', 3, 0.25, GOLD], ['Forte', 3, 0.95, GOLD]];

    function drawKinds(ctx, width, height, time) {
        const across = width < 480 ? 2 : 4;
        const boxWidth = width / across;
        const boxHeight = height / (4 / across);
        KINDS.forEach(([name, cycles, force, color], index) => {
            const left = boxWidth * (index % across) + 14;
            const middle = boxHeight * Math.floor(index / across) + (boxHeight - 30) / 2;
            const grow = figurePart(time, index * 0.5, 0.8);
            curve(ctx, left, boxWidth - 28, middle, Math.min((boxHeight - 50) / 2, 80) * force * grow, color, 2.5,
                (x) => Math.sin((x - time * 0.25) * cycles * TURN));
            figureLabel(ctx, name, left + boxWidth / 2 - 14, boxHeight * (Math.floor(index / across) + 1) - 14, WHITE);
        });
    }

    // ---------- Figura 3: ondas simples viram uma quadrada ----------
    const ADDED = [1, 3, 5, 7, 9, 11, 13, 15];

    function drawSum(ctx, width, height, time) {
        const parts = ADDED.map((_, index) => (index ? figurePart(time, index * 0.95, 0.7) : 1));
        const total = parts.filter((part) => part > 0.5).length;
        const wave = (n, x) => Math.sin(x * 2 * TURN * n) / n;
        const left = 16;
        const room = width - 32;
        ADDED.forEach((n, index) => {
            if (!parts[index]) return;
            ctx.globalAlpha = parts[index] * (index === total - 1 ? 0.95 : 0.3);
            curve(ctx, left, room, height * 0.24, 38, GOLD, 1.5, (x) => wave(n, x));
        });
        ctx.globalAlpha = 1;
        curve(ctx, left, room, height * 0.62, 50, BLUE, 3, (x) => ADDED.reduce((sum, n, index) => sum + wave(n, x) * parts[index], 0));
        figureLabel(ctx, total === 1 ? '1 onda simples' : `${total} ondas simples somadas`, width / 2, height - 16, WHITE);
    }

    // ---------- Figura 4: de quanto em quanto as ondas se encontram ----------
    const PAIRS = [['Oitava, 2 para 1', 2, 1], ['Quinta, 3 para 2', 3, 2], ['Semitom, 16 para 15', 16, 15]];

    function drawPairs(ctx, width, height, time) {
        const left = 14;
        const room = width - 28;
        PAIRS.forEach(([name, high, low], index) => {
            const row = height / 3 * index;
            const middle = row + height / 3 * 0.6;
            const show = figurePart(time, index * 1.6, 1.4);
            const cycles = 6; // Voltas da nota grave
            ctx.save();
            ctx.beginPath();
            ctx.rect(left - 8, row, (room + 16) * show, height / 3);
            ctx.clip();
            curve(ctx, left, room, middle, 22, BLUE, 2, (x) => Math.sin(x * cycles * TURN));
            curve(ctx, left, room, middle, 22, GOLD, 2, (x) => Math.sin(x * cycles * TURN * high / low));
            for (let turn = 0; turn <= cycles; turn += low) dot(ctx, left + turn / cycles * room, middle, 5, WHITE);
            ctx.restore();
            figureLabel(ctx, name, left, row + 20, index === 2 ? MUTED : WHITE, 'left');
        });
    }

    // ---------- Figura 5: cancelamento de ruído ----------
    const noise = (x) => (Math.sin(x * 21) + 0.7 * Math.sin(x * 37 + 1) + 0.5 * Math.sin(x * 58 + 2)) / 2.2;

    function drawCancel(ctx, width, height, time) {
        const gone = figurePart(time, 2.6, 1.6);
        const inverse = figurePart(time, 1, 1);
        const rows = [height * 0.2, height * 0.5, height * 0.82];
        const left = width < 480 ? 16 : 130;
        const room = width - left - 16;
        const names = ['Ruído de fora', 'Som do fone', 'O que se ouve'];
        const colors = [WHITE, GOLD, BLUE];
        const values = [
            (x) => noise(x + time * 0.12),
            (x) => -noise(x + time * 0.12) * inverse,
            (x) => noise(x + time * 0.12) * (1 - gone)
        ];
        rows.forEach((middle, index) => {
            curve(ctx, left, room, middle, height * 0.11, colors[index], 2.5, values[index]);
            if (width < 480) figureLabel(ctx, names[index], left, middle - height * 0.115, colors[index], 'left');
            else figureLabel(ctx, names[index], 14, middle + 5, colors[index], 'left');
        });
    }

    createFigures([
        ['sound-air', drawAir, 10],
        ['sound-kinds', drawKinds, 6],
        ['sound-sum', drawSum, 7.6],
        ['sound-pairs', drawPairs, 4.8],
        ['sound-cancel', drawCancel, 6]
    ]);
})();
