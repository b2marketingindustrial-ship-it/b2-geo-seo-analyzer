import { describe, it, expect } from 'vitest';
import { validateUrl, createSafeLookup } from './ssrf-guard';

describe('SSRF guard — validateUrl', () => {
  it('bloqueia esquemas não-http', async () => {
    expect((await validateUrl('file:///etc/passwd')).valid).toBe(false);
    expect((await validateUrl('ftp://example.com')).valid).toBe(false);
  });

  it('bloqueia portas não permitidas', async () => {
    const r = await validateUrl('http://example.com:22/');
    expect(r.valid).toBe(false);
    expect(r.reason).toMatch(/port/i);
  });

  it('bloqueia loopback e redes privadas por hostname', async () => {
    expect((await validateUrl('http://127.0.0.1/')).valid).toBe(false);
    expect((await validateUrl('http://10.0.0.5/')).valid).toBe(false);
    expect((await validateUrl('http://169.254.169.254/')).valid).toBe(false); // cloud metadata
    expect((await validateUrl('http://192.168.1.1/')).valid).toBe(false);
  });

  it('rejeita URL malformada', async () => {
    expect((await validateUrl('not a url')).valid).toBe(false);
  });
});

describe('SSRF guard — createSafeLookup (anti DNS-rebinding no connect)', () => {
  const lookup = createSafeLookup();

  const run = (host: string, all = false): Promise<{ err: Error | null; address: unknown; family?: number }> =>
    new Promise((resolve) => {
      lookup(host, { all }, (err, address, family) => resolve({ err, address, family }));
    });

  it('recusa a conexão quando o hostname resolve para IP privado/loopback', async () => {
    // localhost resolve para 127.0.0.1/::1 → deve ser bloqueado no connect
    const res = await run('localhost');
    expect(res.err).toBeTruthy();
    expect((res.err as NodeJS.ErrnoException).code).toBe('ESSRFBLOCKED');
  });

  it('permite hostnames que resolvem para IP público', async () => {
    const res = await run('example.com');
    // Pode falhar em ambientes sem DNS; nesse caso o erro NÃO é de SSRF.
    if (res.err) {
      expect((res.err as NodeJS.ErrnoException).code).not.toBe('ESSRFBLOCKED');
    } else {
      expect(typeof res.address).toBe('string');
    }
  });
});
