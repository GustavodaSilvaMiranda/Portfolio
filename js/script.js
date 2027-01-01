// Quem pede menos movimento no sistema operacional recebe animações mais calmas
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Função que inicia o efeito de digitação
function iniEfDig() {
    const titleElement = document.getElementById("typing-title");
    const text = "Gustavo Miranda"; // Texto a ser "digitado"
    let index = 0;

    // O nome já está no HTML: sem JavaScript, ou com menos movimento, ele fica como está
    if (reduceMotion) return;
    titleElement.textContent = "\u00a0"; // Espaço que segura a altura da linha
    titleElement.classList.add("typing"); // Cursor piscando (ver css/style.css)

    // Função interna que executa o efeito de digitação
    function typeEffect() {
        if (index < text.length) {
            index++;
            titleElement.textContent = text.slice(0, index); // Mostra mais uma letra
            setTimeout(typeEffect, 125); // Controla a velocidade da digitação (em milissegundos)
        } else {
            setTimeout(() => titleElement.classList.remove("typing"), 1600);
        }
    }

    typeEffect(); // Inicia o efeito de digitação
}

// Inicia o efeito de digitação ao carregar a página
window.addEventListener('load', iniEfDig);

// Mostra as seções quando uma parte delas entra na tela
// (antes exigia a seção inteira visível, o que nunca acontecia com seções altas no celular)
const sections = document.querySelectorAll('.animate-on-scroll');
if ('IntersectionObserver' in window) {
    const sectionObserver = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
            if (entry.isIntersecting) {
                entry.target.classList.add('visible');
                sectionObserver.unobserve(entry.target);
            }
        });
    }, { threshold: 0.15 });
    sections.forEach((section) => sectionObserver.observe(section));
} else {
    sections.forEach((section) => section.classList.add('visible'));
}

// ==================== JANELAS ====================
// Clicar fora fecha. Só vale se o clique também começou fora, para não
// fechar quando alguém seleciona um texto e solta o mouse no fundo.
function setupDialogClose(dialog) {
    let pressedOutside = false;
    dialog.querySelector('.dialog-close').addEventListener('click', () => dialog.close());
    dialog.addEventListener('pointerdown', (event) => {
        pressedOutside = event.target === dialog;
    });
    dialog.addEventListener('click', (event) => {
        if (pressedOutside && event.target === dialog) dialog.close();
    });
}

// ==================== MENU ====================
// Em telas estreitas os links ficam atrás do botão "Menu" (ver css/style.css)
const nav = document.querySelector('.nav');
const menuButton = document.querySelector('.menu-button');
if (nav && menuButton) {
    menuButton.hidden = false;
    nav.classList.add('collapsible');

    function setMenu(open) {
        nav.classList.toggle('open', open);
        menuButton.setAttribute('aria-expanded', String(open));
    }

    menuButton.addEventListener('click', () => setMenu(!nav.classList.contains('open')));

    // Fecha ao escolher um link, ao clicar fora e com Esc
    document.addEventListener('click', (event) => {
        if (event.target.closest('#menu a') || !nav.contains(event.target)) setMenu(false);
    });
    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && nav.classList.contains('open')) {
            setMenu(false);
            menuButton.focus();
        }
    });
}

