// Som do site, criado na hora pelo navegador, sem arquivo de áudio: o "vazio do espaço" ao fundo
// e os barulhinhos dos botões, como em um jogo. Para ter som em uma página, basta incluir este arquivo.
// Só toca quando alguém pede, e continua ligado ao mudar de página, até fechar a aba. O terminal (js/extras.js) também liga e desliga, por spaceSound.toggle().
const spaceSound = (function () {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return null; // Sem som, sem botão

    const VOLUME = 0.3; // Do fundo, de 0 a 1
    const BUTTONS_VOLUME = 0.12;
    const FADE_IN = 1;      // Quanto maior, mais devagar o som aparece
    const FADE_OUT = 0.3;
    const CHORD = [55, 82.5, 110, 165, 220]; // Grave; os dois últimos garantem algo em caixas pequenas
    const CLICKABLE = 'a[href], button, select, summary, [role="button"]';
    const SILENT = '.love-btn, .key, #sound, #tune, #sound-tries button'; // A surpresa fica como está; os outros já tocam o próprio som
    const SPARKS = [440, 495, 660, 742.5, 880, 990];

    let context = null;
    let master = null;
    let echo = null;
    let playing = false;
    let quiet = false; // O fundo dá lugar a outro som da página, como o do laboratório
    let sparkTimer = null;
    let stopTimer = null;

    // Ruído que anda aos poucos: soa como um sopro grave. O fim se mistura ao começo, para repetir sem estalo
    function createWind(audio) {
        const length = audio.sampleRate * 8;
        const blend = audio.sampleRate;
        const raw = new Float32Array(length + blend);
        let value = 0;
        for (let i = 0; i < raw.length; i++) {
            value = (value + (Math.random() * 2 - 1) * 0.02) / 1.02;
            raw[i] = value * 3.5;
        }
        const buffer = audio.createBuffer(1, length, audio.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < length; i++) {
            const mix = Math.min(i / blend, 1);
            data[i] = raw[i] * Math.sqrt(mix) + (i < blend ? raw[length + i] * Math.sqrt(1 - mix) : 0);
        }
        return buffer;
    }

    // Eco de um lugar enorme: ruído que some devagar, diferente em cada ouvido
    function createEcho(audio) {
        const length = Math.floor(audio.sampleRate * 5);
        const buffer = audio.createBuffer(2, length, audio.sampleRate);
        for (let channel = 0; channel < 2; channel++) {
            const data = buffer.getChannelData(channel);
            for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 3;
        }
        return buffer;
    }

    // Faz um valor subir e descer bem devagar
    function sway(audio, target, seconds, amount) {
        const oscillator = audio.createOscillator();
        const depth = audio.createGain();
        oscillator.frequency.value = 1 / seconds;
        depth.gain.value = amount;
        oscillator.connect(depth).connect(target);
        oscillator.start();
    }

    // Monta tudo e devolve a entrada do eco
    function build(audio, output) {
        const reverb = audio.createConvolver();
        reverb.buffer = createEcho(audio);
        reverb.connect(output);

        const wind = audio.createBufferSource();
        const filter = audio.createBiquadFilter();
        const windGain = audio.createGain();
        wind.buffer = createWind(audio);
        wind.loop = true;
        filter.type = 'lowpass';
        filter.frequency.value = 320;
        windGain.gain.value = 0.35;
        sway(audio, filter.frequency, 23, 180);
        sway(audio, windGain.gain, 17, 0.15);
        wind.connect(filter).connect(windGain).connect(output);
        wind.start();

        CHORD.forEach((frequency, index) => {
            const gain = audio.createGain();
            const level = 0.11 / (1 + index * 0.6);
            gain.gain.value = level;
            // Cada nota respira no seu ritmo, então o som nunca se repete igual
            sway(audio, gain.gain, 11 + index * 4.3, level * 0.8);
            [-1, 1].forEach((side) => {
                const oscillator = audio.createOscillator();
                oscillator.frequency.value = frequency + side * 0.12; // Quase iguais: batem devagar
                oscillator.connect(gain);
                oscillator.start();
            });
            gain.connect(output);
            gain.connect(reverb);
        });
        return reverb;
    }

    // Um brilho distante: nota aguda e fraca, ouvida só pelo eco
    function spark(audio, target, time) {
        const oscillator = audio.createOscillator();
        const gain = audio.createGain();
        oscillator.frequency.value = SPARKS[Math.floor(Math.random() * SPARKS.length)];
        gain.gain.setValueAtTime(0, time);
        gain.gain.linearRampToValueAtTime(0.025, time + 1.2);
        gain.gain.linearRampToValueAtTime(0, time + 3.5);
        oscillator.connect(gain).connect(target);
        oscillator.start(time);
        oscillator.stop(time + 3.6);
    }

    // ---------- Botões ----------
    // Uma nota curtinha que desliza de uma altura para outra
    function blip(type, from, to, seconds, volume, delay = 0) {
        const time = context.currentTime + delay;
        const oscillator = context.createOscillator();
        const gain = context.createGain();
        oscillator.type = type;
        oscillator.frequency.setValueAtTime(from, time);
        oscillator.frequency.exponentialRampToValueAtTime(to, time + seconds);
        gain.gain.setValueAtTime(0, time);
        gain.gain.linearRampToValueAtTime(BUTTONS_VOLUME * volume, time + 0.005);
        gain.gain.exponentialRampToValueAtTime(0.0001, time + seconds);
        oscillator.connect(gain).connect(context.destination);
        oscillator.start(time);
        oscillator.stop(time + seconds + 0.02);
    }

    // Com o som ainda bloqueado pelo navegador, os toques se acumulariam para tocar juntos depois
    function playHover() {
        if (context.state === 'running') blip('sine', 740, 880, 0.07, 0.45);
    }

    function playClick() {
        blip('triangle', 520, 560, 0.08, 1);
        blip('triangle', 780, 1040, 0.16, 0.9, 0.06);
    }

    function soundTarget(event) {
        const target = playing && event.target instanceof Element && event.target.closest(CLICKABLE);
        return target && !target.disabled && !target.matches(SILENT) ? target : null;
    }

    function scheduleSpark() {
        sparkTimer = setTimeout(() => {
            spark(context, echo, context.currentTime + 0.05);
            scheduleSpark();
        }, 5000 + Math.random() * 8000);
    }

    function start() {
        clearTimeout(stopTimer);
        clearTimeout(sparkTimer);
        if (!context) {
            context = new AudioContextClass();
            master = context.createGain();
            master.gain.value = 0;
            master.connect(context.destination);
            echo = build(context, master);
        }
        context.resume();
        master.gain.setTargetAtTime(quiet ? 0 : VOLUME, context.currentTime, FADE_IN);
        scheduleSpark();
    }

    function stop() {
        clearTimeout(stopTimer);
        clearTimeout(sparkTimer);
        master.gain.setTargetAtTime(0, context.currentTime, FADE_OUT);
        stopTimer = setTimeout(() => context.suspend(), FADE_OUT * 6000); // Parado, não gasta bateria
    }

    // A escolha vale só para esta aba: quem volta outro dia encontra o site mudo
    function remember() {
        try {
            sessionStorage.setItem('sound', playing ? 'on' : 'off');
        } catch { /* Navegador sem armazenamento: o som só não continua na próxima página */ }
    }

    function remembered() {
        try {
            return sessionStorage.getItem('sound') === 'on';
        } catch {
            return false;
        }
    }

    function toggle() {
        playing = !playing;
        remember();
        if (playing) {
            start();
            playClick(); // No desligar, quem toca é o próprio clique
        } else {
            stop();
        }
        showState();
        return playing;
    }

    function setQuiet(value) {
        quiet = value;
        if (playing) start();
    }

    // ---------- Botão de ligar e desligar ----------
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'sound-button';
    button.innerHTML = `
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/>
            <path class="sound-waves" d="M15.5 9a4.2 4.2 0 0 1 0 6M18.3 6.2a8.2 8.2 0 0 1 0 11.6"/>
            <path class="sound-off" d="M16 9.5l5 5M21 9.5l-5 5"/>
        </svg>
        <span></span>`;

    function showState() {
        const label = playing ? 'Desligar som' : 'Ligar som';
        button.classList.toggle('playing', playing);
        button.setAttribute('aria-label', label); // O texto some quando fica só o ícone
        button.querySelector('span').textContent = label;
    }

    button.addEventListener('click', toggle);
    document.body.append(button);

    // Vindo de outra página com o som ligado
    playing = remembered();
    if (playing) start();
    showState();
    // Se o navegador segurou o som na abertura, o primeiro clique ou tecla libera
    ['click', 'keydown'].forEach((type) => document.addEventListener(type, () => {
        if (playing && context.state === 'suspended') context.resume();
    }, true));
    // Ao voltar pelo histórico, a página pode reaparecer como estava antes da última escolha
    window.addEventListener('pageshow', (event) => {
        if (!event.persisted || playing === remembered()) return;
        playing = !playing;
        if (playing) start();
        else if (context) stop();
        showState();
    });

    document.addEventListener('pointerover', (event) => {
        if (event.pointerType !== 'mouse') return; // No toque não existe "passar por cima"
        const target = soundTarget(event);
        // Andar dentro do mesmo botão não conta como entrar de novo
        if (target && !target.contains(event.relatedTarget)) playHover();
    });
    // Quem navega com Tab também ouve. O foco que a página muda sozinha, como ao abrir uma janela, não toca
    let tabbing = false;
    document.addEventListener('keydown', (event) => { tabbing = event.key === 'Tab'; }, true);
    document.addEventListener('keyup', () => { tabbing = false; }, true);
    document.addEventListener('focusin', (event) => {
        if (tabbing && soundTarget(event)) playHover();
    });
    // Na captura, para tocar antes de o botão agir
    document.addEventListener('click', (event) => {
        if (soundTarget(event)) playClick();
    }, true);
    // Em outra aba, o som faz uma pausa e volta junto com o visitante
    document.addEventListener('visibilitychange', () => {
        if (!playing) return;
        if (document.hidden) stop();
        else start();
    });

    return { toggle, setQuiet };
})();
