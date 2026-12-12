// What a settings (0x1103) packet does to the Settings view. Two renderers
// used to run back to back on every packet and disagree — Reg 68 = 0 read
// "0 min" from one and "Never" from the other, and the first moved the
// discharge slider even while it was being dragged.

import test from 'node:test';
import assert from 'node:assert/strict';
import { loadFunctions } from './extract.mjs';
import { makeDocument } from './harness.mjs';

function loadSettingsUI(settingsRegisters) {
    const doc = makeDocument();
    const fields = {};
    const api = loadFunctions(
        ['updateSettingsUI', 'renderFirmwareInfo', 'updateSelect', 'updateSliderLabel'],
        {
            document: doc.document,
            settingsRegisters,
            setField: (name, value) => { fields[name] = value; },
        },
    );
    return { ...api, doc, fields };
}

test('timers read in their own units', () => {
    const ui = loadSettingsUI({ 59: 30, 60: 480, 61: 0, 62: 600, 68: 5 });
    ui.updateSettingsUI(() => 0);
    assert.equal(ui.doc.el('status-usb-standby').textContent, '30 min');
    assert.equal(ui.doc.el('status-ac-standby').textContent, '8h');
    assert.equal(ui.doc.el('status-dc-standby').textContent, 'Never');
    assert.equal(ui.doc.el('status-screen-timeout').textContent, '10 min', 'Reg 62 is seconds, not minutes');
    assert.equal(ui.doc.el('status-sys-standby').textContent, '5 min');
});

test('a settings packet does not move a control the user is holding', () => {
    const ui = loadSettingsUI({ 66: 200, 67: 800 });
    const slider = ui.doc.el('set-discharge-limit');
    const select = ui.doc.el('set-eps-limit');
    slider.value = '350';
    ui.doc.document.activeElement = slider;
    ui.updateSettingsUI(() => 0);
    assert.equal(slider.value, '350');
    assert.equal(String(select.value), '800');

    ui.doc.document.activeElement = select;
    select.value = '900';
    ui.updateSettingsUI(() => 0);
    assert.equal(slider.value, 200);
    assert.equal(ui.doc.el('val-discharge-limit').textContent, '20.0%');
    assert.equal(select.value, '900');
});

test('firmware versions decode from the low byte', () => {
    const ui = loadSettingsUI({ 11: 0x0200, 14: 1100, 17: 20, 47: 0x3015, 48: 0 });
    ui.renderFirmwareInfo();
    assert.equal(ui.doc.el('fw-hw-id').textContent, 'EU Type A (0x0200)');
    assert.equal(ui.doc.el('fw-max-ac').textContent, '1100 W');
    assert.equal(ui.doc.el('fw-max-current').textContent, '20 A');
    assert.equal(ui.doc.el('fw-ac-mcu').textContent, 'v2.1 (0x3015)');
    assert.equal(ui.doc.el('fw-bms-mcu').textContent, '--');
});
