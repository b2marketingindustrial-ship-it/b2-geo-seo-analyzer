const apiUrl = process.env.PUBLIC_API_URL ?? 'http://localhost:3001';
const dashboardUrl = process.env.DASHBOARD_URL ?? 'http://localhost:3000';
const suffix = Date.now();
const email = process.env.SMOKE_EMAIL ?? `smoke+${suffix}@example.com`;
const password = process.env.SMOKE_PASSWORD ?? `SmokePass-${suffix}!`;
const timeoutMs = Number(process.env.SMOKE_TIMEOUT_MS ?? 120_000);
const pollIntervalMs = Number(process.env.SMOKE_POLL_INTERVAL_MS ?? 2_000);

async function request(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      'content-type': 'application/json',
      ...(options.headers ?? {}),
    },
  });

  const bodyText = await response.text();
  let body = null;
  if (bodyText) {
    try {
      body = JSON.parse(bodyText);
    } catch {
      body = bodyText;
    }
  }

  if (!response.ok) {
    throw new Error(`${options.method ?? 'GET'} ${url} failed with ${response.status}: ${bodyText}`);
  }

  return body;
}

async function main() {
  const health = await request(`${apiUrl}/v1/health`);
  if (health.status !== 'ok') throw new Error('API health response is not ok');

  const dashboard = await fetch(dashboardUrl);
  if (!dashboard.ok) throw new Error(`Dashboard failed with ${dashboard.status}`);

  const auth = await request(`${apiUrl}/v1/auth/register`, {
    method: 'POST',
    body: JSON.stringify({
      email,
      password,
      name: 'Smoke Test',
      organizationName: `Smoke Org ${suffix}`,
    }),
  });

  if (!auth.accessToken) throw new Error('Register did not return accessToken');

  const analysis = await request(`${apiUrl}/v1/analysis-runs`, {
    method: 'POST',
    headers: { authorization: `Bearer ${auth.accessToken}` },
    body: JSON.stringify({
      url: 'https://example.com',
      modules: ['seo', 'geo'],
    }),
  });

  if (!analysis.id) throw new Error('Analysis run did not return id');

  let run = null;
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    run = await request(`${apiUrl}/v1/analysis-runs/${analysis.id}`, {
      headers: { authorization: `Bearer ${auth.accessToken}` },
    });

    if (run.status === 'completed' || run.status === 'failed') break;
    await new Promise((resolve) => setTimeout(resolve, pollIntervalMs));
  }

  if (run?.status !== 'completed') throw new Error(`Analysis did not complete: ${run?.status ?? 'timeout'}`);

  console.log(
    JSON.stringify(
      {
        status: 'ok',
        apiUrl,
        dashboardUrl,
        analysisRunId: analysis.id,
        email,
      },
      null,
      2,
    ),
  );
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
