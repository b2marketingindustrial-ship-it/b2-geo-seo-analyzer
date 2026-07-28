const apiUrl = process.env.PUBLIC_API_URL ?? "http://localhost:3001";
const dashboardUrl = process.env.DASHBOARD_URL ?? "http://localhost:3000";
const timeoutMs = Number(process.env.STAGING_WAIT_TIMEOUT_MS ?? 120_000);
const intervalMs = Number(process.env.STAGING_WAIT_INTERVAL_MS ?? 2_000);

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitFor(name, url, validate) {
  const deadline = Date.now() + timeoutMs;
  let lastError = "timeout";

  while (Date.now() < deadline) {
    try {
      const response = await fetch(url);
      if (await validate(response)) {
        console.log(`${name} pronto: ${url}`);
        return;
      }
      lastError = `HTTP ${response.status}`;
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error);
    }

    await sleep(intervalMs);
  }

  throw new Error(`${name} nao ficou pronto em ${timeoutMs}ms (${lastError})`);
}

async function main() {
  await waitFor("API", `${apiUrl}/v1/health`, async (response) => {
    if (!response.ok) return false;
    const body = await response.json().catch(() => null);
    return body?.status === "ok";
  });

  await waitFor("Dashboard", dashboardUrl, async (response) => response.ok);
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
