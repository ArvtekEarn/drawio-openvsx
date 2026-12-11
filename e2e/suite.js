const assert = require("assert"), path = require("path"), fs = require("fs");
const vscode = require("vscode");
const ID = "arvtekearn.drawio-openvsx-build";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn, ms, what) {
	const end = Date.now() + ms;
	while (Date.now() < end) { if (await fn()) return; await sleep(500); }
	throw new Error("timeout: " + what);
}
function activeCustomTab() {
	const t = vscode.window.tabGroups.activeTabGroup.activeTab;
	return t && t.input instanceof vscode.TabInputCustom ? t.input : null;
}
exports.run = async function () {
	const ws = process.env.E2E_WS, out = [];
	const check = async (name, fn) => {
		try { await fn(); out.push("PASS " + name); } catch (e) { out.push("FAIL " + name + ": " + e.message); }
	};
	await check("extension installed under our id, not the original", async () => {
		const ext = vscode.extensions.getExtension(ID);
		assert.ok(ext, "not found");
		assert.strictEqual(vscode.extensions.getExtension("hediet.vscode-drawio"), undefined);
		assert.ok(ext.packageJSON.upstream.version, "upstream version missing");
		await ext.activate();
		assert.ok(ext.isActive);
	});
	await check("commands registered (same ids as upstream)", async () => {
		const all = await vscode.commands.getCommands(true);
		const ours = all.filter((c) => c.startsWith("hediet.vscode-drawio"));
		assert.ok(ours.length >= 5, "only " + ours.length);
	});
	await check("existing .drawio opens in the Draw.io custom editor", async () => {
		const uri = vscode.Uri.file(path.join(ws, "sample.drawio"));
		await vscode.commands.executeCommand("vscode.openWith", uri, "hediet.vscode-drawio-text");
		await until(() => activeCustomTab()?.uri.fsPath === uri.fsPath, 30000, "custom tab");
		assert.strictEqual(activeCustomTab().viewType, "hediet.vscode-drawio-text");
	});
	await check("headless export to SVG runs the bundled Draw.io engine", async () => {
		const src = path.join(ws, "sample.drawio"), dst = path.join(ws, "sample.svg");
		await vscode.commands.executeCommand("hediet.vscode-drawio.export", { source: src, destination: dst, overwrite: true });
		const svg = fs.readFileSync(dst, "utf8");
		assert.ok(/<svg[\s>]/.test(svg), "not an svg: " + svg.slice(0, 60));
		assert.ok(svg.length > 500, "svg too small: " + svg.length);
	});
	await check("export to Visio .vsdx (feature added after 1.6.6, offline mode)", async () => {
		const src = path.join(ws, "sample.drawio"), dst = path.join(ws, "sample.vsdx");
		await vscode.commands.executeCommand("hediet.vscode-drawio.export", { source: src, destination: dst, overwrite: true });
		const buf = fs.readFileSync(dst);
		assert.strictEqual(buf.subarray(0, 2).toString(), "PK", "vsdx is not a zip");
	});
	console.log(out.join("\n"));
	if (process.env.E2E_REPORT) fs.writeFileSync(process.env.E2E_REPORT, out.join("\n") + "\n");
	if (out.some((l) => l.startsWith("FAIL"))) throw new Error("e2e failures");
};
