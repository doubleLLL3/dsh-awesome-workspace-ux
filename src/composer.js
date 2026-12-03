window.__ModuleLoader__.load({
  id: 'dsh-composer-context',
  factory(require) {
    const React = require('react')
    // Shared UI primitives are in the browser's module table; if a future build
    // drops them the chip simply renders without its folder glyph.
    let primitives
    try {
      primitives = require('@deepseek-ai/dsh-client-ui-primitives')
    } catch {
      primitives = {}
    }
    // Portals let the hover card escape the composer's clipping box; if the
    // module table ever drops react-dom the chip still renders, just untipped.
    let reactDom
    try {
      reactDom = require('react-dom')
    } catch {
      reactDom = null
    }
    const h = React.createElement

    /** Only the workspace is shown: the mode already sits in the session header. */
    const COPY = {
      zh: { workspace: '工作区', copied: '已复制路径', copyPath: '复制工作区路径' },
      en: { workspace: 'Workspace', copied: 'Path copied', copyPath: 'Copy workspace path' },
    }

    /**
     * Put text on the clipboard, falling back to the old selection trick when the
     * async clipboard API is unavailable (it needs a secure context, and the
     * desktop shell is not always one).
     */
    function copyText(text) {
      if (typeof text !== 'string' || text === '') return Promise.resolve(false)
      try {
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          return navigator.clipboard.writeText(text).then(() => true, () => legacyCopy(text))
        }
      } catch {
        // fall through to the legacy path
      }
      return Promise.resolve(legacyCopy(text))
    }

    function legacyCopy(text) {
      try {
        const area = document.createElement('textarea')
        area.value = text
        area.setAttribute('readonly', '')
        area.style.position = 'fixed'
        area.style.opacity = '0'
        document.body.appendChild(area)
        area.select()
        const ok = typeof document.execCommand === 'function' ? document.execCommand('copy') : false
        area.remove()
        return ok
      } catch {
        return false
      }
    }

    /** Last path segment of a workspace directory. */
    function baseName(path) {
      if (typeof path !== 'string') return ''
      const trimmed = path.replace(/[\\/]+$/, '')
      // A bare root keeps its separator; it is the only name the path has.
      if (!trimmed) return /^[\\/]+$/.test(path) ? (path.includes('\\') ? '\\' : '/') : ''
      const cut = Math.max(trimmed.lastIndexOf('/'), trimmed.lastIndexOf('\\'))
      return cut === -1 ? trimmed : trimmed.slice(cut + 1)
    }

    /** Two directory paths naming the same place, tolerating a trailing separator. */
    function samePath(left, right) {
      if (typeof left !== 'string' || typeof right !== 'string') return false
      if (left === right) return true
      return left.replace(/[\\/]+$/, '') === right.replace(/[\\/]+$/, '')
    }

    /** What the chip shows for one session, or null when there is nothing to show yet. */
    function pick(sessionsState, workspacesState, sessionId) {
      if (!sessionsState || !sessionId) return null
      const summary = sessionsState.byId && sessionsState.byId[sessionId]
      if (!summary || summary.blank === true) return null
      const items = (workspacesState && workspacesState.items) || []
      const workspaceId = summary.workspaceId
      let workspace = workspaceId === undefined ? undefined : items.find(w => w && w.workspaceId === workspaceId)
      if (!workspace) {
        const cwd = summary.cwd
        if (typeof cwd === 'string' && cwd !== '') {
          workspace = items.find(w => w && samePath(w.path, cwd))
          if (!workspace) {
            const name = baseName(cwd)
            if (name) workspace = { title: name, path: cwd }
          }
        }
      }
      if (!workspace) return null
      const title = (typeof workspace.title === 'string' && workspace.title.trim()) || baseName(workspace.path) || ''
      if (!title) return null
      return { title, path: typeof workspace.path === 'string' ? workspace.path : '' }
    }

    function readLanguage(locale) {
      if (!locale || typeof locale.getLocale !== 'function') return 'zh'
      try {
        const value = locale.getLocale()
        const tag = typeof value === 'string' ? value : value && value.locale
        return typeof tag === 'string' && /^en/i.test(tag) ? 'en' : 'zh'
      } catch {
        return 'zh'
      }
    }

    /**
     * Styled after the permission selector beside it (`.trigger` in
     * @deepseek-ai/dsh-client-ui-permission-presets): same 28px row height,
     * radius, 13/500 type and 14px icon, so the tool row reads as one family.
     */
    const CHIP = {
      display: 'inline-flex',
      alignItems: 'center',
      gap: 4,
      boxSizing: 'border-box',
      height: 28,
      minWidth: 0,
      maxWidth: 220,
      padding: '0 8px',
      borderRadius: 'var(--dsw-radius-sm)',
      color: 'var(--dsw-alias-label-secondary)',
      fontSize: 13,
      fontWeight: 500,
      lineHeight: '20px',
      cursor: 'pointer',
      userSelect: 'none',
    }

    const ICON = {
      flex: 'none',
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      width: 14,
      height: 14,
    }

    const LABEL = {
      minWidth: 0,
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap',
    }

    /** Hover card surface, matching the app's own hover cards. */
    const TIP = {
      position: 'fixed',
      zIndex: 2147483000,
      maxWidth: 360,
      padding: '6px 9px',
      borderRadius: 'var(--dsw-radius-sm, 8px)',
      background: 'var(--dsw-alias-hovercard-bg, #fff)',
      color: 'var(--dsw-alias-hovercard-label-primary, inherit)',
      boxShadow: '0 6px 20px rgba(0, 0, 0, .16)',
      fontSize: 12,
      lineHeight: '17px',
      pointerEvents: 'none',
      whiteSpace: 'normal',
      wordBreak: 'break-word',
    }

    /** Rough width the card wants when deciding which side of the chip it fits. */
    const TIP_WIDTH = 300

    const TIP_PATH = {
      display: 'block',
      marginTop: 2,
      fontSize: 11,
      color: 'var(--dsw-alias-hovercard-label-tertiary, inherit)',
      wordBreak: 'break-all',
    }

    function WorkspaceChip(props) {
      const useSessions = props.useSessions
      const useWorkspaces = props.useWorkspaces
      const sessionsState = useSessions(s => s)
      const workspacesState = useWorkspaces(s => s)
      const copy = COPY[readLanguage(props.locale)] || COPY.zh
      const anchor = React.useRef(null)
      const [tip, setTip] = React.useState(null)
      const [copied, setCopied] = React.useState(false)
      const copiedTimer = React.useRef(0)
      React.useEffect(() => () => {
        if (copiedTimer.current) window.clearTimeout(copiedTimer.current)
      }, [])
      const info = React.useMemo(
        () => pick(sessionsState, workspacesState, props.sessionId),
        [sessionsState, workspacesState, props.sessionId],
      )

      // The label is ellipsised at 220px, so hovering hands back the full name
      // (the path sits underneath to tell same-named workspaces apart). The card
      // is fixed-positioned off the chip's box: the composer clips its children,
      // and a scrolled-away anchor must not leave the card behind.
      React.useEffect(() => {
        if (!tip) return undefined
        const dismiss = () => setTip(null)
        window.addEventListener('scroll', dismiss, true)
        window.addEventListener('resize', dismiss)
        return () => {
          window.removeEventListener('scroll', dismiss, true)
          window.removeEventListener('resize', dismiss)
        }
      }, [tip])

      if (!info) return null
      // The card sits to the right of the chip (it is short and the composer is
      // tall, so a card above covers the conversation text). When there is no
      // room on the right it flips to the left of the chip instead of clipping.
      const open = () => {
        const box = anchor.current?.getBoundingClientRect()
        if (!box) return
        const gap = 10
        const toRight = box.right + gap + TIP_WIDTH <= (window.innerWidth || 0)
        setTip({
          left: toRight ? box.right + gap : box.left,
          top: box.top + box.height / 2,
          transform: toRight ? 'translateY(-50%)' : 'translate(calc(-100% - 10px), -50%)',
        })
      }
      const copyPath = () => {
        if (!info.path) return
        copyText(info.path).then(ok => {
          if (!ok) return
          setCopied(true)
          if (copiedTimer.current) window.clearTimeout(copiedTimer.current)
          copiedTimer.current = window.setTimeout(() => {
            copiedTimer.current = 0
            setCopied(false)
          }, 1200)
        })
      }
      const Folder = primitives.IconFolderCloseRegular
      const chip = h('span', {
        key: 'chip',
        ref: anchor,
        style: CHIP,
        role: 'button',
        tabIndex: 0,
        title: copy.copyPath,
        onMouseEnter: open,
        onMouseLeave: () => setTip(null),
        onClick: copyPath,
        onKeyDown: (event) => {
          if (event.key !== 'Enter' && event.key !== ' ') return
          event.preventDefault()
          copyPath()
        },
        'aria-label': `${copy.workspace}: ${info.title}`,
      }, [
        h('span', { key: 'icon', style: ICON }, Folder ? h(Folder, { size: 14 }) : null),
        h('span', { key: 'label', style: LABEL }, copied ? copy.copied : info.title),
      ])
      if (!tip || !reactDom?.createPortal) return chip
      return h(React.Fragment, null, [
        chip,
        reactDom.createPortal(
          h('span', {
            key: 'tip',
            role: 'tooltip',
            style: { ...TIP, left: tip.left, top: tip.top, transform: tip.transform },
          }, [
            h('span', { key: 'name', style: { display: 'block' } }, info.title),
            info.path ? h('span', { key: 'path', style: TIP_PATH }, info.path) : null,
          ]),
          document.body,
        ),
      ])
    }

    /* ── plugin ─────────────────────────────────────────────────────────────── */

    let localeService

    function install(ctx) {
      localeService = ctx.get('locale')
      let unregister = null
      const disposeInject = ctx.slots.inject('conversation.input.left', () => {
        unregister = ctx.slots.register({
          name: 'conversation.input.left',
          id: 'session-workspace',
          order: 10,
          inject: (sessionId, actions) => ({ sessionId, locale: localeService, actions }),
        }, WorkspaceChip)
        return unregister
      })
      console.info('[dsh-awesome-workspace-ux] composer: workspace chip installed in the tool row')
      return () => {
        try {
          if (typeof unregister === 'function') unregister()
        } catch {
          // Already gone.
        }
        try {
          if (typeof disposeInject === 'function') disposeInject()
        } catch {
          // Already gone.
        }
      }
    }

    const plugin = {
      name: 'dsh-composer-context',
      inject: ['slots', 'sessions', 'workspaces', 'locale'],
      apply(ctx) {
        try {
          return install(ctx)
        } catch (error) {
          console.error('[dsh-awesome-workspace-ux] composer install failed', error)
          return undefined
        }
      },
    }

    // Published at load time so the harness can test the chip logic without a
    // live renderer; harmless in the browser.
    if (typeof window !== 'undefined') {
      window.__dshComposerContext = { baseName, pick, copyText }
    }

    return plugin
  },
})
