import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it } from 'vitest';

const repoRoot = fileURLToPath(new URL('../', import.meta.url));
const distRoot = resolve(repoRoot, 'dist');
const npmCommand = process.platform === 'win32' ? 'npm.cmd' : 'npm';

const readBuiltPage = (route: string) =>
  readFileSync(resolve(distRoot, route, 'index.html'), 'utf8');

beforeAll(() => {
  execFileSync(npmCommand, ['run', 'build'], {
    cwd: repoRoot,
    encoding: 'utf8',
    stdio: 'pipe',
  });
});

describe('legal pages', () => {
  it('builds all versioned routes and Cloudflare latest redirects', () => {
    for (const route of [
      'legal/terms/v1',
      'legal/privacy/v1',
      'legal/customer-oncall/v1',
    ]) {
      expect(existsSync(resolve(distRoot, route, 'index.html'))).toBe(true);
    }

    const redirects = readFileSync(resolve(distRoot, '_redirects'), 'utf8');
    expect(redirects).toContain('/legal/terms/ /legal/terms/v1/ 301');
    expect(redirects).toContain('/legal/privacy/ /legal/privacy/v1/ 301');
    expect(redirects).toContain('/legal/customer-oncall/ /legal/customer-oncall/v1/ 301');
  });

  it('marks every v1 document with its identity, date, notice, and latest footer links', () => {
    const pages = [
      ['legal/terms/v1', 'terms-v1'],
      ['legal/privacy/v1', 'privacy-v1'],
      ['legal/customer-oncall/v1', 'customer-oncall-v1'],
    ] as const;

    for (const [route, versionId] of pages) {
      const html = readBuiltPage(route);
      expect(html).toContain('SHUKE LABS LTD');
      expect(html).toContain(versionId);
      expect(html).toContain('2026-12-09');
      expect(html).toContain('Draft — pending legal review');
      expect(html).toContain('href="/legal/terms/"');
      expect(html).toContain('href="/legal/privacy/"');
    }
  });

  it('maps all seven customer-oncall coverage items to headings', () => {
    const addendum = readBuiltPage('legal/customer-oncall/v1');
    const coverageHeadings = [
      'Agency, delegation, and customer responsibility',
      'Runtime, repositories, credentials, and platform visibility',
      'Activation, delegation changes, and in-flight escalations',
      'Logs, telemetry, and retention',
      'Fees, renewal, refunds, base subscription, and lapse',
      'Liability and warranty for autonomous actions',
      'Versioning and acceptance',
    ];

    expect(coverageHeadings).toHaveLength(7);
    for (const heading of coverageHeadings) {
      expect(addendum).toContain(heading);
    }
  });

  it('covers the required Terms and Privacy facts', () => {
    const terms = readBuiltPage('legal/terms/v1');
    expect(terms).toContain('developers and businesses acting in the course of business');
    expect(terms).toContain('Polar is our Merchant of Record');
    expect(terms).toContain('seller of');
    expect(terms).toContain('$49 per month');
    expect(terms).toContain('$490 per year');
    expect(terms).toContain('BYOK');
    expect(terms).toContain('sole trader');
    expect(terms).toContain('USD');
    expect(terms).toContain('acceptance timestamp');
    expect(terms).toContain('href="/legal/privacy/v1/"');

    const privacy = readBuiltPage('legal/privacy/v1');
    for (const item of [
      'GitHub login',
      'Subscription and entitlement state',
      'VM identity',
      'User-sent diagnostic bundles',
      'Platform-signal metadata',
    ]) {
      expect(privacy).toContain(item);
    }
    for (const processor of ['GitHub', 'Polar', 'Lemon Squeezy', 'AWS', 'Cloudflare', 'Telegram']) {
      expect(privacy).toContain(processor);
    }
    expect((privacy.match(/Lawful\s+basis:/g) ?? []).length).toBe(7);
    expect(privacy).toContain('International transfers');
    expect(privacy).toContain('ap-southeast-2');
    expect(privacy).toContain('US processors');
    expect(privacy).toContain('New Zealand Privacy Act 2020');
    expect(privacy).toContain('support@shukelabs.com');
    expect(privacy).toContain('privacy breach');
    expect(privacy).toContain('20 working days');
    expect(privacy).toContain('UK Information');

    const addendum = readBuiltPage('legal/customer-oncall/v1');
    expect(addendum).toContain('prices in section 5 are indicative');
    expect(addendum).toContain('USD $39 per month');
    expect(addendum).toContain('href="/legal/terms/v1/"');
    expect(addendum).toContain('href="/legal/privacy/v1/"');
  });
});
