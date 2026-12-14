const test = require('node:test');
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const zlib = require('zlib');
const { fitsVersion, importFrom, disableDuplicates } = require('../src/importer');

// Minimalny JAR z samym fabric.mod.json.
function jar(meta) {
  const name = Buffer.from('fabric.mod.json'), raw = Buffer.from(JSON.stringify(meta)), data = zlib.deflateRawSync(raw);
  const local = Buffer.alloc(30); local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(8, 8); local.writeUInt16LE(name.length, 26);
  const cen = Buffer.alloc(46); cen.writeUInt32LE(0x02014b50, 0); cen.writeUInt16LE(8, 10); cen.writeUInt32LE(data.length, 20); cen.writeUInt16LE(name.length, 28);
  const end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(1, 10); end.writeUInt32LE(30 + name.length + data.length, 16);
  return Buffer.concat([local, name, data, cen, name, end]);
}

test('warunki wersji', () => {
  assert.ok(fitsVersion('~26.3', '26.3'));
  assert.ok(fitsVersion('>=1.21 <1.22', '1.21.11'));
  assert.ok(fitsVersion(['1.20.1', '1.21.x'], '1.21.4'));
  assert.ok(!fitsVersion('1.21.1', '26.3'));
  assert.ok(!fitsVersion('~1.21.1', '1.22'));
  assert.ok(!fitsVersion('dziwne', '26.3'));
});

test('import i duplikaty', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'siurak-'));
  const src = path.join(root, 'src'), dst = path.join(root, 'dst');
  fs.mkdirSync(path.join(src, 'mods'), { recursive: true });
  fs.mkdirSync(path.join(src, 'resourcepacks'));
  fs.writeFileSync(path.join(src, 'mods', 'ok.jar'), jar({ id: 'ok', depends: { minecraft: '~26.3' } }));
  fs.writeFileSync(path.join(src, 'mods', 'old.jar'), jar({ id: 'old', depends: { minecraft: '1.8.9' } }));
  fs.writeFileSync(path.join(src, 'resourcepacks', 'a.zip'), 'x');
  fs.writeFileSync(path.join(src, 'options.txt'), 'nowe');
  fs.mkdirSync(dst); fs.writeFileSync(path.join(dst, 'options.txt'), 'stare');
  const r = await importFrom(src, dst, '26.3', ['mods', 'resourcepacks', 'options']);
  assert.equal(r.copied, 3);
  assert.equal(r.skipped.length, 1);
  assert.equal(fs.readFileSync(path.join(dst, 'options.txt.bak'), 'utf8'), 'stare');
  fs.writeFileSync(path.join(dst, 'mods', 'managed.jar'), jar({ id: 'ok' }));
  assert.deepEqual(await disableDuplicates(path.join(dst, 'mods'), ['managed.jar']), ['ok.jar']);
  fs.rmSync(root, { recursive: true, force: true });
});

test('wykrywanie zrodel', async () => {
  const { findSources } = require('../src/importer');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'src-'));
  const appData = path.join(root, 'AppData', 'Roaming'), home = root;
  fs.mkdirSync(path.join(appData, '.minecraft', 'mods'), { recursive: true });
  fs.mkdirSync(path.join(appData, 'PrismLauncher', 'instances', 'PvP', '.minecraft', 'mods'), { recursive: true });
  fs.mkdirSync(path.join(root, 'curseforge', 'minecraft', 'Instances', 'Pack', 'mods'), { recursive: true });
  fs.mkdirSync(path.join(root, '.lunarclient', 'profiles', 'lunar', '1.8', 'resourcepacks'), { recursive: true });
  fs.mkdirSync(path.join(appData, '.fireclient', 'minecraft', 'mods'), { recursive: true });
  fs.mkdirSync(path.join(appData, 'Fire Client Beta', 'profiles', 'one', 'resourcepacks'), { recursive: true });
  const found = (await findSources({ appData, home, local: path.join(root, 'AppData', 'Local') })).map(s => s.label);
  assert.ok(found.includes('Minecraft'));
  assert.ok(found.includes('Prism: PvP'));
  assert.ok(found.includes('CurseForge: Pack'));
  assert.ok(found.some(l => l.startsWith('Lunar')));
  assert.ok(found.includes('Fire Client'), found.join('|'));
  assert.ok(found.some(l => l.startsWith('Fire Client: ')), found.join('|'));
  assert.equal(new Set(found).size, found.length);
  fs.rmSync(root, { recursive: true, force: true });
});
