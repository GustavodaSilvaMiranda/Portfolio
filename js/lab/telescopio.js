// Um buraco negro com um disco de gás, visto de longe. A forma é a que a relatividade prevê;
// as cores são um código: dourado é a parte da frente do disco e azul é a de trás.
// Todos os caminhos da luz são calculados uma vez só, em uma tabela: depende apenas da distância
// entre o raio e o centro. Cada ponto da imagem consulta a tabela. A unidade é o raio do horizonte.
function createTelescope(lab) {
    const INNER = 3;   // Mais perto que isso, o gás não consegue ficar em órbita
    const OUTER = 10;
    const ROW = 0.015; // Distância entre um raio e outro da tabela
    const ROWS = 2000;
    const TURN = 0.02; // Passo do ângulo, em radianos
    const TURNS = Math.ceil(Math.PI * 2 / TURN) + 2;
    const SKY = 1024;  // Lado da imagem do céu; ela se repete
    const SKY_UNIT = 250; // Pontos do céu por radiano
    const FAR = 14;    // Quanto o céu se abre na vista
    const RINGS = 160;
    const AROUND = 1024;
    const BANDS = 5;   // Faixas do disco; cada uma gira na própria velocidade
    const FRONT = [242, 193, 78];
    const BACK = [91, 155, 213];

    let paths = null; // Para cada raio e ângulo, 1 dividido pela distância ao centro
    let bends = null; // Quanto cada raio se desvia; NaN = caiu
    let sky = null;
    let stripes = null;
    let names = true;

    let time = 0;
    let quality = 1;
    let slow = 0;
    let hole = { x: 0, y: 0 }; // Lugar do buraco, em pixels a partir do meio
    let goal = { x: 0, y: 0 };
    let movedAt = -1000; // Última vez que o buraco foi movido
    let key = ''; // Muda quando a imagem precisa ser refeita
    let map = null;

    const small = document.createElement('canvas');
    const smallCtx = small.getContext('2d');

    // ---------- Preparação ----------
    function tracePaths() {
        paths = new Float32Array(ROWS * TURNS);
        bends = new Float32Array(ROWS);
        const pull = (u) => 1.5 * u * u - u; // Equação da luz na métrica de Schwarzschild
        for (let row = 0; row < ROWS; row++) {
            let u = 0;
            let v = 1 / ((row + 0.5) * ROW);
            bends[row] = NaN;
            for (let k = 0; k < 2500; k++) {
                if (k < TURNS) paths[row * TURNS + k] = u;
                const v2 = v + pull(u) * TURN / 2;
                const u2 = u + v * TURN / 2;
                const v3 = v + pull(u2) * TURN / 2;
                const u3 = u + v2 * TURN / 2;
                const v4 = v + pull(u3) * TURN;
                const u4 = u + v3 * TURN;
                const next = u + (v + 2 * v2 + 2 * v3 + v4) * TURN / 6;
                v += (pull(u) + 2 * pull(u2) + 2 * pull(u3) + pull(u4)) * TURN / 6;
                if (next >= 1) { // Caiu
                    paths.fill(9, row * TURNS + Math.min(k + 1, TURNS), (row + 1) * TURNS);
                    break;
                }
                if (next <= 0) { // Foi embora: o resto da linha já é zero
                    bends[row] = (k + u / (u - next)) * TURN - Math.PI;
                    break;
                }
                u = next;
            }
        }
    }

    // Uma grade e poucas estrelas: é nas linhas que se vê a luz se curvar
    function paintSky() {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = SKY;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#171c23';
        ctx.fillRect(0, 0, SKY, SKY);
        ctx.fillStyle = '#34485c';
        for (let place = 0; place < SKY; place += 64) {
            ctx.fillRect(place, 0, 2.5, SKY);
            ctx.fillRect(0, place, SKY, 2.5);
        }
        for (let i = 0; i < 90; i++) {
            ctx.beginPath();
            ctx.arc(6 + Math.random() * (SKY - 12), 6 + Math.random() * (SKY - 12), 2 + Math.random() * 2, 0, Math.PI * 2);
            ctx.fillStyle = i % 3 ? '#f1f3f5' : '#8fc1ee';
            ctx.fill();
        }
        sky = ctx.getImageData(0, 0, SKY, SKY).data;
    }

    // Cada faixa tem gomos claros e escuros, para se ver o giro
    function paintStripes() {
        stripes = new Float32Array(RINGS * AROUND);
        for (let ring = 0; ring < RINGS; ring++) {
            const place = ring / RINGS * BANDS;
            const band = Math.floor(place);
            const border = Math.min(place - band, band + 1 - place) * RINGS / BANDS; // Distância até a borda da faixa
            const parts = 8 + band * 3;
            for (let i = 0; i < AROUND; i++) {
                const wave = Math.sin(i / AROUND * Math.PI * 2 * parts) * 8; // Quase um degrau, sem serrilhar
                const tone = 0.86 + 0.14 * Math.min(Math.max(wave, -1), 1);
                stripes[ring * AROUND + i] = border < 1.5 ? 0.5 : tone;
            }
        }
    }

    // ---------- Imagem ----------
    const moving = () => performance.now() - movedAt < 200 || Math.hypot(goal.x - hole.x, goal.y - hole.y) > 1;

    // Para cada ponto: onde a luz cruzou o disco (até duas vezes) e de que parte do céu ela veio
    function compose() {
        const limit = (lab.width < 500 ? 90000 : 260000) * quality * (moving() ? 0.5 : 1); // Em movimento, menos detalhe
        const pixel = Math.max(Math.sqrt(lab.width * lab.height / limit), 1);
        const width = Math.max(Math.round(lab.width / pixel), 1);
        const height = Math.max(Math.round(lab.height / pixel), 1);
        const total = width * height;
        if (!map || map.width !== width || map.height !== height) {
            small.width = width;
            small.height = height;
            const layer = () => ({ ring: new Uint8Array(total), place: new Float32Array(total), light: new Float32Array(total), back: new Float32Array(total), cover: new Float32Array(total) });
            map = { width, height, layers: [layer(), layer()], skyX: new Float32Array(total), skyY: new Float32Array(total), image: smallCtx.createImageData(width, height) };
            map.image.data.fill(255);
        }
        const unit = Math.min(lab.width / 23, lab.height / 16) * lab.value('size') / 45; // Pixels por raio do horizonte
        const step = lab.width / width / unit;
        const tilt = Math.max(lab.value('tilt'), 0.5) * Math.PI / 180;
        const [sin, cos] = [Math.sin(tilt), Math.cos(tilt)];

        for (let row = 0, i = 0; row < height; row++) {
            const farY = (height / 2 - row - 0.5) * step;
            const y = farY + hole.y / unit;
            for (let column = 0; column < width; column++, i++) {
                const farX = (column + 0.5 - width / 2) * step;
                const x = farX - hole.x / unit;
                const distance = Math.sqrt(x * x + y * y) || 0.001;
                const line = Math.floor(distance / ROW);
                const known = line < ROWS;
                const [sideX, sideY] = [x / distance, y / distance];

                // Muito longe da tabela, o desvio é quase 2 / distância
                const bend = known ? bends[line] : 2 / distance;
                map.skyX[i] = (farX / FAR - bend * sideX) * SKY_UNIT;
                map.skyY[i] = (farY / FAR - bend * sideY) * SKY_UNIT;

                // Ângulo em que este raio encontra o plano do disco; o segundo encontro é meia volta depois
                let cross = Math.atan2(cos, -sideY * sin);
                if (cross < 0) cross += Math.PI;
                for (let n = 0; n < 2; n++, cross += Math.PI) {
                    const layer = map.layers[n];
                    layer.cover[i] = 0;
                    if (!known) continue;
                    const slot = cross / TURN;
                    const first = line * TURNS + Math.floor(slot);
                    const mix = slot - Math.floor(slot);
                    const u = paths[first] * (1 - mix) + paths[first + 1] * mix;
                    if (u <= 1 / OUTER || u >= 1 / INNER) continue;
                    const radius = 1 / u;
                    const [c, s] = [Math.cos(cross), Math.sin(cross)];
                    const along = s * sideX;
                    const across = s * sideY * cos - c * sin;
                    const turn = Math.atan2(across, along) / (Math.PI * 2);
                    // Mudança no brilho: a gravidade enfraquece a luz, e o giro reforça o lado que se aproxima
                    const shift = Math.sqrt(1 - 1.5 * u) / (1 + Math.sqrt(0.5 * u * u * u) * x * sin);
                    const soft = step * 1.5; // Borda da largura de um ponto, para não serrilhar
                    layer.ring[i] = Math.min(Math.floor((radius - INNER) / (OUTER - INNER) * RINGS), RINGS - 1);
                    layer.place[i] = (turn + 1) * AROUND;
                    layer.light[i] = 0.3 + 0.7 * shift ** 1.6;
                    layer.back[i] = Math.min(Math.max(across * radius / soft + 0.5, 0), 1);
                    layer.cover[i] = Math.min((radius - INNER) / soft, (OUTER - radius) / soft, 1) * (n ? 0.85 : 1);
                }
            }
        }
    }

    function shade() {
        // Quanto cada faixa já girou: as de dentro são mais rápidas
        const turns = Float32Array.from({ length: RINGS }, (_, ring) => {
            const radius = INNER + (Math.floor(ring / RINGS * BANDS) + 0.5) / BANDS * (OUTER - INNER);
            return AROUND - time * Math.sqrt(0.5 / radius ** 3) * 5 / (Math.PI * 2) % 1 * AROUND;
        });
        const { layers, skyX, skyY, image } = map;
        const pixels = image.data;
        const drift = time * 5 + SKY * 64;

        for (let i = 0, p = 0; i < skyX.length; i++, p += 4) {
            let red = 0;
            let green = 0;
            let blue = 0;
            let through = 1; // Quanto ainda passa do que está atrás
            for (let n = 0; n < 2; n++) {
                const layer = layers[n];
                const cover = layer.cover[i];
                if (!cover) continue;
                const ring = layer.ring[i];
                const stripe = stripes[ring * AROUND + (Math.floor(layer.place[i] + turns[ring]) & (AROUND - 1))];
                const light = layer.light[i] * stripe;
                const white = Math.min(Math.max(light - 0.95, 0) * 0.9, 0.5); // O lado que se aproxima clareia
                const dim = Math.min(light, 1);
                const back = layer.back[i];
                const amount = through * cover;
                const mix = (channel) => {
                    const base = (FRONT[channel] + (BACK[channel] - FRONT[channel]) * back) * dim;
                    return (base + (255 - base) * white) * amount;
                };
                red += mix(0);
                green += mix(1);
                blue += mix(2);
                through *= 1 - cover;
            }
            const x = skyX[i];
            if (through > 0.02 && x === x) { // NaN: a luz deste ponto teria vindo de dentro do buraco
                const at = ((Math.floor(skyY[i] + SKY * 64) & (SKY - 1)) * SKY + (Math.floor(x + drift) & (SKY - 1))) * 4;
                red += sky[at] * through;
                green += sky[at + 1] * through;
                blue += sky[at + 2] * through;
            }
            pixels[p] = red;
            pixels[p + 1] = green;
            pixels[p + 2] = blue;
        }
        smallCtx.putImageData(image, 0, 0);
    }

    // ---------- Nomes ----------
    function write(ctx, text, x, y, color) {
        ctx.font = `700 ${lab.width < 500 ? 13 : 16}px Lato, sans-serif`;
        ctx.textAlign = 'center';
        ctx.lineJoin = 'round';
        ctx.lineWidth = 4;
        ctx.strokeStyle = 'rgba(16, 20, 26, 0.85)'; // Contorno, para ler em cima de qualquer cor
        ctx.strokeText(text, x, y);
        ctx.fillStyle = color;
        ctx.fillText(text, x, y);
    }

    // Até onde o disco aparece, para cima ou para baixo do centro
    function reach(direction, tilt) {
        const [sin, cos] = [Math.sin(tilt), Math.cos(tilt)];
        let cross = Math.atan2(cos, -direction * sin);
        if (cross < 0) cross += Math.PI;
        let farthest = 0;
        for (let line = 0; line < ROWS; line++) {
            for (let n = 0; n < 2; n++) {
                const u = paths[line * TURNS + Math.round((cross + n * Math.PI) / TURN)];
                if (u > 1 / OUTER && u < 1 / INNER) farthest = (line + 0.5) * ROW;
            }
        }
        return farthest;
    }

    function drawNames(ctx) {
        const unit = Math.min(lab.width / 23, lab.height / 16) * lab.value('size') / 45;
        const tilt = Math.max(lab.value('tilt'), 0.5) * Math.PI / 180;
        const x = lab.width / 2 + hole.x;
        const y = lab.height / 2 + hole.y;
        const [gold, blue, white] = ['#ffd97a', '#a9d3f7', '#f1f3f5'];
        write(ctx, 'sombra', x, y - unit * 0.6, white);
        if (tilt < 1.05) { // Visto mais de cima: cada metade no seu lugar
            write(ctx, 'parte de trás', x, y - unit * (2.6 + reach(1, tilt)) / 2, blue);
            write(ctx, 'parte da frente', x, y + unit * (2.6 + reach(-1, tilt)) / 2 + 6, gold);
            return;
        }
        write(ctx, 'parte de trás, por cima', x, y - unit * reach(1, tilt) - 12, blue);
        write(ctx, 'parte de trás, por baixo', x, y + unit * reach(-1, tilt) + 24, blue);
        write(ctx, 'parte da frente', x, y + unit * 10.6 * Math.cos(tilt) * 0.55 + 5, gold);
        write(ctx, 'se aproxima', x - unit * 8.6, y - unit * 2.9, white);
        write(ctx, 'se afasta', x + unit * 8.6, y - unit * 2.9, white);
    }

    function draw() {
        if (!lab.width || !lab.height) return;
        if (!paths) {
            tracePaths();
            paintSky();
            paintStripes();
        }
        const started = performance.now();
        const now = [lab.width, lab.height, lab.value('size'), lab.value('tilt'), Math.round(hole.x * 2), Math.round(hole.y * 2), quality, moving()].join();
        if (now !== key) {
            key = now;
            compose();
        }
        shade();

        const { ctx } = lab;
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(small, 0, 0, lab.width, lab.height);
        if (names) drawNames(ctx);

        // Em aparelhos mais lentos, diminui a resolução até a animação ficar leve
        slow = performance.now() - started > 15 ? slow + 1 : Math.max(slow - 1, 0);
        if (slow > 15 && quality > 0.2) {
            quality *= 0.65;
            slow = 0;
        }
    }

    return {
        draw,
        showNames(on) { names = on; },
        resize: () => {
            hole = { x: 0, y: 0 };
            goal = { x: 0, y: 0 };
        },
        reset: () => { goal = { x: 0, y: 0 }; if (lab.paused) hole = { ...goal }; },
        advance(elapsed) {
            time += elapsed;
            const pull = 1 - Math.exp(-elapsed * 5);
            hole.x += (goal.x - hole.x) * pull;
            hole.y += (goal.y - hole.y) * pull;
        },
        moveTo({ x, y }, now) {
            goal = {
                x: Math.min(Math.max(x, 0), lab.width) - lab.width / 2,
                y: Math.min(Math.max(y, 0), lab.height) - lab.height / 2
            };
            if (!now) return;
            hole = { ...goal };
            if (!lab.paused) movedAt = performance.now();
        }
    };
}
