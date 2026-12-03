/**
 * Host half: this bundle is client-only.
 *
 * Everything it does — ordering, colours, the composer chip, its settings rows —
 * lives in the browser bundle (`./client`), so there is nothing to wire into the
 * Host runtime. The entry exists because a bundle must declare one.
 */
export function apply() {}
