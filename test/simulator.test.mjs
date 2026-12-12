// The simulator behind the terminal's `debug on`. It used to switch to a view
// that does not exist (blanking the app), reset the overlay's watts to zero,
// and let its 2 s loop overwrite whatever the overlay had rendered.

import test from 'node:test';
import assert from 'node:assert/strict';
import { loadFunctions } from './extract.mjs';
import { makeDocument } from './harness.mjs';

function loadSimulator() {
    const doc = makeDocument();
    doc.el('sim-battery').value = '80';
    doc.el('sim-input').value = '500';
    doc.el('sim-output').value = '120';
    doc.el('sim-ui').classList.add('hidden');

    const packets = [];
    const intervals = [];
    const views = [];
    const api = loadFunctions(
        ['activateDebug', 'closeDebug', 'updateSimulation', 'mockSimulate', 'setMockReg', 'createMockPacket'],
        {
            document: doc.document,
            window: {},
            device: undefined,
            isDebug: false,
            mockRegs: new Uint8Array(200),
            switchView: v => views.push(v),
            updateStatus: () => {},
            log: () => {},
            handleNotification: e => packets.push(new DataView(e.target.value.buffer.slice(0))),
            setInterval: fn => { intervals.push(fn); return 1; },
            clearInterval: () => {},
        },
    );
    return { ...api, doc, packets, intervals, views };
}

const reg = (packet, i) => packet.getUint16(6 + i * 2, false);

test('debug on stays on the dashboard and shows the overlay', () => {
    const s = loadSimulator();
    s.activateDebug();
    assert.deepEqual(s.views, ['control']);
    assert.ok(!s.doc.el('sim-ui').classList.contains('hidden'));
    s.closeDebug();
    assert.ok(s.doc.el('sim-ui').classList.contains('hidden'));
});

test('the overlay values reach the dashboard and survive the simulator loop', () => {
    const s = loadSimulator();
    s.activateDebug();
    assert.equal(s.intervals.length, 1);
    s.intervals[0]();

    for (const packet of s.packets) {
        assert.equal(reg(packet, 56), 800);
        assert.equal(reg(packet, 6), 500);
        assert.equal(reg(packet, 39), 120);
        assert.equal(reg(packet, 48), 0x8000);
    }
    assert.equal(s.doc.el('sim-input').value, '500', 'the overlay reset what was typed');
});

test('mockSimulate leaves the Activity Log alone', () => {
    const s = loadSimulator();
    s.doc.el('log').textContent = 'earlier lines';
    s.mockSimulate(24, 1);
    assert.equal(s.doc.el('log').textContent, 'earlier lines');
    assert.equal(reg(s.packets.at(-1), 24), 1);
});
