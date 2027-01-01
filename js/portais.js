// Laboratório da página inicial: cada experimento vira um portal com uma prévia animada.
// Sem JavaScript, os links continuam como quadros simples. Usa reduceMotion, de js/script.js.
(function () {
    const list = document.querySelector('.lab-list');
    if (!list) return;

    const TURN = Math.PI * 2;
    const SIZE = 150; // Diâmetro do portal, em pixels
    const BLUE = '#8fc1ee';
    const DEEP = '#5b9bd5';
    const WHITE = '#f1f3f5';

    // ---------- Cenas: cada uma desenha no círculo de -1 a 1 ----------
    let ctx = null;

    function disc(x, y, radius, color) {
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, TURN);
        ctx.fillStyle = color;
        ctx.fill();
    }

    function ring(radius, color, width, flat = 1) {
        ctx.beginPath();
        ctx.ellipse(0, 0, radius, radius * flat, 0, 0, TURN);
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.stroke();
    }

    // Astro com um lado iluminado pelo centro do portal
    function planet(x, y, size, color) {
        disc(x, y, size, color);
        const toCenter = Math.atan2(-y, -x);
        ctx.beginPath();
        ctx.arc(x, y, size, toCenter + Math.PI / 2, toCenter - Math.PI / 2);
        ctx.fillStyle = 'rgba(8, 12, 20, 0.55)';
        ctx.fill();
    }

    function glow(radius, color) {
        const light = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
        light.addColorStop(0, color);
        light.addColorStop(1, 'rgba(0, 0, 0, 0)');
        disc(0, 0, radius, light);
    }

    // Jogo da Vida de verdade, em um quadro pequeno cujas bordas se ligam
    const LIFE = 17;
    const life = { ages: [], marks: [], past: [], generation: 0, step: null };
    function restartLife() {
        life.ages = new Array(LIFE * LIFE).fill(0);
        life.marks = new Array(LIFE * LIFE).fill(0);
        life.past = [];
        life.generation = 0;
        [[8, 7], [9, 7], [7, 8], [8, 8], [8, 9]].forEach(([x, y]) => { life.ages[y * LIFE + x] = 1; }); // R-pentominó
        for (let i = 0; i < 16; i++) nextGeneration(); // Já aparece com movimento
    }
    function nextGeneration() {
        const { ages } = life;
        const next = ages.map((age, index) => {
            const [x, y] = [index % LIFE, Math.floor(index / LIFE)];
            let near = 0;
            for (let down = -1; down <= 1; down++) {
                for (let right = -1; right <= 1; right++) {
                    if (!down && !right) continue;
                    if (ages[((y + down + LIFE) % LIFE) * LIFE + (x + right + LIFE) % LIFE]) near++;
                }
            }
            return near === 3 || (near === 2 && age) ? age + 1 : 0;
        });
        life.marks = life.marks.map((mark, index) => (ages[index] && !next[index] ? 1 : mark * 0.8));
        life.ages = next;
        life.generation++;
        life.past.push(next.map((age) => (age ? 1 : 0)).join(''));
        if (life.past.length > 7) life.past.shift();
    }
    // Parou ou só repete o mesmo desenho
    const lifeIsOver = () => life.generation > 220 || life.past.indexOf(life.past[life.past.length - 1]) < life.past.length - 1;

    // Pontinhos de ar: lugar de descanso de cada um
    const air = Array.from({ length: 150 }, (_, index) => [(index * 0.618034 % 1) * 2 - 1, (index * 0.754878 % 1) * 0.34 - 0.12]);

    const SCENES = {
        gravidade(time) {
            // A malha se aperta em volta da estrela
            const bend = (x, y) => {
                const pull = 1 - 0.16 / (x * x + y * y + 0.28);
                return [x * pull, y * pull];
            };
            ctx.strokeStyle = 'rgba(91, 155, 213, 0.38)';
            ctx.lineWidth = 0.012;
            ctx.beginPath();
            for (let line = -1.4; line <= 1.41; line += 0.28) {
                for (let along = -1.4; along <= 1.41; along += 0.1) ctx[along === -1.4 ? 'moveTo' : 'lineTo'](...bend(line, along));
                for (let along = -1.4; along <= 1.41; along += 0.1) ctx[along === -1.4 ? 'moveTo' : 'lineTo'](...bend(along, line));
            }
            ctx.stroke();
            glow(0.5, 'rgba(255, 205, 110, 0.55)');
            disc(0, 0, 0.17, '#ffd97a');
            disc(0, 0, 0.1, '#ffedbd');
            [[0.48, 1.5, 0.07, BLUE], [0.82, 0.7, 0.1, DEEP]].forEach(([distance, speed, size, color]) => {
                const angle = time * speed;
                for (let part = 0; part < 12; part++) { // O rastro some aos poucos
                    ctx.beginPath();
                    ctx.arc(0, 0, distance, angle - (part + 1) * 0.16, angle - part * 0.16);
                    ctx.globalAlpha = 0.7 * (1 - part / 12);
                    ctx.strokeStyle = color;
                    ctx.lineWidth = 0.025;
                    ctx.stroke();
                }
                ctx.globalAlpha = 1;
                planet(Math.cos(angle) * distance, Math.sin(angle) * distance, size, color);
            });
        },
        fluidos(time) {
            // Dois redemoinhos, cada um enrolando tinta azul e dourada
            ctx.filter = 'blur(2px)';
            [[-0.36, 0.3, 1], [0.38, -0.3, -1]].forEach(([x, y, way], index) => {
                const [left, top] = [x + 0.05 * Math.sin(time * 0.7 + index), y + 0.05 * Math.cos(time * 0.9 + index)];
                [BLUE, '#f2c14e', DEEP, '#d9a53c'].forEach((color, arm) => {
                    ctx.fillStyle = color;
                    ctx.globalAlpha = 0.85;
                    ctx.beginPath();
                    const edge = (far, shift) => {
                        const angle = arm * TURN / 4 + shift + way * (time * 1.1 - far * 4);
                        ctx.lineTo(left + Math.cos(angle) * far * 0.64, top + Math.sin(angle) * far * 0.64);
                    };
                    for (let far = 0; far <= 1.001; far += 0.05) edge(far, 0);
                    for (let far = 1; far >= 0; far -= 0.05) edge(far, TURN / 4 * (1 - far ** 2)); // Afina até a ponta
                    ctx.fill();
                });
            });
            ctx.filter = 'none';
            ctx.globalAlpha = 1;
        },
        solar(time) {
            const flat = 0.5;
            [0.34, 0.52, 0.72, 0.95].forEach((radius) => ring(radius, 'rgba(185, 192, 199, 0.3)', 0.012, flat));
            const place = (radius, angle) => [Math.cos(angle) * radius, Math.sin(angle) * radius * flat];
            const things = [
                [...place(0.34, time * 1.7), (x, y) => planet(x, y, 0.05, '#e3c690')],
                [...place(0.52, time * 1.1 + 2), (x, y) => {
                    disc(x, y, 0.075, DEEP);
                    disc(x - 0.02, y - 0.015, 0.032, '#6fae6a');
                    planet(x, y, 0.075, 'rgba(0, 0, 0, 0)');
                }],
                [...place(0.72, time * 0.6 + 4), (x, y) => {
                    disc(x, y, 0.13, '#d8b08c');
                    ctx.fillStyle = '#a8683f';
                    ctx.fillRect(x - 0.12, y - 0.055, 0.24, 0.03);
                    ctx.fillRect(x - 0.125, y + 0.02, 0.25, 0.035);
                    planet(x, y, 0.13, 'rgba(0, 0, 0, 0)');
                }],
                [...place(0.95, time * 0.4 + 0.6), (x, y) => {
                    const halfRing = (start) => {
                        ctx.beginPath();
                        ctx.ellipse(x, y, 0.19, 0.06, -0.3, start, start + Math.PI);
                        ctx.strokeStyle = '#cdb782';
                        ctx.lineWidth = 0.03;
                        ctx.stroke();
                    };
                    halfRing(Math.PI); // Metade do anel passa atrás do planeta
                    planet(x, y, 0.1, '#e6d3a3');
                    halfRing(0);
                }]
            ].sort((a, b) => a[1] - b[1]);
            things.filter(([, y]) => y < 0).forEach(([x, y, paint]) => paint(x, y));
            glow(0.36, 'rgba(255, 205, 110, 0.6)');
            disc(0, 0, 0.13, '#ffd27a');
            things.filter(([, y]) => y >= 0).forEach(([x, y, paint]) => paint(x, y));

            // O cometa, com o rastro seguindo a curva
            const comet = (part) => {
                const angle = -time * 0.9 + part * 0.09;
                const [x, y] = [0.3 + 0.55 * Math.cos(angle), 0.3 * Math.sin(angle)];
                return [x * 0.8 + y * 0.6, y * 0.8 - x * 0.6];
            };
            ctx.lineCap = 'round';
            ctx.strokeStyle = '#cfe8ff';
            for (let end = 14; end > 0; end--) { // Somados, os traços clareiam em direção ao cometa
                ctx.beginPath();
                for (let part = 0; part <= end; part++) ctx.lineTo(...comet(part));
                ctx.globalAlpha = 0.12;
                ctx.lineWidth = 0.01 + 0.045 * (1 - end / 14);
                ctx.stroke();
            }
            ctx.globalAlpha = 1;
            disc(...comet(0), 0.036, WHITE);
            ctx.globalAlpha = 1;
        },
        celulas(time) {
            const step = Math.floor(time * 7);
            if (life.step === null || lifeIsOver()) restartLife();
            else if (step !== life.step) nextGeneration();
            life.step = step;
            const size = 2 / LIFE;
            life.ages.forEach((age, index) => {
                const x = (index % LIFE + 0.5) * size - 1;
                const y = (Math.floor(index / LIFE) + 0.5) * size - 1;
                if (!age && life.marks[index] < 0.1) return;
                // As mesmas cores do experimento: nova, adulta e antiga. O rastro fica escuro
                if (age) disc(x, y, size * 0.42, age < 3 ? WHITE : age < 12 ? BLUE : age < 60 ? '#4d8cc7' : '#f2c14e');
                else disc(x, y, size * 0.36, `rgba(77, 140, 199, ${0.4 * life.marks[index]})`);
            });
        },
        arvore(time) {
            ctx.lineCap = 'round';
            const branch = (x, y, angle, length, depth) => {
                const endX = x + Math.cos(angle) * length;
                const endY = y + Math.sin(angle) * length;
                ctx.beginPath();
                ctx.moveTo(x, y);
                ctx.lineTo(endX, endY);
                ctx.strokeStyle = depth > 4 ? '#3e6f9e' : depth > 2 ? DEEP : BLUE;
                ctx.lineWidth = 0.012 * depth + 0.008;
                ctx.stroke();
                if (depth === 0) return;
                const sway = Math.sin(time * 1.4 + depth) * 0.06;
                branch(endX, endY, angle - 0.45 + sway, length * 0.72, depth - 1);
                branch(endX, endY, angle + 0.45 + sway, length * 0.72, depth - 1);
            };
            branch(0, 0.95, -Math.PI / 2, 0.5, 7);
        },
        girassol(time) {
            const golden = Math.PI * (3 - Math.sqrt(5));
            const spin = time * 0.15;
            for (let i = 0; i < 21; i++) {
                ctx.save();
                ctx.rotate(i * golden + spin);
                ctx.beginPath();
                ctx.ellipse(0.68, 0, 0.24 + 0.015 * Math.sin(time * 2 + i), 0.09, 0, 0, TURN);
                ctx.fillStyle = i % 2 ? '#e0a030' : '#ffd05a';
                ctx.fill();
                ctx.restore();
            }
            disc(0, 0, 0.54, '#3a2413');
            const born = time * 4;
            for (let i = 0; i < 130; i++) {
                const age = i + born % 1; // Nascem no centro e vão para fora
                const angle = (Math.floor(born) - i) * golden + spin;
                const radius = 0.045 * Math.sqrt(age);
                disc(Math.cos(angle) * radius, Math.sin(angle) * radius, 0.018, i < 40 ? '#c9b458' : '#c98a3a');
            }
        },
        'buraco-negro'(time) {
            // Como no modo Telescópio: a parte de trás do disco (azul) aparece por cima e por baixo da sombra
            const band = (from, to, point, paint) => {
                const [rows, parts] = [4, 22];
                for (let row = 0; row < rows; row++) {
                    for (let part = 0; part < parts; part++) {
                        const [start, end] = [from + (to - from) * part / parts, from + (to - from) * (part + 1.15) / parts];
                        ctx.beginPath();
                        [[row, start], [row, end], [row + 0.93, end], [row + 0.93, start]].forEach(([far, angle]) => ctx.lineTo(...point(far / rows, Math.min(angle, to))));
                        ctx.closePath();
                        // Manchas que giram com o disco; o lado esquerdo vem na nossa direção e brilha mais
                        const spot = 0.5 + 0.5 * Math.sin(start * 5 + row * 2.1 + time * (2.6 - row * 0.3));
                        ctx.fillStyle = paint;
                        ctx.globalAlpha = (0.45 + 0.4 * spot) * (0.8 - 0.25 * Math.cos(start)) + 0.1;
                        ctx.fill();
                    }
                }
                ctx.globalAlpha = 1;
            };
            const mix = (start, end, part) => start + (end - start) * part;
            ctx.strokeStyle = 'rgba(91, 155, 213, 0.25)';
            ctx.lineWidth = 0.014;
            [0.75, 0.95, 1.12].forEach((radius) => { // O fundo curvado
                ctx.beginPath();
                ctx.ellipse(0, 0, radius, radius * 0.94, 0, 0, TURN);
                ctx.stroke();
            });
            band(0, Math.PI, (far, angle) => [Math.cos(angle) * mix(0.33, 0.44, far), Math.sin(angle) * mix(0.33, 0.48, far)], '#4d8cc7');
            band(Math.PI, TURN, (far, angle) => [Math.cos(angle) * mix(0.36, 1.05, far),
                -(Math.abs(Math.sin(angle)) ** mix(1, 1.7, far)) * mix(0.36, 0.72, far)], BLUE);
            disc(0, 0, 0.32, '#000');
            ring(0.325, 'rgba(255, 217, 122, 0.8)', 0.014);
            band(0, Math.PI, (far, angle) => [Math.cos(angle) * mix(0.36, 1.05, far), Math.sin(angle) * mix(0.08, 0.25, far)], '#f2c14e');
        },
        som(time) {
            // De cima para baixo, como no experimento: a onda, o ar e as ondas simples que a formam
            const wave = (x) => {
                let sum = 0;
                for (let part = 1; part <= 6; part++) sum += Math.sin((x * 5 - time * 2.4) * part) / part;
                return sum;
            };
            ctx.beginPath();
            for (let x = -1; x <= 1.001; x += 0.02) ctx.lineTo(x, -0.5 - wave(x) * 0.13);
            ctx.strokeStyle = BLUE;
            ctx.lineWidth = 0.035;
            ctx.stroke();
            air.forEach(([x, y]) => disc(x + 0.075 * Math.cos(x * 5 - time * 2.4), y, 0.016, '#b5d8f7'));
            for (let part = 1; part <= 7; part++) {
                const high = 0.42 / part * (0.85 + 0.15 * Math.sin(time * 2 + part));
                ctx.fillStyle = part === 1 ? '#f2c14e' : BLUE;
                ctx.fillRect(-0.56 + (part - 1) * 0.165, 0.74 - high, 0.09, high);
            }
        }
    };

    // ---------- Portais ----------
    const portals = [...list.querySelectorAll('li')].map((item) => {
        const link = item.querySelector('a');
        const name = link.getAttribute('href').split('/').pop().replace('.html', '');
        const paint = SCENES[name];
        if (!paint) return null;

        const portal = document.createElement('div');
        portal.className = 'portal';
        portal.setAttribute('aria-hidden', 'true');
        const canvas = document.createElement('canvas');
        const density = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = canvas.height = Math.round(SIZE * density);
        portal.append(canvas);
        item.prepend(portal);
        return { item, link, paint, context: canvas.getContext('2d'), time: Math.random() * 10, hover: false };
    }).filter(Boolean);
    list.classList.add('portals');

    function draw(portal) {
        ctx = portal.context;
        const half = ctx.canvas.width / 2; // O quadro inteiro, para nada sobrar na borda
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, half * 2, half * 2);
        ctx.setTransform(half * 0.86, 0, 0, half * 0.86, half, half);
        portal.paint(portal.time);
    }

    portals.forEach((portal) => {
        portal.item.addEventListener('pointerenter', () => { portal.hover = true; });
        portal.item.addEventListener('pointerleave', () => { portal.hover = false; });
        draw(portal);
    });

    // Só anima com a seção na tela
    let frame = null;
    let last = 0;
    function animate(now) {
        frame = requestAnimationFrame(animate);
        const elapsed = Math.min((now - last) / 1000, 0.05);
        last = now;
        portals.forEach((portal) => {
            portal.time += elapsed * (portal.hover ? 2.5 : 1); // Com o mouse em cima, acelera
            draw(portal);
        });
    }
    if (!reduceMotion && 'IntersectionObserver' in window) {
        new IntersectionObserver((entries) => {
            const visible = entries[entries.length - 1].isIntersecting;
            if (visible && frame === null) {
                last = performance.now();
                frame = requestAnimationFrame(animate);
            } else if (!visible && frame !== null) {
                cancelAnimationFrame(frame);
                frame = null;
            }
        }).observe(list);
    }

    // ---------- Entrar no portal ----------
    // O portal cresce até cobrir a tela, e só então a página do experimento abre
    const jump = document.createElement('div');
    jump.className = 'portal-jump';
    document.body.append(jump);

    portals.forEach(({ link, item }) => link.addEventListener('click', (event) => {
        if (reduceMotion || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        const rect = item.querySelector('.portal').getBoundingClientRect();
        jump.style.setProperty('--x', `${rect.left + rect.width / 2}px`);
        jump.style.setProperty('--y', `${rect.top + rect.height / 2}px`);
        jump.classList.remove('open');
        void jump.offsetWidth; // Recomeça a animação
        jump.classList.add('open');
        setTimeout(() => { window.location.href = link.href; }, 550);
    }));
    // Ao voltar pelo histórico, a página não pode reaparecer coberta
    window.addEventListener('pageshow', () => jump.classList.remove('open'));
})();
