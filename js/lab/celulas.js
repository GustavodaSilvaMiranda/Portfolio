// Laboratório: Jogo da Vida, de John Conway. As bordas se ligam: quem sai de um lado entra no outro.
(function () {
    const CELL = 12; // Tamanho de cada célula, em pixels
    const generationText = document.getElementById('generation');

    let columns = 0;
    let rows = 0;
    let cells = new Uint8Array(0); // 0 = vazia; de 1 em diante = idade
    let generation = 0;
    let pending = 0;

    const lab = createLab({ onResize: resize, onFrame: frame });
    const { canvas, ctx } = lab;

    function resize() {
        const newColumns = Math.max(Math.floor(lab.width / CELL), 1);
        const newRows = Math.max(Math.floor(lab.height / CELL), 1);
        const resized = new Uint8Array(newColumns * newRows);
        for (let y = 0; y < Math.min(rows, newRows); y++) {
            for (let x = 0; x < Math.min(columns, newColumns); x++) {
                resized[y * newColumns + x] = cells[y * columns + x];
            }
        }
        columns = newColumns;
        rows = newRows;
        cells = resized;
        draw();
    }

    function fill(chance) {
        cells = cells.map(() => (Math.random() < chance ? 1 : 0));
        generation = 0;
        draw();
    }

    function step() {
        const next = new Uint8Array(cells.length);
        for (let y = 0; y < rows; y++) {
            const up = (y + rows - 1) % rows * columns;
            const middle = y * columns;
            const down = (y + 1) % rows * columns;
            for (let x = 0; x < columns; x++) {
                const left = (x + columns - 1) % columns;
                const right = (x + 1) % columns;
                const neighbors = (cells[up + left] > 0) + (cells[up + x] > 0) + (cells[up + right] > 0)
                    + (cells[middle + left] > 0) + (cells[middle + right] > 0)
                    + (cells[down + left] > 0) + (cells[down + x] > 0) + (cells[down + right] > 0);
                const age = cells[middle + x];
                if (age && (neighbors === 2 || neighbors === 3)) next[middle + x] = Math.min(age + 1, 200);
                else if (!age && neighbors === 3) next[middle + x] = 1;
            }
        }
        cells = next;
        generation++;
    }

    function draw() {
        ctx.clearRect(0, 0, lab.width, lab.height);
        // Centraliza a sobra que não completa uma célula
        const left = (lab.width - columns * CELL) / 2;
        const top = (lab.height - rows * CELL) / 2;
        cells.forEach((age, index) => {
            if (!age) return;
            ctx.fillStyle = age < 3 ? '#f1f3f5' : age < 12 ? '#8fc1ee' : '#5b9bd5';
            ctx.fillRect(left + index % columns * CELL + 1, top + Math.floor(index / columns) * CELL + 1, CELL - 2, CELL - 2);
        });
        generationText.textContent = `Geração ${generation}`;
    }

    function frame(elapsed) {
        pending += elapsed * lab.value('speed');
        if (pending < 1) return;
        while (pending >= 1) {
            step();
            pending--;
        }
        draw();
    }

    // ---------- Desenhar ----------
    function cellAt(event) {
        const { x, y } = lab.point(event);
        const column = Math.floor((x - (lab.width - columns * CELL) / 2) / CELL);
        const row = Math.floor((y - (lab.height - rows * CELL) / 2) / CELL);
        return column >= 0 && column < columns && row >= 0 && row < rows ? row * columns + column : -1;
    }

    function paint(event, value) {
        const index = cellAt(event);
        if (index < 0) return;
        cells[index] = value;
        draw();
    }

    // Com o mouse dá para arrastar. No toque, só tocar: arrastar continua rolando a página
    let brush = null;
    let usedMouse = false;
    canvas.addEventListener('pointerdown', (event) => {
        usedMouse = event.pointerType === 'mouse';
        if (!usedMouse || event.button !== 0) return;
        brush = cells[cellAt(event)] ? 0 : 1;
        paint(event, brush);
    });
    canvas.addEventListener('pointermove', (event) => {
        if (brush !== null) paint(event, brush);
    });
    window.addEventListener('pointerup', () => { brush = null; });
    canvas.addEventListener('click', (event) => {
        if (!usedMouse) paint(event, cells[cellAt(event)] ? 0 : 1);
    });

    document.getElementById('step').addEventListener('click', () => {
        step();
        draw();
    });
    document.getElementById('random').addEventListener('click', () => fill(0.25));
    document.getElementById('clear').addEventListener('click', () => fill(0));

    lab.start();
    fill(0.25);
})();
