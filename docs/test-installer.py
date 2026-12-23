"""Non-destructive installer regression tests; all operations in temporary directories."""
import hashlib, json, os, pathlib, subprocess, sys, tempfile
ROOT=pathlib.Path(__file__).resolve().parents[1]
def run(*a,ok=True):
    p=subprocess.run([sys.executable,str(ROOT/"upgrade.py"),*map(str,a)],env=env,capture_output=True,text=True)
    assert (p.returncode==0)==ok,(p.stdout,p.stderr)
    return p.stdout
with tempfile.TemporaryDirectory() as td:
    t=pathlib.Path(td)
    env={**os.environ,"XDG_CONFIG_HOME":str(t/"cfg")}
    config=t/"cfg/opencode-livevoice/settings.json";config.parent.mkdir(parents=True)
    config.write_text('{"localVoiceMode":"sequential","ttsSteps":24}\n')
    orig=config.read_bytes();fresh=t/"fresh"
    run("--fresh","--target",fresh)
    assert json.loads((fresh/"package.json").read_text())["version"]=="0.5.0"
    assert (fresh/"gui-experimental.cjs").read_bytes()==(ROOT/"gui-experimental.cjs").read_bytes()
    run("--fresh","--target",fresh,ok=False)
    old=t/"existing";old.mkdir()
    baseline={"package.json":b'{"name":"opencode-livevoice","version":"0.4.4"}',"gui-experimental.cjs":b'// original\n',"README-fa.md":b'old doc'}
    for n,b in baseline.items(): (old/n).write_bytes(b)
    run("--target",old)
    assert config.read_bytes()==orig
    backup=next(old.glob("backup-before-0.5.0-*"))
    assert (backup/"settings.json").read_bytes()==orig
    assert (backup/"settings.json").stat().st_mode&0o777==0o600
    assert "Already installed" in run("--target",old)
    assert len(list(old.glob("backup-before-*")))==1
    (old/"gui-experimental.cjs").write_text("// local edit")
    run("--rollback","--target",old,ok=False)
    assert (old/"gui-experimental.cjs").read_text()=="// local edit"
    (old/"gui-experimental.cjs").write_bytes((ROOT/"gui-experimental.cjs").read_bytes())
    run("--rollback","--target",old)
    for n,b in baseline.items(): assert (old/n).read_bytes()==b
    assert not (old/"README.md").exists()
    assert config.read_bytes()==orig
    run("--rollback","--target",old,ok=False)
    print("PASS installer: fresh, nonempty refusal, upgrade, untouched settings, private backup, idempotence, modified-file refusal, exact rollback.")
