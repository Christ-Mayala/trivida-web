// Supprime définitivement les comptes de test web.e2e.* créés par les anciens runs.
// Utilise la route d'administration pour les lister, puis la route DELETE /auth/account
// (suppression définitive du compte et de ses données) avec le mot de passe de test.
// Usage : ADMIN_EMAIL=... ADMIN_PASSWORD=... node tests/cleanup-old-accounts.mjs
const API = process.env.API_URL || 'http://127.0.0.1:5000/api/v1/trivida';
const ADMIN_EMAIL = process.env.ADMIN_EMAIL;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;
const TEST_PASSWORD = 'Test1234!';

const json = async (res) => res.json().catch(() => null);

const run = async () => {
  if (!ADMIN_EMAIL || !ADMIN_PASSWORD) throw new Error('ADMIN_EMAIL et ADMIN_PASSWORD requis');
  const loginRes = await fetch(`${API}/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD }),
  });
  const loginBody = await json(loginRes);
  const adminToken = loginBody?.data?.token;
  if (!adminToken) throw new Error(`Connexion admin refusée: ${loginBody?.message || loginRes.status}`);

  const emails = new Set();
  for (let page = 1; page <= 20; page += 1) {
    const res = await fetch(`${API}/admin/users?search=e2e&limit=100&page=${page}`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const body = await json(res);
    const users = body?.data || [];
    users.filter((u) => /^(web\.)?e2e[.](debug[.])?[0-9]+@example\.com$/.test(String(u.email || ''))).forEach((u) => emails.add(u.email));
    if (users.length < 100) break;
  }
  console.log(`Comptes de test trouvés : ${emails.size}`);

  let deleted = 0;
  const failed = [];
  for (const email of [...emails].sort()) {
    try {
      const res = await fetch(`${API}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password: TEST_PASSWORD }),
      });
      const body = await json(res);
      let token = body?.data?.token;
      if (!token) {
        failed.push(`${email}: connexion impossible (${body?.message || res.status})`);
        continue;
      }
      // Supprimer le workspace Business éventuel avant le compte.
      const wsRes = await fetch(`${API}/workspace/me`, { headers: { Authorization: `Bearer ${token}` } });
      const wsBody = await json(wsRes);
      if (wsRes.ok && wsBody?.data?.id) {
        await fetch(`${API}/workspace/${wsBody.data.id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } }).catch(() => {});
      }
      const delRes = await fetch(`${API}/auth/account`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } });
      const delBody = await json(delRes);
      if (delRes.ok && delBody?.success) {
        deleted += 1;
      } else {
        // Compte peut-être déjà supprimé : vérifier via l'admin.
        const adminCheck = await fetch(`${API}/admin/users?search=${encodeURIComponent(email)}&limit=5`, { headers: { Authorization: `Bearer ${adminToken}` } });
        const checkBody = await json(adminCheck);
        const still = (checkBody?.data || []).find((u) => u.email === email);
        if (!still) deleted += 1;
        else failed.push(`${email}: suppression refusée (${delBody?.message || delRes.status})`);
      }
    } catch (e) {
      failed.push(`${email}: ${e.message}`);
    }
  }
  console.log(`Comptes supprimés définitivement : ${deleted}`);
  if (failed.length) {
    console.log('Échecs :');
    failed.forEach((f) => console.log('  - ' + f));
  }
};

run().catch((e) => { console.error(e.message); process.exit(1); });
