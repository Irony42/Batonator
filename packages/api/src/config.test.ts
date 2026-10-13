import { describe, expect, it } from 'vitest';
import { loadConfig } from './config.ts';

describe('loadConfig', () => {
  it('defaults to local mode on the loopback address', () => {
    expect(loadConfig({})).toMatchObject({ host: '127.0.0.1', port: 8787, identityMode: 'dev' });
  });

  it('allows the trusted-header identity on loopback only', () => {
    expect(loadConfig({ IDENTITY_MODE: 'trusted-header' }).identityMode).toBe('trusted-header');
    expect(() => loadConfig({ IDENTITY_MODE: 'trusted-header', HOST: '0.0.0.0' })).toThrow(
      /loopback/,
    );
    expect(() => loadConfig({ IDENTITY_MODE: 'open-bar' })).toThrow(/Unknown IDENTITY_MODE/);
  });
});
