// Laboratório: árvore fractal. Cada galho termina em dois galhos menores, e a regra se repete.
(function () {
    const DEFAULTS = { angle: 25, levels: 10, ratio: 75 };
    const MARGIN = 24;

    let time = 0;
    let view = null; // Escala e posição que fazem a árvore caber no espaço

    const lab = createLab({ onResize: fit, onFrame: frame });
    const { ctx } = lab;

    // Um conjunto de segmentos [x1, y1, x2, y2] por nível, do tronco às pontas
    function grow(wind) {
        const angle = lab.value('angle') * Math.PI / 180;
        const ratio = lab.value('ratio') / 100;
        const levels = [];
        let tips = [{ x: 0, y: 0, direction: -Math.PI / 2 }];
        let length = 100;

        for (let level = 0; level < lab.value('levels'); level++) {
            const segments = [];
            const next = [];
            const sway = wind * Math.sin(time * 1.2 + level * 0.5) * 0.012 * level;
            tips.forEach(({ x, y, direction }) => {
                const endX = x + Math.cos(direction + sway) * length;
                const endY = y + Math.sin(direction + sway) * length;
                segments.push([x, y, endX, endY]);
                next.push({ x: endX, y: endY, direction: direction + sway - angle });
                next.push({ x: endX, y: endY, direction: direction + sway + angle });
            });
            levels.push(segments);
            tips = next;
            length *= ratio;
        }
        return levels;
    }

    function fit() {
        let left = 0;
        let right = 0;
        let top = 0;
        let bottom = 0;
        grow(0).forEach((segments) => segments.forEach(([, , x, y]) => {
            left = Math.min(left, x);
            right = Math.max(right, x);
            top = Math.min(top, y);
            bottom = Math.max(bottom, y);
        }));
        const scale = Math.min((lab.width - MARGIN * 2) / Math.max(right - left, 1), (lab.height - MARGIN * 2) / (bottom - top));
        view = {
            scale,
            x: lab.width / 2 - (left + right) / 2 * scale,
            y: lab.height - MARGIN - bottom * scale
        };
        draw();
    }

    function draw() {
        const levels = grow(1);
        ctx.clearRect(0, 0, lab.width, lab.height);
        ctx.lineCap = 'round';
        levels.forEach((segments, level) => {
            const progress = levels.length > 1 ? level / (levels.length - 1) : 0;
            // Do azul escuro do tronco ao claro das pontas
            ctx.strokeStyle = `rgb(${62 + progress * 119}, ${111 + progress * 105}, ${158 + progress * 89})`;
            ctx.lineWidth = Math.max(9 * (1 - progress) ** 1.5, 1);
            ctx.beginPath();
            segments.forEach(([x1, y1, x2, y2]) => {
                ctx.moveTo(view.x + x1 * view.scale, view.y + y1 * view.scale);
                ctx.lineTo(view.x + x2 * view.scale, view.y + y2 * view.scale);
            });
            ctx.stroke();
        });
    }

    function frame(elapsed) {
        time += elapsed;
        draw();
    }

    function setTree(values) {
        Object.entries(values).forEach(([id, value]) => lab.setValue(id, value));
        fit();
    }

    Object.keys(DEFAULTS).forEach((id) => document.getElementById(id).addEventListener('input', fit));
    document.getElementById('reset').addEventListener('click', () => setTree(DEFAULTS));
    document.getElementById('random').addEventListener('click', () => setTree({
        angle: 10 + Math.floor(Math.random() * 81),
        levels: 8 + Math.floor(Math.random() * 5),
        ratio: 60 + Math.floor(Math.random() * 21)
    }));

    lab.start();
})();
