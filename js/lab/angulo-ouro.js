// Figuras que explicam o ângulo de ouro no girassol. Usa js/lab/figuras.js.
(function () {
    const TURN = Math.PI * 2;
    const GOLDEN = Math.PI * (3 - Math.sqrt(5)); // 137,508°
    const TOP = -Math.PI / 2;
    const GOLD = '#ffd97a';
    const BLUE = '#8fc1ee';
    const WHITE = '#f1f3f5';
    const MUTED = '#b9c0c7';

    function arc(ctx, x, y, radius, from, to, color, width) {
        ctx.beginPath();
        ctx.arc(x, y, radius, from, to);
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.stroke();
    }

    function disc(ctx, x, y, radius, color) {
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, TURN);
        ctx.fillStyle = color;
        ctx.fill();
    }

    // ---------- Figura 1: a volta dividida na proporção áurea ----------
    function drawCircle(ctx, width, height, time) {
        const x = width / 2;
        const y = height / 2 - 16;
        const radius = Math.min(width / 2 - 24, y - 24);
        const small = GOLDEN * figurePart(time, 0.3, 1.3);
        const big = (TURN - GOLDEN) * figurePart(time, 1.7, 1.6);
        const done = figurePart(time, 3.4, 0.6);

        ctx.lineCap = 'butt';
        arc(ctx, x, y, radius, 0, TURN, 'rgba(185, 192, 199, 0.2)', 12);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.arc(x, y, radius - 6, TOP, TOP + small);
        ctx.fillStyle = 'rgba(255, 217, 122, 0.14)';
        ctx.fill();
        if (small) arc(ctx, x, y, radius, TOP, TOP + small, GOLD, 12);
        if (big) arc(ctx, x, y, radius, TOP + GOLDEN, TOP + GOLDEN + big, BLUE, 12);

        ctx.globalAlpha = figurePart(time, 1.2, 0.5);
        figureLabel(ctx, '137,5°', x + radius * 0.5, y - radius * 0.1, GOLD);
        ctx.globalAlpha = figurePart(time, 2.9, 0.5);
        figureLabel(ctx, '222,5°', x - radius * 0.48, y + radius * 0.25, BLUE);
        ctx.globalAlpha = done;
        figureLabel(ctx, '222,5 ÷ 137,5 ≈ 1,618', x, height - 16, WHITE);
        ctx.globalAlpha = 1;
    }

    // ---------- Figura 2: cada semente cai em um dos maiores espaços ----------
    const COUNT = 13;
    const STEP = 0.75;
    const places = Array.from({ length: COUNT }, (_, index) => index * GOLDEN % TURN);
    // O espaço que cada semente divide: [início, fim]
    const gaps = places.map((place, index) => {
        if (!index) return null;
        const older = places.slice(0, index);
        const before = Math.min(...older.map((other) => (place - other + TURN) % TURN));
        const after = Math.min(...older.map((other) => (other - place + TURN) % TURN));
        return [place - before, place + after];
    });

    function drawGaps(ctx, width, height, time) {
        const x = width / 2;
        const y = height / 2;
        const radius = Math.min(x, y) - 38;
        const current = Math.min(Math.floor(time / STEP), COUNT - 1);
        const move = figurePart(time, current * STEP, STEP * 0.6);
        const landed = move === 1 ? current : current - 1;

        ctx.lineCap = 'butt';
        arc(ctx, x, y, radius, 0, TURN, 'rgba(185, 192, 199, 0.3)', 2);
        if (current && time < COUNT * STEP) {
            const [from, to] = gaps[current];
            arc(ctx, x, y, radius, TOP + from, TOP + to, 'rgba(143, 193, 238, 0.55)', 12);
        }
        for (let i = 0; i <= Math.max(landed, 0); i++) {
            const direction = TOP + places[i];
            const [cos, sin] = [Math.cos(direction), Math.sin(direction)];
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(x + cos * radius, y + sin * radius);
            ctx.strokeStyle = 'rgba(255, 217, 122, 0.22)';
            ctx.lineWidth = 1;
            ctx.stroke();
            disc(ctx, x + cos * radius, y + sin * radius, 6, i === landed ? WHITE : GOLD);
            figureLabel(ctx, String(i + 1), x + cos * (radius + 21), y + sin * (radius + 21) + 6, i === landed ? WHITE : MUTED);
        }
        // O ponteiro gira sempre o mesmo tanto
        if (current && move < 1) {
            const start = TOP + places[current - 1];
            const now = start + GOLDEN * move;
            arc(ctx, x, y, radius * 0.35, start, now, GOLD, 3);
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(x + Math.cos(now) * radius, y + Math.sin(now) * radius);
            ctx.strokeStyle = GOLD;
            ctx.lineWidth = 2;
            ctx.stroke();
        }
    }

    // ---------- Figura 3: três flores, só o ângulo muda ----------
    const SEEDS = 240;
    const FLOWERS = [[TURN / 3, '120°', '3 filas'], [TURN * 3 / 8, '135°', '8 filas'], [GOLDEN, '137,5°', 'sem filas']];

    function drawFlowers(ctx, width, height, time) {
        const column = width / 3;
        const full = Math.min(column * 0.29, (height - 64) * 0.3);
        const grown = SEEDS * figurePart(time, 0.2, 5);
        const spacing = full / Math.sqrt(SEEDS);
        const radius = spacing * Math.sqrt(grown);
        const y = (height - 52) / 2;

        FLOWERS.forEach(([angle, name, result], index) => {
            const x = column * (index + 0.5);
            const petal = full * 0.62 * figurePart(time, 1.5, 3.7);
            for (let i = 21; i > 0 && petal; i--) {
                ctx.save();
                ctx.translate(x, y);
                ctx.rotate(-i * angle);
                ctx.beginPath();
                ctx.ellipse(radius + petal * 0.42, 0, petal * 0.58, petal * 0.22, 0, 0, TURN);
                ctx.fillStyle = i % 2 ? '#d99a2b' : '#f2bd45';
                ctx.fill();
                ctx.restore();
            }
            disc(ctx, x, y, radius + spacing, '#2e1c0f');
            ctx.beginPath();
            for (let i = 0; i < grown; i++) {
                const own = spacing * Math.sqrt(grown - i);
                const seedX = x + Math.cos(i * angle) * own;
                const seedY = y + Math.sin(i * angle) * own;
                ctx.moveTo(seedX + spacing * 0.6, seedY);
                ctx.arc(seedX, seedY, spacing * 0.6, 0, TURN);
            }
            ctx.fillStyle = '#d9a94a';
            ctx.fill();
            figureLabel(ctx, name, x, height - 34, angle === GOLDEN ? GOLD : WHITE);
            ctx.globalAlpha = figurePart(time, 4.6, 0.6);
            figureLabel(ctx, result, x, height - 12, MUTED);
            ctx.globalAlpha = 1;
        });
    }

    createFigures([
        ['golden-circle', drawCircle, 4],
        ['golden-gaps', drawGaps, COUNT * STEP + 0.1],
        ['golden-flowers', drawFlowers, 5.3]
    ]);
})();
