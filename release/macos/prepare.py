"""Use the versioned desktop payload, including the shipped account and sync code."""
import importlib.util
import json
import sys
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
UPDATES = ROOT / 'release/windows-updates'
sys.path.insert(0, str(UPDATES))
spec = importlib.util.spec_from_file_location('desktop_release', UPDATES / 'prepare.py')
desktop = importlib.util.module_from_spec(spec)
spec.loader.exec_module(desktop)

def replace_once(text, old, new):
    if text.count(old) != 1:
        raise ValueError(f'Unexpected desktop host while adapting to macOS: {old}')
    return text.replace(old, new)

def build(work):
    work.mkdir(parents=True, exist_ok=True)
    source = work / 'base.asar'
    with zipfile.ZipFile(ROOT / 'release/windows-rc22/payload.zip') as archive:
        source.write_bytes(archive.read('app.asar'))
    version = '2.0.0-rc.39'
    target = work / 'app.asar'
    desktop.prepare_asar(source, target, version, ROOT / 'desktop/windows-updates/node_modules',
                         portrait_module=(ROOT / 'portrait.js').read_bytes())
    contents = desktop.unpack(target.read_bytes())
    main = contents['main.cjs'].decode()
    for old, new in [
        ("const APP_URL=", "const startup=require('./mac-startup.cjs');\nconst APP_URL="),
        ("return net.fetch(pathToFileURL(path.join(__dirname,'app/index.html')).href);",
         "return startup.plannerDocument();"),
        ("window.once('ready-to-show',()=>window.show());window.loadURL(APP_URL).then(broadcast).catch(()=>{});",
         "void startup.openPlanner(window,APP_URL,broadcast);"),
        ("'Path-Paperclip-Test'", "'Path'"),
        ("app.setAppUserModelId('local.path.paperclip.test');", ""),
        ("frame:false,titleBarStyle:'hidden'", "titleBarStyle:'hiddenInset',trafficLightPosition:{x:14,y:10}"),
        ("accountConfig.enabled&&process.platform==='win32'?", "accountConfig.enabled&&process.platform==='darwin'?"),
        ("app.whenReady().then(async()=>{", "app.whenReady().then(async()=>{\n  require('./mac-menu.cjs')();"),
    ]:
        main = replace_once(main, old, new)
    contents['main.cjs'] = main.encode()
    contents['mac-startup.cjs'] = (ROOT / 'release/macos/startup.cjs').read_bytes()
    contents['mac-menu.cjs'] = (ROOT / 'release/macos/menu.cjs').read_bytes()
    contents['account-vault.cjs'] = (ROOT / 'desktop/account-vault.cjs').read_bytes()
    package = json.loads(contents['package.json'])
    package['description'] = 'Path desktop planner for macOS'
    contents['package.json'] = json.dumps(package, indent=2).encode()
    target.write_bytes(desktop.pack(contents))
    if desktop.unpack(target.read_bytes()) != contents:
        raise ValueError('macOS payload failed round-trip')
    (work / 'package.json').write_bytes(contents['package.json'])

if __name__ == '__main__':
    build(Path(sys.argv[1]).resolve())