// ==================== CONTATO ====================
// O GitHub Pages não tem servidor, então o envio abre o app de e-mail do
// visitante com a mensagem preenchida. Como não dá para saber se o app abriu,
// o botão "Copiar mensagem" serve de alternativa.
const CONTACT_EMAIL = 'gustavomiranda.enterprise@gmail.com';
const contactForm = document.getElementById('contact-form');
if (contactForm) {
    const requiredFields = contactForm.querySelectorAll('[required]');
    const copyButton = document.getElementById('copy-message');
    const formStatus = document.getElementById('form-status');

    // Os avisos são nossos, no estilo do site. Sem JavaScript valem os do navegador.
    contactForm.noValidate = true;

    function validateField(field) {
        const valid = field.value.trim() !== '';
        field.setAttribute('aria-invalid', String(!valid));
        document.getElementById(`${field.id}-error`).hidden = valid;
        return valid;
    }

    // Mostra todos os campos que faltam e leva o foco ao primeiro
    function validateForm() {
        const invalid = [...requiredFields].filter((field) => !validateField(field));
        if (invalid.length) {
            formStatus.textContent = '';
            invalid[0].focus();
        }
        return invalid.length === 0;
    }

    // Pontos que percorrem uma linha. É só enfeite: roda junto com a ação, sem atrasar nada
    const signal = contactForm.querySelector('.signal');
    function playSignal() {
        signal.classList.remove('playing');
        void signal.offsetWidth; // Faz a animação recomeçar se já estava rodando
        signal.classList.add('playing');
    }

    function readMessage() {
        const name = contactForm.elements.name.value.trim();
        const subject = contactForm.elements.subject.value.trim() || 'Contato pelo portfólio';
        return {
            subject: `${subject} - ${name}`,
            body: `${contactForm.elements.message.value.trim()}\n\n${name}`
        };
    }

    // O aviso de erro some assim que o campo é corrigido
    requiredFields.forEach((field) => {
        field.addEventListener('input', () => {
            if (field.getAttribute('aria-invalid') === 'true') validateField(field);
        });
    });

    contactForm.addEventListener('submit', function (event) {
        event.preventDefault();
        if (!validateForm()) return;

        const { subject, body } = readMessage();
        formStatus.textContent = 'Abrindo o seu app de e-mail. Se nada acontecer, '
            + (copyButton.hidden ? 'escreva para o endereço abaixo.' : 'copie a mensagem.');
        window.location.href = `mailto:${CONTACT_EMAIL}`
            + '?subject=' + encodeURIComponent(subject)
            + '&body=' + encodeURIComponent(body);
        playSignal();
    });

    // Só aparece onde o navegador permite copiar
    if (navigator.clipboard) {
        copyButton.hidden = false;
        copyButton.addEventListener('click', async function () {
            if (!validateForm()) return;

            const { subject, body } = readMessage();
            try {
                await navigator.clipboard.writeText(`Para: ${CONTACT_EMAIL}\nAssunto: ${subject}\n\n${body}`);
                formStatus.textContent = 'Mensagem copiada. Agora é só colar no seu e-mail.';
                playSignal();
            } catch {
                formStatus.textContent = 'Não foi possível copiar. Escreva para o endereço abaixo.';
            }
        });
    }
}


// ==================== PARTÍCULAS DO TOPO ====================
// O canvas fica dentro do .header e ocupa só a área do topo
const canvas = document.getElementById("canvas1");
const ctx = canvas.getContext('2d');

// Tamanho em pixels da página. O canvas em si é maior em telas de alta
// densidade (celular, retina), para o desenho não ficar borrado.
let width = 0;
let height = 0;

function resizeCanvas() {
    const density = Math.min(window.devicePixelRatio || 1, 2);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    // Para baixo: um pixel a mais na borda nunca seria apagado por inteiro e juntaria riscos
    canvas.width = Math.floor(width * density);
    canvas.height = Math.floor(height * density);
    ctx.setTransform(density, 0, 0, density, 0, 0);
}
resizeCanvas();

// As linhas comparam todos os pares: o limite evita travar em telas enormes
const MAX_PARTICLES = 200;
// As partículas flutuam devagar para todos (mas fogem do mouse). Maior = mais rápido
const SPEED = 0.15;

const PARTICLE_COLOR = '#5b9bd5';
const LINE_RGB = '91, 155, 213';

let particlesArrey;

// Pega a posição do mouse
let mouse = {
    x: null,
    y: null,
    radius: (height/80) * (width/80)
}

window.addEventListener('mousemove',
    function(event) {
        // Converte para coordenadas do canvas (funciona mesmo com a página rolada)
        const rect = canvas.getBoundingClientRect();
        mouse.x = event.clientX - rect.left;
        mouse.y = event.clientY - rect.top;
    }
);

//Criando a particula
class Particle {
    constructor(x, y, directionX, directionY, size, color) {
        this.x = x;
        this.y = y;
        this.directionX = directionX;
        this.directionY = directionY;
        this.size = size;
        this.color = color;
    }
    //metodo para fazer individuais
    draw() {
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2, false);
        ctx.fillStyle = this.color;
        ctx.fill();
    }
    //checa a posição da particula e do mouse
    update() {
        if (this.x > width || this.x < 0) {
            this.directionX = -this.directionX;
        }
        if (this.y > height || this.y < 0) {
            this.directionY = -this.directionY;
        }

        if (mouse.x !== null) {
            let dx = mouse.x - this.x;
            let dy = mouse.y - this.y;
            let distance = Math.sqrt(dx*dx + dy*dy);
            if (distance > 0 && distance < mouse.radius + this.size) {
                const force = Math.max(0, (mouse.radius - distance) / mouse.radius); // valor entre 0 e 1
                const moveX = (dx / distance) * force * 5; // força moderada
                const moveY = (dy / distance) * force * 5;

                this.x -= moveX;
                this.y -= moveY;
            }
        }
        this.x += this.directionX;
        this.y += this.directionY;
        this.draw();
    }
}

