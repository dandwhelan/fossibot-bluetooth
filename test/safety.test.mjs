// Paths that reach the device outside setRegister(): the output toggle tiles
// and the Diag tab's opcode discovery scan.

import test from 'node:test';
import assert from 'node:assert/strict';
import { loadFunctions, loadLiteral } from './extract.mjs';
import { makeDocument } from './harness.mjs';

// The psychedelic theme's tap effect used to look up an <img> that index.html
// never had, so every USB/AC/DC/light tap threw before sending anything.
test('output toggles still send under the psychedelic theme', () => {
    const { document } = makeDocument();
    document.body.setAttribute('data-theme', 'psychedelic');
    const sent = [];
    const { toggle } = loadFunctions(['toggle', 'boostMelt'], {
        document,
        chaosLevel: 0,
        writeChar: {},
        btns: { usb: document.getElementById('btn-usb') },
        settingsRegisters: {},
        showToast: () => {},
        log: () => {},
        updateButtonState: () => {},
        sendCommand: cmd => sent.push(cmd),
    });

    toggle('usb');
    assert.deepEqual(sent, ['usb_on']);
});

// The probe payload 00 00 00 50 is only a read under a read opcode. Under 0x06
// it writes 80 to Reg 0, the factory reset register; under 0x07 it sends empty
// WiFi credentials.
const WRITE_OPCODES = [0x05, 0x06, 0x07, 0x0F, 0x10, 0x15, 0x16, 0x17];

function loadProbe() {
    const written = [];
    const api = loadFunctions(['sendProbe', 'scanOpCodes', 'calculateChecksum'], {
        PROBE_WRITE_OPCODES: loadLiteral('PROBE_WRITE_OPCODES'),
        writeChar: { writeValue: async data => { written.push([...data]); } },
        device: { gatt: { connected: true } },
        pollingActive: false,
        stopPolling: () => {},
        startPolling: () => {},
        showToast: () => {},
        log: () => {},
        setTimeout: fn => setTimeout(fn, 0),
    });
    return { ...api, written };
}

test('the opcode scan never sends a write opcode', async () => {
    const p = loadProbe();
    await p.scanOpCodes();
    const opcodes = p.written.map(packet => packet[1]);
    assert.deepEqual(opcodes.filter(op => WRITE_OPCODES.includes(op)), []);
    assert.ok(opcodes.includes(0x03) && opcodes.includes(0x04), 'the scan no longer probes the read opcodes');
});

test('sendProbe refuses a write opcode from any caller', async () => {
    const p = loadProbe();
    for (const op of WRITE_OPCODES) await p.sendProbe(op);
    assert.deepEqual(p.written, []);
});
