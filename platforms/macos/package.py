"""Build a universal macOS installer from the two verified Electron runtimes."""
import hashlib
import json
import os
from pathlib import Path
import plistlib
import shutil
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[2]
HERE = ROOT / 'platforms/macos'
VERSION = json.loads((HERE / 'package.json').read_text())['version']
RUNTIME = '45.8.1'
HASHES = {
    'arm64': '953b6663354bfe9cc51a2a75eb272d1f661a5c508bb0dab0f00cc94325d595ac',
    'x64': '437f2d5572d70ba33109620f246045075849a2042bc2f3c487cf04adb1f5752f',
}
ID = 'io.github.rimusfirelist.atlasworkshop'


def run(*args):
    subprocess.run(args, check=True, cwd=ROOT)


def extract(arch, work):
    name = f'electron-v{RUNTIME}-darwin-{arch}.zip'
    archive = ROOT / 'dist/cross' / name
    if not archive.exists():
        archive = work / name
        run('curl', '-fsSL', '--retry', '3', '-o', archive,
            f'https://github.com/electron/electron/releases/download/v{RUNTIME}/{name}')
    if hashlib.sha256(archive.read_bytes()).hexdigest() != HASHES[arch]:
        raise ValueError(f'Unexpected runtime digest: {arch}')
    run('ditto', '-x', '-k', archive, work / arch)
    return work / arch / 'Electron.app'


def universal(arm, intel):
    # Snapshots are selected at runtime. Only Mach-O files may otherwise differ.
    for other in intel.rglob('*'):
        item = arm / other.relative_to(intel)
        if other.is_symlink():
            if os.readlink(item) != os.readlink(other):
                raise ValueError(item)
        elif other.is_file():
            if other.name == 'v8_context_snapshot.x86_64.bin':
                shutil.copy2(other, item)
            elif hashlib.sha256(item.read_bytes()).digest() != hashlib.sha256(other.read_bytes()).digest():
                temp = item.with_name(item.name + '.universal')
                run('lipo', '-create', item, other, '-output', temp)
                run('lipo', temp, '-verify_arch', 'arm64', 'x86_64')
                shutil.copymode(item, temp)
                temp.replace(item)


def package(work):
    arm, intel = (extract(arch, work) for arch in HASHES)
    native = arm if os.uname().machine == 'arm64' else intel
    run(native / 'Contents/MacOS/Electron', ROOT / 'tests/electron.cjs')
    universal(arm, intel)
    app = work / 'Atlas Workshop.app'
    arm.rename(app)
    resources = app / 'Contents/Resources'
    info = app / 'Contents/Info.plist'
    data = plistlib.loads(info.read_bytes())
    for key in list(data):
        if key in ('ElectronAsarIntegrity', 'NSAppTransportSecurity') or key.endswith('UsageDescription'):
            del data[key]
    data.update(CFBundleIdentifier=ID, CFBundleName='Atlas Workshop', CFBundleDisplayName='Atlas Workshop',
                CFBundleVersion=VERSION, CFBundleShortVersionString=VERSION,
                CFBundleIconFile='AtlasWorkshop.icns', LSApplicationCategoryType='public.app-category.graphics-design')
    info.write_bytes(plistlib.dumps(data))
    (resources / 'default_app.asar').unlink()
    shutil.copy2(ROOT / 'platforms/AtlasWorkshop.icns', resources)
    for name in ('LICENSE', 'LICENSES.chromium.html'):
        shutil.copy2(work / 'arm64' / name, resources)
    stage = resources / 'app'
    stage.mkdir()
    for name in ('main.cjs', 'preload.cjs', 'package.json'):
        shutil.copy2(HERE / name, stage)
    tracked = subprocess.check_output(['git', 'ls-files', '-z', '--', 'web', 'notices', 'THIRD_PARTY.md'], cwd=ROOT)
    for rel in tracked.decode().strip('\0').split('\0'):
        if Path(rel).suffix not in ('.js', '.webmanifest', '.css', '.html', '.svg', '.webp', '.png', '.md', '.txt'):
            raise ValueError(rel)
        (stage / rel).parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(ROOT / rel, stage / rel)
    run('node', ROOT / 'automation/stage.mjs', stage, VERSION)
    run('codesign', '--force', '--deep', '--sign', '-', app)
    run('codesign', '--verify', '--strict', '--deep', app)
    run('lipo', app / 'Contents/MacOS/Electron', '-verify_arch', 'arm64', 'x86_64')
    out = ROOT / 'dist' / f'AtlasWorkshop-v{VERSION}-macOS-universal.pkg'
    out.parent.mkdir(exist_ok=True)
    run('pkgbuild', '--component', app, '--install-location', '/Applications',
        '--identifier', ID + '.pkg', '--version', VERSION, out)
    run('pkgutil', '--expand-full', out, work / 'check')
    installed = next((work / 'check').rglob('Atlas Workshop.app'))
    run('codesign', '--verify', '--strict', '--deep', installed)
    for file in stage.rglob('*'):
        if file.is_file() and (installed / file.relative_to(app)).read_bytes() != file.read_bytes():
            raise ValueError(file)
    run('shasum', '-a', '256', out)


if __name__ == '__main__':
    with tempfile.TemporaryDirectory() as tmp:
        package(Path(tmp))
