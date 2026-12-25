import assert from 'node:assert/strict'
import { globSync, readFileSync } from 'node:fs'
import { test } from 'node:test'

const all = (files: string, words: RegExp) => globSync(files).flatMap(file => [...readFileSync(file, 'utf8').matchAll(words)].map(([, name]) => name)).sort()

test('every scenario in openspec/ has a test of the same name', () => {
  const scenarios = all('openspec/specs/*/spec.md', /^#### Scenario: (.+)$/gm), tests = all('tests/*.test.ts', /^test\('(.+?)'/gm)
  assert.ok(scenarios.length > 0)
  assert.deepEqual(scenarios.filter(name => !tests.includes(name)), [])
})
