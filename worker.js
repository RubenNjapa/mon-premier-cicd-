
const OWNER = "RubenNjapa";
const REPO = "mon-premier-cicd-";

const ALLOWED_WORKFLOWS = [
    "premier-test.yml",
    "deploy.yml"
];

function corsHeaders(origin, allowedOrigin) {
    return {
        "Access-Control-Allow-Origin": origin === allowedOrigin ? origin : "null",
        "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type",
        "Vary": "Origin"
    };
}

export default {
    async fetch(request, env) {
        const origin = request.headers.get("Origin") || "";
        const allowedOrigin = env.ALLOWED_ORIGIN;

        const headers = {
            ...corsHeaders(origin, allowedOrigin),
            "Content-Type": "application/json"
        };

        function json(data, status = 200) {
            return new Response(JSON.stringify(data), {
                status,
                headers
            });
        }

        if (request.method === "OPTIONS") {
            return new Response(null, {
                status: 204,
                headers
            });
        }

        if (!allowedOrigin || origin !== allowedOrigin) {
            return json({ message: "Origine non autorisée." }, 403);
        }

        if (!env.GITHUB_TOKEN) {
            return json({ message: "Token GitHub absent côté serveur." }, 500);
        }

        const githubHeaders = {
            "Authorization": `Bearer ${env.GITHUB_TOKEN}`,
            "Accept": "application/vnd.github+json",
            "X-GitHub-Api-Version": "2022-11-28"
        };

        try {
            const url = new URL(request.url);

            // ----------------------------------------
            // DÉCLENCHEMENT
            // ----------------------------------------

            if (url.pathname === "/dispatch" && request.method === "POST") {
                const body = await request.json();

                const { workflowFile, branch } = body;

                if (!ALLOWED_WORKFLOWS.includes(workflowFile)) {
                    return json({ message: "Workflow non autorisé." }, 400);
                }

                if (branch !== "main") {
                    return json({ message: "Branche non autorisée." }, 400);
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
                    body: JSON.stringify({ ref: branch })
                });

                if (response.status !== 204) {
                    const error = await response.json().catch(() => ({}));

                    return json({
                        message: error.message || "GitHub a refusé le déclenchement.",
                        githubStatus: response.status
                    }, response.status);
                }

                return json({
                    success: true,
                    message: "Workflow déclenché."
                });
            }

            // ----------------------------------------
            // CONSULTATION DU STATUT
            // ----------------------------------------

            if (url.pathname === "/status" && request.method === "GET") {
                const workflowFile = url.searchParams.get("workflowFile");
                const branch = url.searchParams.get("branch");
                const since = url.searchParams.get("since");

                if (!ALLOWED_WORKFLOWS.includes(workflowFile)) {
                    return json({ message: "Workflow non autorisé." }, 400);
                }

                if (branch !== "main" || !since || Number.isNaN(Date.parse(since))) {
                    return json({ message: "Paramètres invalides." }, 400);
                }

                const githubUrl =
                    `https://api.github.com/repos/${OWNER}/${REPO}` +
                    `/actions/workflows/${encodeURIComponent(workflowFile)}/runs` +
                    `?branch=${encodeURIComponent(branch)}&per_page=10`;

                const response = await fetch(githubUrl, {
                    headers: githubHeaders
                });

                if (!response.ok) {
                    const error = await response.json().catch(() => ({}));

                    return json({
                        message: error.message || "Impossible de consulter GitHub Actions."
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

            return json({ message: "Route introuvable." }, 404);

        } catch (error) {
            return json({
                message: error.message || "Erreur interne du serveur."
            }, 500);
        }
    }
};
