// Laboratório: gravidade 2D. É um modelo lúdico, com valores escolhidos pelo visual.
(function () {
    const count = document.getElementById('count');

    // O sol fica no ponto 0,0. O menor lado da tela mostra de -VIEW a +VIEW.
    const VIEW = 300;
    const SUN_RADIUS = 20;
    const SUN_PULL = 5000000;
    const PLANET_PULL = 600;    // Por unidade de tamanho: os planetas se puxam pouco
    const MAX_PLANETS = 60;     // Todos se puxam entre si, então a conta cresce rápido
    const MAX_DISTANCE = 1500;  // Quem passa daqui se perdeu no espaço
    const STEP = 1 / 240;       // Passo fixo da física, em segundos
    const TRAIL = 70;           // Pontos do rastro
    const COLORS = ['#8fc1ee', '#5b9bd5', '#f1f3f5', '#b5d8f7', '#7fa8c9'];

    let planets = [];
    let created = 0;
    let scale = 1;
    let pending = 0;

    const lab = createLab({ onResize: resize, onFrame: frame });
    const { canvas, ctx } = lab;
    const attraction = () => lab.value('attraction') / 100;

    // ---------- Planetas ----------
    function addPlanet(x, y) {
        const distance = Math.max(Math.hypot(x, y), SUN_RADIUS * 2);
        const angle = Math.atan2(y, x);
        // Velocidade de uma órbita circular. Com a atração no zero, usa um mínimo para não nascer parado
        const speed = Math.sqrt(SUN_PULL * Math.max(attraction(), 0.1) / distance);

        planets.push({
            x: Math.cos(angle) * distance,
            y: Math.sin(angle) * distance,
            vx: -Math.sin(angle) * speed,
            vy: Math.cos(angle) * speed,
            size: 4 + (created * 3) % 5,
            color: COLORS[created % COLORS.length],
            trail: []
        });
        created++;
        if (planets.length > MAX_PLANETS) planets.shift(); // Sai o mais antigo
        showCount();
    }

    function reset() {
        planets = [];
        created = 0;
        lab.setValue('attraction', 100);
        lab.setValue('speed', 100);
        [[80, 0.4], [130, 2.6], [185, 4.4], [245, 5.6]].forEach(([distance, angle]) =>
            addPlanet(Math.cos(angle) * distance, Math.sin(angle) * distance));
        draw();
    }

    // ---------- Física ----------
    function step() {
        const sunPull = SUN_PULL * attraction();
        const planetPull = PLANET_PULL * attraction();

        planets.forEach((planet) => {
            const squared = planet.x ** 2 + planet.y ** 2;
            const force = sunPull / (squared * Math.sqrt(squared));
            let ax = -planet.x * force;
            let ay = -planet.y * force;

            planets.forEach((other) => {
                if (other === planet) return;
                const dx = other.x - planet.x;
                const dy = other.y - planet.y;
                const near = dx * dx + dy * dy + 100; // O +100 evita um puxão infinito quando se encostam
                const pull = planetPull * other.size / (near * Math.sqrt(near));
                ax += dx * pull;
                ay += dy * pull;
            });
            planet.vx += ax * STEP;
            planet.vy += ay * STEP;
        });

        planets.forEach((planet) => {
            planet.x += planet.vx * STEP;
            planet.y += planet.vy * STEP;
        });

        const before = planets.length;
        planets = planets.filter((planet) => {
            const distance = Math.hypot(planet.x, planet.y);
            return distance > SUN_RADIUS && distance < MAX_DISTANCE;
        });
        if (planets.length !== before) showCount();
    }

    // ---------- Desenho ----------
    function circle(x, y, radius, color) {
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();
    }

    function draw() {
        ctx.clearRect(0, 0, lab.width, lab.height);
        ctx.save();
        ctx.translate(lab.width / 2, lab.height / 2);
        ctx.scale(scale, scale);

        // O rastro some aos poucos: quatro trechos, do mais apagado ao mais forte
        ctx.lineWidth = 1.5;
        planets.forEach(({ trail, color }) => {
            ctx.strokeStyle = color;
            const part = Math.ceil(trail.length / 4);
            for (let i = 0; i < 4; i++) {
                const points = trail.slice(i * part, (i + 1) * part + 1);
                if (points.length < 2) continue;
                ctx.globalAlpha = 0.12 * (i + 1);
                ctx.beginPath();
                points.forEach(([x, y]) => ctx.lineTo(x, y));
                ctx.stroke();
            }
        });
        ctx.globalAlpha = 1;

        circle(0, 0, SUN_RADIUS * 1.7, 'rgba(91, 155, 213, 0.3)');
        circle(0, 0, SUN_RADIUS, '#8fc1ee');
        circle(0, 0, SUN_RADIUS * 0.5, '#f1f3f5');
        planets.forEach((planet) => circle(planet.x, planet.y, planet.size, planet.color));
        ctx.restore();
    }

    function resize() {
        scale = Math.min(lab.width, lab.height) / (VIEW * 2);
        draw();
    }

    function frame(elapsed) {
        pending += elapsed * lab.value('speed') / 100;
        while (pending >= STEP) {
            step();
            pending -= STEP;
        }
        planets.forEach((planet) => {
            planet.trail.push([planet.x, planet.y]);
            if (planet.trail.length > TRAIL) planet.trail.shift();
        });
        draw();
    }

    // ---------- Controles ----------
    function showCount() {
        count.textContent = planets.length === 1 ? '1 planeta' : `${planets.length} planetas`;
    }

    document.getElementById('reset').addEventListener('click', reset);
    canvas.addEventListener('click', (event) => {
        const { x, y } = lab.point(event);
        addPlanet((x - lab.width / 2) / scale, (y - lab.height / 2) / scale);
        draw();
    });

    // Para quem usa teclado: nasce em um lugar sorteado
    document.getElementById('add').addEventListener('click', () => {
        const distance = 70 + Math.random() * 200;
        const angle = Math.random() * Math.PI * 2;
        addPlanet(Math.cos(angle) * distance, Math.sin(angle) * distance);
        draw();
    });

    lab.start();
    reset();
})();
