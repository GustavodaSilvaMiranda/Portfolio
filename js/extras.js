// Extras para quem gosta de explorar: terminal e efeitos nas partículas do topo.
// Nada aqui é necessário para usar o site. Usa Particle, particlesArrey, ctx, width,
// height, reduceMotion e setupDialogClose, que ficam em js/script.js, e spaceSound, de js/som-espaco.js.
(function () {
    // ==================== EFEITOS NAS PARTÍCULAS ====================
    // As partículas só mudam enquanto um efeito está ligado. Depois, os métodos originais voltam.
    const baseUpdate = Particle.prototype.update;
    const baseDraw = Particle.prototype.draw;
    const RETURN_FRAMES = 90;
    const WAVE_SIZE = 380;
    const FLOOR = 90; // O fim do topo é escuro: o chão fica um pouco acima

    let gravity = false;
    let stars = false;
    let returning = 0; // Quadros que faltam para as partículas voltarem ao lugar
    let waves = [];

    const limit = (value, max) => Math.min(Math.max(value, 0), max);

    function refreshUpdate() {
        Particle.prototype.update = gravity || returning || waves.length ? effectUpdate : baseUpdate;
    }

    // Uma vez por quadro, antes da primeira partícula
    function nextFrame() {
        waves.forEach((wave) => {
            wave.radius += 9;
            ctx.beginPath();
            ctx.arc(wave.x, wave.y, wave.radius, 0, Math.PI * 2);
            ctx.strokeStyle = `rgba(143, 193, 238, ${Math.max(0, 1 - wave.radius / WAVE_SIZE) * 0.6})`;
            ctx.lineWidth = 2;
            ctx.stroke();
        });
        waves = waves.filter((wave) => wave.radius < WAVE_SIZE);

        if (returning && --returning === 0) {
            particlesArrey.forEach((particle) => {
                delete particle.home;
                delete particle.fall;
            });
        }
        refreshUpdate();
    }

    function effectUpdate() {
        if (this === particlesArrey[0]) nextFrame();

        if (gravity) {
            const floor = height - FLOOR - this.size;
            this.fall = (this.fall || 0) + 0.25;
            this.y += this.fall;
            if (this.y > floor) {
                this.y = floor;
                this.fall *= -0.6; // Quica cada vez mais baixo
            }
        } else if (returning && this.home) {
            this.x += (this.home.x - this.x) * 0.06;
            this.y += (this.home.y - this.y) * 0.06;
        }

        waves.forEach((wave) => {
            const dx = this.x - wave.x;
            const dy = this.y - wave.y;
            const distance = Math.hypot(dx, dy);
            if (distance > 0 && Math.abs(distance - wave.radius) < 30) {
                const push = 5 * (1 - wave.radius / WAVE_SIZE);
                this.x += dx / distance * push;
                this.y += dy / distance * push;
            }
        });

        this.x = limit(this.x, width);
        this.y = limit(this.y, height);
        baseUpdate.call(this);
    }

    function drawStar() {
        const big = this.size * 2 + 2;
        const small = big * 0.35;
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
            const radius = i % 2 ? small : big;
            const angle = i * Math.PI / 4;
            ctx.lineTo(this.x + Math.sin(angle) * radius, this.y - Math.cos(angle) * radius);
        }
        ctx.fillStyle = '#f1f3f5';
        ctx.fill();
    }

    // Devolvem a frase que o terminal mostra
    function toggleGravity() {
        if (reduceMotion) return 'O seu sistema pede menos movimento, então a gravidade fica desligada.';
        gravity = !gravity;
        if (gravity) {
            particlesArrey.forEach((particle) => {
                particle.home = particle.home || { x: particle.x, y: particle.y };
                particle.fall = 0;
            });
            returning = 0;
        } else {
            returning = RETURN_FRAMES;
        }
        refreshUpdate();
        return gravity ? 'Gravidade ligada. Use gravity de novo para voltar.' : 'Gravidade desligada.';
    }

    function toggleStars() {
        stars = !stars;
        Particle.prototype.draw = stars ? drawStar : baseDraw;
        return stars ? 'Modo estrela ligado. Use stars de novo para voltar.' : 'Modo estrela desligado.';
    }

    // Dois cliques no fundo do topo: onda de choque
    const header = document.querySelector('.header');
    const isBackground = (event) => !event.target.closest('a, button, h1, p, img');
    header.addEventListener('mousedown', (event) => {
        if (event.detail > 1 && isBackground(event)) event.preventDefault(); // Não seleciona textos por perto
    });
    header.addEventListener('dblclick', (event) => {
        if (reduceMotion || !isBackground(event) || waves.length >= 4) return;
        const rect = canvas.getBoundingClientRect();
        waves.push({ x: event.clientX - rect.left, y: event.clientY - rect.top, radius: 0 });
        refreshUpdate();
    });

    // Cinco cliques seguidos na logo: modo estrela
    let logoClicks = 0;
    let lastClick = 0;
    document.querySelector('.hero-logo').addEventListener('click', (event) => {
        logoClicks = event.timeStamp - lastClick < 800 ? logoClicks + 1 : 1;
        lastClick = event.timeStamp;
        if (logoClicks === 5) {
            logoClicks = 0;
            toggleStars();
        }
    });

    // ==================== TERMINAL ====================
    // Só navega pelo site: os comandos são esta lista fechada, e nada do que se digita é executado.
    const terminal = document.getElementById('terminal');
    const openButton = document.querySelector('.terminal-button');
    if (typeof terminal.showModal !== 'function') return;

    const output = terminal.querySelector('.terminal-output');
    const input = document.getElementById('terminal-input');
    const texts = (selector) => [...document.querySelectorAll(selector)].map((element) => element.textContent.trim());

    function print(text, className) {
        const line = document.createElement('p');
        if (className) line.className = className;
        line.textContent = text;
        output.append(line);
        return line;
    }

    function printLink(text, href) {
        const link = document.createElement('a');
        link.href = href;
        link.textContent = text;
        link.addEventListener('click', () => terminal.close());
        print('').append(link);
    }

    // Os textos vêm da própria página, para não precisar atualizar em dois lugares
    const commands = new Map([
        ['help', () => print(`Comandos disponíveis: ${[...commands.keys()].join(', ')}`)],
        ['about', () => {
            print(texts('#sobre .section-text').join('\n'));
            printLink('Ir para Sobre mim', '#sobre');
        }],
        ['skills', () => {
            document.querySelectorAll('.skill-group').forEach((group) => {
                const names = [...group.querySelectorAll('li')].map((item) => item.textContent.trim());
                print(`${group.querySelector('h3').textContent}: ${names.join(', ')}`);
            });
            printLink('Ir para Habilidades', '#habilidades');
        }],
        ['experience', () => {
            print(texts('.timeline h3').join('\n'));
            printLink('Ir para Experiência', '#experiencia');
        }],
        ['projects', () => {
            print(texts('.project h3').join('\n') || 'Em breve.');
            printLink('Ir para Projetos', '#projetos');
        }],
        ['lab', () => document.querySelectorAll('.lab-list a').forEach((link) =>
            printLink(link.textContent, link.getAttribute('href')))],
        ['contact', () => {
            print(CONTACT_EMAIL);
            printLink('Ir para Contato', '#contato');
        }],
        ['gravity', () => print(toggleGravity())],
        ['stars', () => print(toggleStars())],
        ['sound', () => {
            if (!spaceSound) return print('Este navegador não consegue criar o som.');
            return print(spaceSound.toggle() ? 'Som ligado. Use sound de novo para desligar.' : 'Som desligado.');
        }],
        ['clear', () => output.replaceChildren()],
        ['exit', () => terminal.close()]
    ]);

    const history = [];
    let position = 0;

    terminal.querySelector('.terminal-form').addEventListener('submit', (event) => {
        event.preventDefault();
        const typed = input.value.trim();
        input.value = '';
        input.focus();
        if (!typed) return;

        history.push(typed);
        position = history.length;
        print(`$ ${typed}`, 'terminal-command');
        const command = commands.get(typed.toLowerCase());
        if (command) command();
        else print('Comando não encontrado. Digite help para ver a lista.');
        output.scrollTop = output.scrollHeight;
    });

    // Setas para cima e para baixo repetem os comandos anteriores
    input.addEventListener('keydown', (event) => {
        if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
        event.preventDefault();
        position = limit(position + (event.key === 'ArrowUp' ? -1 : 1), history.length);
        input.value = history[position] || '';
    });

    setupDialogClose(terminal);
    openButton.hidden = false;
    openButton.addEventListener('click', () => {
        if (!output.childElementCount) print('Olá! Digite help para ver os comandos.');
        terminal.showModal();
    });
})();
