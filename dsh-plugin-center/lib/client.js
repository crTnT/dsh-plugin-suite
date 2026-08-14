window.__ModuleLoader__.load({
  id: "dsh-plugin-center",
  factory: (require) => {
    const React = require("react")
    const e = React.createElement
    const { useEffect, useMemo, useState } = React
    const ROUTE = "/dsh-plugin-center/api"
    const text = {
      title: "\u6df1\u5ea6\u6c42\u7d22 Harness \u63d2\u4ef6\u4e2d\u5fc3",
      subtitle: "\u53d1\u73b0\u793e\u533a\u63d2\u4ef6\u3001\u67e5\u770b\u5df2\u5b89\u88c5\u63d2\u4ef6\u548c\u7ba1\u7406\u68c0\u67e5\u7b56\u7565",
    }
    const css = ".dsh-pc-root{display:flex;flex-direction:column;gap:14px;padding:4px 0 24px;color:var(--ds-text-0,#202124);font-size:13px}.dsh-pc-head{display:flex;align-items:center;justify-content:space-between;gap:12px}.dsh-pc-title{font-size:18px;font-weight:650}.dsh-pc-sub{color:var(--ds-text-2,#6b7280);margin-top:3px}.dsh-pc-actions{display:flex;gap:8px;flex-wrap:wrap}.dsh-pc-btn{border:1px solid var(--ds-border,#d8dce3);background:var(--ds-bg-1,#fff);color:inherit;border-radius:8px;padding:7px 11px;cursor:pointer}.dsh-pc-btn:hover{background:var(--ds-fill-1,#f1f3f5)}.dsh-pc-btn.primary{background:#3568d4;color:#fff;border-color:#3568d4}.dsh-pc-input{border:1px solid var(--ds-border,#d8dce3);border-radius:8px;padding:8px 10px;background:var(--ds-bg-1,#fff);color:inherit;min-width:190px}.dsh-pc-tabs{display:flex;gap:4px;border-bottom:1px solid var(--ds-border,#e2e5ea)}.dsh-pc-tab{border:0;background:none;padding:8px 10px;cursor:pointer;color:var(--ds-text-2,#68707b);border-bottom:2px solid transparent}.dsh-pc-tab.active{color:#3568d4;border-color:#3568d4}.dsh-pc-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:10px}.dsh-pc-card{border:1px solid var(--ds-border,#e1e4e9);border-radius:12px;padding:12px;background:var(--ds-bg-1,#fff);display:flex;flex-direction:column;gap:8px;min-height:150px}.dsh-pc-card h3{margin:0;font-size:14px}.dsh-pc-card p{margin:0;color:var(--ds-text-2,#68707b);line-height:1.45;flex:1}.dsh-pc-meta{display:flex;gap:8px;flex-wrap:wrap;color:var(--ds-text-2,#68707b);font-size:12px}.dsh-pc-row{display:flex;align-items:center;justify-content:space-between;gap:8px}.dsh-pc-badge{display:inline-flex;align-items:center;gap:4px;border-radius:999px;padding:2px 7px;background:#eaf1ff;color:#2459bd;font-size:11px}.dsh-pc-dot{display:inline-block;width:7px;height:7px;border-radius:50%;background:#e53d3d}.dsh-pc-empty{padding:24px;text-align:center;color:var(--ds-text-2,#68707b);border:1px dashed var(--ds-border,#d8dce3);border-radius:10px}.dsh-pc-error{padding:9px 10px;background:#fff1f1;color:#a52828;border-radius:8px}.dsh-pc-setting{display:flex;align-items:center;justify-content:space-between;gap:18px;padding:12px 0;border-bottom:1px solid var(--ds-border,#eceef1)}.dsh-pc-setting label{font-weight:600}.dsh-pc-setting small{display:block;color:var(--ds-text-2,#68707b);font-weight:400;margin-top:3px}.dsh-pc-check{width:18px;height:18px}"

    function installStyle() {
      if (document.getElementById("dsh-pc-style")) return
      const node = document.createElement("style")
      node.id = "dsh-pc-style"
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

    function PluginCenterView(props = {}) {
      const [tab, setTab] = useState(props.initialTab || "catalog")
      const [items, setItems] = useState([])
      const [status, setStatus] = useState(null)
      const [settings, setSettings] = useState(null)
      const [query, setQuery] = useState("")
      const [busy, setBusy] = useState(false)
      const [error, setError] = useState("")
      const [installing, setInstalling] = useState("")

      const load = async () => {
        setBusy(true)
        setError("")
        try {
          const [catalog, current] = await Promise.all([api("catalog"), api("status")])
          setItems(catalog.items || [])
          setStatus(current.status || null)
          setSettings(current.settings || null)
        } catch (caught) {
          setError(caught instanceof Error ? caught.message : String(caught))
        } finally {
          setBusy(false)
        }
      }
      useEffect(() => { installStyle(); void load() }, [])

      const installed = useMemo(() => new Map((status?.installed || []).map(item => [item.name, item])), [status])
      const updates = useMemo(() => new Map((status?.updates || []).map(item => [item.name, item])), [status])
      const filtered = useMemo(() => items.filter(item => `${item.name} ${item.description} ${item.owner}`.toLowerCase().includes(query.toLowerCase())), [items, query])

      const install = async item => {
        if (!window.confirm(`\u786e\u8ba4\u5b89\u88c5 ${item.name}\uff1f\n\u6765\u6e90\uff1a${item.spec}`)) return
        setInstalling(item.spec)
        setError("")
        try {
          await api("install", { body: { spec: item.spec } })
          window.alert("\u5b89\u88c5\u5b8c\u6210\uff0c\u91cd\u542f Harness \u540e\u751f\u6548")
          await load()
        } catch (caught) {
          setError(caught instanceof Error ? caught.message : String(caught))
        } finally {
          setInstalling("")
        }
      }

      const saveSettings = async patch => {
        try {
          const result = await api("settings", { body: { patch } })
          setSettings(result.settings)
        } catch (caught) {
          setError(caught instanceof Error ? caught.message : String(caught))
        }
      }

      const cards = filtered.map(item => {
        const current = installed.get(item.name)
        const update = updates.get(item.name)
        return e("div", { className: "dsh-pc-card", key: item.id },
          e("div", { className: "dsh-pc-row" }, e("h3", null, item.title || item.name), item.curated ? e("span", { className: "dsh-pc-badge" }, "\u793e\u533a\u7cbe\u9009") : null),
          e("p", null, item.description || "\u6682\u65e0\u7b80\u4ecb"),
          e("div", { className: "dsh-pc-meta" }, e("span", null, item.stars == null ? "\u2605 \u2014" : `\u2605 ${item.stars}`), e("span", null, item.owner || "\u793e\u533a"), current ? e("span", null, `\u5df2\u88c5 ${current.version}`) : null, update ? e("span", { className: "dsh-pc-badge" }, e("span", { className: "dsh-pc-dot" }), `\u6709\u66f4\u65b0 ${update.latest}`) : null),
          e("div", { className: "dsh-pc-row" }, e("a", { href: item.url, target: "_blank", rel: "noreferrer" }, "\u67e5\u770b\u6e90\u7801"), e("button", { className: "dsh-pc-btn primary", onClick: () => void install(item), disabled: installing === item.spec }, installing === item.spec ? "\u5b89\u88c5\u4e2d\u2026" : current ? "\u91cd\u65b0\u5b89\u88c5/\u66f4\u65b0" : "\u5b89\u88c5")),
        )
      })
      const installedCards = (status?.installed || []).map(item => e("div", { className: "dsh-pc-card", key: item.name }, e("h3", null, item.name), e("p", null, item.description || "\u6682\u65e0\u63cf\u8ff0"), e("div", { className: "dsh-pc-meta" }, e("span", null, `\u5f53\u524d ${item.version}`), e("span", null, item.source === "local" ? "\u672c\u5730\u5f00\u53d1\u7248" : "npm"), item.updateSupported ? e("span", null, updates.has(item.name) ? `\u6700\u65b0 ${updates.get(item.name).latest}` : "\u5df2\u662f\u6700\u65b0") : e("span", null, "\u8df3\u8fc7\u5728\u7ebf\u66f4\u65b0"))))
      const settingsView = settings ? e("div", null, e("div", { className: "dsh-pc-setting" }, e("div", null, e("label", null, "\u81ea\u52a8\u68c0\u67e5\u66f4\u65b0"), e("small", null, "\u53ea\u81ea\u52a8\u68c0\u67e5\uff0c\u4e0d\u4f1a\u81ea\u52a8\u4fee\u6539\u672c\u5730\u63d2\u4ef6")), e("input", { className: "dsh-pc-check", type: "checkbox", checked: settings.autoCheck !== false, onChange: event => void saveSettings({ autoCheck: event.currentTarget.checked }) })), e("div", { className: "dsh-pc-setting" }, e("div", null, e("label", null, "\u68c0\u67e5\u95f4\u9694"), e("small", null, "\u540e\u53f0\u68c0\u67e5\u7684\u6700\u5c0f\u95f4\u9694\uff0c\u5355\u4f4d\u4e3a\u5c0f\u65f6")), e("input", { className: "dsh-pc-input", type: "number", min: 1, max: 168, value: settings.checkIntervalHours, onChange: event => void saveSettings({ checkIntervalHours: Number(event.currentTarget.value) }) })), e("div", { className: "dsh-pc-setting" }, e("div", null, e("label", null, "\u66f4\u65b0\u901a\u9053"), e("small", null, "\u7a33\u5b9a\u7248\u4f7f\u7528 latest\uff0c\u6d4b\u8bd5\u7248\u4f7f\u7528 npm next \u6807\u7b7e")), e("select", { className: "dsh-pc-input", value: settings.updateChannel || "stable", onChange: event => void saveSettings({ updateChannel: event.currentTarget.value }) }, e("option", { value: "stable" }, "\u7a33\u5b9a\u7248"), e("option", { value: "beta" }, "\u6d4b\u8bd5\u7248"))), e("div", { className: "dsh-pc-setting" }, e("div", null, e("label", null, "\u5f53\u524d profile"), e("small", null, "\u7b2c\u4e00\u7248\u9ed8\u8ba4\u7ba1\u7406 web profile")), e("span", { className: "dsh-pc-badge" }, settings.profile || "web"))) : null

      return e("div", { className: "dsh-pc-root" },
        e("div", { className: "dsh-pc-head" }, e("div", null, e("div", { className: "dsh-pc-title" }, text.title), e("div", { className: "dsh-pc-sub" }, text.subtitle)), e("div", { className: "dsh-pc-actions" }, e("button", { className: "dsh-pc-btn", onClick: () => void load(), disabled: busy }, busy ? "\u68c0\u67e5\u4e2d\u2026" : "\u5237\u65b0"))),
        error ? e("div", { className: "dsh-pc-error" }, error) : null,
        e("div", { className: "dsh-pc-tabs" }, [["catalog", "\u793e\u533a\u63d2\u4ef6"], ["installed", `\u5df2\u5b89\u88c5\uff08${installed.size}\uff09`], ["settings", "\u8bbe\u7f6e"]].map(([id, label]) => e("button", { key: id, className: `dsh-pc-tab ${tab === id ? "active" : ""}`, onClick: () => setTab(id) }, label))),
        tab === "catalog" ? e(React.Fragment, null, e("input", { className: "dsh-pc-input", value: query, onChange: event => setQuery(event.currentTarget.value), placeholder: "\u641c\u7d22\u63d2\u4ef6\u540d\u79f0\u3001\u4f5c\u8005\u6216\u529f\u80fd\u2026" }), e("div", { className: "dsh-pc-grid" }, cards), filtered.length === 0 ? e("div", { className: "dsh-pc-empty" }, "\u6ca1\u6709\u5339\u914d\u7684\u63d2\u4ef6") : null) : null,
        tab === "installed" ? e("div", { className: "dsh-pc-grid" }, installedCards) : null,
        tab === "settings" ? settingsView : null,
        e("div", { className: "dsh-pc-sub" }, status ? `\u4e0a\u6b21\u68c0\u67e5\uff1a${new Date(status.checkedAt).toLocaleString()} \u00b7 \u5f53\u524d profile\uff1a${settings?.profile || "web"}` : "\u6b63\u5728\u8bfb\u53d6\u63d2\u4ef6\u76ee\u5f55\u2026"),
      )
    }

    function icon() { return e("span", { style: { fontSize: 16 } }, "\ud83e\udde9") }
    function apply(ctx) {
      ctx.effect(() => ctx.betterSidebar.registerTab({ id: "dsh-plugin-center:center", title: "\u63d2\u4ef6\u4e2d\u5fc3", order: 235, single: true, icon, component: props => e(PluginCenterView, { ...props, initialTab: "catalog" }) }), "dsh-plugin-center: sidebar tab")
      ctx.slots.inject("settings.section", () => ctx.slots.register({ name: "settings.section", id: "dsh-plugin-center", order: 120, label: () => "\u63d2\u4ef6\u4e2d\u5fc3", inject: () => ({}) }, PluginCenterView))
    }
    return { inject: ["slots", "betterSidebar"], apply }
  },
})
