// The saved-device list is rendered with inline onclick handlers, and its ids
// can arrive from an imported settings file rather than from the browser.

import test from 'node:test';
import assert from 'node:assert/strict';
import { loadFunctions } from './extract.mjs';
import { makeDocument } from './harness.mjs';

const decodeAttr = s => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

test('a hostile saved-device id stays a string argument', () => {
    const hostile = `x');alert(1);('"\\</script>`;
    const { document, el } = makeDocument();
    const { renderKnownDevices } = loadFunctions(['renderKnownDevices', 'escapeHtml', 'jsArgAttr'], {
        document,
        device: null,
        knownDevices: [{ id: hostile, name: 'POWER', lastSeen: 0 }],
    });
    renderKnownDevices();

    const handlers = [...el('known-devices-list').innerHTML.matchAll(/onclick="([^"]*)"/g)].map(m => decodeAttr(m[1]));
    assert.equal(handlers.length, 3);
    for (const handler of handlers) {
        const seen = [];
        const record = id => seen.push(id);
        new Function('connectToKnown', 'renameKnownDevice', 'forgetKnownDevice', 'alert', handler)(
            record, record, record, () => assert.fail(`injected code ran from: ${handler}`));
        assert.deepEqual(seen, [hostile]);
    }
});
