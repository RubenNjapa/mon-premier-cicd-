
// ============================================
// CONFIGURATION
// ============================================

// Remplace cette URL par l'adresse réelle de ton Worker Cloudflare.
const API_URL = "https://github-actions-controller.ruben-waguela.workers.dev";

const BRANCH = "main";
const ALLOWED_WORKFLOWS = [
    "premier-test.yml",
    "deploy.yml"
];

const POLL_INTERVAL = 3000;
const MAX_ATTEMPTS = 30;

// ============================================
// ÉLÉMENTS HTML
// ============================================

const statusText = document.getElementById("statusText");
const statusDot = document.getElementById("statusDot");

function updateStatus(message, color) {
    if (statusText) statusText.textContent = message;
    if (statusDot) statusDot.style.background = color;
}

// ============================================
// DÉCLENCHEMENT D'UN WORKFLOW
// ============================================

async function triggerWorkflow(workflowFile, btnId) {
    const btn = document.getElementById(btnId);

    if (!btn || !ALLOWED_WORKFLOWS.includes(workflowFile)) {
        updateStatus("❌ Workflow ou bouton invalide.", "#f85149");
        return;
    }

    if (btn.disabled) return;

    const originalText = btn.textContent;
    btn.disabled = true;
    btn.textContent = "⏳ Déclenchement...";

    updateStatus(
        `Déclenchement de ${workflowFile}...`,
        "#d29922"
    );

    // Date de référence pour identifier la nouvelle exécution.
    const since = new Date().toISOString();

    try {
        const response = await fetch(`${API_URL}/dispatch`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                workflowFile,
                branch: BRANCH
            })
        });

        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
            throw new Error(data.message || `Erreur HTTP ${response.status}`);
        }

        updateStatus(
            `✅ ${workflowFile} déclenché. Suivi de l'exécution...`,
            "#3fb950"
        );

        btn.textContent = "✅ Lancé";

        await pollWorkflowStatus(workflowFile, since);

    } catch (error) {
        console.error("Erreur de déclenchement :", error);

        updateStatus(
            `❌ ${error.message}`,
            "#f85149"
        );

        btn.textContent = "▶ Réessayer";

    } finally {
        btn.disabled = false;

        if (btn.textContent === "⏳ Déclenchement...") {
            btn.textContent = originalText;
        }
    }
}

// ============================================
// SUIVI DU WORKFLOW
// ============================================

async function pollWorkflowStatus(workflowFile, since) {
    let attempts = 0;
    let runFound = false;

    updateStatus(
        `⏳ En attente du démarrage de ${workflowFile}...`,
        "#d29922"
    );

    while (attempts < MAX_ATTEMPTS) {
        attempts++;

        try {
            const params = new URLSearchParams({
                workflowFile,
                branch: BRANCH,
                since
            });

            const response = await fetch(
                `${API_URL}/status?${params.toString()}`
            );

            const data = await response.json().catch(() => ({}));

            if (!response.ok) {
                throw new Error(data.message || `Erreur HTTP ${response.status}`);
            }

            if (data.run) {
                runFound = true;

                if (data.run.status === "completed") {
                    if (data.run.conclusion === "success") {
                        updateStatus(
                            `✅ ${workflowFile} : terminé avec succès !`,
                            "#3fb950"
                        );
                    } else {
                        updateStatus(
                            `❌ ${workflowFile} : échec (${data.run.conclusion || "inconnu"})`,
                            "#f85149"
                        );
                    }

                    return;
                }

                updateStatus(
                    `⏳ ${workflowFile} : ${data.run.status}...`,
                    "#d29922"
                );
            }

        } catch (error) {
            console.error("Erreur pendant le suivi :", error);

            updateStatus(
                `⚠️ Impossible de vérifier le statut : ${error.message}`,
                "#d29922"
            );
        }

        await new Promise(resolve => setTimeout(resolve, POLL_INTERVAL));
    }

    if (!runFound) {
        updateStatus(
            "⏱️ Aucune exécution détectée. Vérifiez GitHub Actions.",
            "#d29922"
        );
    } else {
        updateStatus(
            "⏱️ Le suivi a atteint sa limite. Vérifiez GitHub Actions.",
            "#d29922"
        );
    }
}

// ============================================
// ANIMATIONS FADE-IN
// ============================================

const fadeElements = document.querySelectorAll(".fade-in");

if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry, index) => {
            if (entry.isIntersecting) {
                setTimeout(() => {
                    entry.target.classList.add("visible");
                }, index * 100);

                observer.unobserve(entry.target);
            }
        });
    }, { threshold: 0.15 });

    fadeElements.forEach(element => observer.observe(element));
} else {
    fadeElements.forEach(element => element.classList.add("visible"));
}

// ============================================
// PARTICULES DE FOND
// ============================================

function createParticles() {
    for (let i = 0; i < 20; i++) {
        const particle = document.createElement("div");

        particle.classList.add("particle");
        particle.style.left = Math.random() * 100 + "vw";
        particle.style.animationDuration =
            (10 + Math.random() * 20) + "s";
        particle.style.animationDelay =
            (Math.random() * 15) + "s";
        particle.style.width =
            (2 + Math.random() * 4) + "px";
        particle.style.height = particle.style.width;

        document.body.appendChild(particle);
    }
}

createParticles();

// ============================================
// EFFET DE FRAPPE DU TITRE
// ============================================

const title = document.querySelector(".header-title");

if (title) {
    const originalTitle = title.textContent;
    title.textContent = "";

    let index = 0;

    setTimeout(function type() {
        if (index < originalTitle.length) {
            title.textContent += originalTitle[index++];
            setTimeout(type, 50);
        }
    }, 500);
}

// ============================================
// EFFET TILT 3D
// ============================================

document.querySelectorAll(".section").forEach(section => {
    section.addEventListener("mousemove", event => {
        const rect = section.getBoundingClientRect();

        const x = (event.clientX - rect.left) / rect.width - 0.5;
        const y = (event.clientY - rect.top) / rect.height - 0.5;

        section.style.transform =
            `perspective(1000px) rotateY(${x * 4}deg) rotateX(${-y * 4}deg)`;
    });

    section.addEventListener("mouseleave", () => {
        section.style.transform = "";
    });
});
