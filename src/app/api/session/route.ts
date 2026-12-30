import { NextRequest, NextResponse } from 'next/server';

const base = process.env.NEXT_PUBLIC_API_URL || 'https://dryapi.onrender.com/api/v1/trivida';
const key = 'trivida_rt';
const reply = (data: unknown, status = 200) =>
  NextResponse.json(data, { status, headers: { 'Cache-Control': 'private, no-store' } });

export async function POST(req: NextRequest) {
  const origin = req.headers.get('origin');
  if (!origin || !['http://' + req.headers.get('host'), 'https://' + req.headers.get('host')].includes(origin) ||
      req.headers.get('x-trivida-session') !== '1' || req.headers.get('sec-fetch-site') === 'cross-site') {
    return reply({ success: false }, 403);
  }
  const input = await req.json().catch(() => null);
  const action = input?.action;
  const secure = !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
  const cookie = { httpOnly: true, secure, sameSite: 'strict' as const, path: '/api/session' };
  const clear = (response: NextResponse) => {
    response.cookies.set(key, '', { ...cookie, maxAge: 0 });
    return response;
  };
  if (action === 'clear') return clear(reply({ success: true }));
  const call = async (route: string, body: object, auth = false) => {
    const result = await fetch(base + '/auth/' + route, {
      method: 'POST', cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(15000),
      headers: { 'Content-Type': 'application/json', ...(auth ? { Authorization: req.headers.get('authorization') || '' } : {}) },
      body: JSON.stringify(body),
    });
    return { status: result.status, json: await result.json() };
  };
  try {
    const value = req.cookies.get(key)?.value;
    let refreshToken = value?.slice(2);
    let remember = value?.startsWith('1:') === true;

    if (action === 'sessions' || action === 'revoke') {
      const result = await call('web/' + action, { refreshToken, deviceId: input.deviceId, all: input.all === true }, true);
      const response = reply(result.json, result.status);
      return action === 'revoke' && !input.deviceId && result.json.success ? clear(response) : response;
    }
    if (action === 'migrate') {
      refreshToken = input.refreshToken;
      remember = input.remember !== false;
    } else if (action !== 'refresh') return reply({ success: false }, 400);

    if (!refreshToken) return reply({ success: false, message: 'Session expirée' }, 401);
    const agent = req.headers.get('user-agent') || '';
    const device = /Edg\//.test(agent) ? 'Edge' : ['Firefox', 'Chrome', 'Safari'].find(name => agent.includes(name));
    const result = await call('web/rotate', { refreshToken, device });
    if (!result.json.success) {
      const failure = reply({ success: false, message: result.json.message }, result.status);
      return result.status === 401 ? clear(failure) : failure;
    }
    const { token, refreshToken: next } = result.json.data;
    const response = reply({ success: true, data: { token, remember } });
    response.cookies.set(key, (remember ? '1:' : '0:') + next, {
      ...cookie, ...(remember ? { maxAge: 7 * 86400 } : {}),
    });
    return response;
  } catch {
    return reply({ success: false, message: 'Service de connexion temporairement indisponible.' }, 503);
  }
}
