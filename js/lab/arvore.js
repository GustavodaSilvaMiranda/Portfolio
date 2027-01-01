// Laboratório: árvore fractal. Cada galho termina em dois galhos menores, e a regra se repete.
(function () {
    const DEFAULTS = { angle: 25, levels: 10, ratio: 75 };
    const MARGIN = 24;
    // Proporção áurea: com galhos de 1/φ do anterior e 60°, as pontas se encostam sem se cruzar
    const GOLDEN = { angle: 60, levels: 12, ratio: 100 / ((1 + Math.sqrt(5)) / 2) };
    const MORPH = 1.8; // Duração da passagem para a forma dourada, em segundos
    const goldenButton = document.getElementById('golden');
    const goldenNote = document.getElementById('golden-note');
    const goldenInfo = document.getElementById('golden-info');
    const dust = Array.from({ length: 48 }, () => ({
        x: Math.random(), start: Math.random(), speed: 0.03 + Math.random() * 0.05, size: 0.6 + Math.random() * 1.4
    }));

    let time = 0;
    let view = null; // Escala e posição que fazem a árvore caber no espaço
    let shape = { angle: DEFAULTS.angle, ratio: DEFAULTS.ratio }; // O que está desenhado agora
    let morph = null; // Passagem de uma forma para outra
    let golden = false;
    let gold = 0; // Quanto do dourado aparece, de 0 a 1
    let before = DEFAULTS; // Para onde voltar ao desligar o dourado

    const lab = createLab({ onResize: fit, onFrame: frame });
    const { canvas, ctx } = lab;

    // Um conjunto de segmentos [x1, y1, x2, y2] por nível, do tronco às pontas
    function grow(wind) {
        const angle = shape.angle * Math.PI / 180;
        const ratio = shape.ratio / 100;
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
        const levels = grow(1 - gold * 0.7); // No dourado venta menos, para as pontas continuarem juntas
        ctx.clearRect(0, 0, lab.width, lab.height);
        if (gold) drawHalo();
        ctx.lineCap = 'round';
        levels.forEach((segments, level) => {
            const progress = levels.length > 1 ? level / (levels.length - 1) : 0;
            // Uma onda de luz sobe do tronco às pontas
            const wave = gold * Math.max(0, 1 - Math.abs(level - time * 5 % (levels.length + 8)) / 2);
            // Do azul escuro do tronco ao claro das pontas; no dourado, do bronze ao ouro claro
            const blue = [62 + progress * 119, 111 + progress * 105, 158 + progress * 89];
            const amber = [150 + progress * 105, 96 + progress * 122, 34 + progress * 106];
            const color = blue.map((value, index) => {
                const mixed = value + (amber[index] - value) * gold;
                return Math.round(mixed + ([255, 246, 214][index] - mixed) * wave * 0.8);
            }).join(', ');
            const width = Math.max(9 * (1 - progress) ** 1.5, 1);
            ctx.beginPath();
            segments.forEach(([x1, y1, x2, y2]) => {
                ctx.moveTo(view.x + x1 * view.scale, view.y + y1 * view.scale);
                ctx.lineTo(view.x + x2 * view.scale, view.y + y2 * view.scale);
            });
            if (gold) { // Brilho em volta do galho
                ctx.strokeStyle = `rgba(255, 190, 80, ${gold * (0.07 + wave * 0.16)})`;
                ctx.lineWidth = width + 7;
                ctx.stroke();
            }
            ctx.strokeStyle = `rgb(${color})`;
            ctx.lineWidth = width;
            ctx.stroke();
        });
        if (gold) drawDust();
    }

    function drawHalo() {
        const x = lab.width / 2;
        const y = lab.height * 0.45;
        const light = ctx.createRadialGradient(x, y, 0, x, y, Math.max(lab.width, lab.height) * 0.55);
        light.addColorStop(0, `rgba(255, 196, 92, ${gold * (0.17 + 0.03 * Math.sin(time * 1.5))})`);
        light.addColorStop(1, 'rgba(255, 196, 92, 0)');
        ctx.fillStyle = light;
        ctx.fillRect(0, 0, lab.width, lab.height);
    }

    function drawDust() {
        ctx.fillStyle = '#ffe3a0';
        dust.forEach(({ x, start, speed, size }, index) => {
            const rise = (start + time * speed) % 1;
            ctx.globalAlpha = gold * Math.sin(rise * Math.PI) * (0.45 + 0.35 * Math.sin(time * 3 + index));
            ctx.beginPath();
            ctx.arc(x * lab.width + Math.sin(time * 0.7 + index) * 12, (1 - rise) * lab.height, size, 0, Math.PI * 2);
            ctx.fill();
        });
        ctx.globalAlpha = 1;
    }

    function frame(elapsed) {
        time += elapsed;
        gold = golden ? Math.min(gold + elapsed / MORPH, 1) : Math.max(gold - elapsed / 0.8, 0);
        if (!morph) return draw();

        morph.progress = Math.min(morph.progress + elapsed / MORPH, 1);
        const ease = morph.progress ** 2 * (3 - 2 * morph.progress);
        shape = {
            angle: morph.from.angle + (morph.to.angle - morph.from.angle) * ease,
            ratio: morph.from.ratio + (morph.to.ratio - morph.from.ratio) * ease
        };
        if (morph.progress === 1) morph = null;
        return fit();
    }

    function readControls() {
        return { angle: lab.value('angle'), levels: lab.value('levels'), ratio: lab.value('ratio') };
    }

    function setGolden(on) {
        golden = on;
        goldenButton.setAttribute('aria-pressed', String(on));
        goldenNote.hidden = !on;
        goldenInfo.hidden = !on; // As figuras ficam em js/lab/proporcao.js
        if (lab.paused) gold = on ? 1 : 0;
    }

    // O controle só tem números inteiros; o valor certo é 61,8%
    function showGoldenRatio() {
        if (golden) document.getElementById('ratio-value').textContent = '61,8%';
    }

    function setTree(values) {
        Object.entries(values).forEach(([id, value]) => lab.setValue(id, value));
        shape = values;
        morph = null;
        fit();
    }

    ['angle', 'ratio'].forEach((id) => document.getElementById(id).addEventListener('input', () => {
        setGolden(false);
        setTree(readControls());
    }));
    document.getElementById('levels').addEventListener('input', () => {
        showGoldenRatio();
        fit();
    });
    goldenButton.addEventListener('click', () => {
        canvas.scrollIntoView({ block: 'nearest' }); // No celular, o botão fica longe da árvore
        const from = shape;
        if (!golden) before = readControls();
        setGolden(!golden);
        const to = golden ? GOLDEN : before;
        setTree(to);
        showGoldenRatio();
        if (lab.paused) return;
        shape = from;
        morph = { from, to, progress: 0 };
        fit();
    });
    document.getElementById('reset').addEventListener('click', () => {
        setGolden(false);
        setTree(DEFAULTS);
    });
    document.getElementById('random').addEventListener('click', () => {
        setGolden(false);
        setTree({
            angle: 10 + Math.floor(Math.random() * 81),
            levels: 8 + Math.floor(Math.random() * 5),
            ratio: 60 + Math.floor(Math.random() * 21)
        });
    });

    lab.start();
})();
