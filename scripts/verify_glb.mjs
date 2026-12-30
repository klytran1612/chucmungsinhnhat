import { existsSync, readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';

const MODELS_DIR = resolve('public/models');
const MAX_TOTAL_BYTES = 1.5 * 1024 * 1024;

function readGlbJson(filename) {
  const fullPath = resolve(MODELS_DIR, filename);
  if (!existsSync(fullPath)) {
    throw new Error(`Missing required GLB: ${fullPath}`);
  }
  const buf = readFileSync(fullPath);
  const size = statSync(fullPath).size;
  if (buf.length < 20) {
    throw new Error(`${filename}: file too small (${buf.length} bytes)`);
  }
  const magic = buf.toString('ascii', 0, 4);
  const version = buf.readUInt32LE(4);
  if (magic !== 'glTF' || version !== 2) {
    throw new Error(`${filename}: invalid glTF 2.0 header (${magic} v${version})`);
  }
  const chunkLen = buf.readUInt32LE(12);
  const chunkType = buf.toString('ascii', 16, 20);
  if (chunkType !== 'JSON') {
    throw new Error(`${filename}: first chunk is not JSON (${chunkType})`);
  }
  const jsonText = buf.toString('utf8', 20, 20 + chunkLen).replace(/\0+$/, '');
  return { json: JSON.parse(jsonText), size, fullPath };
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

try {
  const chibi = readGlbJson('chibi-khanhly.glb');
  const bears = readGlbJson('teddy-bears.glb');
  const props = readGlbJson('party-props.glb');

  const totalBytes = chibi.size + bears.size + props.size;
  console.log(
    `GLB sizes: chibi=${(chibi.size / 1024).toFixed(1)}KB, bears=${(bears.size / 1024).toFixed(1)}KB, props=${(props.size / 1024).toFixed(1)}KB, total=${(totalBytes / 1024).toFixed(1)}KB`,
  );
  assert(
    totalBytes < MAX_TOTAL_BYTES,
    `Combined GLB size ${(totalBytes / 1024).toFixed(1)}KB exceeds 1536KB budget`,
  );

  for (const [name, parsed] of [
    ['chibi-khanhly.glb', chibi],
    ['teddy-bears.glb', bears],
    ['party-props.glb', props],
  ]) {
    const exts = parsed.json.extensionsUsed ?? [];
    assert(
      exts.includes('KHR_draco_mesh_compression'),
      `${name}: missing KHR_draco_mesh_compression (extensionsUsed=${JSON.stringify(exts)})`,
    );
  }

  // Validate chibi character clips & embedded anime face texture
  const animNames = (chibi.json.animations ?? []).map((a) => a.name);
  for (const reqAnim of ['Idle', 'Walk', 'Jump', 'Celebrate']) {
    assert(
      animNames.includes(reqAnim),
      `chibi-khanhly.glb: missing animation "${reqAnim}" (found: ${JSON.stringify(animNames)})`,
    );
  }
  assert(
    (chibi.json.images ?? []).length >= 1,
    'chibi-khanhly.glb: missing embedded anime face image texture',
  );

  // Validate teddy bears nodes
  const bearNodes = (bears.json.nodes ?? []).map((n) => n.name ?? '');
  for (const reqNode of ['BearPink', 'BearCream', 'BearBlue']) {
    assert(
      bearNodes.includes(reqNode),
      `teddy-bears.glb: missing node "${reqNode}" (found: ${JSON.stringify(bearNodes)})`,
    );
  }

  // Validate party props nodes, anchors, and absence of "16"
  const propNodes = (props.json.nodes ?? []).map((n) => n.name ?? '');
  for (const reqNode of [
    'BirthdayTable',
    'BirthdayCake',
    'TableTreats',
    'WoodenEasel',
    'EaselPhotoAnchor',
    'GiftClusterLeft',
    'GiftClusterRight',
    'GiftClusterEasel',
  ]) {
    assert(
      propNodes.includes(reqNode),
      `party-props.glb: missing node "${reqNode}" (found: ${JSON.stringify(propNodes)})`,
    );
  }
  const candleTips = propNodes.filter((n) => /^CandleTip_\d+$/.test(n));
  assert(
    candleTips.length >= 8,
    `party-props.glb: expected >= 8 CandleTip_* anchors, found ${candleTips.length}`,
  );
  const badNodes = propNodes.filter((n) => /16/.test(n));
  assert(
    badNodes.length === 0,
    `party-props.glb: found forbidden "16" topper nodes: ${JSON.stringify(badNodes)}`,
  );

  const countPrimitives = (parsed) =>
    (parsed.json.meshes ?? []).reduce((sum, m) => sum + (m.primitives?.length ?? 0), 0);
  const totalPrims =
    countPrimitives(chibi) + countPrimitives(bears) + countPrimitives(props);
  assert(
    totalPrims <= 65,
    `Combined GLB primitive draw count ${totalPrims} exceeds 65 budget (chibi=${countPrimitives(chibi)}, bears=${countPrimitives(bears)}, props=${countPrimitives(props)})`,
  );

  console.log(
    `VERIFIED OK: animations=${JSON.stringify(animNames)}, candleTips=${candleTips.length}, primitives=${totalPrims} (chibi=${countPrimitives(chibi)}, bears=${countPrimitives(bears)}, props=${countPrimitives(props)}), draco=ON`,
  );
} catch (err) {
  console.error(`GLB VERIFICATION FAILED: ${err.message}`);
  process.exit(1);
}
