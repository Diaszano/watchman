import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';

const NGINX_IMAGE =
  'nginx:1.30.3-alpine-slim@sha256:d5b51cfc7d55fc7a7bcf4d1d577b9c3738331df56d68f0b1d8ac9795b9470a5a';

const composeConfig = (...extraArgs) => {
  const result = spawnSync('docker', ['compose', ...extraArgs, 'config', '--format', 'json'], {
    encoding: 'utf8',
  });
  assert.equal(result.status, 0, result.stderr);
  return JSON.parse(result.stdout);
};

const port = (service, target) =>
  service.ports.find((entry) => entry.target === target && entry.protocol === 'tcp');

const dockerfile = await readFile('Dockerfile', 'utf8');
const developmentDockerfile = await readFile('Dockerfile.dev', 'utf8');

// The Bun image of both Dockerfiles must match mise.toml
const bun = (await readFile('mise.toml', 'utf8')).match(/^bun = "([^"]*)"/m)[1];
const bunStage = new RegExp(`^FROM oven/bun:${bun.replaceAll('.', '\\.')}( AS build)?$`, 'm');
assert.match(dockerfile, bunStage);
assert.match(developmentDockerfile, bunStage);
assert.match(dockerfile, /^RUN bun install --frozen-lockfile --ignore-scripts$/m);
assert.match(developmentDockerfile, /^RUN bun install --frozen-lockfile --ignore-scripts$/m);
assert.match(developmentDockerfile, /^CMD \["bun", "run", "dev", "--host", "0\.0\.0\.0"\]$/m);

assert.match(dockerfile, new RegExp(NGINX_IMAGE.replaceAll('.', '\\.')));
assert.match(dockerfile, /^USER nginx$/m);
assert.match(dockerfile, /^EXPOSE 8080$/m);

const production = composeConfig();
const web = production.services.web;
const webPort = port(web, 8080);
assert.ok(webPort, 'web must publish container port 8080');
assert.equal(webPort.host_ip, '127.0.0.1');
assert.equal(webPort.published, '8080');
assert.equal(web.read_only, true);
assert.ok(web.security_opt.includes('no-new-privileges:true'));
assert.equal(web.tmpfs.length, 1);
assert.equal(web.tmpfs[0].split(':', 1)[0], '/tmp');
assert.deepEqual(web.volumes ?? [], []);

const development = composeConfig('--profile', 'dev');
const dev = development.services.dev;
const devPort = port(dev, 5173);
assert.ok(devPort, 'dev must publish container port 5173');
assert.equal(devPort.host_ip, '127.0.0.1');
assert.equal(devPort.published, '5173');

console.log('Container configuration verification passed');
