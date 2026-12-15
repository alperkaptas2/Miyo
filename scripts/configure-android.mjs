import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const mode = process.argv[2] ?? '--apply-android';

function ensureDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
}

function copyIfExists(src, dest) {
  if (!fs.existsSync(src)) return false;
  ensureDir(path.dirname(dest));
  fs.copyFileSync(src, dest);
  return true;
}

if (mode === '--prepare-assets') {
  const assetsDir = path.join(rootDir, 'assets');
  ensureDir(assetsDir);

  const icon512 = path.join(rootDir, 'public', 'pwa-512x512.png');
  const maskable512 = path.join(rootDir, 'public', 'pwa-maskable-512x512.png');

  copyIfExists(icon512, path.join(assetsDir, 'icon-only.png'));
  copyIfExists(fs.existsSync(maskable512) ? maskable512 : icon512, path.join(assetsDir, 'icon-foreground.png'));
  copyIfExists(icon512, path.join(assetsDir, 'splash.png'));
  copyIfExists(icon512, path.join(assetsDir, 'splash-dark.png'));
  console.log('Prepared Capacitor icon and splash source assets.');
  process.exit(0);
}

const androidAppDir = path.join(rootDir, 'android', 'app');
const resDir = path.join(androidAppDir, 'src', 'main', 'res');
const valuesDir = path.join(resDir, 'values');

if (!fs.existsSync(androidAppDir)) {
  console.error('Android project folder not found. Run "npx cap add android" first.');
  process.exit(1);
}

// 1. Apply MİYO dark navy & amber gold theme colors (keep ic_launcher_background in its own file to avoid aapt2 duplicate resource errors)
ensureDir(valuesDir);
const colorsXml = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="colorPrimary">#0F172A</color>
    <color name="colorPrimaryDark">#0F172A</color>
    <color name="colorAccent">#F59E0B</color>
</resources>
`;
fs.writeFileSync(path.join(valuesDir, 'colors.xml'), colorsXml, 'utf8');

const launcherBgXml = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="ic_launcher_background">#0F172A</color>
</resources>
`;
fs.writeFileSync(path.join(valuesDir, 'ic_launcher_background.xml'), launcherBgXml, 'utf8');

// 2. Ensure dark status bar, navigation bar, and launch background (no white flash)
const stylesXml = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <style name="AppTheme" parent="Theme.AppCompat.DayNight.DarkActionBar">
        <item name="colorPrimary">@color/colorPrimary</item>
        <item name="colorPrimaryDark">@color/colorPrimaryDark</item>
        <item name="colorAccent">@color/colorAccent</item>
    </style>

    <style name="AppTheme.NoActionBar" parent="Theme.AppCompat.DayNight.NoActionBar">
        <item name="windowActionBar">false</item>
        <item name="windowNoTitle">true</item>
        <item name="android:background">@null</item>
        <item name="android:windowBackground">@color/colorPrimary</item>
        <item name="android:statusBarColor">@color/colorPrimary</item>
        <item name="android:navigationBarColor">@color/colorPrimary</item>
        <item name="android:windowLightStatusBar">false</item>
    </style>

    <style name="AppTheme.NoActionBarLaunch" parent="Theme.SplashScreen">
        <item name="android:background">@drawable/splash</item>
        <item name="windowSplashScreenBackground">@color/colorPrimary</item>
        <item name="postSplashScreenTheme">@style/AppTheme.NoActionBar</item>
    </style>
</resources>
`;
fs.writeFileSync(path.join(valuesDir, 'styles.xml'), stylesXml, 'utf8');

// 3. Ensure Turkish app name in strings.xml
const stringsPath = path.join(valuesDir, 'strings.xml');
if (fs.existsSync(stringsPath)) {
  let stringsXml = fs.readFileSync(stringsPath, 'utf8');
  stringsXml = stringsXml.replace(/<string name="app_name">.*?<\/string>/, '<string name="app_name">MİYO</string>');
  stringsXml = stringsXml.replace(
    /<string name="title_activity_main">.*?<\/string>/,
    '<string name="title_activity_main">MİYO</string>'
  );
  fs.writeFileSync(stringsPath, stringsXml, 'utf8');
}

// 4. Bump versionCode and versionName automatically from GitHub run number
const buildGradlePath = path.join(androidAppDir, 'build.gradle');
if (fs.existsSync(buildGradlePath)) {
  const runNumber = Number.parseInt(process.env.GITHUB_RUN_NUMBER ?? '1', 10) || 1;
  let buildGradle = fs.readFileSync(buildGradlePath, 'utf8');
  buildGradle = buildGradle.replace(/versionCode\s+\d+/, `versionCode ${runNumber}`);
  buildGradle = buildGradle.replace(/versionName\s+"[^"]+"/, `versionName "1.0.${runNumber}"`);
  fs.writeFileSync(buildGradlePath, buildGradle, 'utf8');
}

// 5. Fallback icon copy if @capacitor/assets did not generate icons
const fallbackFlag = process.argv.includes('--fallback-icons');
if (fallbackFlag) {
  const icon512 = path.join(rootDir, 'public', 'pwa-512x512.png');
  const icon192 = path.join(rootDir, 'public', 'pwa-192x192.png');
  const mipmapDirs = ['mipmap-mdpi', 'mipmap-hdpi', 'mipmap-xhdpi', 'mipmap-xxhdpi', 'mipmap-xxxhdpi'];
  for (const dir of mipmapDirs) {
    const targetDir = path.join(resDir, dir);
    if (!fs.existsSync(targetDir)) continue;
    const srcIcon = dir === 'mipmap-mdpi' || dir === 'mipmap-hdpi' ? icon192 : icon512;
    copyIfExists(srcIcon, path.join(targetDir, 'ic_launcher.png'));
    copyIfExists(srcIcon, path.join(targetDir, 'ic_launcher_round.png'));
    copyIfExists(srcIcon, path.join(targetDir, 'ic_launcher_foreground.png'));
  }
  console.log('Applied fallback MİYO launcher icons.');
}

console.log('Configured Android project for MİYO.');
