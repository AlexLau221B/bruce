#!/usr/bin/env node
/**
 * Build a DSH plugin tarball from this package.
 *
 * Usage: pnpm run pack:plugin [--out release/bruce-0.2.0.tgz] [--no-build]
 *
 * The result is a normal pnpm/npm tarball whose package.json carries the DSH
 * `dsh.bundle` + `dsh.client` manifest; DSH can install it directly with
 * `plugin_manager` / Plugins / `dsh plugin add <file.tgz>`.
 */
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const HELP = `Usage: pnpm run pack:plugin [options]

Builds the client + host bundles and packs an installable DSH plugin tarball.

Options:
  --out <file>    Output .tgz path (default: release/<name>-<version>.tgz)
  --no-build      Skip scripts/build.mjs and pack the existing bundles
  --help          Show this help

Install the result with the DSH plugin manager, or:
  dsh plugin --profile <profile> add <absolute-path-to-tgz>
`;

function quote(value) {
  return JSON.stringify(value);
}

function parseArgs(argv) {
  const options = { build: true, out: null, help: false };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--help' || arg === '-h') options.help = true;
    else if (arg === '--no-build') options.build = false;
    else if (arg === '--out') {
      const value = argv[index + 1];
      if (value === undefined || value.startsWith('--')) throw new Error('--out needs a file path');
      options.out = value;
      index += 1;
    } else if (arg.startsWith('--out=')) options.out = arg.slice('--out='.length);
    else throw new Error(`unknown option: ${arg}`);
  }
  return options;
}

function isObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function exportedTargets(manifest) {
  return Object.entries(manifest.exports ?? {});
}

