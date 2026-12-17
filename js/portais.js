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

    const cells = Array.from({ length: 81 }, () => Math.random() < 0.35);
    const blobs = [[0.5, 0.9, BLUE], [0.45, -1.3, DEEP], [0.3, 2.1, WHITE], [0.6, -0.7, '#3e6f9e']];

    const SCENES = {
        gravidade(time) {
            disc(0, 0, 0.42, 'rgba(91, 155, 213, 0.3)');
            disc(0, 0, 0.24, BLUE);
            disc(0, 0, 0.12, WHITE);
            [[0.55, 1.6, 0.07, WHITE], [0.78, 0.9, 0.1, DEEP]].forEach(([distance, speed, size, color]) => {
                const angle = time * speed;
                ctx.globalAlpha = 0.35;
                ctx.beginPath();
                ctx.arc(0, 0, distance, angle - 1.4, angle);
                ctx.strokeStyle = color;
                ctx.lineWidth = 0.025;
                ctx.stroke();
                ctx.globalAlpha = 1;
                disc(Math.cos(angle) * distance, Math.sin(angle) * distance, size, color);
            });
        },
        fluidos(time) {
            ctx.filter = 'blur(6px)';
            blobs.forEach(([distance, speed, color], index) => {
                const angle = time * speed * 0.6 + index * 1.7;
                const wobble = 0.12 * Math.sin(time * 1.3 + index);
                ctx.globalAlpha = 0.75;
                disc(Math.cos(angle) * (distance + wobble), Math.sin(angle) * (distance - wobble), 0.42, color);
            });
            ctx.filter = 'none';
            ctx.globalAlpha = 1;
        },
        solar(time) {
            [0.38, 0.6, 0.85].forEach((radius) => ring(radius, 'rgba(185, 192, 199, 0.3)', 0.015, 0.5));
            const planets = [[0.38, 2.2, 0.06, '#a9a29a'], [0.6, 1.2, 0.08, DEEP], [0.85, 0.6, 0.11, '#d8b08c']];
            const place = ([radius, speed, size, color]) => [Math.cos(time * speed) * radius, Math.sin(time * speed) * radius * 0.5, size, color];
            planets.map(place).filter(([, y]) => y < 0).forEach((planet) => disc(...planet));
            disc(0, 0, 0.2, 'rgba(255, 205, 110, 0.3)');
            disc(0, 0, 0.13, '#ffd27a');
            planets.map(place).filter(([, y]) => y >= 0).forEach((planet) => disc(...planet));
        },
        celulas(time) {
            const step = Math.floor(time * 3);
            cells.forEach((alive, index) => {
                const x = index % 9;
                const y = Math.floor(index / 9);
                const on = alive !== ((x * 7 + y * 3 + step) % 11 < 2); // Pisca como se nascessem e morressem
                if (!on) return;
                ctx.fillStyle = (x + y + step) % 4 ? DEEP : WHITE;
                ctx.fillRect(-0.9 + x * 0.2 + 0.015, -0.9 + y * 0.2 + 0.015, 0.17, 0.17);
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
        'buraco-negro'(time) {
            for (let i = 0; i < 9; i++) {
                const y = -0.8 + i * 0.2;
                const shift = (time * 0.5 + i * 0.13) % 1;
                ctx.beginPath();
                for (let x = -1; x <= 1; x += 0.05) {
                    const distance = Math.hypot(x, y);
                    if (distance < 0.3) break; // Caiu
                    ctx.lineTo(x, y - Math.sign(y || 1) * 0.09 / (distance * distance + 0.15) * (x + 1) / 2);
                }
                ctx.globalAlpha = 0.25 + 0.5 * (1 - shift);
                ctx.strokeStyle = BLUE;
                ctx.lineWidth = 0.02;
                ctx.stroke();
            }
            ctx.globalAlpha = 1;
            ctx.setLineDash([0.05, 0.05]);
            ring(0.45, 'rgba(181, 216, 247, 0.6)', 0.012);
            ctx.setLineDash([]);
            disc(0, 0, 0.3, '#000');
        },
        som(time) {
            [[BLUE, 0.035, 1, 0], [DEEP, 0.02, 1.6, 1.2]].forEach(([color, width, cycles, phase]) => {
                ctx.beginPath();
                for (let x = -1; x <= 1; x += 0.02) {
                    const fade = Math.cos(x * Math.PI / 2); // Some nas bordas do portal
                    ctx.lineTo(x, Math.sin(x * Math.PI * 2 * cycles + time * 3 + phase) * 0.4 * fade);
                }
                ctx.strokeStyle = color;
                ctx.lineWidth = width;
                ctx.stroke();
            });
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
        return { item, link, paint, context: canvas.getContext('2d'), density, time: Math.random() * 10, hover: false };
    }).filter(Boolean);
    list.classList.add('portals');

    function draw(portal) {
        ctx = portal.context;
        const half = SIZE * portal.density / 2;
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
