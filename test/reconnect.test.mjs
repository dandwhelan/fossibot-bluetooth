// Recovery from an unexpected link drop. A failed gatt.connect() fires no
// gattserverdisconnected, so before scheduleReconnect() the first retry was
// also the last, and it ran as a tap: a red error and a dropped device.

import test from 'node:test';
import assert from 'node:assert/strict';
import { loadFunctions } from './extract.mjs';

function makeReconnect({ connectSucceeds = false, userDisconnected = false, connectInFlight = false } = {}) {
    const device = { id: 'dev-1', name: 'POWER-2400', gatt: { connected: false } };
    const timers = [];
    const calls = { connect: [], states: [], tryAutoConnect: 0 };

    const api = loadFunctions(['onDisconnected', 'scheduleReconnect'], {
        device,
        userDisconnected,
        connectInFlight,
        autoConnectLoopRunning: false,
        reconnectAttempts: 0,
        RECONNECT_MAX_ATTEMPTS: 5,
        reconnectTimer: null,
        reconnectNotice: null,
        manualLightOverride: null,
        log: () => {},
        stopPolling: () => {},
        flushHistory: () => {},
        renderKnownDevices: () => {},
        updateStatus: ok => calls.states.push(ok ? 'connected' : 'idle'),
        setConnState: state => calls.states.push(state),
        setTimeout: (fn, ms) => { timers.push({ fn, ms }); return timers.length; },
        connect: async opts => {
            calls.connect.push(opts);
            if (connectSucceeds) device.gatt.connected = true;
        },
        tryAutoConnect: () => { calls.tryAutoConnect++; },
    });

    const fireNext = async () => {
        const t = timers.shift();
        await t.fn();
        return t.ms;
    };
    return { ...api, device, timers, calls, fireNext };
}

test('a dropped link is retried in the background, not as a tap', async () => {
    const r = makeReconnect();
    r.onDisconnected();
    assert.equal(r.timers.length, 1, 'no reconnect was scheduled');
    await r.fireNext();
    assert.deepEqual(r.calls.connect, [{ auto: true }]);
});

test('a failed reconnect schedules the next until the backoff runs out, then the slow loop takes over', async () => {
    const r = makeReconnect();
    r.onDisconnected();
    const delays = [];
    while (r.timers.length) delays.push(await r.fireNext());

    assert.deepEqual(delays, [2000, 4000, 8000, 16000, 30000]);
    assert.equal(r.calls.connect.length, 5);
    assert.equal(r.calls.tryAutoConnect, 1);
    assert.ok(!r.calls.states.includes('error'), 'a background retry put a red error in front of the user');
    assert.equal(r.calls.states.at(-1), 'idle', 'left saying "reconnecting" with nothing left to try');
});

test('a successful reconnect ends the chain', async () => {
    const r = makeReconnect({ connectSucceeds: true });
    r.onDisconnected();
    await r.fireNext();
    assert.equal(r.timers.length, 0);
    assert.equal(r.calls.connect.length, 1);
});

test('a user disconnect is not undone', () => {
    const r = makeReconnect({ userDisconnected: true });
    r.onDisconnected();
    assert.equal(r.timers.length, 0);
    assert.equal(r.calls.tryAutoConnect, 0);
});

test('a second disconnect event does not stack a second timer', () => {
    const r = makeReconnect();
    r.onDisconnected();
    r.onDisconnected();
    assert.equal(r.timers.length, 1);
    assert.equal(r.readVar('reconnectAttempts'), 1);
    assert.equal(r.calls.states.at(-1), 'scanning', 'the late event left the bar saying "not connected"');
});

test('a tap that took over the attempt owns the outcome', async () => {
    const r = makeReconnect({ connectInFlight: 'manual' });
    r.onDisconnected();
    await r.fireNext();
    assert.equal(r.timers.length, 0);
});
