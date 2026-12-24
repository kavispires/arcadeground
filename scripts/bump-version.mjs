#!/usr/bin/env node
/**
 * Pre-commit hook: bumps package.json's patch version on every commit, unless the commit already changes
 * the version (by hand, e.g. the minor bump for a new game, or an earlier run on an amend).
 */
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

/** `version` from package.json at a git revision (`HEAD:package.json`, or `:package.json` for the index). */
function versionAt(spec) {
  try {
    return JSON.parse(execSync(`git show ${spec}`, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }))
      .version;
  } catch {
    return null;
  }
}

const head = versionAt('HEAD:package.json');
const staged = versionAt(':package.json');
if (head === null || staged !== head) process.exit(0);

const parts = staged.split('.').map(Number);
if (parts.length !== 3 || parts.some((part) => !Number.isInteger(part))) {
  console.warn(`bump-version: skipping, "${staged}" is not major.minor.patch.`);
  process.exit(0);
}
parts[2] += 1;
const next = parts.join('.');

// Bump the staged copy and the working copy separately, so unstaged package.json edits stay unstaged.
const bump = (text) => text.replace(/"version": "[^"]+"/, `"version": "${next}"`);
const stagedText = execSync('git show :package.json', { encoding: 'utf8' });
const blob = execSync('git hash-object -w --stdin', { input: bump(stagedText), encoding: 'utf8' }).trim();
execSync(`git update-index --cacheinfo 100644,${blob},package.json`);
writeFileSync('package.json', bump(readFileSync('package.json', 'utf8')));

console.log(`bump-version: ${staged} → ${next}`);
