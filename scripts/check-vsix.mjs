#!/usr/bin/env node
// Sanity checks on a built .vsix before it may be published. Usage: node scripts/check-vsix.mjs <file.vsix>
import { execFileSync } from "node:child_process";

export function checkManifest(pkg, files) {
	const errors = [];
	const want = { publisher: "arvtekearn", name: "drawio-openvsx-build", license: "GPL-3.0" };
	for (const [k, v] of Object.entries(want)) if (pkg[k] !== v) errors.push(`${k} is ${pkg[k]}, want ${v}`);
	if (!/^\d+\.\d+\.\d+$/.test(pkg.version || "")) errors.push(`bad version ${pkg.version}`);
	if (pkg.icon !== "images/openvsx-build-icon.png") errors.push(`icon ${pkg.icon}`);
	if (!/ArvtekEarn\/drawio-openvsx/.test(pkg.repository?.url || "")) errors.push("repository not ours");
	if (!pkg.upstream?.version) errors.push("upstream version missing");
	const has = (p) => files.some((f) => f === p || f.startsWith(p));
	const need = [
		"extension/package.json",
		"extension/images/openvsx-build-icon.png",
		`extension/${(pkg.main || "").replace(/^\.\//, "")}.js`,
		"extension/drawio/src/main/webapp/js/",
		"extension/dist/custom-drawio-plugins/",
	];
	for (const p of need) if (!has(p)) errors.push(`missing ${p}`);
	if (!files.some((f) => /^extension\/LICEN[CS]E/i.test(f))) errors.push("missing licence file");
	if (!files.some((f) => /^extension\/readme\.md$/i.test(f))) errors.push("missing README");
	return errors;
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split("/").pop())) {
	const vsix = process.argv[2];
	const files = execFileSync("unzip", ["-Z1", vsix], { encoding: "utf8", maxBuffer: 64e6 }).split("\n").filter(Boolean);
	const pkg = JSON.parse(execFileSync("unzip", ["-p", vsix, "extension/package.json"], { encoding: "utf8" }));
	const errors = checkManifest(pkg, files);
	const readmePath = files.find((f) => /^extension\/readme\.md$/i.test(f));
	const readme = readmePath ? execFileSync("unzip", ["-p", vsix, readmePath], { encoding: "utf8" }) : "";
	if (!readme.includes("openvsx-build-banner")) errors.push("README banner missing");
	console.log(`${pkg.publisher}.${pkg.name} ${pkg.version} (upstream ${pkg.upstream?.version}), ${files.length} files`);
	if (errors.length) { console.error("FAIL\n- " + errors.join("\n- ")); process.exit(1); }
	console.log("OK");
}
