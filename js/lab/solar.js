// Laboratório: sistema solar. Em "Explorar", a direção de cada planeta na data é real; tamanhos e distâncias, não.
// Os modos em escala ficam em solar-escala.js, as posições em solar-ceu.js e os desenhos dos astros
// em solar-longe.js, solar-superficies.js e solar-cometa.js.
(function () {
    // "days" é a duração do ano, "distance" é a distância média do Sol em milhões de km e
    // "diameter" é o diâmetro em km (NASA). "size" é só o tamanho do desenho, e "reach" é
    // quanto espaço o astro ocupa de perto, com anéis e luas, em raios. "focus" é o ponto que
    // a câmera olha no zoom máximo: a beirada, ou o que houver de mais interessante
    const BODIES = [
        { id: 'sun', name: 'Sol', diameter: 1392700, size: 15, color: '#ffd27a', reach: 1.6, focus: [0, -0.9],
            about: 'É uma estrela: uma bola de gás quente que concentra 99,8% da massa do sistema solar. A superfície tem cerca de 5.500 °C. As manchas escuras são regiões mais frias, e os arcos na borda são erupções.' },
        { id: 'mercury', name: 'Mercúrio', days: 88, distance: 57.9, diameter: 4879, size: 4, color: '#a9a29a', reach: 1.25, focus: [0, -0.75],
            about: 'É cheio de crateras, porque quase não tem ar para queimar o que cai do espaço. De dia, a temperatura chega a 430 °C; à noite, cai para 180 °C negativos.' },
        { id: 'venus', name: 'Vênus', days: 224.7, distance: 108.2, diameter: 12104, size: 7, color: '#e3c690', reach: 1.45, focus: [0, -0.95],
            about: 'É o planeta mais quente, com cerca de 465 °C no chão. Tem muitos vulcões, e nuvens grossas de ácido sulfúrico cobrem tudo. Aqui elas estão mais finas, para deixar a superfície aparecer.' },
        { id: 'earth', name: 'Terra', days: 365.2, distance: 149.6, diameter: 12756, size: 7.5, color: '#5b9bd5', reach: 1.45, focus: [0, -0.95],
            about: 'É o único lugar onde sabemos que existe vida. A água cobre cerca de 71% da superfície. Procure os pinguins no gelo e a baleia no mar.' },
        { id: 'mars', name: 'Marte', days: 687, distance: 228, diameter: 6792, size: 5.5, color: '#d0714f', reach: 1.35, focus: [0, -0.95],
            about: 'É um deserto frio, avermelhado pela ferrugem do solo. Tem o Monte Olimpo, um vulcão com mais de 20 km de altura, gelo nos polos e jipes-robô enviados da Terra.' },
        { id: 'jupiter', name: 'Júpiter', days: 4331, distance: 778.5, diameter: 142984, size: 15, color: '#d8b08c', reach: 1.75, focus: [0, 0.33],
            about: 'Não tem chão firme: as faixas são nuvens. A Grande Mancha Vermelha é uma tempestade maior que a Terra. Em volta estão as quatro maiores luas, entre as muitas que ele tem.' },
        { id: 'saturn', name: 'Saturno', days: 10747, distance: 1432, diameter: 120536, size: 12, color: '#e6d3a3', ring: true, reach: 2.2, focus: [1.25, 0.1],
            about: 'Também é feito principalmente de gás. Os anéis são pedaços de gelo e rocha, e os de dentro giram mais rápido. No polo norte há uma tempestade em forma de hexágono.' },
        { id: 'uranus', name: 'Urano', days: 30589, distance: 2867, diameter: 51118, size: 9.5, color: '#a8dfe4', reach: 1.75, focus: [0, -0.6],
            about: 'É um gigante gelado que gira praticamente deitado. Por isso, os anéis aparecem em pé. O metano da atmosfera dá a cor azul-esverdeada.' },
        { id: 'neptune', name: 'Netuno', days: 59800, distance: 4515, diameter: 49528, size: 9.5, color: '#5f7fe0', reach: 1.35, focus: [0, 0.2],
            about: 'Tem os ventos mais rápidos do sistema solar, com mais de 2.000 km/h. Eles esticam as nuvens brancas e empurram tempestades escuras.' },
        { id: 'pluto', name: 'Plutão', days: 90560, distance: 5906.4, diameter: 2376, size: 3.5, color: '#c9ab8c', reach: 1.35, focus: [0.1, 0.2],
            about: 'É um mundo gelado, menor que a nossa Lua. Era chamado de planeta até 2006. Virou planeta anão porque divide o caminho com muitos outros corpos do cinturão de Kuiper. A mancha clara em forma de coração é uma planície de gelo de nitrogênio.' }
    ];
    // Só aparece em "Explorar", por isso fica fora da lista. O desenho é o do cometa 67P; a órbita é inventada
    const COMET_BODY = { id: 'comet', name: 'Cometa', size: 2.6, color: '#eaf6ff', reach: 1.3, focus: [0.18, -0.12],
        facts: 'Cometa: um bloco de gelo, poeira e rocha, desenhado com base no 67P, que a sonda Rosetta acompanhou de 2014 a 2016. O 67P tem pouco mais de 4 km de comprimento e dá uma volta no Sol a cada 6,4 anos.',
        about: 'Parece um pato de borracha: são dois blocos unidos por um pescoço liso, com um penhasco de uns 900 m ao lado. É escuro como carvão e tão leve para o seu tamanho que boiaria na água. Perto do Sol, o gelo vira gás e sai em jatos, levando poeira. Procure o módulo Philae, que pousou lá em 2014. Ele está fora de escala, bem maior que o real. O rastro é a poeira que fica pelo caminho: quando a Terra cruza uma trilha dessas, vemos uma chuva de meteoros. Cometas reais também têm uma cauda brilhante, que aponta para longe do Sol.' };
    const ALL = [...BODIES, COMET_BODY];
    const SUN = 0;
    const EARTH = 3;
    const YEAR = 365.25;
    const LIGHT = 17.99;   // Milhões de km que a luz percorre por minuto
    const TILT = 0.62;     // Achatamento das órbitas, como se vistas de lado
    const MARGIN = 22;
    const ZOOM_TIME = 1.4; // Segundos para a câmera passar de um nível a outro
    const CLOSER = 3.2;    // Quanto o segundo nível aumenta em relação ao primeiro

    const select = document.getElementById('planet');
    const facts = document.getElementById('facts');
    const about = document.getElementById('about');
    const clock = document.getElementById('clock');
    const approach = document.getElementById('approach');
    const zoomRange = document.getElementById('zoom');
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const modeSelect = document.getElementById('mode');
    const dateInput = document.getElementById('date');
    const travelButton = document.getElementById('travel');
    const lightButton = document.getElementById('light');
    const PLUTO = 9;
    const COMET_INDEX = 10;
    const TURN = Math.PI * 2;
    const DAY = 86400000; // Milissegundos em um dia
    // Órbitas espaçadas por igual, com lugar para os dois cinturões
    const RINGS = [0, 0, 1, 2, 3, 5, 6, 7, 8, 9.2];
    const ASTEROIDS = Array.from({ length: 260 }, () => [Math.random() * TURN, 4 + (Math.random() + Math.random() - 1) * 0.42]);
    const KUIPER = Array.from({ length: 320 }, () => [Math.random() * TURN, 9.2 + (Math.random() + Math.random() - 1) * 0.6]);
    // Cometa inventado, com uma volta a cada 6 anos. Na órbita oval, ele dispara perto do Sol
    const COMET = { days: 2200, flat: 0.86, size: 4.4, turn: 2.5 };
    const stars = Array.from({ length: 130 }, () => [Math.random(), Math.random(), 0.4 + Math.random() * 0.9]);

    let days = today(); // Dias desde 1º de janeiro de 1970
    let time = 0;  // Segundos de animação das superfícies
    let first = 0; // Raio da primeira órbita e espaço entre elas
    let gap = 0;
    let scale = 1;
    let selected = EARTH;
    let zoom = 0;  // 0 mostra o sistema inteiro; 1, o astro de perto; 2, a superfície
    let flight = null;
    let flightTarget = 0;

    const lab = createLab({ onResize: resize, onFrame: frame });
    const { canvas, ctx } = lab;

    function today() {
        const now = new Date();
        return Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / DAY;
    }
    const mode = () => modeSelect.value;

    const number = (value, digits = 0) => value.toLocaleString('pt-BR', { maximumFractionDigits: digits });

    function duration(value) {
        if (value < YEAR * 2) return `${number(value)} dias`;
        return `${number(value / YEAR, 1)} anos`;
    }

    function lightTime(minutes) {
        if (minutes < 10) return `${number(minutes, 1)} minutos`;
        if (minutes < 60) return `${number(minutes)} minutos`;
        return `${Math.floor(Math.round(minutes) / 60)} h ${Math.round(minutes) % 60} min`;
    }

    function resize() {
        const outer = Math.min(lab.width / 2 - MARGIN, (lab.height / 2 - MARGIN) / TILT);
        scale = Math.min(Math.max(outer / 420, 0.55), 1.2);
        first = outer * 0.17;
        gap = (outer - first) / (RINGS[PLUTO] + 0.4);
        draw();
    }

    // ---------- Câmera ----------
    const orbit = (index) => first + gap * RINGS[index];

    // Posição no sistema, com o Sol no 0,0
    function position(index) {
        if (index === SUN) return { x: 0, y: 0 };
        if (index === COMET_INDEX) return cometPlace();
        const angle = solarSky.longitude(BODIES[index].id, days);
        return { x: Math.cos(angle) * orbit(index), y: -Math.sin(angle) * orbit(index) * TILT };
    }

    const smooth = (value) => value * value * (3 - 2 * value);

    // Quanto tudo cresce, e onde fica o Sol na tela, para o escolhido ir até o centro
    function view() {
        const { size, reach, focus } = ALL[selected];
        const eased = smooth(Math.min(zoom, 1));
        const dive = smooth(Math.max(zoom - 1, 0));
        const close = Math.min(lab.width, lab.height) * 0.48 / reach;
        const factor = (close / (size * scale)) ** eased * CLOSER ** dive;
        const target = position(selected);
        const radius = size * scale * factor;
        return {
            factor,
            x: lab.width / 2 + target.x * (1 - eased) - target.x * factor - focus[0] * radius * dive,
            y: lab.height / 2 + target.y * (1 - eased) - target.y * factor - focus[1] * radius * dive
        };
    }

    function place(index, camera) {
        const { x, y } = position(index);
        return {
            x: camera.x + x * camera.factor,
            y: camera.y + y * camera.factor,
            radius: ALL[index].size * scale * camera.factor
        };
    }

    // ---------- Desenho ----------
    function circle(x, y, radius, color) {
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();
    }

    function drawBody(index, camera) {
        const body = ALL[index];
        const { x, y, radius } = place(index, camera);
        const reach = radius * 2.3;
        if (x < -reach || y < -reach || x > lab.width + reach || y > lab.height + reach) return;

        // De longe, uma bolinha; de perto, a superfície aparece aos poucos
        // O cometa passa tão perto do Sol que, no zoom, os outros astros precisam sair da frente
        const shown = index !== COMET_INDEX && selected === COMET_INDEX ? 1 - Math.min(zoom * 1.5, 1) : 1;
        if (!shown) return;
        const detail = index === selected && index !== PLUTO
            ? Math.min(Math.max(index === COMET_INDEX ? (radius - 5) / 12 : (radius - 24) / 40, 0), 1) : 0;
        if (detail < 1) {
            ctx.globalAlpha = (1 - detail) * shown;
            const from = position(index);
            if (index === COMET_INDEX) circle(x, y, radius, body.color);
            else solarFar.draw(ctx, body.id, body.color, x, y, radius, Math.atan2(-from.y, -from.x), time);
        }
        if (detail > 0) {
            ctx.globalAlpha = detail * shown;
            const { x: fromX, y: fromY } = position(index);
            drawSurface(index, x, y, radius, Math.atan2(-fromY, -fromX), detail);
        }
        ctx.globalAlpha = 1;
        if (index === selected && zoom < 0.3) drawLabel(body, x, y, radius);
    }

    // As superfícies mexem na transparência, então a entrada suave é feita em outro canvas
    const layer = document.createElement('canvas');
    function drawSurface(index, x, y, radius, light, detail) {
        const paint = (context) => {
            if (index === COMET_INDEX) solarComet.draw(context, x, y, radius, light, time, Math.min(0.35 / cometPlace().far, 1));
            else solarSurfaces.draw(context, BODIES[index].id, x, y, radius, time, light);
        };
        if (detail === 1) {
            paint(ctx);
            return;
        }
        if (layer.width !== canvas.width || layer.height !== canvas.height) {
            layer.width = canvas.width;
            layer.height = canvas.height;
        }
        const layerContext = layer.getContext('2d');
        layerContext.setTransform(1, 0, 0, 1, 0, 0);
        layerContext.clearRect(0, 0, layer.width, layer.height);
        layerContext.setTransform(ctx.getTransform());
        paint(layerContext);
        ctx.drawImage(layer, 0, 0, lab.width, lab.height);
    }

    function drawLabel(body, x, y, radius) {
        const edge = radius * (body.ring ? 2 : 1);
        ctx.globalAlpha = 1 - zoom / 0.3;
        ctx.beginPath();
        ctx.arc(x, y, edge + 5, 0, Math.PI * 2);
        ctx.strokeStyle = '#f1f3f5';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        // O nome fica do lado que tem espaço
        const right = x <= lab.width / 2;
        ctx.font = '700 15px Lato, sans-serif';
        ctx.textAlign = right ? 'left' : 'right';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 4;
        ctx.lineJoin = 'round';
        ctx.strokeStyle = '#2b2b2b';
        ctx.fillStyle = '#f1f3f5';
        const textX = x + (edge + 12) * (right ? 1 : -1);
        ctx.strokeText(body.name, textX, y);
        ctx.fillText(body.name, textX, y);
        ctx.globalAlpha = 1;
    }

    function draw() {
        if (!lab.width) return;
        if (mode() !== 'explore') {
            drawScaled();
            return;
        }
        const camera = view();
        ctx.clearRect(0, 0, lab.width, lab.height);

        ctx.globalAlpha = 0.45 + Math.min(zoom, 1) * 0.25;
        stars.forEach(([x, y, size]) => circle(x * lab.width, y * lab.height, size, '#f1f3f5'));
        if (zoom < 1) {
            ctx.globalAlpha = 1 - zoom;
            for (let index = 1; index < BODIES.length; index++) {
                const radius = orbit(index) * camera.factor;
                ctx.beginPath();
                ctx.ellipse(camera.x, camera.y, radius, radius * TILT, 0, 0, Math.PI * 2);
                ctx.strokeStyle = index === selected ? '#5b9bd5' : '#4a4a4a';
                ctx.lineWidth = index === selected ? 1.5 : 1;
                ctx.stroke();
            }
            drawBelt(ASTEROIDS, camera, 1700, '#a89c8c');
            drawBelt(KUIPER, camera, 100000, '#8fa9c0');
            if (selected === COMET_INDEX) drawCometOrbit(camera);
            drawTrail(camera);
        }
        ctx.globalAlpha = 1;

        // De trás para a frente: quem está mais baixo na tela está mais perto
        ALL.map((body, index) => index)
            .filter((index) => index !== COMET_INDEX || cometShown())
            .sort((a, b) => position(a).y - position(b).y)
            .forEach((index) => drawBody(index, camera));

        const date = new Date(days * DAY);
        const year = date.getUTCFullYear();
        setClock(`Data: ${date.toLocaleDateString('pt-BR', { timeZone: 'UTC' })}${year < 1800 || year > 2050 ? ' (posições estimadas)' : ''}`);
    }

    function setClock(text) {
        if (clock.textContent !== text) clock.textContent = text;
    }

    // Cada pedra dá a volta no seu tempo; period é o ano, em dias, no meio do cinturão
    function drawBelt(belt, camera, period, color) {
        const turn = days / period * TURN;
        ctx.fillStyle = color;
        ctx.beginPath();
        belt.forEach(([angle, place]) => {
            const radius = (first + gap * place) * camera.factor;
            const x = camera.x + Math.cos(angle + turn) * radius;
            const y = camera.y - Math.sin(angle + turn) * radius * TILT;
            ctx.rect(x, y, 1.4, 1.4);
        });
        ctx.fill();
    }

    // De perto de outro astro, o cometa não aparece
    const cometShown = () => zoom < 1 || selected === COMET_INDEX;

    function drawCometOrbit(camera) {
        ctx.beginPath();
        for (let step = 0; step < 120; step++) {
            // Mais pontos perto do Sol, onde a curva é fechada
            const turn = step / 120 * TURN;
            const { x, y } = cometPlace((turn - COMET.flat * Math.sin(turn)) / TURN * COMET.days);
            ctx.lineTo(camera.x + x * camera.factor, camera.y + y * camera.factor);
        }
        ctx.closePath();
        ctx.strokeStyle = '#5b9bd5';
        ctx.lineWidth = 1.5;
        ctx.stroke();
    }

    function cometPlace(day = days) {
        const [x, y] = solarSky.kepler((day / COMET.days % 1) * TURN, COMET.flat);
        const size = gap * COMET.size;
        const [cos, sin] = [Math.cos(COMET.turn), Math.sin(COMET.turn)];
        return { x: (x * cos - y * sin) * size, y: -(x * sin + y * cos) * size * TILT, far: Math.hypot(x, y) };
    }

    // Rastro que segue a curva por onde ele passou e some aos poucos.
    // É como a trilha de poeira dos cometas reais; a cauda brilhante deles aponta para longe do Sol
    function drawTrail(camera) {
        const comet = cometPlace();
        const screen = (place) => [camera.x + place.x * camera.factor, camera.y + place.y * camera.factor];
        const parts = 30;
        const spacing = gap * Math.min(4.5, 1.6 / comet.far + 0.5) / parts; // Perto do Sol, ele cresce
        const path = [screen(comet)];
        let day = days;
        let place = comet;
        for (let i = 0; i < parts; i++) {
            // Volta no tempo o bastante para andar sempre a mesma distância: perto do Sol, ele é rápido
            const before = cometPlace(day - 0.5);
            day -= Math.min(0.5 * spacing / Math.max(Math.hypot(before.x - place.x, before.y - place.y), 0.001), 90);
            place = cometPlace(day);
            path.push(screen(place));
        }
        // Traços do mais longo e fino ao mais curto e largo: somados, clareiam em direção ao cometa
        ctx.save();
        ctx.strokeStyle = 'rgba(190, 230, 255, 0.08)';
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        for (let end = parts; end > 0; end--) {
            ctx.beginPath();
            path.slice(0, end + 1).forEach(([pointX, pointY]) => ctx.lineTo(pointX, pointY));
            ctx.lineWidth = 1 + 4 * (1 - end / parts);
            ctx.stroke();
        }
        ctx.restore();
    }

    // ---------- Modos em escala ----------
    let lineup = 0;  // Lugar na fila do maior para o menor
    let journey = 0; // Distância do Sol, em milhões de km
    let glide = null;
    let travelling = null;

    const scaled = createSolarScale({
        lab, bodies: BODIES, stars, number, lightTime,
        paint(index, x, y, radius) {
            const { id, color } = BODIES[index];
            if (radius > 30 && index !== PLUTO) solarSurfaces.draw(ctx, id, x, y, radius, time, Math.PI);
            else solarFar.draw(ctx, id, color, x, y, radius, Math.PI, time);
        }
    });

    function setLineup(value) {
        lineup = value;
        lab.setValue('lineup', lineup);
        draw();
    }

    function setJourney(value) {
        journey = value;
        lab.setValue('journey', Math.round(journey));
        draw();
    }

    function stopGlide() {
        if (glide) cancelAnimationFrame(glide.request);
        glide = null;
    }

    // Leva um valor aos poucos até o fim. path(0 a 1) diz onde ele está. Funciona mesmo em pausa
    function glideTo(seconds, path, apply, onArrive) {
        stopGlide();
        const finish = () => {
            glide = null;
            apply(path(1));
            if (onArrive) onArrive();
        };
        if (reduceMotion) {
            finish();
            return;
        }
        let spent = 0;
        let last = performance.now();
        const move = (now) => {
            spent += Math.min(Math.max(now - last, 0) / 1000, 0.05);
            last = now;
            if (spent >= seconds) {
                finish();
                return;
            }
            apply(path(spent / seconds));
            glide.request = requestAnimationFrame(move);
        };
        glide = { request: requestAnimationFrame(move) };
    }

    function lineTo(index) {
        const [from, to] = [lineup, scaled.compare.placeOf(index)];
        glideTo(0.5 + Math.abs(to - from) * 0.5, (part) => from + (to - from) * smooth(part), setLineup);
    }

    // Sai devagar, cruza o vazio com velocidade constante e chega devagar
    function journeyTo(index, onArrive) {
        const from = journey;
        const way = scaled.journey.distanceOf(index) - from;
        const near = Math.sign(way) * Math.min(Math.abs(way) / 3, 0.8);
        const cruise = 0.8 + Math.abs(way) / 130;
        const total = 2.2 + cruise;
        glideTo(total, (part) => {
            const spent = part * total;
            if (spent < 0.9) return from + near * (spent / 0.9) ** 2;
            if (spent < 0.9 + cruise) return from + near + (way - near * 2) * (spent - 0.9) / cruise;
            return from + way - near * (1 - Math.min((spent - 0.9 - cruise) / 1.3, 1)) ** 2;
        }, setJourney, onArrive);
    }

    function stopTravel() {
        clearTimeout(travelling);
        travelling = null;
        travelButton.textContent = 'Viajar do Sol a Plutão';
    }

    // Uma parada em cada planeta. Com movimento reduzido, cada clique leva ao próximo
    function travel() {
        scaled.journey.setLight(false);
        const next = BODIES.findIndex((body, index) => scaled.journey.distanceOf(index) > journey + 0.5);
        if (next < 0) {
            stopTravel();
            return;
        }
        travelling = travelling || true;
        travelButton.textContent = reduceMotion ? 'Ir ao próximo planeta' : 'Parar a viagem';
        journeyTo(next, () => {
            choose(next);
            if (reduceMotion) travelling = null;
            else if (next === PLUTO) stopTravel();
            else travelling = setTimeout(travel, 1300);
        });
    }

    function drawScaled() {
        ctx.clearRect(0, 0, lab.width, lab.height);
        if (mode() === 'compare') {
            scaled.compare.draw(lineup, selected);
            // No controle, o nome do astro diz mais que o número
            document.getElementById('lineup-value').textContent = BODIES[scaled.compare.at(lineup)].name;
        } else {
            scaled.journey.draw(journey);
        }
        setClock('');
    }

    function frame(passed) {
        const elapsed = Math.max(passed, 0); // O primeiro quadro pode vir negativo
        time += elapsed;
        if (mode() !== 'explore') {
            scaled.journey.advance(elapsed);
            draw();
            return;
        }
        // De perto o tempo passa mais devagar, para a luz do Sol não girar rápido demais
        days += elapsed * lab.value('speed') * (1 - 0.97 * Math.min(zoom, 1));
        draw();
    }

    // ---------- Zoom ----------
    function setZoom(value) {
        zoom = value;
        lab.setValue('zoom', Math.round(zoom * 50));
        draw();
    }

    function stopFlight() {
        if (flight) cancelAnimationFrame(flight.request);
        flight = null;
    }

    // O botão diz o que o próximo clique faz: chegar perto, descer até a superfície ou voltar
    function showNext(level) {
        approach.textContent = ['Aproximar', 'Chegar mais perto', 'Voltar ao sistema'][Math.min(Math.ceil(level), 2)];
    }

    // Leva a câmera até "target". Funciona mesmo com a animação pausada
    function fly(target, onArrive) {
        stopFlight();
        flightTarget = target;
        showNext(target);
        if (reduceMotion) {
            setZoom(target);
            if (onArrive) onArrive();
            return;
        }
        let last = performance.now();
        const move = (now) => {
            const distance = Math.min(Math.max(now - last, 0) / 1000, 0.05) / ZOOM_TIME;
            last = now;
            setZoom(zoom < target ? Math.min(zoom + distance, target) : Math.max(zoom - distance, target));
            if (zoom !== target) {
                flight.request = requestAnimationFrame(move);
                return;
            }
            flight = null;
            if (onArrive) onArrive();
        };
        flight = { request: requestAnimationFrame(move) };
    }

    // ---------- Controles ----------
    function choose(index) {
        const body = ALL[index];
        selected = index;
        select.value = index;
        facts.textContent = mode() !== 'explore' ? scaled[mode()].fact(index) : body.facts ? body.facts : index === SUN
            ? `${body.name}: tem ${number(body.diameter)} km de diâmetro. Na largura dele, caberiam 109 Terras lado a lado. A luz dele leva cerca de 8 minutos para chegar aqui.`
            : `${body.name}: uma volta em torno do Sol leva ${duration(body.days)}. `
                + `Fica a ${number(body.distance)} milhões de km dele, e a luz demora `
                + `${lightTime(body.distance / LIGHT)} para chegar lá. `
                + `Tem ${number(body.diameter)} km de diâmetro.`;
        about.textContent = mode() === 'explore' ? body.about : '';
        draw();
    }

    // De perto, a câmera se afasta, troca de astro e se aproxima de novo
    function visit(index) {
        if (mode() === 'compare') {
            choose(index);
            lineTo(index);
            return;
        }
        if (mode() === 'journey') {
            stopTravel();
            scaled.journey.setLight(false);
            choose(index);
            journeyTo(index);
            return;
        }
        if (zoom === 0 || reduceMotion) {
            stopFlight();
            choose(index);
            return;
        }
        const level = Math.max(Math.ceil(zoom), flightTarget);
        fly(0, () => {
            choose(index);
            fly(level);
        });
    }

    ALL.forEach((body, index) => select.add(new Option(body.name, index)));
    const cometOption = select.options[COMET_INDEX];
    select.addEventListener('change', () => visit(Number(select.value)));

    function nextLevel() {
        choose(selected); // Uma viagem interrompida fica onde estava, e o texto volta a ser o deste astro
        const level = flight ? flightTarget : Math.ceil(zoom);
        fly(level >= 2 ? 0 : level + 1);
    }
    approach.addEventListener('click', nextLevel);
    zoomRange.addEventListener('input', () => {
        stopFlight();
        select.value = selected;
        zoom = lab.value('zoom') / 50;
        showNext(zoom);
        draw();
    });

    canvas.addEventListener('click', (event) => {
        const { x, y } = lab.point(event);
        if (mode() === 'journey') {
            const picked = scaled.journey.pick(x, y);
            if (picked !== null) visit(picked);
            return;
        }
        if (mode() === 'compare') {
            const hit = scaled.compare.spots(lineup).filter((spot) => Math.hypot(spot.x - x, spot.y - y) < spot.radius + 12)
                .sort((a, b) => a.radius - b.radius)[0]; // O menor, que é o mais difícil de acertar
            if (hit) visit(hit.index);
            return;
        }
        const camera = view();
        const distances = ALL.map((body, index) => {
            if (index === COMET_INDEX ? !cometShown() : selected === COMET_INDEX && zoom > 0.6) return Infinity;
            const spot = place(index, camera);
            return Math.hypot(spot.x - x, spot.y - y) - spot.radius;
        });
        const nearest = distances.indexOf(Math.min(...distances));
        if (distances[nearest] > 26) return; // Folga para o dedo
        if (nearest === selected) nextLevel();
        else visit(nearest);
    });

    document.getElementById('reset').addEventListener('click', () => {
        stopFlight();
        stopGlide();
        stopTravel();
        scaled.journey.setLight(false);
        days = today();
        showDate();
        setLineup(0);
        setJourney(0);
        zoom = 0;
        showNext(0);
        lab.setValue('zoom', 0);
        lab.setValue('speed', 30);
        choose(mode() === 'explore' ? EARTH : SUN);
    });

    // ---------- Modos, data e viagens ----------
    function setMode(value) {
        modeSelect.value = value;
        if (value === 'explore') select.add(cometOption);
        else cometOption.remove();
        stopFlight();
        stopGlide();
        stopTravel();
        scaled.journey.setLight(false);
        document.querySelectorAll('[data-modes]').forEach((element) => {
            element.hidden = !element.dataset.modes.split(' ').includes(value);
        });
        zoom = 0;
        showNext(0);
        lab.setValue('zoom', 0);
        setLineup(0);
        setJourney(0);
        choose(value === 'explore' ? EARTH : SUN);
    }

    function showDate() {
        dateInput.value = new Date(days * DAY).toISOString().slice(0, 10);
    }

    function pauseAt(paused) {
        if (lab.paused !== paused) document.getElementById('pause').click();
    }

    modeSelect.addEventListener('change', () => setMode(mode()));
    dateInput.addEventListener('change', () => {
        if (!dateInput.value || !dateInput.checkValidity()) return;
        days = Date.parse(`${dateInput.value}T00:00Z`) / DAY;
        pauseAt(true); // Para dar tempo de olhar
        draw();
    });
    document.getElementById('lineup').addEventListener('input', () => {
        stopGlide();
        setLineup(lab.value('lineup'));
        choose(scaled.compare.at(lineup));
    });
    document.getElementById('journey').addEventListener('input', () => {
        stopGlide();
        stopTravel();
        scaled.journey.setLight(false);
        setJourney(lab.value('journey'));
    });
    travelButton.addEventListener('click', () => {
        if (travelling) {
            stopGlide();
            stopTravel();
            return;
        }
        if (journey > scaled.journey.distanceOf(PLUTO) - 1) setJourney(0);
        travel();
    });
    lightButton.addEventListener('click', () => {
        stopGlide();
        stopTravel();
        scaled.journey.setLight(true);
        pauseAt(false);
        draw();
    });

    // Botões da explicação
    document.querySelectorAll('[data-try]').forEach((button) => button.addEventListener('click', () => {
        canvas.scrollIntoView({ block: 'nearest' }); // No celular, o quadro está longe
        const name = button.dataset.try;
        setMode(name === 'compare' ? 'compare' : name === 'explore' ? 'explore' : 'journey');
        if (name === 'compare') visit(EARTH);
        if (name === 'journey') travelButton.click();
        if (name === 'light') lightButton.click();
        if (name === 'explore') visit(PLUTO);
    }));

    // ---------- Você em outros mundos ----------
    // Gravidade em relação à da Terra (NASA). Nos gigantes, no alto das nuvens
    const PULL = { mercury: 0.378, venus: 0.907, earth: 1, mars: 0.377, jupiter: 2.36, saturn: 0.916, uranus: 0.889, neptune: 1.12, pluto: 0.071 };
    const age = document.getElementById('age');
    const weight = document.getElementById('weight');
    function showYou() {
        const [years, kilos] = [age, weight].map((input) => (input.value && input.checkValidity() ? Number(input.value) : null));
        document.getElementById('you').replaceChildren(...BODIES.slice(1).map((body) => {
            const row = document.createElement('tr');
            const local = years === null ? null : years * YEAR / body.days;
            const cells = [body.name,
                local === null ? '–' : `${number(local, local < 10 ? 2 : 0)} ${local >= 2 ? 'anos' : 'ano'}`,
                kilos === null ? '–' : `${number(kilos * PULL[body.id], 1)} kg`];
            cells.forEach((text, index) => {
                const cell = document.createElement(index ? 'td' : 'th');
                if (!index) cell.scope = 'row';
                cell.textContent = text;
                row.append(cell);
            });
            return row;
        }));
    }
    [age, weight].forEach((input) => input.addEventListener('input', showYou));

    lab.start();
    showDate();
    showYou();
    setMode('explore');
})();
