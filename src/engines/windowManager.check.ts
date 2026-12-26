import { createWindowManager } from './windowManagerImpl.ts';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(`windowManager.check failed: ${msg}`);
}

const wm = createWindowManager({ width: 1280, height: 800 });
wm.init();

const w1 = wm.open({
  appId: 'filesystem',
  uri: 'glitch://sys/fs',
  title: 'FILE_SYSTEM.SYS',
  bounds: { x: 100, y: 80, width: 520, height: 360 },
  singleton: true,
});

const w2 = wm.open({
  appId: 'monitor',
  uri: 'glitch://sys/monitor',
  title: 'SYS_MONITOR.BIN',
  bounds: { x: 220, y: 120, width: 460, height: 320 },
  singleton: true,
});

assert(wm.list().length === 2, 'should have 2 open windows');
assert(wm.getActiveId() === w2.id, 'w2 should be active');
assert(w2.zIndex > w1.zIndex, 'w2 zIndex should exceed w1');

// Focus w1 brings to front
wm.focus(w1.id);
assert(wm.getActiveId() === w1.id, 'w1 should become active on focus');
assert(w1.zIndex > w2.zIndex, 'w1 zIndex should exceed w2 after focus');

// Singleton re-open focuses existing instead of duplicating
const w2Dup = wm.open({ appId: 'monitor', uri: 'glitch://sys/monitor', singleton: true });
assert(w2Dup.id === w2.id && wm.list().length === 2, 'singleton should reuse existing window');

// Minimize shifts active window back to w1
wm.minimize(w2.id);
const afterMin = wm.list().find((w) => w.id === w2.id);
assert(afterMin?.minimized === true, 'w2 should be minimized');
assert(wm.getActiveId() === w1.id, 'w1 should become active after w2 minimized');

// Restore un-minimizes and activates
wm.restore(w2.id);
const afterRestore = wm.list().find((w) => w.id === w2.id);
assert(afterRestore?.minimized === false && wm.getActiveId() === w2.id, 'restore should un-minimize and focus');

// Maximize and restore preserves previous bounds
const preMax = { ...afterRestore.bounds };
wm.toggleMaximize(w2.id);
const afterMax = wm.list().find((w) => w.id === w2.id);
assert(afterMax?.maximized === true && afterMax.bounds.width > preMax.width, 'maximize should expand bounds');
wm.toggleMaximize(w2.id);
const afterUnmax = wm.list().find((w) => w.id === w2.id);
assert(afterUnmax?.maximized === false && afterUnmax.bounds.width === preMax.width, 'restore should recover pre-max width');

// Minimum size and viewport clamp
wm.setBounds(w1.id, { x: -50, y: 9000, width: 80, height: 40 });
const clamped = wm.list().find((w) => w.id === w1.id);
assert(clamped && clamped.bounds.width >= 280 && clamped.bounds.height >= 200, 'should enforce minimum size');
assert(clamped.bounds.x >= 10 && clamped.bounds.y + clamped.bounds.height <= 800 - 64, 'should clamp inside viewport');

// Close removes window and falls back activeId
wm.close(w2.id);
assert(wm.list().length === 1 && wm.getActiveId() === w1.id, 'close should remove w2 and focus w1');

wm.dispose();
console.log('windowManager.check.ts: all assertions passed');
