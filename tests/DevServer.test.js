'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {test} = require('node:test');
const Config = require('../src/node/config.js');
const DevServer = require('../src/node/server/DevServer.js');

test('dev server request URLs', async (t) => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'arrowpack.test-'));
    const config = new Config({entry: root, exit: path.relative(process.cwd(), root), devPort: 0});
    const server = new DevServer({config});
    t.after(async () => {
        await server.stop();
        fs.rmSync(root, {recursive: true, force: true});
    });

    fs.writeFileSync(path.join(root, 'index.html'), '<body>Home</body>');
    fs.mkdirSync(path.join(root, 'my docs'));
    fs.writeFileSync(path.join(root, 'my docs', 'index.html'), '<body>Docs</body>');
    fs.writeFileSync(path.join(root, 'app.js'), 'alert(1)');
    fs.writeFileSync(path.join(root, '50% off.txt'), 'Sale');

    await server.start();
    const base = `http://127.0.0.1:${server.webserver.address().port}`;

    await t.test('serves the root index with a query string', async () => {
        const response = await fetch(base + '/?v=1', {redirect: 'manual'});
        assert.equal(response.status, 200);
        assert.match(await response.text(), /<body>Home<script/);
    });

    await t.test('looks up assets without the query string', async () => {
        for (const url of ['/app.js', '/app.js?v=1']) {
            const response = await fetch(base + url);
            assert.equal(response.status, 200);
            assert.equal(response.headers.get('content-type'), 'text/javascript');
            assert.equal(await response.text(), 'alert(1)');
        }
    });

    await t.test('decodes percent escapes once for file lookup', async () => {
        const response = await fetch(base + '/50%25%20off.txt');
        assert.equal(await response.text(), 'Sale');
    });

    await t.test('adds the trailing slash before the query and serves the index', async () => {
        const response = await fetch(base + '/my%20docs?next=/page', {redirect: 'manual'});
        assert.equal(response.status, 302);
        assert.equal(response.headers.get('location'), '/my%20docs/?next=/page');
        const index = await fetch(base + response.headers.get('location'), {redirect: 'manual'});
        assert.equal(index.status, 200);
        assert.match(await index.text(), /<body>Docs<script/);
    });

    await t.test('keeps redirects local even with repeated leading slashes', async () => {
        const response = await fetch(base + '//my%20docs', {redirect: 'manual'});
        assert.equal(response.headers.get('location'), '/my%20docs/');
    });

    await t.test('rejects malformed escapes, null bytes and encoded path separators', async () => {
        for (const url of ['/%zz', '/%00.txt', '/a%2Fb', '/a%5Cb']) {
            const response = await fetch(base + url, {redirect: 'manual'});
            assert.equal(response.status, 400, url);
        }
    });
});
