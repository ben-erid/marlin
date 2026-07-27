/**
 * Deposit integration test via Marlin API.
 * Run (server must be running on PORT):
 *   npm start
 *   npm run test:deposit
 */
import 'dotenv/config';

const BASE = `http://localhost:${process.env.PORT || 3100}`;
const username = process.env.PROJECTS_USERNAME;
const password = process.env.PROJECTS_PASSWORD;
const amount = Number(process.env.TEST_DEPOSIT_AMOUNT ?? 50_000);

async function main() {
  if (!username || !password) {
    console.error('Set PROJECTS_USERNAME and PROJECTS_PASSWORD in .env');
    process.exit(1);
  }

  console.log('[test] Health...');
  const health = await fetch(`${BASE}/api/health`).then((r) => r.json());
  console.log(health);

  console.log('[test] Connect...');
  const authRes = await fetch(`${BASE}/api/auth/connect`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  const auth = await authRes.json();
  if (!authRes.ok) {
    console.error('[test] auth failed:', auth);
    process.exit(1);
  }
  const sessionId = auth.session_id as string;
  console.log('[test] session:', sessionId);

  console.log(`[test] POST /api/deposit amount=${amount}...`);
  const t0 = Date.now();
  const depRes = await fetch(`${BASE}/api/deposit`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ session_id: sessionId, amount }),
  });
  const deposit = await depRes.json();
  console.log(`[test] ${depRes.status} in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  console.log(deposit);

  if (!depRes.ok) {
    process.exit(1);
  }

  if (!deposit.track_code || deposit.amount_to_transfer?.includes('?')) {
    console.error('[test] FAIL — missing track_code or payment details');
    process.exit(1);
  }

  console.log('[test] GET /api/deposit/:trackCode...');
  const statusRes = await fetch(
    `${BASE}/api/deposit/${deposit.track_code}?session_id=${sessionId}`,
  );
  const status = await statusRes.json();
  console.log(statusRes.status, status);

  if (!statusRes.ok || !status.total_pay) {
    console.error('[test] FAIL — could not fetch order status');
    process.exit(1);
  }

  console.log('[test] PASS —', deposit.deduped ? 'deduped' : 'created', deposit.track_code);
}

main().catch((err) => {
  console.error('[test] FAIL:', err);
  process.exit(1);
});
