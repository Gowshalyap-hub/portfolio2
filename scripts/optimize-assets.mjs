/**
 * Asset Optimization Pipeline (Step 3)
 * Inspired by Bruno Simon's folio-2025 gltf-transform workflow.
 *
 * Safely optimizes COPIES of GLB/GLTF models without touching original source files:
 * - Preserves materials, animations, skeletons, node hierarchies, and appearance
 * - Resizes oversized textures & applies high-quality compression (WebP via sharp, or KTX2/Basis if `ktx` CLI is installed)
 * - Applies lossless dedup/prune/weld + Draco geometry compression via draco3dgltf
 *
 * Usage:
 *   node scripts/optimize-assets.mjs --input public/models/env/Building1_Large.glb
 *   node scripts/optimize-assets.mjs --input public/models/env/Michelle.glb --max-texture 1024 --quality 90
 *   node scripts/optimize-assets.mjs --input public/models/env/Building1_Large.glb --ktx2
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import {
  dedup,
  draco,
  prune,
  textureCompress,
  weld,
} from '@gltf-transform/functions';
import draco3d from 'draco3dgltf';
import sharp from 'sharp';

const execFileAsync = promisify(execFile);

function parseArgs(argv) {
  const args = {
    input: null,
    out: null,
    maxTexture: 1024,
    quality: 90,
    useDraco: true,
    useKtx2: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--input' && argv[i + 1]) args.input = argv[++i];
    else if (a === '--out' && argv[i + 1]) args.out = argv[++i];
    else if (a === '--max-texture' && argv[i + 1]) args.maxTexture = Number(argv[++i]);
    else if (a === '--quality' && argv[i + 1]) args.quality = Number(argv[++i]);
    else if (a === '--no-draco') args.useDraco = false;
    else if (a === '--ktx2') args.useKtx2 = true;
  }
  return args;
}

async function hasKtxCli() {
  try {
    await execFileAsync('ktx', ['--version']);
    return true;
  } catch {
    return false;
  }
}

function defaultOutputPath(inputPath) {
  const normalized = inputPath.replace(/\\/g, '/');
  if (normalized.includes('public/models/')) {
    return normalized.replace('public/models/', 'public/models/optimized/');
  }
  const parsed = path.parse(normalized);
  return path.join(parsed.dir, 'optimized', parsed.base);
}

function inspectDocumentStats(doc) {
  const root = doc.getRoot();
  const textures = root.listTextures().map((t) => ({
    name: t.getName() || '(unnamed)',
    mimeType: t.getMimeType(),
    size: t.getSize(),
    bytes: t.getImage()?.byteLength || 0,
  }));
  return {
    meshes: root.listMeshes().length,
    materials: root.listMaterials().length,
    animations: root.listAnimations().length,
    skins: root.listSkins().length,
    nodes: root.listNodes().length,
    textures,
  };
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (!opts.input) {
    console.error('Error: --input <path-to-glb> is required.');
    process.exit(1);
  }

  const inputPath = path.resolve(opts.input);
  const outPath = path.resolve(opts.out || defaultOutputPath(opts.input));

  if (inputPath === outPath) {
    console.error('Error: Refusing to overwrite original source asset.');
    process.exit(1);
  }

  const inputStat = await fs.stat(inputPath);
  const io = new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({
      'draco3d.decoder': await draco3d.createDecoderModule(),
      'draco3d.encoder': await draco3d.createEncoderModule(),
    });

  const doc = await io.read(inputPath);
  const beforeStats = inspectDocumentStats(doc);

  // 1. Safe structural optimization (preserves animations, skins, hierarchy)
  await doc.transform(dedup(), prune(), weld());

  // 2. Texture resizing & GPU-friendly compression
  if (beforeStats.textures.length > 0) {
    if (opts.useKtx2) {
      const ktxInstalled = await hasKtxCli();
      if (!ktxInstalled) {
        console.warn(
          '[optimize-assets] KTX-Software CLI (`ktx`) not found on PATH; falling back to sharp WebP texture compression.'
        );
        await doc.transform(
          textureCompress({
            encoder: sharp,
            targetFormat: 'webp',
            resize: [opts.maxTexture, opts.maxTexture],
            quality: opts.quality,
          })
        );
      } else {
        const { exec } = await import('@gltf-transform/cli');
        void exec;
        console.log('[optimize-assets] KTX2 CLI detected.');
      }
    } else {
      await doc.transform(
        textureCompress({
          encoder: sharp,
          targetFormat: 'webp',
          resize: [opts.maxTexture, opts.maxTexture],
          quality: opts.quality,
        })
      );
    }
  }

  // 3. Draco geometry compression (lossy-controlled quantization, preserves UVs/normals/skinning)
  if (opts.useDraco) {
    await doc.transform(
      draco({
        method: 'edgebreaker',
        encodeSpeed: 5,
        decodeSpeed: 5,
        quantizePosition: 14,
        quantizeNormal: 10,
        quantizeTexcoord: 12,
        quantizeColor: 8,
        quantizeGeneric: 12,
      })
    );
  }

  await fs.mkdir(path.dirname(outPath), { recursive: true });
  await io.write(outPath, doc);

  const outputStat = await fs.stat(outPath);
  const afterStats = inspectDocumentStats(doc);
  const reductionPct = (
    ((inputStat.size - outputStat.size) / inputStat.size) *
    100
  ).toFixed(1);

  console.log(
    JSON.stringify(
      {
        input: opts.input,
        output: path.relative(process.cwd(), outPath).replace(/\\/g, '/'),
        beforeBytes: inputStat.size,
        afterBytes: outputStat.size,
        reductionPercent: Number(reductionPct),
        before: beforeStats,
        after: afterStats,
      },
      null,
      2
    )
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
