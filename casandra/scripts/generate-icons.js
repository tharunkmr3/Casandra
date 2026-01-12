const sharp = require('sharp');
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const PUBLIC_DIR = path.join(__dirname, '..', 'public');
const SOURCE_PNG = path.join(PUBLIC_DIR, '1.png');
const TEMP_DIR = path.join(__dirname, '..', '.icon-temp');

// Icon sizes needed
const ICO_SIZES = [16, 32, 48, 64, 128, 256];

async function ensureDir(dir) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

async function resizePng(inputPath, outputPath, size) {
  await sharp(inputPath)
    .resize(size, size, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toFile(outputPath);
  console.log(`Generated: ${path.basename(outputPath)} (${size}x${size})`);
}

async function generateICO() {
  console.log('\n📦 Generating ICO (Windows icon)...');
  
  const icoPngs = [];
  for (const size of ICO_SIZES) {
    const pngPath = path.join(TEMP_DIR, `icon-${size}.png`);
    await resizePng(SOURCE_PNG, pngPath, size);
    icoPngs.push(`"${pngPath}"`);
  }
  
  const outputIco = path.join(PUBLIC_DIR, 'icon.ico');
  try {
    execSync(`npx png-to-ico ${icoPngs.join(' ')} > "${outputIco}"`, {
      stdio: ['pipe', 'pipe', 'inherit'],
      shell: true
    });
    console.log('✅ Generated: public/icon.ico');
  } catch (error) {
    console.error('❌ Failed to generate ICO:', error.message);
  }
}

async function generateICNS() {
  console.log('\n🍎 Generating ICNS (macOS icon)...');
  
  const iconsetDir = path.join(TEMP_DIR, 'icon.iconset');
  await ensureDir(iconsetDir);
  
  const icnsSizes = [
    { size: 16, scale: 1, name: 'icon_16x16.png' },
    { size: 16, scale: 2, name: 'icon_16x16@2x.png' },
    { size: 32, scale: 1, name: 'icon_32x32.png' },
    { size: 32, scale: 2, name: 'icon_32x32@2x.png' },
    { size: 128, scale: 1, name: 'icon_128x128.png' },
    { size: 128, scale: 2, name: 'icon_128x128@2x.png' },
    { size: 256, scale: 1, name: 'icon_256x256.png' },
    { size: 256, scale: 2, name: 'icon_256x256@2x.png' },
    { size: 512, scale: 1, name: 'icon_512x512.png' },
    { size: 512, scale: 2, name: 'icon_512x512@2x.png' },
  ];
  
  for (const { size, scale, name } of icnsSizes) {
    const actualSize = size * scale;
    await resizePng(SOURCE_PNG, path.join(iconsetDir, name), actualSize);
  }
  
  try {
    execSync(`iconutil -c icns "${iconsetDir}" -o "${path.join(PUBLIC_DIR, 'icon.icns')}"`, {
      stdio: 'inherit'
    });
    console.log('✅ Generated: public/icon.icns');
  } catch (error) {
    console.error('❌ Failed to generate ICNS:', error.message);
  }
}

async function generateFavicon() {
  console.log('\n🌐 Generating Favicon...');
  
  await resizePng(SOURCE_PNG, path.join(PUBLIC_DIR, 'favicon.png'), 32);
  
  const favicon16 = path.join(TEMP_DIR, 'favicon-16.png');
  const favicon32 = path.join(TEMP_DIR, 'favicon-32.png');
  await resizePng(SOURCE_PNG, favicon16, 16);
  await resizePng(SOURCE_PNG, favicon32, 32);
  
  const outputFavicon = path.join(PUBLIC_DIR, 'favicon.ico');
  try {
    execSync(`npx png-to-ico "${favicon16}" "${favicon32}" > "${outputFavicon}"`, {
      stdio: ['pipe', 'pipe', 'inherit'],
      shell: true
    });
    console.log('✅ Generated: public/favicon.ico');
  } catch (error) {
    console.error('❌ Failed to generate favicon.ico:', error.message);
  }
  console.log('✅ Generated: public/favicon.png');
}

async function generateMainPNG() {
  console.log('\n🖼️  Generating main PNG icon...');
  await resizePng(SOURCE_PNG, path.join(PUBLIC_DIR, 'icon.png'), 1024);
  console.log('✅ Generated: public/icon.png (1024x1024)');
}

async function cleanup() {
  if (fs.existsSync(TEMP_DIR)) {
    fs.rmSync(TEMP_DIR, { recursive: true });
    console.log('\n🧹 Cleaned up temporary files');
  }
}

async function main() {
  console.log('🎨 Generating app icons from 1.png...\n');
  
  if (!fs.existsSync(SOURCE_PNG)) {
    console.error('❌ Source PNG not found:', SOURCE_PNG);
    process.exit(1);
  }
  
  await ensureDir(TEMP_DIR);
  
  try {
    await generateMainPNG();
    await generateICO();
    await generateICNS();
    await generateFavicon();
    
    console.log('\n✨ All icons generated successfully!');
  } catch (error) {
    console.error('\n❌ Error generating icons:', error.message);
    process.exit(1);
  } finally {
    await cleanup();
  }
}

main();
