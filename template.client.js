window.__ModuleLoader__.load({
  id: 'dsh-awesome-workspace-ux',
  factory(require) {
    /*
     * One bundle, three feature plugins over the shipped sidebar, driven by five
     * independent switches:
     *
     *   ordering  workspace groups follow recent activity
     *   pins      right-click a workspace to pin it; pinned gaps float to the top
     *   shelf     the pinned sessions collected in a 「置顶区」 above the list
     *   colors    one wash per workspace so a group reads as a block
     *   marks     a wireless badge on remote workspaces
     *   composer  the current workspace's name under the composer input
     *
     * `pins` is deliberately separate from `ordering`: pinning works with the
     * host's own order too. Everything is off-switchable from this bundle's own
     * settings page. These are plain patches over documented-but-internal
     * contracts (\`data-row-key\`, \`data-sidebar-list-area\`, the workspace
     * snapshot store), so \`apply\` ends with a self-check that reports rather
     * than throws.
     */
    const h = (type, props, children) => require('react').createElement(type, props, children)
    /*__FEATURES__*/

    // `switches` is what the settings page renders and what `active`/`options`
    // read; a feature with no switch of its own would always be on.
    const FEATURES = [
      {
        key: 'ordering',
        switches: ['ordering', 'pins', 'shelf'],
        plugin: orderingFeature(),
        active: (values) => values.ordering || values.pins || values.shelf,
        options: (values) => ({ recency: values.ordering, pins: values.pins, shelf: values.shelf }),
      },
      {
        key: 'colors',
        switches: ['colors', 'marks'],
        plugin: colorsFeature(),
        active: (values) => values.colors || values.marks,
        options: (values) => ({ colors: values.colors, marks: values.marks }),
      },
      {
        key: 'composer',
        switches: ['composer'],
        plugin: composerFeature(),
        active: (values) => values.composer,
      },
    ]

    // Display order on the settings page; independent of which plugin owns it.
    const SWITCHES = ['ordering', 'colors', 'marks', 'shelf', 'pins', 'composer']

    /* ── feature switches ───────────────────────────────────────────────────── */

    const FEATURE_KEY = 'dsh-awesome-workspace-ux.features'
    // The switch set used to live under the earlier package names; read it once
    // so a rename does not silently turn a disabled feature back on.
    const FEATURE_LEGACY_KEYS = ['dsh-workspace-lens.features', 'dsh-sidebar-plus.features']
    const DEFAULTS = { ordering: true, colors: true, marks: true, shelf: true, pins: true, composer: true }
    const NS = 'dsh-awesome-workspace-ux'

    const DICT = {
      zh: {
        'section.nav': '工作区优化',
        'section.title': '工作区优化',
        'ordering.title': '按最近活动排序工作区',
        'ordering.description':
          '工作区之间按最近更新排序。要让顺序真正体现出来，请在侧栏「视图选项」里把分组方式设为「按工作区」或「按工作区树」、排序方式设为「最近更新」；这里不改动你的视图设置。',
        'pins.title': '工作区置顶',
        'pins.description':
          '右键工作区可置顶，或悬停时点行尾的图钉；置顶的始终排在列表最前，不受排序方式影响，可拖动调整顺序。',
        'shelf.title': '置顶区',
        'shelf.description': '把置顶的对话汇总到「工作区」上方的一个区块里，可拖动调整顺序。',
        'colors.title': '工作区配色',
        'colors.description': '每个工作区整块上色，相邻工作区颜色错开。',
        'marks.title': '远程工作区标记',
        'marks.description': '远程工作区的文件夹右上角显示无线角标。',
        'composer.title': '输入框下方显示工作区',
        'composer.description': '在权限选项右侧显示当前工作区名称，点击可复制路径。',
        'restart.hint': '切换如不生效，可手动刷新。',
        'restart.action': '刷新',
      },
      en: {
        'section.nav': 'Workspace',
        'section.title': 'Workspace extras',
        'ordering.title': 'Order workspaces by recent activity',
        'ordering.description':
          'Workspaces sort by their latest activity. For that order to show, pick "Last updated" under View options in the sidebar; your view settings are never changed for you.',
        'pins.title': 'Pin workspaces',
        'pins.description':
          'Right-click a workspace to pin it, or hover the pin at the end of its row. Pinned workspaces always sit at the top, whatever the sort order, and can be dragged into place.',
        'shelf.title': 'Pinned section',
        'shelf.description': 'Collect pinned conversations into one block above the workspace list.',
        'colors.title': 'Workspace colours',
        'colors.description': 'One wash per workspace, with neighbouring colours kept apart.',
        'marks.title': 'Remote workspace marks',
        'marks.description': 'Remote folders carry a wireless badge in the corner.',
        'composer.title': 'Show the workspace under the composer',
        'composer.description': 'The current workspace sits beside the permission selector; click to copy its path.',
        'restart.hint': 'If a switch does not take effect, refresh the window.',
        'restart.action': 'Refresh',
      },
    }

    let features = null
    const listeners = new Set()

    function readFeatures() {
      let stored = {}
      try {
        const raw = window.localStorage ? readRawSwitch() : null
        const parsed = raw ? JSON.parse(raw) : null
        if (parsed && typeof parsed === 'object') stored = parsed
      } catch {
        stored = {}
      }
      const next = { ...DEFAULTS }
      for (const key of Object.keys(DEFAULTS)) {
        if (typeof stored[key] === 'boolean') next[key] = stored[key]
      }
      return next
    }

    /** This package's switch set, falling back to the pre-rename key. */
    function readRawSwitch() {
      const own = window.localStorage.getItem(FEATURE_KEY)
      if (own !== null) return own
      for (const key of FEATURE_LEGACY_KEYS) {
        const legacy = window.localStorage.getItem(key)
        if (legacy === null) continue
        try {
          window.localStorage.setItem(FEATURE_KEY, legacy)
        } catch {
          // Readable but not writable: still honour the stored switches.
        }
        return legacy
      }
      return null
    }

    function featureStore() {
      if (features) return features
      features = { value: readFeatures(), listeners }
      return features
    }

    function setFeature(key, enabled) {
      if (!(key in DEFAULTS)) return
      const store = featureStore()
      const next = { ...store.value, [key]: Boolean(enabled) }
      store.value = next
      try {
        if (window.localStorage) window.localStorage.setItem(FEATURE_KEY, JSON.stringify(next))
      } catch {
        // A disabled storage still switches for this session.
      }
      for (const listener of Array.from(store.listeners)) {
        try {
          listener()
        } catch (error) {
          console.error('[dsh-awesome-workspace-ux] switch listener failed:', error)
        }
      }
      status.features = next
    }

    const featureHook = {
      getSnapshot: () => featureStore().value,
      subscribe(listener) {
        store().listeners.add(listener)
        return () => store().listeners.delete(listener)
      },
    }
    const store = () => featureStore()

    /* ── settings page ──────────────────────────────────────────────────────── */

    const PAGE = { display: 'flex', flexDirection: 'column', width: '100%' }
    const PAGE_HEAD = { paddingBottom: 4 }
    const PAGE_TITLE = { fontSize: 14, lineHeight: '20px', fontWeight: 600, color: 'var(--dsw-alias-label-primary)' }
    const PAGE_HINT = { marginTop: 4, fontSize: 12, lineHeight: '18px', color: 'var(--dsw-alias-label-secondary)' }
    const PAGE_HINT_TEXT = { fontSize: 12, lineHeight: '18px', color: 'var(--dsw-alias-label-secondary)' }
    const HINT_ROW = { marginTop: 4, display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }
    const REFRESH = { flex: 'none', height: 24, padding: '0 10px', cursor: 'pointer', fontSize: 12,
      lineHeight: '18px', color: 'var(--dsw-alias-label-primary)',
      background: 'var(--dsw-alias-interactive-bg-hover, rgba(0, 0, 0, 0.04))',
      border: '1px solid var(--dsw-alias-border-subtle, rgba(0, 0, 0, 0.08))',
      borderRadius: 'var(--dsw-radius-sm, 8px)' }
    const ROW = { display: 'flex', alignItems: 'center', gap: 24, padding: '16px 0', borderTop: '1px solid var(--dsw-alias-border-subtle, rgba(0, 0, 0, 0.08))' }
    const ROW_TEXT = { flex: 1, minWidth: 0 }
    const ROW_TITLE = { fontSize: 14, lineHeight: '20px', color: 'var(--dsw-alias-label-primary)' }
    const ROW_DESC = { marginTop: 4, fontSize: 12, lineHeight: '18px', color: 'var(--dsw-alias-label-secondary)' }
    const ICON_BOX = { display: 'inline-flex' }

    function FeatureRow(props) {
      let primitives = {}
      try {
        primitives = require('@deepseek-ai/dsh-client-ui-primitives')
      } catch {
        primitives = {}
      }
      const Switch = primitives.Switch
      return h('div', { style: ROW }, [
        h('div', { key: 'text', style: ROW_TEXT }, [
          h('div', { key: 'title', style: ROW_TITLE }, props.title),
          h('div', { key: 'desc', style: ROW_DESC }, props.description),
        ]),
        Switch
          ? h(Switch, { key: 'switch', checked: props.enabled, label: props.title, onChange: props.onChange })
          : null,
      ])
    }

    /*
     * The switches get their own settings page rather than rows inside General:
     * the bundle touches the sidebar, the composer and the palette, so it does
     * not belong to any one shipped page.
     */
    function WorkspaceSection(props) {
      const React = require('react')
      const t = props.t
      const values = React.useSyncExternalStore(
        featureHook.subscribe,
        featureHook.getSnapshot,
        featureHook.getSnapshot,
      )
      const rows = SWITCHES.map(key => h(FeatureRow, {
        key,
        title: t(`${key}.title`),
        description: t(`${key}.description`),
        enabled: values[key] !== false,
        onChange: (next) => {
          setFeature(key, next)
          reboot()
        },
      }))
      return h('div', { style: PAGE }, [
        h('div', { key: 'head', style: PAGE_HEAD }, [
          h('div', { key: 'title', style: PAGE_TITLE }, t('section.title')),
          h('div', { key: 'hint', style: HINT_ROW }, [
            h('span', { key: 'text', style: PAGE_HINT_TEXT }, t('restart.hint')),
            // Escape hatch: a switch that lands mid-render can leave the page
            // half rebuilt, and reloading is the one thing that always fixes it.
            h('button', {
              key: 'refresh',
              type: 'button',
              style: REFRESH,
              onClick: () => window.location.reload(),
            }, t('restart.action')),
          ]),
        ]),
        ...rows,
      ])
    }

    const SECTION_ID = 'workspace-lens'

    function installSettingsSection(ctx) {
      if (!ctx.slots || typeof ctx.slots.inject !== 'function') return
      try {
        ctx.locale.register(NS, DICT)
      } catch (error) {
        console.warn('[dsh-awesome-workspace-ux] could not register dictionaries:', error)
      }
      const t = ctx.locale.bind(NS)
      ctx.slots.inject('settings.section', () => ctx.slots.register({
        name: 'settings.section',
        id: SECTION_ID,
        order: 25,
        label: () => t('section.nav'),
        inject: () => ({ t }),
      }, WorkspaceSection))
      // A nav icon of our own; the shell falls back to a generic one otherwise.
      try {
        const primitives = require('@deepseek-ai/dsh-client-ui-primitives')
        const Icon = primitives.IconWorkspaceTreeOutlineRegular
        if (Icon) {
          ctx.slots.inject('settings.section.icon', () => ctx.slots.register({
            name: 'settings.section.icon',
            id: SECTION_ID,
          }, iconProps => h('span', { style: ICON_BOX }, h(Icon, { size: iconProps?.size || 16 }))))
        }
      } catch {
        // No icon: the shell's fallback is fine.
      }
    }

    /* ── contract self-check ────────────────────────────────────────────────── */

    const status = {
      bundle: 'dsh-awesome-workspace-ux',
      features: null,
      checks: {},
      failures: [],
      checkedAt: '',
    }

    const CONTRACTS = [
      { id: 'sidebarList', selector: '[data-sidebar-list-area]' },
      { id: 'workspaceRows', selector: '[data-row-key^="workspace:"]' },
      { id: 'groupContainers', selector: '[class*="groupSection"]' },
      { id: 'sessionRows', selector: '[data-row-key^="session:"]' },
    ]

    function runCheck(attempt) {
      const checks = {}
      for (const contract of CONTRACTS) {
        let found = false
        try {
          found = document.querySelector(contract.selector) !== null
        } catch {
          found = false
        }
        checks[contract.id] = found
      }
      const failures = CONTRACTS.filter(contract => !checks[contract.id]).map(contract => contract.id)
      // The sidebar may simply not be mounted yet (settings opened first, or a
      // narrow rail); retry a few times before calling the contract broken.
      if (failures.length > 0 && attempt < 5) {
        window.setTimeout(() => runCheck(attempt + 1), 1200)
        return
      }
      status.checks = checks
      status.failures = failures
      status.features = featureStore().value
      status.checkedAt = new Date().toISOString()
      publishStatus()
      if (failures.length > 0) {
        console.warn(
          `[dsh-awesome-workspace-ux] contract check failed: ${failures.join(', ')} — `
          + 'this DSH build renders the sidebar differently; features may be partially active.',
        )
      } else {
        console.info('[dsh-awesome-workspace-ux] contract check passed:', checks)
      }
    }

    /* ── feature lifecycle ──────────────────────────────────────────────────── */

    /*
     * Every feature's `apply` returns a disposer, so flipping a switch tears the
     * patches down and rebuilds only the ones that are on. That is why the
     * settings page never reloads the window: the document, the open session and
     * the scroll position all survive.
     */
    let live = null
    let pendingReboot = 0

    function boot(ctx) {
      const values = featureStore().value
      const disposers = []
      for (const feature of FEATURES) {
        if (!feature.active(values)) continue
        try {
          const dispose = feature.plugin.apply(ctx, feature.options ? feature.options(values) : undefined)
          if (typeof dispose === 'function') disposers.push(dispose)
        } catch (error) {
          console.error(`[dsh-awesome-workspace-ux] ${feature.key} failed to install:`, error)
        }
      }
      live = { ctx, disposers }
      status.features = values
      publishStatus()
    }

    function shutdown() {
      if (live === null) return
      const { disposers } = live
      live = null
      for (const dispose of disposers.reverse()) {
        try {
          dispose()
        } catch (error) {
          console.error('[dsh-awesome-workspace-ux] feature teardown failed:', error)
        }
      }
    }

    /** Re-apply every feature against the switch set that is now stored. */
    function reboot() {
      const ctx = live ? live.ctx : null
      if (ctx === null) return
      // Coalesce: a settings page can flip several switches in a burst.
      if (pendingReboot) window.clearTimeout(pendingReboot)
      pendingReboot = window.setTimeout(() => {
        pendingReboot = 0
        const target = live ? live.ctx : null
        if (target === null) return
        shutdown()
        boot(target)
      }, 30)
    }

    /* ── plugin ─────────────────────────────────────────────────────────────── */

    const plugin = {
      name: 'dsh-awesome-workspace-ux',
      inject: ['slots', 'sessions', 'workspaces', 'locale'],
      apply(ctx) {
        boot(ctx)
        try {
          installSettingsSection(ctx)
        } catch (error) {
          console.error('[dsh-awesome-workspace-ux] settings page failed:', error)
        }
        try {
          window.setTimeout(() => runCheck(0), 900)
        } catch {
          // No timers (tests): the check is simply skipped.
        }
      },
    }

    /*
     * One publication point: the bundle was shipped under three names, and a
     * console opened before a rename should keep working.
     */
    function publishStatus() {
      if (typeof window === 'undefined') return
      window.__dshAwesomeWorkspaceUx = status
      window.__dshAwesomeWorkspaceUxApi = { readFeatures, setFeature, FEATURES, DEFAULTS, SWITCHES }
      window.__dshWorkspaceLens = status
      window.__dshWorkspaceLensApi = window.__dshAwesomeWorkspaceUxApi
      window.__dshSidebarPlus = status
      window.__dshSidebarPlusApi = window.__dshAwesomeWorkspaceUxApi
    }

    publishStatus()

    return plugin
  },
})

