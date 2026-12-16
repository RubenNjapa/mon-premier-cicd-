
const OWNER = "RubenNjapa";
const REPO = "mon-premier-cicd-";

const ALLOWED_WORKFLOWS = [
    "premier-test.yml",
    "deploy.yml"
];

// ----------------------------------------
// CONFIGURATION CORS
// ----------------------------------------

function getAllowedOrigins(env) {
    return (env.ALLOWED_ORIGIN || "")
        .split(",")
        .map(origin => origin.trim())
        .filter(Boolean);
}

function corsHeaders(origin, allowedOrigins) {
    const isAllowed = allowedOrigins.includes(origin);

    return {
        "Access-Control-Allow-Origin": isAllowed ? origin : "null",
        "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type",
        "Access-Control-Max-Age": "86400",
        "Vary": "Origin"
    };
}

export default {
    async fetch(request, env) {
        const origin = request.headers.get("Origin") || "";
        const allowedOrigins = getAllowedOrigins(env);

        const headers = {
            ...corsHeaders(origin, allowedOrigins),
            "Content-Type": "application/json"
        };

        function json(data, status = 200) {
            return new Response(JSON.stringify(data), {
                status,
                headers
            });
        }

        // ----------------------------------------
        // PRÉREQUIS ET CORS
        // ----------------------------------------

        if (request.method === "OPTIONS") {
            if (!allowedOrigins.includes(origin)) {
                return new Response(null, { status: 403 });
            }

            return new Response(null, {
                status: 204,
                headers
            });
        }

        if (!allowedOrigins.includes(origin)) {
            return json({
                message: "Origine non autorisée."
            }, 403);
        }

        if (!env.GITHUB_TOKEN) {
            return json({
                message: "Token GitHub absent côté serveur."
            }, 500);
        }

        const githubHeaders = {
            "Authorization": `Bearer ${env.GITHUB_TOKEN}`,
            "Accept": "application/vnd.github+json",
            "X-GitHub-Api-Version": "2022-11-28"
        };

        // ----------------------------------------
        // TRAITEMENT DES REQUÊTES
        // ----------------------------------------

        try {
            const url = new URL(request.url);

            // ========================================
            // 1. DÉCLENCHEMENT D'UN WORKFLOW
            // ========================================

            if (
                url.pathname === "/dispatch" &&
                request.method === "POST"
            ) {
                let body;

                try {
                    body = await request.json();
                } catch {
                    return json({
                        message: "Le corps de la requête JSON est invalide."
                    }, 400);
                }

                const { workflowFile, branch } = body || {};

                if (!ALLOWED_WORKFLOWS.includes(workflowFile)) {
                    return json({
                        message: "Workflow non autorisé."
                    }, 400);
                }

                if (branch !== "main") {
                    return json({
                        message: "Branche non autorisée."
                    }, 400);
                }

                const githubUrl =
                    `https://api.github.com/repos/${OWNER}/${REPO}` +
                    `/actions/workflows/${encodeURIComponent(workflowFile)}/dispatches`;

                const response = await fetch(githubUrl, {
                    method: "POST",
                    headers: {
                        ...githubHeaders,
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        ref: branch
                    })
                });

                // Récupération du véritable message GitHub
                if (!response.ok) {
                    const errorText = await response.text();

                    console.error("Erreur GitHub Dispatch:", {
                        status: response.status,
                        body: errorText
                    });

                    let githubError = {};

                    try {
                        githubError = JSON.parse(errorText);
                    } catch {
                        // La réponse GitHub n'est pas du JSON.
                    }

                    return json({
                        message: githubError.message ||
                            "GitHub a refusé le déclenchement.",
                        githubStatus: response.status,
                        githubError: errorText || null,
                        documentationUrl:
                            githubError.documentation_url || null
                    }, response.status);
                }

                return json({
                    success: true,
                    message: "Workflow déclenché.",
                    workflow: workflowFile,
                    branch: branch
                });
            }

            // ========================================
            // 2. CONSULTATION DU STATUT
            // ========================================

            if (
                url.pathname === "/status" &&
                request.method === "GET"
            ) {
                const workflowFile =
                    url.searchParams.get("workflowFile");

                const branch =
                    url.searchParams.get("branch");

                const since =
                    url.searchParams.get("since");

                if (!ALLOWED_WORKFLOWS.includes(workflowFile)) {
                    return json({
                        message: "Workflow non autorisé."
                    }, 400);
                }

                if (
                    branch !== "main" ||
                    !since ||
                    Number.isNaN(Date.parse(since))
                ) {
                    return json({
                        message: "Paramètres invalides."
                    }, 400);
                }

                const githubUrl =
                    `https://api.github.com/repos/${OWNER}/${REPO}` +
                    `/actions/workflows/${encodeURIComponent(workflowFile)}/runs` +
                    `?branch=${encodeURIComponent(branch)}&per_page=10`;

                const response = await fetch(githubUrl, {
                    headers: githubHeaders
                });

                if (!response.ok) {
                    const errorText = await response.text();

                    console.error("Erreur GitHub Status:", {
                        status: response.status,
                        body: errorText
                    });

                    let githubError = {};

                    try {
                        githubError = JSON.parse(errorText);
                    } catch {
                        // Réponse non JSON.
                    }

                    return json({
                        message: githubError.message ||
                            "Impossible de consulter GitHub Actions.",
                        githubStatus: response.status,
                        githubError: errorText || null
                    }, response.status);
                }

                const data = await response.json();
                const referenceTime = Date.parse(since);

                const run = (data.workflow_runs || []).find(item =>
                    Date.parse(item.created_at) >= referenceTime - 10000
                );

                return json({
                    run: run ? {
                        id: run.id,
                        status: run.status,
                        conclusion: run.conclusion,
                        html_url: run.html_url
                    } : null
                });
            }

            // ========================================
            // 3. ROUTE INCONNUE
            // ========================================

            return json({
                message: "Route introuvable."
            }, 404);

        } catch (error) {
            console.error("Erreur interne Worker:", error);

            return json({
                message: error.message ||
                    "Erreur interne du serveur."
            }, 500);
        }
    }
};
