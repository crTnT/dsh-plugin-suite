window.__ModuleLoader__.load({
  id: "dsh-plugin-updater",
  factory: (require) => {
    const React = require("react")
    const e = React.createElement
    const { useEffect, useMemo, useState } = React
    const ROUTE = "/dsh-plugin-updater/api"
    const words = {
      title: "\u63d2\u4ef6\u66f4\u65b0\u4e2d\u5fc3",
      subtitle: "\u53ea\u68c0\u67e5\u548c\u624b\u52a8\u66f4\u65b0\uff0c\u4e0d\u4f1a\u5728\u540e\u53f0\u9759\u9ed8\u4fee\u6539\u63d2\u4ef6",
    }
    const css = ".dsh-pu-root{display:flex;flex-direction:column;gap:14px;padding:4px 0 24px;color:var(--ds-text-0,#202124);font-size:13px}.dsh-pu-head{display:flex;align-items:center;justify-content:space-between;gap:12px}.dsh-pu-title{font-size:18px;font-weight:650}.dsh-pu-sub{color:var(--ds-text-2,#6b7280);margin-top:3px}.dsh-pu-actions{display:flex;gap:8px;flex-wrap:wrap}.dsh-pu-btn{border:1px solid var(--ds-border,#d8dce3);background:var(--ds-bg-1,#fff);color:inherit;border-radius:8px;padding:7px 11px;cursor:pointer}.dsh-pu-btn:hover{background:var(--ds-fill-1,#f1f3f5)}.dsh-pu-btn.primary{background:#3568d4;color:#fff;border-color:#3568d4}.dsh-pu-btn.danger{color:#ad2e2e}.dsh-pu-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:10px}.dsh-pu-card{border:1px solid var(--ds-border,#e1e4e9);border-radius:12px;padding:12px;background:var(--ds-bg-1,#fff);display:flex;flex-direction:column;gap:8px}.dsh-pu-card h3{margin:0;font-size:14px}.dsh-pu-card p{margin:0;color:var(--ds-text-2,#68707b);line-height:1.45}.dsh-pu-row{display:flex;align-items:center;justify-content:space-between;gap:8px}.dsh-pu-meta{display:flex;gap:8px;flex-wrap:wrap;color:var(--ds-text-2,#68707b);font-size:12px}.dsh-pu-badge{display:inline-flex;align-items:center;gap:4px;border-radius:999px;padding:2px 7px;background:#fff0f0;color:#b32929;font-size:11px}.dsh-pu-dot{display:inline-block;width:7px;height:7px;border-radius:50%;background:#e53d3d}.dsh-pu-empty{padding:24px;text-align:center;color:var(--ds-text-2,#68707b);border:1px dashed var(--ds-border,#d8dce3);border-radius:10px}.dsh-pu-error{padding:9px 10px;background:#fff1f1;color:#a52828;border-radius:8px}.dsh-pu-setting{display:flex;align-items:center;justify-content:space-between;gap:18px;padding:12px 0;border-bottom:1px solid var(--ds-border,#eceef1)}.dsh-pu-setting label{font-weight:600}.dsh-pu-setting small{display:block;color:var(--ds-text-2,#68707b);font-weight:400;margin-top:3px}.dsh-pu-check{width:18px;height:18px}"

    function installStyle() {
      if (document.getElementById("dsh-pu-style")) return
      const node = document.createElement("style")
      node.id = "dsh-pu-style"
      node.textContent = css
      document.head.appendChild(node)
    }

    async function api(action, options = {}) {
      const body = options.body
      const response = await fetch(`${ROUTE}?action=${encodeURIComponent(action)}`, {
        method: body ? "POST" : "GET",
        cache: "no-store",
        headers: body ? { "content-type": "application/json" } : undefined,
        body: body ? JSON.stringify({ action, ...body }) : undefined,
      })
      const result = await response.json()
      if (!result.ok) throw new Error(result.error || `\u8bf7\u6c42\u5931\u8d25\uff08${response.status}\uff09`)
      return result
    }

    function setBadge(count) {
      const value = String(Math.max(0, count || 0))
      localStorage.setItem("dsh-plugin-updater:count", value)
      window.dispatchEvent(new Event("dsh-plugin-updater:changed"))
    }

    function startBackgroundCheck() {
      let stopped = false
      let timer
      const run = async () => {
        try {
          const result = await api("status")
          setBadge((result.status?.updates || []).length)
          if (result.settings?.autoCheck === false) return
          const hours = Number(result.settings?.checkIntervalHours || 6)
          if (!stopped) timer = setTimeout(run, Math.max(1, Math.min(168, hours)) * 60 * 60 * 1000)
        } catch {
          if (!stopped) timer = setTimeout(run, 30 * 60 * 1000)
        }
      }
      void run()
      return () => { stopped = true; if (timer) clearTimeout(timer) }
    }

    function PluginUpdaterView() {
      const [status, setStatus] = useState(null)
      const [settings, setSettings] = useState(null)
      const [backups, setBackups] = useState([])
      const [busy, setBusy] = useState(false)
      const [updating, setUpdating] = useState("")
      const [error, setError] = useState("")
      const [health, setHealth] = useState(null)

      const load = async () => {
        setBusy(true)
        setError("")
        try {
          const [current, backupList] = await Promise.all([api("status"), api("backups")])
          setStatus(current.status || null)
          setSettings(current.settings || null)
          setBackups(backupList.backups || [])
          setBadge((current.status?.updates || []).length)
        } catch (caught) {
          setError(caught instanceof Error ? caught.message : String(caught))
        } finally {
          setBusy(false)
        }
      }
      useEffect(() => { installStyle(); void load(); const timer = setInterval(() => void load(), 300000); return () => clearInterval(timer) }, [])

      const updates = useMemo(() => status?.updates || [], [status])
      const saveSettings = async patch => {
        try {
          const result = await api("settings", { body: { patch } })
          setSettings(result.settings)
        } catch (caught) {
          setError(caught instanceof Error ? caught.message : String(caught))
        }
      }
      const update = async name => {
        if (!window.confirm(`\u786e\u8ba4\u66f4\u65b0 ${name}\uff1f\u66f4\u65b0\u524d\u4f1a\u81ea\u52a8\u5907\u4efd profile\u3002`)) return
        setUpdating(name)
        setError("")
        try {
          const result = await api("update", { body: { name } })
          if (result.result?.error) setError(`${name} \u66f4\u65b0\u5931\u8d25\uff1a${result.result.error}`)
          else { window.alert(result.result?.updated ? `${name} \u5df2\u66f4\u65b0\uff0c\u91cd\u542f Harness \u540e\u751f\u6548` : `${name} \u5f53\u524d\u5df2\u662f\u6700\u65b0`); await load() }
        } catch (caught) {
          setError(caught instanceof Error ? caught.message : String(caught))
        } finally {
          setUpdating("")
        }
      }
      const updateAll = async () => {
        if (updates.length === 0 || !window.confirm(`\u786e\u8ba4\u66f4\u65b0 ${updates.length} \u4e2a\u63d2\u4ef6\uff1f\u6bcf\u4e2a\u63d2\u4ef6\u90fd\u4f1a\u5355\u72ec\u5907\u4efd\u3002`)) return
        for (const item of updates) await update(item.name)
        await load()
      }
      const rollback = async id => {
        if (!window.confirm("\u786e\u8ba4\u4ece\u8be5\u5907\u4efd\u6062\u590d\uff1f\u6062\u590d\u540e\u9700\u8981\u91cd\u542f Harness\u3002")) return
        try { await api("rollback", { body: { id } }); window.alert("\u5907\u4efd\u5df2\u6062\u590d\uff0c\u8bf7\u91cd\u542f Harness"); await load() }
        catch (caught) { setError(caught instanceof Error ? caught.message : String(caught)) }
      }
      const inspectHealth = async () => {
        try { const result = await api("health"); setHealth(result.health) }
        catch (caught) { setError(caught instanceof Error ? caught.message : String(caught)) }
      }

      const updateCards = updates.map(item => e("div", { className: "dsh-pu-card", key: item.name }, e("div", { className: "dsh-pu-row" }, e("h3", null, item.name), e("span", { className: "dsh-pu-badge" }, e("span", { className: "dsh-pu-dot" }), "\u6709\u66f4\u65b0")), e("p", null, item.description || "\u793e\u533a\u63d2\u4ef6"), e("div", { className: "dsh-pu-meta" }, e("span", null, `${item.version} \u2192 ${item.latest}`), e("span", null, item.source)), e("button", { className: "dsh-pu-btn primary", onClick: () => void update(item.name), disabled: Boolean(updating) }, updating === item.name ? "\u66f4\u65b0\u4e2d\u2026" : "\u66f4\u65b0\u6b64\u63d2\u4ef6")))
      const backupCards = backups.slice(0, 8).map(item => e("div", { className: "dsh-pu-row", key: item.id }, e("span", { className: "dsh-pu-sub" }, item.id), e("button", { className: "dsh-pu-btn danger", onClick: () => void rollback(item.id) }, "\u56de\u6eda\u5230\u6b64\u5907\u4efd")))

      return e("div", { className: "dsh-pu-root" },
        e("div", { className: "dsh-pu-head" }, e("div", null, e("div", { className: "dsh-pu-title" }, words.title), e("div", { className: "dsh-pu-sub" }, words.subtitle)), e("div", { className: "dsh-pu-actions" }, e("button", { className: "dsh-pu-btn", onClick: () => void load(), disabled: busy }, busy ? "\u68c0\u67e5\u4e2d\u2026" : "\u68c0\u67e5\u66f4\u65b0"), e("button", { className: "dsh-pu-btn primary", onClick: () => void updateAll(), disabled: updates.length === 0 || Boolean(updating) }, "\u5168\u90e8\u66f4\u65b0"))),
        error ? e("div", { className: "dsh-pu-error" }, error) : null,
        e("div", { className: "dsh-pu-row" }, e("span", null, updates.length ? e("span", { className: "dsh-pu-badge" }, e("span", { className: "dsh-pu-dot" }), `${updates.length} \u4e2a\u66f4\u65b0\u53ef\u7528`) : "\u5f53\u524d\u6ca1\u6709\u53ef\u7528\u66f4\u65b0"), status ? e("span", { className: "dsh-pu-sub" }, `\u4e0a\u6b21\u68c0\u67e5\uff1a${new Date(status.checkedAt).toLocaleString()}`) : null),
        updates.length ? e("div", { className: "dsh-pu-grid" }, updateCards) : e("div", { className: "dsh-pu-empty" }, "\u6ca1\u6709\u53d1\u73b0\u53ef\u66f4\u65b0\u7684 npm \u63d2\u4ef6\u3002\u672c\u5730 link \u63d2\u4ef6\u4f1a\u8df3\u8fc7\u5728\u7ebf\u66f4\u65b0\u3002"),
        e("div", { className: "dsh-pu-setting" }, e("div", null, e("label", null, "\u81ea\u52a8\u68c0\u67e5\u66f4\u65b0"), e("small", null, "\u81ea\u52a8\u8054\u7f51\u68c0\u67e5\uff0c\u4f46\u5fc5\u987b\u7531\u4f60\u70b9\u51fb\u66f4\u65b0")), e("input", { className: "dsh-pu-check", type: "checkbox", checked: settings?.autoCheck !== false, onChange: event => void saveSettings({ autoCheck: event.currentTarget.checked }) })),
        e("div", { className: "dsh-pu-actions" }, e("button", { className: "dsh-pu-btn", onClick: () => void inspectHealth() }, "\u8fd0\u884c\u5065\u5eb7\u68c0\u67e5"), health ? e("span", { className: "dsh-pu-sub" }, health.ok ? `\u5065\u5eb7\uff1a${health.installedCount} \u4e2a\u63d2\u4ef6\u6b63\u5e38` : `\u53d1\u73b0 ${health.broken.length} \u4e2a\u5f02\u5e38\u63d2\u4ef6`) : null),
        backups.length ? e("div", { className: "dsh-pu-card" }, e("h3", null, "\u66f4\u65b0\u5907\u4efd\uff08\u6700\u8fd1 8 \u4e2a\uff09"), backupCards) : null,
      )
    }

    function icon() {
      const count = Number(localStorage.getItem("dsh-plugin-updater:count") || 0)
      return e("span", { style: { position: "relative", fontSize: 16 } }, "\ud83d\udd04", count > 0 ? e("span", { style: { position: "absolute", right: -5, top: -3, width: 7, height: 7, borderRadius: "50%", background: "#e53d3d" } }) : null)
    }

    function apply(ctx) {
      ctx.effect(() => { installStyle(); return startBackgroundCheck() }, "dsh-plugin-updater: background update check")
      ctx.effect(() => ctx.betterSidebar.registerTab({ id: "dsh-plugin-updater:updates", title: "\u63d2\u4ef6\u66f4\u65b0", order: 240, single: true, icon, component: props => e(PluginUpdaterView, props) }), "dsh-plugin-updater: sidebar tab")
      ctx.slots.inject("settings.section", () => ctx.slots.register({ name: "settings.section", id: "dsh-plugin-updater", order: 121, label: () => { const count = Number(localStorage.getItem("dsh-plugin-updater:count") || 0); return count > 0 ? `\u63d2\u4ef6\u66f4\u65b0 \u25cf\uff08${count}\uff09` : "\u63d2\u4ef6\u66f4\u65b0" }, inject: () => ({}) }, PluginUpdaterView))
    }
    return { inject: ["slots", "betterSidebar"], apply }
  },
})
