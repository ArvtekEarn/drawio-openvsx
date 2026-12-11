# Draw.io Integration: Open VSX build (unofficial)

[Draw.io Integration](https://github.com/hediet/vscode-drawio) (`hediet.vscode-drawio`, 4.3M installs on the VS Code
Marketplace) is updated almost daily, but its Open VSX listing stopped at **1.6.6 (January 2023)**
([upstream issue #483](https://github.com/hediet/vscode-drawio/issues/483)). Cursor, VSCodium, Windsurf, Gitpod and
Theia install from Open VSX, so their users miss three years of releases (Visio export, Draw.io 32, Markdown diagram
blocks, themes...).

This repository builds every upstream stable release tag **unchanged** and publishes it to Open VSX as
`arvtekearn.drawio-openvsx-build`. Only the extension id, name, icon, links and a README banner differ.

- **Install:** search "Draw.io Integration (Open VSX build)" in Cursor / VSCodium, or `codium --install-extension arvtekearn.drawio-openvsx-build`.
- **Uninstall `hediet.vscode-drawio` first**: both register the same editors. Your `hediet.vscode-drawio.*` settings keep working.
- **Bugs in the editor itself:** upstream, https://github.com/hediet/vscode-drawio/issues. Bugs in this build: here.
- **When upstream publishes to Open VSX again**, or if its authors ask, this build stops and its listing points back to the original.

## How it works
`.github/workflows/mirror.yml` runs daily: newest upstream `vX.Y.0` tag → `scripts/build.sh` (clone with the drawio
submodule, `scripts/rebrand.mjs`, upstream unit tests, webpack, `vsce package`) → `scripts/check-vsix.mjs` → an
end-to-end run in VSCodium (`e2e/`: open a diagram, export SVG and VSDX) → GitHub release with the .vsix → Open VSX.

```
npm test                                   # unit tests for the scripts
bash scripts/build.sh v1.24.0 /tmp/work    # full build
xvfb-run -a node e2e/run.js /tmp/work/drawio-openvsx-build-1.24.0.vsix <VSCodium dir>
```

## Licence and credits
GPL-3.0, same as upstream (LICENSE.md). Draw.io Integration is by Henning Dieterichs and contributors; Draw.io is by
JGraph Ltd. This build is not affiliated with either.

---

Built with AI coding agents; every release is reviewed and approved by the maintainer.
