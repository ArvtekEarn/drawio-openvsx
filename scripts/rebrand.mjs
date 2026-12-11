#!/usr/bin/env node
// Turn an upstream hediet/vscode-drawio checkout into the "Open VSX build" under the arvtekearn namespace.
// Usage: node scripts/rebrand.mjs <upstream-dir> [buildPatch=0]
// Keeps every setting, command and editor id (hediet.vscode-drawio.*) so users' settings carry over;
// changes only the extension identity, icon, links and README banner. Idempotent.
import { readFileSync, writeFileSync, copyFileSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
export const OVERLAY = join(HERE, "..", "overlay");
export const IDENTITY = {
	publisher: "arvtekearn",
	name: "drawio-openvsx-build",
	displayName: "Draw.io Integration (Open VSX build, unofficial)",
	repo: "https://github.com/ArvtekEarn/drawio-openvsx",
};
export const BANNER_MARK = "<!-- openvsx-build-banner -->";

export function rebrandPackageJson(pkg, { buildPatch = 0 } = {}) {
	const out = structuredClone(pkg);
	const upstreamVersion = pkg.version;
	const [maj, min, pat] = upstreamVersion.split(".").map(Number);
	if ([maj, min, pat].some(Number.isNaN)) throw new Error(`bad upstream version ${upstreamVersion}`);
	out.publisher = IDENTITY.publisher;
	out.name = IDENTITY.name;
	out.displayName = IDENTITY.displayName;
	out.description =
		`Edit .drawio, .drawio.svg and .drawio.png diagrams in Cursor, VSCodium, Windsurf and other Open VSX editors. ` +
		`Unofficial, unmodified rebuild of hediet.vscode-drawio ${upstreamVersion} (GPL-3.0), published because the Open VSX copy stopped at 1.6.6.`;
	out.version = `${maj}.${min}.${pat + buildPatch}`;
	out.preRelease = false;
	out.icon = "images/openvsx-build-icon.png";
	if (Array.isArray(out.files)) {
		out.files = out.files.filter((f) => !/^docs\/logo/.test(f));
		if (!out.files.includes(out.icon)) out.files.push(out.icon);
	}
	out.repository = { type: "git", url: `${IDENTITY.repo}.git` };
	out.bugs = { url: `${IDENTITY.repo}/issues` };
	out.homepage = IDENTITY.repo;
	out.galleryBanner = { color: "#1e3a5f", theme: "dark" };
	out.keywords = Array.from(new Set([...(pkg.keywords || []), "open vsx", "cursor", "vscodium", "windsurf"])).slice(0, 30);
	out.upstream = { id: `${pkg.publisher}.${pkg.name}`, version: upstreamVersion };
	delete out.qna;
	return out;
}

export function bannerFor(upstreamVersion) {
	return `${BANNER_MARK}
> **Open VSX build (unofficial).** This is the [Draw.io Integration](https://github.com/hediet/vscode-drawio) extension
> by Henning Dieterichs and contributors, rebuilt unchanged from its source tag \`v${upstreamVersion}\` (GPL-3.0) and
> published to Open VSX for Cursor, VSCodium, Windsurf, Gitpod and Theia users, because the Open VSX listing
> \`hediet.vscode-drawio\` stopped at 1.6.6 (January 2023). Not affiliated with the authors or with JGraph (draw.io).
> **Uninstall \`hediet.vscode-drawio\` first:** both register the same editors. Your \`hediet.vscode-drawio.*\` settings
> keep working. Build problems: ${IDENTITY.repo}/issues. Everything else: upstream.

`;
}

export function addBanner(readme, upstreamVersion) {
	if (readme.includes(BANNER_MARK)) return readme;
	return bannerFor(upstreamVersion) + readme;
}

export function rebrandDir(dir, buildPatch = 0) {
	const pkgPath = join(dir, "package.json");
	const pkg = JSON.parse(readFileSync(pkgPath, "utf8"));
	if (pkg.publisher !== "hediet" && pkg.publisher !== IDENTITY.publisher) throw new Error(`unexpected publisher ${pkg.publisher}`);
	const upstreamVersion = pkg.upstream?.version ?? pkg.version;
	const base = pkg.upstream ? { ...pkg, version: upstreamVersion, publisher: "hediet", name: "vscode-drawio" } : pkg;
	const out = rebrandPackageJson(base, { buildPatch });
	writeFileSync(pkgPath, JSON.stringify(out, null, "\t") + "\n");
	mkdirSync(join(dir, "images"), { recursive: true });
	copyFileSync(join(OVERLAY, "openvsx-build-icon.png"), join(dir, "images", "openvsx-build-icon.png"));
	const readmePath = join(dir, "README.md");
	writeFileSync(readmePath, addBanner(readFileSync(readmePath, "utf8"), upstreamVersion));
	return out;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
	const [dir, patch] = process.argv.slice(2);
	if (!dir) { console.error("usage: rebrand.mjs <upstream-dir> [buildPatch]"); process.exit(2); }
	const out = rebrandDir(dir, Number(patch || 0));
	console.log(`${out.publisher}.${out.name} ${out.version} (upstream ${out.upstream.id} ${out.upstream.version})`);
}
