"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const Config = require("../src/node/config.js");

test("config accepts absent input and retains defaults", () => {
    const defaults = new Config();
    assert.deepEqual(new Config(null).settings, defaults.settings);
    assert.deepEqual(new Config({}).settings, defaults.settings);
});

test("config accepts plain objects and applies recognized fields", () => {
    const config = new Config({ entry: "input", exit: "output", devPort: 9000, unknown: true });
    assert.equal(config.getValue("entry"), "input/");
    assert.equal(config.getValue("exit"), "output/");
    assert.equal(config.getValue("devPort"), 9000);
    assert.equal(config.getValue("unknown"), null);
});

test("config accepts a plain object without a prototype", () => {
    const json = Object.assign(Object.create(null), { devPort: 9001 });
    assert.equal(new Config(json).getValue("devPort"), 9001);
});

test("config rejects non-object JSON values and non-plain objects", () => {
    const invalid = [
        "", "{}", 0, 42, true, false, [], [1], new Date(),
        new Map(), () => {}, Symbol("config"), Object.create({ entry: "inherited" })
    ];
    for (const value of invalid) {
        assert.throws(
            () => new Config(value),
            { name: "TypeError", message: "ArrowPack config must be a plain object" },
            String(value)
        );
    }
});

test("CLI rejects an invalid config file before continuing", () => {
    const cwd = fs.mkdtempSync(path.join(os.tmpdir(), "arrowpack-config-"));
    try {
        const configPath = path.join(cwd, "arrowpack.config.js");
        const cli = path.resolve(__dirname, "../bin/arrowpack.js");
        fs.writeFileSync(configPath, 'module.exports = "not an object";');
        const invalid = spawnSync(process.execPath, [cli, "-v"], { cwd, encoding: "utf8" });
        assert.equal(invalid.status, 1);
        assert.match(invalid.stderr, /ArrowPack config must be a plain object/);

        fs.writeFileSync(configPath, 'module.exports = { devPort: 9000 };');
        const valid = spawnSync(process.execPath, [cli, "-v"], { cwd, encoding: "utf8" });
        assert.equal(valid.status, 0, valid.stderr);
        assert.equal(valid.stdout.trim(), require("../package.json").version);
    }
    finally {
        fs.rmSync(cwd, { recursive: true, force: true });
    }
});
