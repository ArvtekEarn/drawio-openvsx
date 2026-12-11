import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { rebrandPackageJson, addBanner, rebrandDir, BANNER_MARK, IDENTITY } from "../scripts/rebrand.mjs";
import { pickStable, needsPublish, cmpVersion } from "../scripts/latest-stable.mjs";
import { checkManifest } from "../scripts/check-vsix.mjs";

const upstream = () => ({
	name: "vscode-drawio", displayName: "Draw.io Integration", version: "1.24.0", preRelease: true,
	license: "GPL-3.0", publisher: "hediet", icon: "docs/logo.drawio.png", keywords: ["drawio"],
	repository: { url: "https://github.com/hediet/vscode-drawio.git" }, qna: "x",
	main: "./dist/extension/index", files: ["dist/extension/**/*", "docs/**/*", "docs/logo.drawio.png"],
	contributes: { configuration: { properties: { "hediet.vscode-drawio.theme": {} } }, customEditors: [{ viewType: "hediet.vscode-drawio" }] },
});

test("rebrand changes identity, keeps contribution ids and upstream version", () => {
	const out = rebrandPackageJson(upstream());
	assert.equal(out.publisher, "arvtekearn");
	assert.equal(out.name, "drawio-openvsx-build");
	assert.equal(out.version, "1.24.0");
	assert.equal(out.preRelease, false);
	assert.match(out.displayName, /unofficial/);
	assert.equal(out.icon, "images/openvsx-build-icon.png");
	assert.ok(out.files.includes("images/openvsx-build-icon.png"));
	assert.ok(!out.files.includes("docs/logo.drawio.png"));
	assert.match(out.repository.url, /ArvtekEarn\/drawio-openvsx/);
	assert.deepEqual(out.upstream, { id: "hediet.vscode-drawio", version: "1.24.0" });
	assert.deepEqual(out.contributes, upstream().contributes);
	assert.equal(out.qna, undefined);
	assert.ok(out.keywords.includes("cursor"));
});

test("build patch bumps only the patch number", () => {
	assert.equal(rebrandPackageJson(upstream(), { buildPatch: 2 }).version, "1.24.2");
});

test("bad upstream version throws", () => {
	assert.throws(() => rebrandPackageJson({ ...upstream(), version: "x" }));
});

test("banner is added once", () => {
	const once = addBanner("# Draw.io\n", "1.24.0");
	assert.ok(once.startsWith(BANNER_MARK));
	assert.match(once, /v1\.24\.0/);
	assert.match(once, /Uninstall `hediet\.vscode-drawio` first/);
	assert.equal(addBanner(once, "1.24.0"), once);
});

test("rebrandDir is idempotent on a checkout", () => {
	const dir = mkdtempSync(join(tmpdir(), "rb-"));
	writeFileSync(join(dir, "package.json"), JSON.stringify(upstream()));
	writeFileSync(join(dir, "README.md"), "# Draw.io\n");
	const a = rebrandDir(dir);
	const b = rebrandDir(dir);
	assert.deepEqual(a, b);
	assert.ok(existsSync(join(dir, "images/openvsx-build-icon.png")));
	assert.equal(readFileSync(join(dir, "README.md"), "utf8").split(BANNER_MARK).length, 2);
});

test("rebrandDir refuses an unexpected publisher", () => {
	const dir = mkdtempSync(join(tmpdir(), "rb-"));
	writeFileSync(join(dir, "package.json"), JSON.stringify({ ...upstream(), publisher: "someone" }));
	writeFileSync(join(dir, "README.md"), "x");
	assert.throws(() => rebrandDir(dir));
});

test("pickStable ignores pre-release build tags", () => {
	const tags = ["v1.24.261210087", "v1.24.0", "v1.23.261209084", "v1.23.0", "v1.9.0", "v1.10.0", "nightly"];
	assert.equal(pickStable(tags).tag, "v1.24.0");
	assert.equal(pickStable(["v1.9.0", "v1.10.0"]).tag, "v1.10.0");
	assert.equal(pickStable(["v1.2.3"]), null);
});

test("needsPublish compares major.minor only", () => {
	assert.equal(needsPublish("1.24.0", null), true);
	assert.equal(needsPublish("1.24.0", "1.23.0"), true);
	assert.equal(needsPublish("1.24.0", "1.24.0"), false);
	assert.equal(needsPublish("1.24.0", "1.24.1"), false);
	assert.equal(needsPublish("2.0.0", "1.30.0"), true);
	assert.ok(cmpVersion("1.10.0", "1.9.0") > 0);
});

test("checkManifest accepts a good build and lists problems in a bad one", () => {
	const pkg = rebrandPackageJson(upstream());
	pkg.license = "GPL-3.0";
	const files = ["extension/package.json", "extension/images/openvsx-build-icon.png", "extension/dist/extension/index.js",
		"extension/drawio/src/main/webapp/js/app.min.js", "extension/dist/custom-drawio-plugins/index.js",
		"extension/readme.md", "extension/LICENSE.md"];
	assert.deepEqual(checkManifest(pkg, files), []);
	const bad = checkManifest({ ...pkg, publisher: "hediet", icon: "docs/logo.drawio.png" }, files.slice(0, 2));
	assert.ok(bad.some((e) => e.startsWith("publisher")));
	assert.ok(bad.some((e) => e.startsWith("icon")));
	assert.ok(bad.some((e) => e.includes("licence")));
	assert.ok(bad.some((e) => e.includes("webapp")));
});
