import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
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
// The image is built, tagged (X.Y.Z, X.Y, X, latest) and pushed by the shared workflow
const docker = releaseWorkflow.jobs.docker;
assert.match(docker.uses, /^Diaszano\/workflows\/\.github\/workflows\/docker\.yml@v2$/);
assert.equal(docker.needs, 'release');
assert.equal(docker.with.ref, '${{ needs.release.outputs.tag }}');
assert.equal(docker.with.version, '${{ needs.release.outputs.version }}');
assert.equal(docker.with.platforms, 'linux/amd64,linux/arm64');
assert.equal(docker.with.sbom, true);
assert.equal(docker.permissions.packages, 'write');
assert.equal(docker.permissions.contents, 'write');
