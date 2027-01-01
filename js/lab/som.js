// Laboratório: ondas sonoras. O desenho funciona mudo; o som só sai quando alguém pede.
// Um tom é { hz, partials }: a frequência e a força de cada onda simples que o forma (1×, 2×, 3×...).
(function () {
    const MAX_GAIN = 0.2; // Mesmo com o volume em 100%, o som fica confortável
    const PARTIALS = 8;   // Barras de "Montar"
    const AIR_SPEED = 0.22; // Larguras da tela por segundo, em câmera lenta
    const BEAT_WINDOW = 2;  // Segundos que aparecem na tela ao ouvir o batimento
    const TURN = Math.PI * 2;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    const [BLUE, GOLD, WHITE, MUTED] = ['#8fc1ee', '#f2c14e', '#f1f3f5', '#b9c0c7'];

    const byId = (id) => document.getElementById(id);
    const modeSelect = byId('mode');
    const waveSelect = byId('wave');
    const intervalSelect = byId('interval');
    const soundButton = byId('sound');
    const tuneButton = byId('tune');
    const note = byId('note');

    // Altura da onda (de -1 a 1) em cada ponto do ciclo (de 0 a 1)
    const SHAPES = {
        sine: (t) => Math.sin(t * TURN),
        triangle: (t) => 1 - 4 * Math.abs((t + 0.25) % 1 - 0.5),
        square: (t) => (t < 0.5 ? 1 : -1),
        sawtooth: (t) => 2 * ((t + 0.5) % 1) - 1
    };
    // As ondas simples que formam cada formato
    const series = (strength) => Array.from({ length: 16 }, (_, index) => strength(index + 1));
    const RECIPES = {
        full: series((n) => 0.62 / n ** 1.6),
        sine: series((n) => (n === 1 ? 1 : 0)),
        triangle: series((n) => (n % 2 ? 0.81 * (n % 4 === 1 ? 1 : -1) / n ** 2 : 0)),
        square: series((n) => (n % 2 ? 1.27 / n : 0)),
        sawtooth: series((n) => 0.64 * (n % 2 ? 1 : -1) / n)
    };
    // Os formatos cheios de pontas soam bem mais fortes; aqui eles se igualam
    const LOUDNESS = { full: 0.9, sine: 1, triangle: 1, square: 0.45, sawtooth: 0.55, custom: 0.8 };
    const PRESETS = {
        flute: [1, 0.35, 0.12, 0.05, 0, 0, 0, 0],
        organ: [1, 0.8, 0.5, 0.6, 0, 0.35, 0, 0.4],
        clarinet: [1, 0.05, 0.75, 0.05, 0.5, 0.05, 0.3, 0.05],
        square: [1, 0, 0.33, 0, 0.2, 0, 0.14, 0],
        single: [1, 0, 0, 0, 0, 0, 0, 0]
    };
    const INTERVALS = {
        beat: [0, 'Duas notas quase iguais: ora se somam, ora se cancelam, e o volume pulsa. Quem afina violão procura fazer esse pulso sumir.'],
        octave: [2, 'Oitava, 2 para 1. Em um timbre cheio, todas as barras douradas caem em cima das azuis, e as duas parecem a mesma nota.'],
        fifth: [3 / 2, 'Quinta, 3 para 2. Em um timbre cheio, metade das barras douradas coincide com as azuis, e as notas combinam.'],
        third: [5 / 4, 'Terça maior, 5 para 4. É a base dos acordes alegres.'],
        tritone: [45 / 32, 'Trítono, 45 para 32. Quase nada coincide: o som fica tenso, como se pedisse outra nota.'],
        semitone: [16 / 15, 'Semitom, 16 para 15. As barras ficam lado a lado, sem coincidir, e o som arranha.']
    };
    const NAMES = ['Dó', 'Dó♯', 'Ré', 'Ré♯', 'Mi', 'Fá', 'Fá♯', 'Sol', 'Sol♯', 'Lá', 'Lá♯', 'Si'];
    // Teclas do computador pela posição, para valer em qualquer idioma
    const CODES = ['KeyA', 'KeyW', 'KeyS', 'KeyE', 'KeyD', 'KeyF', 'KeyT', 'KeyG', 'KeyY', 'KeyH', 'KeyU', 'KeyJ', 'KeyK', 'KeyO', 'KeyL', 'KeyP'];
    // Ode à Alegria, de Beethoven: [semitons acima do primeiro Dó, duração]
    const TUNE = [[4, 1], [4, 1], [5, 1], [7, 1], [7, 1], [5, 1], [4, 1], [2, 1], [0, 1], [0, 1], [2, 1], [4, 1], [4, 1.5], [2, 0.5], [2, 2]];

    let time = 0;
    let beatTurn = 0; // Ponto da pulsação, em ciclos
    let level = 0.35; // Altura do desenho: baixa em silêncio, cheia com som
    let custom = [...PRESETS.flute];
    let steady = false; // Som contínuo, dos modos "Montar" e "Combinar"
    let engine = null;  // Só é criado na primeira vez que alguém pede som
    let quietTimer = null;
    let quiet = false;
    let air = [];
    let lastHz = [261.63]; // O que o desenho mostra quando nenhuma tecla está apertada
    const pressed = new Map(); // Semitom -> voz
    const keys = [];

    const lab = createLab({ onResize: resize, onFrame: frame });
    const { ctx } = lab;
    const mode = () => modeSelect.value;
    const shapeName = () => (mode() === 'build' ? 'custom' : waveSelect.value);
    const pitch = (semitone) => 261.63 * 2 ** (semitone / 12);

    // ---------- Tons ----------
    function customPeak() {
        let peak = 0.001;
        for (let i = 0; i < 200; i++) {
            peak = Math.max(peak, Math.abs(custom.reduce((sum, force, n) => sum + force * Math.sin(i / 200 * TURN * (n + 1)), 0)));
        }
        return peak;
    }

    function partials() {
        if (shapeName() !== 'custom') return RECIPES[shapeName()];
        const peak = Math.max(customPeak(), 0.05);
        return custom.map((force) => force / peak);
    }

    function secondHz() {
        const first = lab.value('frequency');
        return intervalSelect.value === 'beat' ? first + lab.value('gap') : first * INTERVALS[intervalSelect.value][0];
    }

    // As frequências do momento, da que o desenho destaca à outra
    function pitches() {
        if (mode() === 'play') return pressed.size ? [...pressed.keys()].map(pitch) : lastHz;
        return mode() === 'build' ? [lab.value('frequency')] : [lab.value('frequency'), secondHz()];
    }

    const beating = () => mode() === 'combine' && intervalSelect.value === 'beat';
    const sounding = () => steady || pressed.size > 0;

    // ---------- Som ----------
    function start() {
        if (!engine) {
            const context = new AudioContextClass();
            const master = context.createGain();
            const limiter = context.createDynamicsCompressor(); // Segura os acordes
            master.gain.value = 0;
            master.connect(limiter).connect(context.destination);
            engine = { context, master };
        }
        engine.context.resume();
        setVolume();
    }

    function setVolume() {
        if (engine) engine.master.gain.setTargetAtTime(MAX_GAIN * lab.value('volume') / 100, engine.context.currentTime, 0.02);
    }

    function setShape(oscillator) {
        const name = shapeName();
        if (SHAPES[name]) {
            oscillator.type = name;
            return;
        }
        const waves = Float32Array.from([0, ...partials()]);
        oscillator.setPeriodicWave(engine.context.createPeriodicWave(new Float32Array(waves.length), waves, { disableNormalization: true }));
    }

    // Uma voz entra e sai aos poucos, para não estalar
    function startVoice(hz, force) {
        const { context, master } = engine;
        const oscillator = context.createOscillator();
        const gain = context.createGain();
        setShape(oscillator);
        oscillator.frequency.value = hz;
        gain.gain.value = 0;
        gain.gain.setTargetAtTime(force * LOUDNESS[shapeName()], context.currentTime, 0.012);
        oscillator.connect(gain).connect(master);
        oscillator.start();
        return { oscillator, gain, force };
    }

    function stopVoice({ oscillator, gain }) {
        const now = engine.context.currentTime;
        gain.gain.cancelScheduledValues(now);
        gain.gain.setTargetAtTime(0, now, 0.06);
        oscillator.stop(now + 0.5);
    }

    let voices = []; // Do som contínuo

    // As mudanças são graduais
    function updateVoices() {
        setVolume();
        if (!engine) return;
        const now = engine.context.currentTime;
        const wanted = pitches();
        voices.forEach((voice, index) => {
            setShape(voice.oscillator);
            voice.oscillator.frequency.setTargetAtTime(wanted[index], now, 0.02);
            voice.gain.gain.setTargetAtTime(custom.some(Boolean) || shapeName() !== 'custom' ? voice.force * LOUDNESS[shapeName()] : 0, now, 0.02);
        });
    }

    // O fundo do site espera enquanto este som toca
    function hush() {
        clearTimeout(quietTimer);
        const change = (value) => {
            if (value === quiet) return;
            quiet = value;
            if (typeof spaceSound !== 'undefined' && spaceSound) spaceSound.setQuiet(value);
        };
        if (sounding()) change(true);
        else quietTimer = setTimeout(() => change(false), 1200);
    }

    function setSteady(on) {
        if (!AudioContextClass) return;
        steady = on;
        voices.forEach(stopVoice);
        voices = [];
        if (on) {
            start();
            const wanted = pitches();
            voices = wanted.map((hz) => startVoice(hz, wanted.length > 1 ? 0.5 : 1));
            beatTurn = 0; // As duas começam juntas
        }
        soundButton.textContent = on ? 'Desligar o som' : 'Ligar o som';
        hush();
        refresh();
    }

    // ---------- Piano ----------
    function press(semitone) {
        if (pressed.has(semitone) || pressed.size >= 6) return;
        let voice = null;
        if (AudioContextClass) {
            start();
            voice = startVoice(pitch(semitone), 0.6);
        }
        pressed.set(semitone, voice);
        lastHz = [...pressed.keys()].map(pitch);
        keys[semitone].classList.add('pressed');
        const names = [...pressed.keys()].sort((a, b) => a - b).map((key) => NAMES[key % 12]);
        note.textContent = names.length > 1 ? names.join(' + ') : `${names[0]}: ${Math.round(pitch(semitone))} vibrações por segundo`;
        hush();
        refresh();
    }

    function release(semitone) {
        if (!pressed.has(semitone)) return;
        const voice = pressed.get(semitone);
        if (voice) stopVoice(voice);
        pressed.delete(semitone);
        keys[semitone].classList.remove('pressed');
        hush();
        refresh();
    }

    const releaseAll = () => [...pressed.keys()].forEach(release);

    (function buildPiano() {
        const piano = byId('piano');
        const last = window.matchMedia('(min-width: 600px)').matches ? 24 : 12; // Uma oitava no celular
        const whites = [0, 2, 4, 5, 7, 9, 11];
        const total = last / 12 * 7 + 1;
        let white = 0;
        for (let semitone = 0; semitone <= last; semitone++) {
            const key = document.createElement('button');
            const isWhite = whites.includes(semitone % 12);
            key.type = 'button';
            key.className = `key ${isWhite ? 'white' : 'black'}`;
            key.dataset.key = semitone;
            key.setAttribute('aria-label', NAMES[semitone % 12] + (semitone >= 12 ? ' mais agudo' : ''));
            if (isWhite) {
                key.textContent = NAMES[semitone % 12];
                key.style.left = `${white / total * 100}%`;
                key.style.width = `${100 / total}%`;
                white++;
            } else {
                key.style.left = `${(white - 0.3) / total * 100}%`;
                key.style.width = `${60 / total}%`;
            }
            piano.append(key);
            keys.push(key);
        }

        // Dá para escorregar de uma tecla para outra, com vários dedos
        const fingers = new Map();
        const keyAt = (event) => {
            const target = document.elementFromPoint(event.clientX, event.clientY);
            const key = target && target.closest('.key');
            return key ? Number(key.dataset.key) : null;
        };
        const lift = (event) => {
            if (!fingers.has(event.pointerId)) return;
            const old = fingers.get(event.pointerId);
            fingers.delete(event.pointerId);
            if (old !== null && ![...fingers.values()].includes(old)) release(old);
        };
        piano.addEventListener('pointerdown', (event) => {
            if (event.button !== 0) return;
            stopTune();
            const key = keyAt(event);
            fingers.set(event.pointerId, key);
            if (key !== null) press(key);
        });
        window.addEventListener('pointermove', (event) => {
            if (!fingers.has(event.pointerId)) return;
            const key = keyAt(event);
            if (key === fingers.get(event.pointerId)) return;
            lift(event);
            fingers.set(event.pointerId, key);
            if (key !== null) press(key);
        });
        ['pointerup', 'pointercancel'].forEach((type) => window.addEventListener(type, lift));
        // Enter e espaço na tecla com foco; o clique sem ponteiro vem de leitores de tela
        piano.addEventListener('keydown', (event) => {
            if (event.key !== 'Enter' && event.key !== ' ') return;
            event.preventDefault();
            if (!event.repeat) press(Number(event.target.dataset.key));
        });
        piano.addEventListener('keyup', (event) => {
            if (event.key !== 'Enter' && event.key !== ' ') return;
            event.preventDefault();
            release(Number(event.target.dataset.key));
        });
        piano.addEventListener('focusout', (event) => {
            if (!fingers.size && !playingTune()) release(Number(event.target.dataset.key));
        });
        piano.addEventListener('click', (event) => {
            const key = event.target.closest('.key');
            if (!key || event.detail !== 0) return;
            press(Number(key.dataset.key));
            setTimeout(() => release(Number(key.dataset.key)), 450);
        });
    })();

    window.addEventListener('keydown', (event) => {
        if (mode() !== 'play' || event.repeat || event.ctrlKey || event.metaKey || event.altKey || event.target.matches('select')) return;
        const semitone = CODES.indexOf(event.code);
        if (semitone < 0 || semitone >= keys.length) return;
        stopTune();
        press(semitone);
    });
    window.addEventListener('keyup', (event) => {
        const semitone = CODES.indexOf(event.code);
        if (semitone >= 0) release(semitone);
    });

    // ---------- Melodia ----------
    let tuneTimers = [];
    const playingTune = () => tuneTimers.length > 0;

    function stopTune() {
        if (!playingTune()) return;
        tuneTimers.forEach(clearTimeout);
        tuneTimers = [];
        releaseAll();
        tuneButton.textContent = 'Ouvir uma melodia';
    }

    function playTune() {
        stopTune();
        releaseAll();
        let moment = 60;
        TUNE.forEach(([semitone, beats]) => {
            const length = beats * 420;
            tuneTimers.push(setTimeout(() => press(semitone), moment), setTimeout(() => release(semitone), moment + length * 0.85));
            moment += length;
        });
        tuneTimers.push(setTimeout(stopTune, moment));
        tuneButton.textContent = 'Parar a melodia';
    }

    // ---------- Barras de "Montar" ----------
    const bars = (function buildBars() {
        const box = byId('bars');
        const list = Array.from({ length: PARTIALS }, (_, index) => {
            const bar = document.createElement('div');
            bar.className = 'bar';
            bar.tabIndex = 0;
            bar.setAttribute('role', 'slider');
            bar.setAttribute('aria-orientation', 'vertical');
            bar.setAttribute('aria-label', index ? `Onda ${index + 1} vezes mais rápida` : 'Onda principal');
            bar.setAttribute('aria-valuemin', '0');
            bar.setAttribute('aria-valuemax', '100');
            bar.append(Object.assign(document.createElement('span'), { textContent: `${index + 1}×` }));
            const set = (value) => {
                custom[index] = Math.min(Math.max(value, 0), 1);
                changeCustom();
            };
            const drag = (event) => {
                const rect = bar.getBoundingClientRect();
                set(1 - (event.clientY - rect.top) / (rect.height - 28)); // Embaixo fica o número
            };
            bar.addEventListener('pointerdown', (event) => {
                bar.setPointerCapture(event.pointerId);
                drag(event);
            });
            bar.addEventListener('pointermove', (event) => {
                if (bar.hasPointerCapture(event.pointerId)) drag(event);
            });
            bar.addEventListener('keydown', (event) => {
                const steps = { ArrowUp: 0.05, ArrowRight: 0.05, ArrowDown: -0.05, ArrowLeft: -0.05, PageUp: 0.2, PageDown: -0.2 };
                if (event.key === 'Home') set(0);
                else if (event.key === 'End') set(1);
                else if (steps[event.key]) set(custom[index] + steps[event.key]);
                else return;
                event.preventDefault();
            });
            box.append(bar);
            return bar;
        });
        return list;
    })();

    function changeCustom() {
        bars.forEach((bar, index) => {
            bar.style.setProperty('--level', custom[index]);
            bar.setAttribute('aria-valuenow', String(Math.round(custom[index] * 100)));
        });
        updateVoices();
        refresh();
    }

    // ---------- Desenho ----------
    function resize() {
        const amount = lab.width < 500 ? 330 : 900;
        if (air.length !== amount) air = Array.from({ length: amount }, (_, index) => [index * 0.618034 % 1, index * 0.754878 % 1]); // Espalhados por igual
        draw();
    }

    function curve(top, height, color, width, value) {
        ctx.beginPath();
        for (let x = 0; x <= lab.width; x += 1.5) ctx.lineTo(x, top + height / 2 - value(x / lab.width) * height * 0.46);
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.lineJoin = 'round';
        ctx.stroke();
    }

    function title(text, y) {
        ctx.font = '14px Lato, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillStyle = MUTED;
        ctx.fillText(text, 12, y);
    }

    // Todas as notas andam na mesma velocidade; as agudas só têm ondas mais curtas
    const phase = (hz, x) => {
        const turn = hz / 110 * (x - time * AIR_SPEED);
        return turn - Math.floor(turn);
    };

    function draw() {
        const { width, height } = lab;
        if (!width) return;
        const tones = pitches();
        const recipe = partials();
        const strength = level * (0.35 + 0.65 * lab.value('volume') / 100);
        const beat = beating() ? Math.abs(Math.cos(Math.PI * beatTurn)) : 1;
        const shape = SHAPES[shapeName()]
            || ((t) => recipe.reduce((sum, force, n) => sum + (force ? force * Math.sin(t * TURN * (n + 1)) : 0), 0));

        ctx.clearRect(0, 0, width, height);
        drawWave(tones, shape, strength, height * 0.06, height * 0.36);
        drawAir(tones, recipe, level * (0.75 + 0.25 * lab.value('volume') / 100) * beat, // Mais forte que a onda, para dar para ver
            height * 0.5, height * 0.17);
        drawPartials(tones, recipe, height * 0.75, height * 0.25);
    }

    function drawWave(tones, shape, strength, top, size) {
        ctx.fillStyle = 'rgba(185, 192, 199, 0.25)';
        ctx.fillRect(0, top + size / 2, lab.width, 1);
        if (beating()) { // Vista de longe: só o contorno, em tempo real
            const edge = (x) => Math.abs(Math.cos(Math.PI * (beatTurn - (1 - x) * BEAT_WINDOW * lab.value('gap')))) * strength;
            ctx.beginPath();
            for (let x = 0; x <= lab.width; x += 2) ctx.lineTo(x, top + size / 2 - edge(x / lab.width) * size * 0.46);
            for (let x = lab.width; x >= 0; x -= 2) ctx.lineTo(x, top + size / 2 + edge(x / lab.width) * size * 0.46);
            ctx.fillStyle = 'rgba(143, 193, 238, 0.45)';
            ctx.fill();
            title(`Volume nos últimos ${BEAT_WINDOW} segundos`, 20);
            return;
        }
        const many = tones.length;
        if (mode() === 'combine') {
            curve(top, size, 'rgba(143, 193, 238, 0.5)', 1.5, (x) => shape(phase(tones[0], x)) * strength * 0.5);
            curve(top, size, 'rgba(242, 193, 78, 0.6)', 1.5, (x) => shape(phase(tones[1], x)) * strength * 0.5);
        }
        curve(top, size, many > 1 ? WHITE : BLUE, 3, (x) => tones.reduce((sum, hz) => sum + shape(phase(hz, x)), 0) / many * strength);
        title(mode() === 'combine' ? 'As duas ondas e a soma (branca)' : 'A onda', 20);
    }

    // Quanto o ar sai do lugar em cada ponto. Onde a onda está alta, os pontinhos se juntam
    function shift(tones, recipe, x) {
        let sum = 0;
        tones.forEach((hz) => {
            const wave = hz / 110 * TURN;
            const turn = phase(hz, x) * TURN;
            recipe.forEach((force, n) => { if (force) sum += force * Math.cos(turn * (n + 1)) / ((n + 1) * wave); });
        });
        return sum / tones.length;
    }

    function drawAir(tones, recipe, strength, top, size) {
        const left = 34;
        const cone = left - 8 + shift(tones, recipe, 0) * strength * 90;
        ctx.fillStyle = '#4a5560'; // Alto-falante
        ctx.fillRect(4, top + size * 0.28, 8, size * 0.44);
        ctx.beginPath();
        ctx.moveTo(12, top + size * 0.34);
        ctx.lineTo(cone, top);
        ctx.quadraticCurveTo(cone + 7, top + size / 2, cone, top + size);
        ctx.lineTo(12, top + size * 0.66);
        ctx.fillStyle = '#8b98a5';
        ctx.fill();

        ctx.beginPath();
        const span = lab.width - left - 6;
        air.forEach(([x, y]) => {
            const place = left + 6 + (x + shift(tones, recipe, x) * strength * 0.85) * span;
            ctx.moveTo(place + 1.7, top + y * size);
            ctx.arc(place, top + y * size, 1.7, 0, TURN);
        });
        ctx.fillStyle = '#b5d8f7';
        ctx.fill();
        title('O ar', top - 8);
    }

    // As ondas simples que formam o som, cada uma na sua frequência
    function drawPartials(tones, recipe, top, size) {
        const reach = Math.min(...tones) * (mode() === 'combine' ? 10.6 : 16.6);
        const base = top + size - 8;
        const room = size - 34;
        ctx.fillStyle = 'rgba(185, 192, 199, 0.25)';
        ctx.fillRect(0, base, lab.width, 1);
        tones.forEach((hz, index) => {
            const second = mode() === 'combine' && index === 1;
            ctx.fillStyle = second ? GOLD : BLUE;
            recipe.forEach((force, n) => {
                const x = hz * (n + 1) / reach * lab.width;
                const tall = Math.sqrt(Math.min(Math.abs(force), 1.3) / 1.3) * room; // A raiz deixa ver as mais fracas
                if (tall < 1 || x > lab.width) return;
                const thick = lab.width < 500 ? 5 : 9;
                // A segunda nota é mais fina: quando coincidem, dá para ver as duas
                ctx.fillRect(x - thick / (second ? 4 : 2), base - tall, second ? thick / 2 : thick, tall);
            });
        });
        title('Ondas simples que formam o som', top + 10);
    }

    function frame(elapsed) {
        const passed = Math.max(elapsed, 0);
        time += passed;
        beatTurn += passed * lab.value('gap');
        level += ((sounding() ? 1 : 0.35) - level) * (1 - Math.exp(-passed * 10));
        draw();
    }

    // Em pausa, o que muda aparece de uma vez
    function refresh() {
        if (!lab.paused) return;
        level = sounding() ? 1 : 0.35;
        draw();
    }

    // ---------- Controles ----------
    // Cada modo mostra só o que usa
    function showControls() {
        document.querySelectorAll('[data-modes]').forEach((element) => {
            element.hidden = !element.dataset.modes.split(' ').includes(mode());
        });
        byId('gap-box').hidden = !beating();
        if (!AudioContextClass) soundButton.hidden = tuneButton.hidden = true;
        if (mode() === 'combine') note.textContent = INTERVALS[intervalSelect.value][1];
        else note.textContent = '';
    }

    function setMode(value) {
        modeSelect.value = value;
        stopTune();
        releaseAll();
        setSteady(false);
        showControls();
        refresh();
    }

    function usePreset(name) {
        custom = [...PRESETS[name]];
        changeCustom();
    }

    modeSelect.addEventListener('change', () => setMode(mode()));
    intervalSelect.addEventListener('change', () => {
        showControls();
        beatTurn = 0;
        if (steady) setSteady(true); // Recomeça com as duas juntas
        refresh();
    });
    [waveSelect, byId('frequency'), byId('volume'), byId('gap')].forEach((control) => control.addEventListener('input', () => {
        updateVoices();
        refresh();
    }));
    document.querySelectorAll('[data-preset]').forEach((button) => button.addEventListener('click', () => usePreset(button.dataset.preset)));
    soundButton.addEventListener('click', () => setSteady(!steady));
    tuneButton.addEventListener('click', () => (playingTune() ? stopTune() : playTune()));

    // Os botões da explicação já tocam: é o que está escrito neles
    document.querySelectorAll('[data-try]').forEach((button) => button.addEventListener('click', () => {
        byId('stage').scrollIntoView({ block: 'nearest' }); // No celular, o quadro está longe
        const name = button.dataset.try;
        if (name === 'tune') {
            setMode('play');
            playTune();
        } else if (name === 'clarinet') {
            setMode('build');
            usePreset('clarinet');
            setSteady(true);
        } else {
            setMode('combine');
            intervalSelect.value = name;
            showControls();
            setSteady(true);
        }
    }));

    // Não continua tocando em outra aba nem com a tecla presa ao trocar de janela
    function silence() {
        stopTune();
        releaseAll();
        if (steady) setSteady(false);
    }
    document.addEventListener('visibilitychange', () => { if (document.hidden) silence(); });
    window.addEventListener('pagehide', silence);
    window.addEventListener('blur', () => { if (!playingTune()) releaseAll(); });

    changeCustom();
    lab.start();
    setMode('play');
})();
