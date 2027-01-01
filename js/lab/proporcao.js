// Figuras que explicam a proporção áurea na árvore fractal.
// Usa js/lab/figuras.js.
(function () {
    const RATIO = 2 / (1 + Math.sqrt(5)); // 1/φ
    const GOLD = '#ffd97a';
    const BLUE = '#8fc1ee';
    const WHITE = '#f1f3f5';
    const MUTED = '#b9c0c7';

    function line(ctx, x1, y1, x2, y2, color, width) {
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.stroke();
    }

    // ---------- Figura 1: o 2º e o 3º galho cabem certinho no 1º ----------
    function drawSum(ctx, width, height, time) {
        const left = 24;
        const total = width - left * 2;
        const [first, second, third] = [0.24, 0.52, 0.8].map((place) => place * height);
        const grow = [0, 1, 2].map((index) => figurePart(time, index * 0.9, 0.8));
        const join = figurePart(time, 3, 1.3);
        const done = figurePart(time, 4.3, 0.6);
        const sizes = [total, total * RATIO, total * RATIO * RATIO];
        const x = left + sizes[1] * join;
        const y = third + (second - third) * join;

        ctx.lineCap = 'butt';
        ctx.globalAlpha = done * 0.7;
        ctx.setLineDash([4, 5]);
        [left, left + total].forEach((edge) => line(ctx, edge, first, edge, second + 26, MUTED, 1));
        ctx.setLineDash([]);

        [[left, first, GOLD, '1º galho: 100'], [left, second, BLUE, '2º: 61,8'], [x, y, WHITE, '3º: 38,2']]
            .forEach(([startX, startY, color, text], index) => {
                if (!grow[index]) return;
                ctx.globalAlpha = 1;
                line(ctx, startX, startY, startX + sizes[index] * grow[index], startY, color, 12);
                ctx.globalAlpha = grow[index];
                figureLabel(ctx, text, startX + sizes[index] / 2, startY - 16, color);
            });
        ctx.globalAlpha = done;
        figureLabel(ctx, '61,8 + 38,2 = 100', width / 2, third + 6, WHITE);
        ctx.globalAlpha = 1;
    }

    // ---------- Figura 2: a ida e a volta até o meio da árvore ----------
    const TURN = Math.PI / 3;
    const tree = [];
    (function grow(x, y, direction, length, level) {
        if (level > 9) return;
        [-1, 1].forEach((side) => {
            const next = direction + side * TURN;
            const endX = x + Math.sin(next) * length;
            const endY = y + Math.cos(next) * length;
            tree.push([x, y, endX, endY]);
            grow(endX, endY, next, length * RATIO, level + 1);
        });
    })(0, 0, 0, RATIO, 1);

    // Vai para a direita, sobe, e depois alterna entre as duas direções que levam de volta
    const path = [];
    for (let i = 0, x = 0, y = 0, start = 0.6; i < 14; i++) {
        const direction = [TURN, 0][i] ?? (i % 2 ? -2 * TURN : -TURN);
        const length = RATIO ** (i + 1);
        const endX = x + Math.sin(direction) * length;
        const endY = y + Math.cos(direction) * length;
        const duration = Math.max(1 * 0.8 ** i, 0.2);
        path.push({ x, y, endX, endY, start, duration, color: i === 0 ? GOLD : i === 1 ? WHITE : BLUE });
        x = endX;
        y = endY;
        start += duration;
    }
    const pathEnd = path[path.length - 1].start + path[path.length - 1].duration;

    function drawPath(ctx, width, height, time) {
        const base = height - 82; // Embaixo ficam as duas barras
        const scale = Math.min(width / 1.6, (base - 16) / 1.12);
        const toX = (x) => width / 2 + x * scale;
        const toY = (y) => base - y * scale;
        const mirror = figurePart(time, pathEnd + 0.2, 0.8);

        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(toX(0), toY(-0.1));
        ctx.lineTo(toX(0), toY(0));
        tree.forEach(([x1, y1, x2, y2]) => {
            ctx.moveTo(toX(x1), toY(y1));
            ctx.lineTo(toX(x2), toY(y2));
        });
        ctx.strokeStyle = 'rgba(214, 160, 70, 0.35)';
        ctx.lineWidth = 1.2;
        ctx.stroke();

        ctx.setLineDash([4, 5]);
        line(ctx, toX(0), 8, toX(0), height - 12, 'rgba(185, 192, 199, 0.6)', 1);
        ctx.setLineDash([]);

        path.forEach(({ x, y, endX, endY, start, duration, color }, index) => {
            const progress = figurePart(time, start, duration);
            if (!progress) return;
            const nowX = x + (endX - x) * progress;
            const nowY = y + (endY - y) * progress;
            line(ctx, toX(x), toY(y), toX(nowX), toY(nowY), color, 4);
            // Só o movimento para os lados conta: a ida em cima, a volta embaixo
            if (index !== 1) {
                ctx.lineCap = 'butt';
                line(ctx, toX(x), height - (index ? 22 : 44), toX(nowX), height - (index ? 22 : 44), color, 10);
                ctx.lineCap = 'round';
            }
            if (mirror) { // O outro lado faz o mesmo caminho, espelhado
                ctx.globalAlpha = mirror * 0.8;
                line(ctx, toX(-x), toY(y), toX(-endX), toY(endY), color, 2.5);
                ctx.globalAlpha = 1;
            }
        });
        figureLabel(ctx, 'ida', toX(0) - 12, height - 39, GOLD, 'right');
        figureLabel(ctx, 'volta', toX(0) - 12, height - 17, BLUE, 'right');

        if (mirror) {
            const last = path[path.length - 1];
            ctx.beginPath();
            ctx.arc(toX(0), toY(last.endY), 9 * mirror, 0, Math.PI * 2);
            ctx.strokeStyle = WHITE;
            ctx.lineWidth = 2;
            ctx.stroke();
        }
    }

    createFigures([['golden-sum', drawSum, 5], ['golden-path', drawPath, pathEnd + 1]]);
})();
