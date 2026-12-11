// End-to-end: install the built .vsix into VSCodium (an Open VSX editor) and drive it headless (xvfb).
// Usage: xvfb-run -a node e2e/run.js <file.vsix> <VSCodium dir (holds the codium binary and bin/codium)>
const path = require("path"), fs = require("fs"), os = require("os"), cp = require("child_process");
const { runTests } = require("@vscode/test-electron");
(async () => {
	const [vsix, dir] = process.argv.slice(2);
	const cli = path.join(dir, "bin", "codium"), codium = path.join(dir, "codium");
	const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "drawio-e2e-"));
	const extDir = path.join(tmp, "ext"), userDir = path.join(tmp, "user"), ws = path.join(tmp, "ws");
	fs.cpSync(path.join(__dirname, "fixture"), ws, { recursive: true });
	cp.execFileSync(cli, ["--install-extension", path.resolve(vsix), "--extensions-dir", extDir, "--user-data-dir", userDir], { stdio: "inherit" });
	try {
		await runTests({
			vscodeExecutablePath: codium,
			extensionDevelopmentPath: __dirname,
			extensionTestsPath: path.join(__dirname, "suite.js"),
			extensionTestsEnv: { E2E_WS: ws, E2E_REPORT: path.join(tmp, "report.txt") },
			launchArgs: [ws, "--extensions-dir", extDir, "--user-data-dir", userDir, "--disable-gpu", "--no-sandbox", "--disable-dev-shm-usage", "--disable-workspace-trust"],
		});
		const report = path.join(tmp, "report.txt");
		if (!fs.existsSync(report)) throw new Error("suite did not run (no report)");
		process.stdout.write(fs.readFileSync(report, "utf8"));
	} catch (e) {
		const report = path.join(tmp, "report.txt");
		if (fs.existsSync(report)) process.stdout.write(fs.readFileSync(report, "utf8"));
		console.error("e2e failed", e);
		process.exit(1);
	}
})();
