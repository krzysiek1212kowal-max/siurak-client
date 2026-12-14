const test = require('node:test');
const assert = require('assert');
const { allowed, mavenPath, expandArgs, safeJoin, resolveMods } = require('../src/core');

test('reguły i ścieżki', () => {
  assert.equal(allowed([{ action: 'allow', os: { name: 'osx' } }]), false);
  assert.equal(allowed([{ action: 'allow', os: { name: 'windows' } }]), true);
  assert.equal(mavenPath('net.fabricmc:fabric-loader:1.0'), 'net/fabricmc/fabric-loader/1.0/fabric-loader-1.0.jar');
  assert.deepEqual(expandArgs(['--u', '${n}', { rules: [{ action: 'allow', features: { is_demo_user: true } }], value: '--demo' }], { n: 'a' }), ['--u', 'a']);
  assert.throws(() => safeJoin('/a/b', '../c'));
});

test('mody: zależności, brak wersji, konflikt', async () => {
  const v = (id, deps = []) => ({ project_id: id, version_type: 'release', game_versions: ['26.3'], dependencies: deps, files: [{ url: 'u', filename: id + '.jar', hashes: { sha1: 'x' } }] });
  const db = {
    a: [v('a', [{ dependency_type: 'required', project_id: 'lib' }])],
    lib: [v('lib')], none: [],
    bad: [v('bad', [{ dependency_type: 'incompatible', project_id: 'a' }])],
  };
  const r = await resolveMods(['a', 'none', 'bad'], '26.3', async url => db[url.match(/project\/([^/]+)/)[1]]);
  assert.deepEqual(r.files.map(f => f.name), ['a.jar', 'lib.jar']);
  assert.deepEqual(r.skipped.map(s => s.slug), ['none', 'bad']);
});

test('wersje i flagi Javy', () => {
  const { supported, jvmFlags, libKey } = require('../src/core');
  for (const v of ['1.8.9', '1.12.2', '1.17.1', '1.18', '1.21.11', '26.3']) assert.ok(supported(v), v);
  for (const v of ['1.7.10', '1.16.5', '1.17', '26.4-pre-1']) assert.ok(!supported(v), v);
  assert.ok(jvmFlags(8).includes('-XX:+UseG1GC'));
  assert.ok(!jvmFlags(8).some(x => x.includes('G1PeriodicGCInterval') || x.includes('CompactObjectHeaders')));
  assert.ok(jvmFlags(21).some(x => x.includes('G1PeriodicGCInterval')));
  assert.ok(!jvmFlags(21).includes('-XX:+UseZGC'));
  assert.ok(jvmFlags(25).includes('-XX:+UseCompactObjectHeaders'));
  assert.equal(libKey('a:b:1'), libKey('a:b:2'));
});

test('walidacja skina', () => {
  const { checkSkin } = require('../src/core');
  const png = (w, h) => { const b = Buffer.alloc(40); Buffer.from('89504e470d0a1a0a', 'hex').copy(b); b.writeUInt32BE(w, 16); b.writeUInt32BE(h, 20); return b; };
  assert.ok(checkSkin(png(64, 64)));
  assert.ok(checkSkin(png(64, 32)));
  assert.throws(() => checkSkin(png(128, 128)));
  assert.throws(() => checkSkin(Buffer.from('nie png')));
});

test('sesja offline', () => {
  const { offlineSession } = require('../src/core');
  const s = offlineSession('Notch');
  assert.equal(s.uuid.length, 32);
  assert.equal(s.uuid, offlineSession('Notch').uuid);
  assert.throws(() => offlineSession('a'));
  assert.throws(() => offlineSession('zły nick!'));
});

test('plan RAM', () => {
  const { ramPlan } = require('../src/core');
  assert.deepEqual(ramPlan(16384), { totalMb: 16384, maxMb: 14336, recommendedMb: 4096 });
  assert.equal(ramPlan(4096).maxMb, 2048);
  assert.equal(ramPlan(65536).maxMb, 32768);
});

test('menu RAM Client: zakresy wersji', () => {
  const { menuModKey } = require('../src/core');
  assert.equal(menuModKey('1.17.1'), '1.17.1');
  assert.equal(menuModKey('1.19.2'), '1.19.2');
  assert.equal(menuModKey('1.19.3'), '1.19.4');
  assert.equal(menuModKey('1.20.4'), '1.20.1');
  assert.equal(menuModKey('1.20.6'), '1.21.1');
  assert.equal(menuModKey('1.21'), '1.21.1');
  assert.equal(menuModKey('1.21.5'), '1.21.4');
  assert.equal(menuModKey('1.21.10'), '1.21.11');
  assert.equal(menuModKey('1.8.9'), null);
  assert.equal(menuModKey('1.16.5'), null);
  assert.equal(menuModKey('26.3'), null);
});

test('pelny mod 26.x: klucze wersji', () => {
  const { fullModKey } = require('../src/core');
  assert.equal(fullModKey('26.1'), '26.1.2');
  assert.equal(fullModKey('26.1.1'), '26.1.2');
  assert.equal(fullModKey('26.3'), '26.3');
  assert.equal(fullModKey('26.4.1'), '26.4');
  assert.equal(fullModKey('26.9'), null);
  assert.equal(fullModKey('1.21.4'), null);
});