function wildcardMatchPattern(target) {
  const escaped = target
    .replace(/^\.\//, '')
    .split('*')
    .map((part) => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&'))
    .join('.*');
  return new RegExp(`^${escaped}$`);
}

function validateManifest(manifest) {
  const warnings = [];
  if (typeof manifest.name !== 'string' || manifest.name.length === 0) throw new Error('package.json has no name');
  if (typeof manifest.version !== 'string' || manifest.version.length === 0) throw new Error('package.json has no version');
  if (!isObject(manifest.dsh?.bundle) || typeof manifest.dsh.bundle.patch !== 'string') {
    throw new Error('package.json must declare dsh.bundle.patch to be a DSH plugin bundle');
  }
  if (!Array.isArray(manifest.files)) throw new Error('package.json must declare a files array');
  if (!isObject(manifest.exports) || typeof manifest.exports['.'] !== 'string' || typeof manifest.exports['./client'] !== 'string') {
    throw new Error('package.json must export both "." and "./client" for a DSH client plugin');
  }

  const patchPaths = Array.isArray(manifest.dsh.bundle.patch)
    ? manifest.dsh.bundle.patch
    : [manifest.dsh.bundle.patch];
  for (const patch of patchPaths) {
    if (typeof patch !== 'string' || !existsSync(path.join(ROOT, patch.replace(/^\.\//, '')))) {
      throw new Error(`dsh.bundle.patch does not exist: ${String(patch)}`);
    }
  }

  for (const [subpath, target] of exportedTargets(manifest)) {
    if (typeof target !== 'string') throw new Error(`export ${subpath} must be a string target`);
    if (target.includes('*')) {
      const match = wildcardMatchPattern(target);
      const directory = path.dirname(path.join(ROOT, target.replace(/^\.\//, '')));
      if (!existsSync(directory) || !readdirSync(directory).some((name) => match.test(path.posix.join(path.basename(directory), name)))) {
        throw new Error(`export ${subpath} has no matching files: ${target}`);
      }
    } else if (!existsSync(path.join(ROOT, target.replace(/^\.\//, '')))) {
      throw new Error(`export ${subpath} points at a missing file: ${target}`);
    }
  }

  if (typeof manifest.engines?.dsh !== 'string' || manifest.engines.dsh.length === 0) {
    warnings.push('no engines.dsh range; the bundle will load on any DSH version');
  }
  if (!existsSync(path.join(ROOT, 'README.md'))) warnings.push('README.md is missing (plugin detail fallback)');
  return { patchPaths, warnings };
}

function resolvePnpm() {
  const fromPnpmScript = process.env.npm_execpath;
  if (fromPnpmScript !== undefined && /pnpm/i.test(path.basename(fromPnpmScript)) && existsSync(fromPnpmScript)) {
    return { command: process.execPath, prefix: [fromPnpmScript] };
  }
  const explicit = process.env.BRUCE_PNPM;
  if (explicit !== undefined && explicit.length > 0) return { command: explicit, prefix: [] };
  const probe = spawnSync('pnpm', ['--version'], { encoding: 'utf8' });
  if (!probe.error && probe.status === 0) return { command: 'pnpm', prefix: [] };
  throw new Error(
    'Cannot find pnpm. Run `pnpm run pack:plugin` from the plugin directory, or set BRUCE_PNPM to the pnpm executable.',
  );
}

function run(command, args, options = {}) {
  const result = spawnSync(command, args, {
    cwd: ROOT,
    encoding: 'utf8',
    maxBuffer: 32 * 1024 * 1024,
    ...options,
    env: { ...process.env, ...(options.env ?? {}) },
  });
  if (result.error !== undefined) throw result.error;
  if (result.status !== 0) {
    const details = [result.stderr, result.stdout].filter((text) => typeof text === 'string' && text.trim().length > 0).join('\n').trim();
    throw new Error(`${command} ${args.join(' ')} failed with exit code ${result.status}${details ? `\n${details}` : ''}`);
  }
  return result;
}

function defaultOutputPath(manifest) {
  const unscoped = manifest.name.replace(/^@[^/]+\//, '').replace(/[^a-zA-Z0-9._-]+/g, '-');
  return path.join(ROOT, 'release', `${unscoped}-${manifest.version}.tgz`);
}

async function main() {
  let options;
  try {
    options = parseArgs(process.argv.slice(2));
  } catch (error) {
    console.error(`pack:plugin: ${error instanceof Error ? error.message : String(error)}`);
    console.error(HELP);
    process.exitCode = 2;
    return;
  }
  if (options.help) {
    process.stdout.write(HELP);
    return;
  }

  const manifestPath = path.join(ROOT, 'package.json');
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
  const { patchPaths, warnings } = validateManifest(manifest);

  if (options.build) {
    console.log('Building client.js and index.js...');
    run(process.execPath, [path.join(ROOT, 'scripts', 'build.mjs')], { stdio: 'inherit' });
  }
  for (const target of [manifest.exports['.'], manifest.exports['./client'], ...patchPaths]) {
    const file = path.join(ROOT, target.replace(/^\.\//, ''));
    if (!existsSync(file) || (await stat(file)).size === 0) throw new Error(`missing generated plugin file: ${target}`);
  }
  if (!readFileSync(path.join(ROOT, manifest.exports['./client'].replace(/^\.\//, '')), 'utf8').includes('__ModuleLoader__')) {
    throw new Error('client bundle does not contain the DSH ModuleLoader registration; run the build first');
  }

  const outPath = path.resolve(process.cwd(), options.out ?? defaultOutputPath(manifest));
  await mkdir(path.dirname(outPath), { recursive: true });
  await rm(outPath, { force: true });
  const pnpm = resolvePnpm();
  const pack = run(pnpm.command, [...pnpm.prefix, 'pack', '--out', outPath, '--json'], { stdio: 'pipe' });
  let summary;
  try {
    summary = JSON.parse(pack.stdout);
  } catch {
    throw new Error(`pnpm pack did not return JSON summary:\n${pack.stdout}`);
  }
  if (Array.isArray(summary)) summary = summary[0];
  const packedFiles = new Set((summary.files ?? []).map((entry) => entry.path));

  for (const [subpath, target] of exportedTargets(manifest)) {
    if (target.includes('*')) {
      const match = wildcardMatchPattern(target);
      if (![...packedFiles].some((file) => match.test(file))) throw new Error(`packed tarball has no files for export ${subpath}`);
    } else if (!packedFiles.has(target.replace(/^\.\//, ''))) {
      throw new Error(`packed tarball is missing export ${subpath}: ${target}`);
    }
  }
  for (const patch of patchPaths) {
    if (!packedFiles.has(patch.replace(/^\.\//, ''))) throw new Error(`packed tarball is missing bundle patch: ${patch}`);
  }
  if (!packedFiles.has('package.json')) throw new Error('packed tarball is missing package.json');
  if (!packedFiles.has('README.md')) warnings.push('packed tarball has no README.md');
  for (const file of packedFiles) {
    if (file.startsWith('data/') || /(^|\/)plan\.json$/.test(file)) {
      throw new Error(`refusing to package user data file: ${file}`);
    }
  }

  const tarball = await readFile(outPath);
  const digest = createHash('sha256').update(tarball).digest('hex');
  const checksumPath = `${outPath}.sha256`;
  await writeFile(checksumPath, `${digest}  ${path.basename(outPath)}\n`, 'utf8');
  const fileInfo = await stat(outPath);

  console.log('');
  console.log('DSH plugin package ready');
  console.log(`  package   ${manifest.name}@${manifest.version}`);
  console.log(`  tarball   ${outPath}`);
  console.log(`  files     ${packedFiles.size}`);
  console.log(`  size      ${fileInfo.size.toLocaleString('en-US')} bytes`);
  console.log(`  sha256    ${digest}`);
  console.log(`  checksum  ${checksumPath}`);
  for (const warning of warnings) console.log(`  note      ${warning}`);
  console.log('');
  console.log('Install with DSH:');
  console.log(`  dsh plugin --profile <profile> add ${quote(outPath)}`);
  console.log('or add the tarball from the DSH Plugins page.');
}

await main().catch((error) => {
  console.error(`pack:plugin: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
});
