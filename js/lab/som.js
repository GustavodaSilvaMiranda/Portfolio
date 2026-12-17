// Laboratório: ondas sonoras. O desenho funciona mudo; o som só liga pelo botão.
(function () {
    const MAX_GAIN = 0.2; // Mesmo com o volume em 100%, o som fica confortável
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    const waveSelect = document.getElementById('wave');
    const soundButton = document.getElementById('sound');

    // Altura da onda (de -1 a 1) em cada ponto do ciclo (de 0 a 1)
    const SHAPES = {
        sine: (t) => Math.sin(t * Math.PI * 2),
        triangle: (t) => 1 - 4 * Math.abs((t + 0.25) % 1 - 0.5),
        square: (t) => (t < 0.5 ? 1 : -1),
        sawtooth: (t) => 2 * ((t + 0.5) % 1) - 1
    };

    let offset = 0;
    let audio = null; // Só é criado no primeiro clique em "Ligar o som"
    let playing = false;

    const lab = createLab({ onResize: draw, onFrame: frame });
    const { ctx } = lab;

    function draw() {
        const shape = SHAPES[waveSelect.value];
        const middle = lab.height / 2;
        // A altura acompanha o volume, mas nunca some de vez
        const size = lab.height * (0.08 + 0.3 * lab.value('volume') / 100);
        const cycles = lab.value('frequency') / 110; // 110 Hz = um ciclo na tela

        ctx.clearRect(0, 0, lab.width, lab.height);
        ctx.strokeStyle = '#3d3d3d';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, middle);
        ctx.lineTo(lab.width, middle);
        ctx.stroke();

        ctx.strokeStyle = '#8fc1ee';
        ctx.lineWidth = 3;
        ctx.lineJoin = 'round';
        ctx.beginPath();
        for (let x = 0; x <= lab.width; x++) {
            ctx.lineTo(x, middle - shape((x / lab.width * cycles + offset) % 1) * size);
        }
        ctx.stroke();
    }

    function frame(elapsed) {
        offset = (offset + elapsed * 0.4) % 1;
        draw();
    }

    // ---------- Som ----------
    // As mudanças são graduais, para não estalar
    function updateSound() {
        if (!audio) return;
        const now = audio.context.currentTime;
        audio.oscillator.type = waveSelect.value;
        audio.oscillator.frequency.setTargetAtTime(lab.value('frequency'), now, 0.02);
        audio.gain.gain.setTargetAtTime(playing ? MAX_GAIN * lab.value('volume') / 100 : 0, now, 0.03);
    }

    function setPlaying(value) {
        playing = value;
        if (playing && !audio) {
            const context = new AudioContextClass();
            const oscillator = context.createOscillator();
            const gain = context.createGain();
            gain.gain.value = 0;
            oscillator.connect(gain).connect(context.destination);
            oscillator.start();
            audio = { context, oscillator, gain };
        }
        if (playing) audio.context.resume();
        updateSound();
        if (typeof spaceSound !== 'undefined' && spaceSound) spaceSound.setQuiet(playing); // O fundo do site espera
        soundButton.textContent = playing ? 'Desligar o som' : 'Ligar o som';
    }

    if (AudioContextClass) {
        soundButton.addEventListener('click', () => setPlaying(!playing));
        // Não continua tocando em outra aba
        document.addEventListener('visibilitychange', () => {
            if (document.hidden && playing) setPlaying(false);
        });
    } else {
        soundButton.hidden = true;
    }

    [waveSelect, document.getElementById('frequency'), document.getElementById('volume')].forEach((control) =>
        control.addEventListener('input', () => {
            updateSound();
            draw();
        }));

    lab.start();
})();
