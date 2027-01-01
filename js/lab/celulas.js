// Laboratório: Jogo da Vida, de John Conway. Quem sai do quadro vai embora:
// há uma margem escondida em volta, e o que se solta nela é apagado.
(function () {
    const MARGIN = 10; // Células escondidas de cada lado
    const HISTORY = 240; // Gerações no gráfico
    const OLD = 60; // Gerações para uma célula ficar dourada
    const COLORS = ['#f1f3f5', '#8fc1ee', '#4d8cc7', '#f2c14e']; // Da mais nova à mais antiga
    const PATTERNS = {
        cell: ['O'],
        glider: ['.O.', '..O', 'OOO'],
        pulsar: [
            '..OOO...OOO..', '.............', 'O....O.O....O', 'O....O.O....O', 'O....O.O....O', '..OOO...OOO..', '.............',
            '..OOO...OOO..', 'O....O.O....O', 'O....O.O....O', 'O....O.O....O', '.............', '..OOO...OOO..'
        ],
        gun: [
            '........................O...........', '......................O.O...........',
            '............OO......OO............OO', '...........O...O....OO............OO',
            'OO........O.....O...OO..............', 'OO........O...O.OO....O.O...........',
            '..........O.....O.......O...........', '...........O...O....................',
            '............OO......................'
        ],
        pentomino: ['.OO', 'OO.', '.O.']
    };

    const generationText = document.getElementById('generation');
    const patternSelect = document.getElementById('pattern');
    const chart = document.getElementById('population');
    const chartCtx = chart.getContext('2d');

    let side = 12; // Tamanho de cada célula, em pixels
    let columns = 0;
    let rows = 0;
    let wide = 0; // Colunas contando a margem
    let cells = new Uint8Array(0);   // 0 = vazia; de 1 em diante = idade
    let sizes = new Float32Array(0); // Tamanho desenhado: cresce ao nascer e encolhe ao morrer
    let trails = new Float32Array(0); // Rastro de quem já passou por ali
    let generation = 0;
    let history = [];
    let pending = 0;
    let pointer = null; // Coluna e linha embaixo do mouse

    const lab = createLab({ onResize: resize, onFrame: frame });
    const { canvas, ctx } = lab;

    const at = (column, row) => (row + MARGIN) * wide + column + MARGIN;

    function resize() {
        const old = { cells, columns, rows, wide };
        side = lab.width < 500 ? 8 : 12; // No celular, menores, para o canhão caber
        columns = Math.max(Math.floor(lab.width / side), 1);
        rows = Math.max(Math.floor(lab.height / side), 1);
        if (columns !== old.columns || rows !== old.rows) {
            wide = columns + MARGIN * 2;
            cells = new Uint8Array(wide * (rows + MARGIN * 2));
            for (let row = 0; row < Math.min(rows, old.rows); row++) {
                for (let column = 0; column < Math.min(columns, old.columns); column++) {
                    cells[at(column, row)] = old.cells[(row + MARGIN) * old.wide + column + MARGIN];
                }
            }
            sizes = Float32Array.from(cells, (age) => (age ? 1 : 0));
            trails = new Float32Array(cells.length);
        }
        draw();
        drawChart();
    }

    // ---------- Regras ----------
    function step() {
        const next = new Uint8Array(cells.length);
        const last = rows + MARGIN * 2 - 1;
        for (let y = 1; y < last; y++) {
            for (let i = y * wide + 1; i < (y + 1) * wide - 1; i++) {
                const neighbors = (cells[i - wide - 1] > 0) + (cells[i - wide] > 0) + (cells[i - wide + 1] > 0)
                    + (cells[i - 1] > 0) + (cells[i + 1] > 0)
                    + (cells[i + wide - 1] > 0) + (cells[i + wide] > 0) + (cells[i + wide + 1] > 0);
                const age = cells[i];
                if (age && (neighbors === 2 || neighbors === 3)) next[i] = Math.min(age + 1, 200);
                else if (!age && neighbors === 3) next[i] = 1;
            }
        }
        cells = next;
        generation++;
        if (generation % 4 === 0) sweep();
        history.push(count());
        if (history.length > HISTORY) history.shift();
    }

    const inside = (index, slack = 0) => {
        const column = index % wide - MARGIN;
        const row = Math.floor(index / wide) - MARGIN;
        return column >= -slack && column < columns + slack && row >= -slack && row < rows + slack;
    };

    // Apaga os grupos que já saíram por completo, para não voltarem nem se acumularem na borda
    function sweep() {
        const seen = new Set();
        cells.forEach((age, start) => {
            if (!age || seen.has(start) || inside(start, 1)) return;
            const group = [start];
            let gone = true;
            seen.add(start);
            for (let i = 0; i < group.length; i++) {
                if (inside(group[i], 1)) {
                    gone = false;
                    continue; // O que está à vista não precisa ser percorrido
                }
                for (let y = -2; y <= 2; y++) {
                    for (let x = -2; x <= 2; x++) {
                        const near = group[i] + y * wide + x;
                        if (cells[near] && !seen.has(near)) {
                            seen.add(near);
                            group.push(near);
                        }
                    }
                }
            }
            if (gone) group.forEach((index) => { cells[index] = 0; });
        });
    }

    function count() {
        let alive = 0;
        for (let row = 0; row < rows; row++) {
            for (let column = 0; column < columns; column++) alive += cells[at(column, row)] > 0;
        }
        return alive;
    }

    // ---------- Desenho ----------
    function ease(elapsed) {
        const grow = 1 - Math.exp(-elapsed * Math.max(12, lab.value('speed') * 1.5));
        const fade = Math.exp(-elapsed * 1.1);
        cells.forEach((age, i) => {
            sizes[i] += ((age ? 1 : 0) - sizes[i]) * grow;
            trails[i] = age ? 1 : trails[i] * fade;
        });
    }

    // Em pausa, o que muda aparece de uma vez
    function refresh() {
        if (lab.paused) sizes = Float32Array.from(cells, (age) => (age ? 1 : 0));
        draw();
        drawChart();
    }

    // Centraliza a sobra que não completa uma célula
    const originX = () => (lab.width - columns * side) / 2;
    const originY = () => (lab.height - rows * side) / 2;

    function dots(list, radius) {
        ctx.beginPath();
        list.forEach(([x, y, size]) => {
            ctx.moveTo(x + radius * size, y);
            ctx.arc(x, y, radius * size, 0, Math.PI * 2);
        });
        ctx.fill();
    }

    function draw() {
        ctx.clearRect(0, 0, lab.width, lab.height);
        const alive = COLORS.map(() => []);
        const dying = [];
        const marks = [[], [], [], []];
        for (let row = 0; row < rows; row++) {
            for (let column = 0; column < columns; column++) {
                const i = at(column, row);
                const age = cells[i];
                const x = originX() + (column + 0.5) * side;
                const y = originY() + (row + 0.5) * side;
                if (age) alive[age < 3 ? 0 : age < 12 ? 1 : age < OLD ? 2 : 3].push([x, y, Math.max(sizes[i], 0.15)]);
                else if (sizes[i] > 0.08) dying.push([x, y, sizes[i]]);
                if (!age && trails[i] > 0.06) marks[Math.min(Math.floor(trails[i] * 4), 3)].push([x, y, 1]);
            }
        }
        marks.forEach((list, level) => {
            ctx.fillStyle = `rgba(91, 155, 213, ${0.05 + level * 0.06})`;
            dots(list, side * 0.42);
        });
        alive.forEach((list, level) => { // Brilho em volta
            ctx.globalAlpha = 0.16;
            ctx.fillStyle = COLORS[level];
            dots(list, side * 0.8);
        });
        ctx.globalAlpha = 0.6;
        ctx.fillStyle = COLORS[2];
        dots(dying, side * 0.44);
        ctx.globalAlpha = 1;
        alive.forEach((list, level) => {
            ctx.fillStyle = COLORS[level];
            dots(list, side * 0.44);
        });

        if (pointer) { // Onde o padrão vai cair
            ctx.globalAlpha = 0.4;
            ctx.fillStyle = COLORS[0];
            dots(shapeAt(pointer).filter(([, , on]) => on)
                .map(([column, row]) => [originX() + (column + 0.5) * side, originY() + (row + 0.5) * side, 1]), side * 0.44);
            ctx.globalAlpha = 1;
        }
        const total = history[history.length - 1] || 0;
        generationText.textContent = `Geração: ${generation}\nCélulas vivas: ${total}`;
    }

    function drawChart() {
        const density = Math.min(window.devicePixelRatio || 1, 2);
        const width = chart.clientWidth;
        const height = chart.clientHeight;
        const pixels = [Math.floor(width * density), Math.floor(height * density)];
        if (chart.width !== pixels[0] || chart.height !== pixels[1]) [chart.width, chart.height] = pixels;
        chartCtx.setTransform(density, 0, 0, density, 0, 0);
        chartCtx.clearRect(0, 0, width, height);
        if (history.length < 2) return;
        const top = Math.max(...history, 10) * 1.1;
        const x = (index) => index / (HISTORY - 1) * width;
        const y = (value) => height - 2 - value / top * (height - 6);
        chartCtx.beginPath();
        history.forEach((value, index) => chartCtx.lineTo(x(index), y(value)));
        chartCtx.strokeStyle = '#8fc1ee';
        chartCtx.lineWidth = 2;
        chartCtx.lineJoin = 'round';
        chartCtx.stroke();
        chartCtx.lineTo(x(history.length - 1), height);
        chartCtx.lineTo(0, height);
        chartCtx.fillStyle = 'rgba(143, 193, 238, 0.15)';
        chartCtx.fill();
    }

    function frame(elapsed) {
        pending += Math.max(elapsed, 0) * lab.value('speed');
        const changed = pending >= 1;
        while (pending >= 1) {
            step();
            pending--;
        }
        ease(Math.max(elapsed, 0));
        draw();
        if (changed) drawChart();
    }

    // ---------- Colocar ----------
    // As casas de um padrão com o centro no ponto dado: [coluna, linha, viva]
    function shapeAt([column, row], name = patternSelect.value) {
        const shape = PATTERNS[name];
        const left = column - Math.floor(shape[0].length / 2);
        const top = row - Math.floor(shape.length / 2);
        return shape.flatMap((text, y) => [...text].map((mark, x) => [left + x, top + y, mark === 'O']))
            .filter(([x, y]) => x >= 0 && x < columns && y >= 0 && y < rows);
    }

    function changed() { // Atualiza a contagem sem passar uma geração
        history[Math.max(history.length - 1, 0)] = count();
        refresh();
    }

    function put(place, name) {
        shapeAt(place, name).forEach(([column, row, on]) => { cells[at(column, row)] = on ? 1 : 0; });
        changed();
    }

    function clear() {
        cells.fill(0);
        trails.fill(0);
        generation = 0;
        pending = 0;
        history = [0];
    }

    // Recomeça com um padrão só
    function show(name) {
        clear();
        const middle = [Math.floor(columns / 2), Math.floor(rows / 2)];
        if (name === 'glider') put([4, 4], name);
        else if (name !== 'gun') put(middle, name);
        else if (columns < 37) [4, 12, 20].forEach((place) => put([place, 4], 'glider')); // O canhão não cabe
        else put([18 + Math.floor((columns - 36) * 0.2), 5 + Math.floor(rows * 0.06)], name); // Sobra espaço para os tiros
    }

    function placeOf(event) {
        const { x, y } = lab.point(event);
        const column = Math.floor((x - originX()) / side);
        const row = Math.floor((y - originY()) / side);
        return column >= 0 && column < columns && row >= 0 && row < rows ? [column, row] : null;
    }

    function paint(place, value) {
        if (!place) return;
        cells[at(...place)] = value;
        changed();
    }

    // Com o mouse dá para arrastar. No toque, só tocar: arrastar continua rolando a página
    let brush = null;
    let usedMouse = false;
    canvas.addEventListener('pointerdown', (event) => {
        usedMouse = event.pointerType === 'mouse';
        const place = placeOf(event);
        if (!usedMouse || event.button !== 0 || !place || patternSelect.value !== 'cell') return;
        brush = cells[at(...place)] ? 0 : 1;
        paint(place, brush);
    });
    canvas.addEventListener('pointermove', (event) => {
        if (event.pointerType !== 'mouse') return;
        pointer = placeOf(event);
        if (brush !== null) paint(pointer, brush);
        else if (lab.paused) draw();
    });
    canvas.addEventListener('pointerleave', () => {
        pointer = null;
        if (lab.paused) draw();
    });
    window.addEventListener('pointerup', () => { brush = null; });
    canvas.addEventListener('click', (event) => {
        const place = placeOf(event);
        if (!place) return;
        if (patternSelect.value !== 'cell') put(place);
        else if (!usedMouse) paint(place, cells[at(...place)] ? 0 : 1);
    });

    document.getElementById('random').addEventListener('click', () => {
        clear();
        for (let row = 0; row < rows; row++) {
            for (let column = 0; column < columns; column++) cells[at(column, row)] = Math.random() < 0.25 ? 1 : 0;
        }
        changed();
    });
    document.getElementById('clear').addEventListener('click', () => {
        clear();
        refresh();
    });
    document.querySelectorAll('[data-pattern]').forEach((button) => button.addEventListener('click', () => {
        canvas.scrollIntoView({ block: 'nearest' }); // No celular, o quadro está longe
        show(button.dataset.pattern);
    }));

    lab.start();
    show('gun');
})();