function init() {
    particlesArrey = [];
    let numberOfParticles = Math.min((height * width) / 9000, MAX_PARTICLES);
    for (let i = 0; i < numberOfParticles; i++) {
        let size = (Math.random() * 5) + 1;
        let x = (Math.random() * ((width - size * 2) - (size * 2)) + size *2);
        let y = (Math.random() * ((height - size * 2) - (size * 2)) + size *2);
        let directionX = ((Math.random() * 5) - 2.5) * SPEED;
        let directionY = ((Math.random() * 5) - 2.5) * SPEED;
        let color = PARTICLE_COLOR;

        particlesArrey.push(new Particle(x, y, directionX, directionY, size, color));
    }
}

function connect() {
    // Acima de 20000 a opacidade ficaria negativa (linha invisível), então nem desenha
    const maxDistance = Math.min((width/7) * (height/7), 20000);
    ctx.lineWidth = 1;
    for (let a = 0; a < particlesArrey.length; a++) {
        for (let b = a + 1; b < particlesArrey.length; b++) {
            let dx = particlesArrey[a].x - particlesArrey[b].x;
            let dy = particlesArrey[a].y - particlesArrey[b].y;
            let distance = dx * dx + dy * dy;
            if (distance < maxDistance) {
                let opacityValue = 1 - (distance/20000);
                ctx.strokeStyle = `rgba(${LINE_RGB}, ${opacityValue * 0.6})`;
                ctx.beginPath();
                ctx.moveTo(particlesArrey[a].x, particlesArrey[a].y);
                ctx.lineTo(particlesArrey[b].x, particlesArrey[b].y);
                ctx.stroke();
            }
        }
    }
}

// Só anima enquanto o topo está visível (economiza CPU/bateria ao rolar a página)
let heroVisible = true;
let animationId = null;

function animate() {
    if (!heroVisible) {
        animationId = null;
        return;
    }
    animationId = requestAnimationFrame(animate);
    ctx.clearRect(0, 0, width, height);
    for (let i = 0; i < particlesArrey.length; i++) {
        particlesArrey[i].update();
    }
    connect();
}

if ('IntersectionObserver' in window) {
    new IntersectionObserver((entries) => {
        heroVisible = entries[0].isIntersecting;
        if (heroVisible && animationId === null) animate();
    }).observe(canvas);
}

let lastWidth = width;
window.addEventListener('resize',
    function(){
        const oldHeight = height;
        resizeCanvas();
        mouse.radius = (height/80) * (width/80);
        // No celular a barra de endereço muda só a altura ao rolar:
        // nesse caso não recria as partículas (evitava o "pulo" da animação)
        if (width !== lastWidth || Math.abs(height - oldHeight) > 150) {
            lastWidth = width;
            init();
        }
    }
);

document.addEventListener('mouseleave',
    function(){
        mouse.x = null;
        mouse.y = null;
    }
);

init();
animate();


// ==================== TRANSIÇÃO DO BOTÃO ❤️ ====================
const loveBtn = document.querySelector('.love-btn');
const transitionCanvas = document.getElementById('transition-canvas');

if (loveBtn && transitionCanvas) {
    // Efeito de fade com canvas
    loveBtn.addEventListener('click', function (e) {
        e.preventDefault();

        // Prepara o gradiente do fundo igual ao do login (no tamanho atual da tela)
        const tCtx = transitionCanvas.getContext('2d');
        transitionCanvas.width = window.innerWidth;
        transitionCanvas.height = window.innerHeight;

        const gradient = tCtx.createRadialGradient(
            transitionCanvas.width / 2,
            transitionCanvas.height / 2,
            100,
            transitionCanvas.width / 2,
            transitionCanvas.height / 2,
            transitionCanvas.width
        );
        gradient.addColorStop(0, '#ffccd5'); // cor clara
        gradient.addColorStop(1, '#b33951'); // cor escura

        tCtx.fillStyle = gradient;
        tCtx.fillRect(0, 0, transitionCanvas.width, transitionCanvas.height);

        document.body.classList.add('fade-out');
        setTimeout(() => {
            window.location.href = loveBtn.getAttribute('href');
        }, 800);
    });
}

// Ao voltar com o botão "voltar" do navegador, a página vem do cache ainda com o fade ativo
// (tela rosa travada). Isso remove o fade.
window.addEventListener('pageshow', function () {
    document.body.classList.remove('fade-out');
});


// Atualiza automaticamente o ano no texto
document.querySelector('.year').textContent = new Date().getFullYear();
