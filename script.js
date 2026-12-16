// === Animation au scroll (Intersection Observer) ===
const fadeElements = document.querySelectorAll('.fade-in');

const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry, index) => {
        if (entry.isIntersecting) {
            setTimeout(() => {
                entry.target.classList.add('visible');
            }, index * 100);
            observer.unobserve(entry.target);
        }
    });
}, {
    threshold: 0.15
});

fadeElements.forEach(el => observer.observe(el));

// === Particules de fond ===
function createParticles() {
    const count = 20;
    for (let i = 0; i < count; i++) {
        const particle = document.createElement('div');
        particle.classList.add('particle');
        particle.style.left = Math.random() * 100 + 'vw';
        particle.style.animationDuration = (10 + Math.random() * 20) + 's';
        particle.style.animationDelay = (Math.random() * 15) + 's';
        particle.style.width = (2 + Math.random() * 4) + 'px';
        particle.style.height = particle.style.width;
        document.body.appendChild(particle);
    }
}

createParticles();

// === Effet de parallaxe léger sur le header ===
const header = document.querySelector('.header');

window.addEventListener('scroll', () => {
    const scrolled = window.pageYOffset;
    if (header && scrolled < header.offsetHeight) {
        header.style.transform = `translateY(${scrolled * 0.3}px)`;
        header.style.opacity = 1 - (scrolled / header.offsetHeight) * 0.5;
    }
});

// === Typing effect sur le titre ===
const title = document.querySelector('.header-title');
if (title) {
    const text = title.textContent;
    title.textContent = '';
    let charIndex = 0;

    function typeWriter() {
        if (charIndex < text.length) {
            title.textContent += text.charAt(charIndex);
            charIndex++;
            setTimeout(typeWriter, 50);
        }
    }

    setTimeout(typeWriter, 500);
}

// === Effet ripple sur les boutons ===
document.querySelectorAll('.pipeline-btn').forEach(btn => {
    btn.addEventListener('click', function (e) {
        e.preventDefault();
        const ripple = document.createElement('span');
        ripple.style.cssText = `
            position: absolute;
            border-radius: 50%;
            background: rgba(255,255,255,0.4);
            width: 10px;
            height: 10px;
            left: ${e.offsetX}px;
            top: ${e.offsetY}px;
            transform: translate(-50%, -50%);
            animation: ripple 0.6s ease-out forwards;
            pointer-events: none;
        `;
        this.appendChild(ripple);
        setTimeout(() => ripple.remove(), 600);

        // Ouvre le lien après l'animation
        setTimeout(() => {
            window.open(this.href, '_blank');
        }, 300);
    });
});

// Animation ripple (injectée dynamiquement)
const style = document.createElement('style');
style.textContent = `
    @keyframes ripple {
        to {
            width: 300px;
            height: 300px;
            opacity: 0;
        }
    }
`;
document.head.appendChild(style);

// === Statut du pipeline (simulation) ===
const statusDot = document.getElementById('statusDot');
const statusText = document.getElementById('statusText');

if (statusDot && statusText) {
    // Simuler un cycle de build
    const statuses = [
        { text: 'build en cours...', color: '#d29922' },
        { text: 'tests en cours...', color: '#d29922' },
        { text: 'déploiement...', color: '#d29922' },
        { text: 'succès ✅', color: '#3fb950' }
    ];

    let i = 0;
    setInterval(() => {
        statusText.textContent = statuses[i].text;
        statusDot.style.background = statuses[i].color;
        i = (i + 1) % statuses.length;
    }, 3000);
}

// === Effet de tilt 3D sur les sections ===
document.querySelectorAll('.section').forEach(section => {
    section.addEventListener('mousemove', (e) => {
        const rect = section.getBoundingClientRect();
        const x = (e.clientX - rect.left) / rect.width - 0.5;
        const y = (e.clientY - rect.top) / rect.height - 0.5;
        section.style.transform = `perspective(1000px) rotateY(${x * 4}deg) rotateX(${-y * 4}deg)`;
    });

    section.addEventListener('mouseleave', () => {
        section.style.transform = 'perspective(1000px) rotateY(0) rotateX(0)';
    });
});   


// === Déclenchement des workflows via l'API GitHub ===
const OWNER = 'RubenNjapa';
const REPO = 'mon-premier-cicd';
const BRANCH = 'main';

async function triggerWorkflow(workflowFile) {
    const token = document.getElementById('ghToken').value.trim();
    const statusText = document.getElementById('statusText');
    const statusDot = document.getElementById('statusDot');

    if (!token) {
        statusText.textContent = '⚠️ Entre ton token GitHub';
        statusDot.style.background = '#d29922';
        return;
    }

    statusText.textContent = `⏳ Déclenchement de ${workflowFile}...`;
    statusDot.style.background = '#d29922';

    try {
        const res = await fetch(
            `https://api.github.com/repos/${OWNER}/${REPO}/actions/workflows/${workflowFile}/dispatches`,
            {
                method: 'POST',
                headers: {
                    'Authorization': `token ${token}`,
                    'Accept': 'application/vnd.github+json'
                },
                body: JSON.stringify({ ref: BRANCH })
            }
        );

        if (res.status === 204) {
            statusText.textContent = `✅ ${workflowFile} déclenché avec succès !`;
            statusDot.style.background = '#3fb950';
        } else {
            const err = await res.json().catch(() => ({}));
            statusText.textContent = `❌ Erreur ${res.status} : ${err.message || 'inconnue'}`;
            statusDot.style.background = '#f85149';
        }
    } catch (e) {
        statusText.textContent = `❌ Erreur réseau : ${e.message}`;
        statusDot.style.background = '#f85149';
    }
}   