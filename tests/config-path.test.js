"use strict";

const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");

const cli = path.resolve(__dirname, "../bin/arrowpack.js");
const missing = "./missing-config dir";

for (const args of [["-c", missing], ["--config-path", missing], [`--config-path=${missing}`]]) {
    test(`rejects ${args.join(" ")} before bundling`, (t) => {
        const cwd = fs.mkdtempSync(path.join(os.tmpdir(), "arrowpack-"));
        t.after(() => fs.rmSync(cwd, { recursive: true, force: true }));
        fs.writeFileSync(path.join(cwd, "arrowpack.config.js"), 'console.log("loaded default"); module.exports = {};');
        fs.mkdirSync(path.join(cwd, "src"));
        fs.writeFileSync(path.join(cwd, "src/index.html"), "<html></html>");
        fs.mkdirSync(path.join(cwd, "public"));
        fs.writeFileSync(path.join(cwd, "public/index.html"), "original");

        const result = spawnSync(process.execPath, [cli, ...args], { cwd, encoding: "utf8" });
        assert.ifError(result.error);
        assert.equal(result.status, 1);
        assert.match(result.stderr, /config path/i);
        assert.ok(result.stderr.includes(missing));
        assert.doesNotMatch(result.stderr, /^\s*at /m);
        assert.equal(result.stdout, "");
        assert.equal(fs.readFileSync(path.join(cwd, "public/index.html"), "utf8"), "original");
        assert.deepEqual(fs.readdirSync(cwd).sort(), ["arrowpack.config.js", "public", "src"]);
    });
}
