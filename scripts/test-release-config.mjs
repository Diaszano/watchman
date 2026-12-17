import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { analyzeCommits } from '@semantic-release/commit-analyzer';
import { generateNotes } from '@semantic-release/release-notes-generator';
import { load } from 'js-yaml';

const config = JSON.parse(await readFile('.releaserc.json', 'utf8'));
const plugin = (name) =>
  config.plugins.find((entry) => (Array.isArray(entry) ? entry[0] : entry) === name);

assert.deepEqual(config.branches, ['main']);
assert.equal(config.tagFormat, 'v${version}');

const analyzer = plugin('@semantic-release/commit-analyzer');
assert.ok(Array.isArray(analyzer));
const rules = new Map(analyzer[1].releaseRules.map(({ type, release }) => [type, release]));
assert.equal(rules.get('feat'), 'minor');
assert.equal(rules.get('fix'), 'patch');
assert.equal(rules.get('perf'), 'patch');
assert.equal(rules.get('revert'), 'patch');
for (const type of ['build', 'chore', 'ci', 'docs', 'refactor', 'style', 'test']) {
  assert.equal(rules.get(type), false);
}

const analyze = (message) =>
  analyzeCommits(analyzer[1], {
    commits: [{ hash: 'release-policy-test', message }],
    cwd: process.cwd(),
    logger: { log() {} },
  });

for (const message of [
  'feat!: break the public API',
  'chore!: break the maintenance API',
  'feat: break the public API\n\nBREAKING CHANGE: callers must migrate',
  'docs: document a breaking API\n\nBREAKING CHANGE: callers must migrate',
]) {
  assert.equal(await analyze(message), 'major', `Expected a major release for: ${message}`);
}

const npmPlugin = plugin('@semantic-release/npm');
assert.equal(npmPlugin[1].npmPublish, false);

const notesPlugin = plugin('@semantic-release/release-notes-generator');
assert.ok(Array.isArray(notesPlugin));
const generatedNotes = await generateNotes(notesPlugin[1], {
  commits: [
    {
      hash: '1234567890123456789012345678901234567890',
      message: 'feat(ui): example',
    },
  ],
  cwd: process.cwd(),
  logger: { log() {} },
  options: { repositoryUrl: 'https://github.com/Diaszano/watchman' },
  lastRelease: { gitTag: 'v1.5.0', version: '1.5.0' },
  nextRelease: { gitTag: 'v1.6.0', version: '1.6.0' },
});
assert.match(generatedNotes, /### Features/i);
assert.match(generatedNotes, /\*\*ui:\*\* example/);

const releaseWorkflow = load(await readFile('.github/workflows/release.yml', 'utf8'));
const releaseSteps = releaseWorkflow.jobs.docker.steps;
const buildTags = releaseSteps.find((entry) => entry.name === 'Build Docker tags');
assert.ok(buildTags?.run, 'Release workflow must define a "Build Docker tags" step');

const runBuildTags = async (version) => {
  const outputDirectory = await mkdtemp(join(tmpdir(), 'watchman-docker-tags-'));
  const outputFile = join(outputDirectory, 'output');
  try {
    const result = spawnSync('bash', ['-c', `set -euo pipefail\n${buildTags.run}`], {
      encoding: 'utf8',
      env: {
        ...process.env,
        GITHUB_OUTPUT: outputFile,
        GHCR_IMAGE: 'ghcr.io/example/watchman',
        VERSION: version,
      },
    });
    assert.equal(result.status, 0, result.stderr);
    return await readFile(outputFile, 'utf8');
  } finally {
    await rm(outputDirectory, { recursive: true, force: true });
  }
};

assert.equal(
  await runBuildTags('2.3.4'),
  [
    'primary_image=ghcr.io/example/watchman:2.3.4',
    'tags<<EOF',
    'ghcr.io/example/watchman:latest',
    'ghcr.io/example/watchman:2.3.4',
    'ghcr.io/example/watchman:2.3',
    'ghcr.io/example/watchman:2',
    'EOF',
    '',
  ].join('\n'),
);
