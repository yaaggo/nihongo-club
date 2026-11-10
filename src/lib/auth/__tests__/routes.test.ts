// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { POST as register } from '@/app/api/auth/register/route';
import { POST as login } from '@/app/api/auth/login/route';

const request = (path: string, body: unknown) => new Request(`http://localhost/api/auth/${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
describe('authentication input boundaries', () => {
  it('rejects the oversized password that used to create an inaccessible account', async () => {
    const password = 'x'.repeat(257);
    expect((await register(request('register', {username:'too_long',password,confirmPassword:password}))).status).toBe(400);
    expect((await login(request('login', {username:'too_long',password}))).status).toBe(400);
  });
  it('accepts the shared upper bound in both registration and login', async () => {
    const password = 'x'.repeat(256), username = `bound_${Math.random().toString(36).slice(2,8)}`;
    const response = await register(request('register', {username,password,confirmPassword:password}));
    expect(response.status).toBe(200);
    expect(response.headers.get('set-cookie')).toContain('HttpOnly');
    expect((await login(request('login',{username,password}))).status).toBe(200);
  });
  it('rejects invalid confirmation and display-name types before creating an account', async () => {
    const body = {username:'invalid_types',password:'valid-password',confirmPassword:'valid-password'};
    expect((await register(request('register',{...body,displayName:{}}))).status).toBe(400);
    expect((await register(request('register',{...body,confirmPassword:undefined}))).status).toBe(400);
  });
});
