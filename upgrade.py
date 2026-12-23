#!/usr/bin/env python3
"""Install/upgrade this local legacy OpenCode Desktop plugin; never edit host configuration."""
import argparse, datetime, hashlib, json, os, pathlib, shutil, subprocess, tempfile
ROOT=pathlib.Path(__file__).resolve().parent
VERSION="0.5.0"
FILES=("gui-experimental.cjs","package.json","README.md","README-fa.md","LICENSE","CHANGELOG.md","test.cjs")
def digest(p):
    return hashlib.sha256(p.read_bytes()).hexdigest() if p.is_file() else None
def atomic_copy(src,dst):
    fd,tmp=tempfile.mkstemp(prefix=".livevoice-",dir=dst.parent)
    os.close(fd)
    try:
        shutil.copyfile(src,tmp)
        os.chmod(tmp,0o644)
        os.replace(tmp,dst)
    finally:
        if os.path.exists(tmp): os.unlink(tmp)
def restore(target,backup,previous):
    for name in FILES:
        if name in previous: atomic_copy(backup/name,target/name)
        elif (target/name).exists(): (target/name).unlink()
def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--target",type=pathlib.Path,default=pathlib.Path.home()/"LocalAI/OpenCode-LiveVoice-0.2.0")
    mode=parser.add_mutually_exclusive_group()
    mode.add_argument("--fresh",action="store_true",help="Copy into an empty directory; register separately in OpenCode.")
    mode.add_argument("--rollback",action="store_true",help="Restore the latest unused 0.5.0 backup; refuse modified files.")
    args=parser.parse_args()
    target=args.target.expanduser().resolve()
    if target==ROOT: parser.error("Choose a separate installation directory, not this source directory.")
    for name in FILES:
        f=target/name
        if f.is_symlink() or (f.exists() and not f.is_file()): parser.error("Unsafe destination: "+name)
    if args.rollback:
        backups=sorted(p for p in target.glob(f"backup-before-{VERSION}-*") if p.is_dir() and not p.is_symlink() and not (p/"rolled-back").exists())
        if not backups: parser.error("No unused 0.5.0 backup found")
        backup=backups[-1]
        manifest=json.loads((backup/"manifest.json").read_text())
        previous=manifest["previous"];installed=manifest["installed"]
        if set(installed)!=set(FILES) or not set(previous)<=set(FILES): parser.error("Invalid backup manifest")
        for name in FILES:
            if digest(target/name)!=installed[name]: parser.error("Installed file changed; preserve it and inspect backup manually: "+name)
        if any((backup/n).is_symlink() or digest(backup/n)!=h for n,h in previous.items()): parser.error("Backup checksum mismatch")
        restore(target,backup,previous)
        (backup/"rolled-back").touch()
        print("Restored plugin files from",backup)
        print("Settings were left unchanged. Restart OpenCode. Select a legacy mode if necessary.")
        return
    if args.fresh:
        if target.exists() and any(target.iterdir()): parser.error("Fresh install requires a new or empty directory.")
        target.mkdir(parents=True,exist_ok=True)
    else:
        if not (target/"gui-experimental.cjs").is_file() or not (target/"package.json").is_file():
            parser.error("Existing LiveVoice not found. Use --target or --fresh.")
        if json.loads((target/"package.json").read_text()).get("name")!="opencode-livevoice":
            parser.error("Target is not the LiveVoice plugin.")
    for name in FILES:
        if not (ROOT/name).is_file(): parser.error("Package missing "+name)
    if shutil.which("node"):
        subprocess.run(["node","--check",str(ROOT/"gui-experimental.cjs")],check=True)
    installed={name:digest(ROOT/name) for name in FILES}
    if all(digest(target/n)==h for n,h in installed.items()):
        print("Already installed; no changes made.");return
    previous={n:digest(target/n) for n in FILES if (target/n).is_file()}
    backup=None
    if not args.fresh:
        stamp=datetime.datetime.now().strftime("%Y%m%d-%H%M%S-%f")
        backup=target/(f"backup-before-{VERSION}-"+stamp)
        backup.mkdir(mode=0o700)
        for name in previous: shutil.copy2(target/name,backup/name)
        config=pathlib.Path(os.environ.get("XDG_CONFIG_HOME",pathlib.Path.home()/".config"))/"opencode-livevoice/settings.json"
        if config.is_file():
            shutil.copyfile(config,backup/"settings.json")
            (backup/"settings.json").chmod(0o600)
        (backup/"manifest.json").write_text(json.dumps({"previous":previous,"installed":installed},indent=2)+"\n")
    try:
        for name in FILES: atomic_copy(ROOT/name,target/name)
        if any(digest(target/n)!=h for n,h in installed.items()): raise RuntimeError("Copy checksum mismatch")
    except Exception:
        if backup: restore(target,backup,previous)
        else:
            for n in FILES: (target/n).unlink(missing_ok=True)
        raise
    print(f"LiveVoice {VERSION} installed at:",target)
    if backup: print("Backup:",backup)
    print("Existing settings and OpenCode configuration were not modified.")
    print("Restart OpenCode Desktop. Open Settings > LiveVoice.")
    if args.fresh: print("Register this local plugin directory in your compatible OpenCode Desktop before restart.")
if __name__=="__main__": main()
