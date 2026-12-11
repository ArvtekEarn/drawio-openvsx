#!/usr/bin/env node
// Print the newest upstream stable tag (vX.Y.0; upstream's pre-releases use a large patch number) and whether
// Open VSX already has our build of it. Output: "<tag> <version> <publish|skip>". Exit 0 always on success.
export function pickStable(tags) {
	const stable = tags
		.map((t) => /^v(\d+)\.(\d+)\.0$/.exec(t))
		.filter(Boolean)
		.map((m) => ({ tag: m[0], v: [Number(m[1]), Number(m[2]), 0] }));
	stable.sort((a, b) => b.v[0] - a.v[0] || b.v[1] - a.v[1]);
	return stable[0] ?? null;
}

export function cmpVersion(a, b) {
	const pa = a.split(".").map(Number), pb = b.split(".").map(Number);
	for (let i = 0; i < 3; i++) if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) - (pb[i] || 0);
	return 0;
}

// Our published version is upstream X.Y.(0+buildPatch): publish when upstream X.Y is newer than ours.
export function needsPublish(upstreamVersion, publishedVersion) {
	if (!publishedVersion) return true;
	const [ux, uy] = upstreamVersion.split(".").map(Number), [px, py] = publishedVersion.split(".").map(Number);
	return ux > px || (ux === px && uy > py);
}

async function main() {
	const headers = { "User-Agent": "drawio-openvsx-mirror", Accept: "application/vnd.github+json" };
	if (process.env.GH_TOKEN) headers.Authorization = `Bearer ${process.env.GH_TOKEN}`;
	let tags = [];
	for (let page = 1; page <= 5; page++) {
		const r = await fetch(`https://api.github.com/repos/hediet/vscode-drawio/tags?per_page=100&page=${page}`, { headers });
		if (!r.ok) throw new Error(`GitHub tags ${r.status}`);
		const batch = (await r.json()).map((t) => t.name);
		tags = tags.concat(batch);
		if (batch.length < 100) break;
	}
	const best = pickStable(tags);
	if (!best) throw new Error("no stable tag found");
	const version = best.v.join(".");
	const r = await fetch("https://open-vsx.org/api/arvtekearn/drawio-openvsx-build");
	const published = r.ok ? (await r.json()).version : null;
	console.log(`${best.tag} ${version} ${needsPublish(version, published) ? "publish" : "skip"}`);
}

import { fileURLToPath } from "node:url";
if (process.argv[1] === fileURLToPath(import.meta.url)) main().catch((e) => { console.error(e.message); process.exit(1); });
