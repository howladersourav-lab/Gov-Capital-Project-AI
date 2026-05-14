import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Pencil, Trash2, Check, X, Search, ChevronDown, FileText } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

interface MDEntry {
  id: number;
  category: string;
  code: string;
  label: string;
  description: string | null;
  metadata: Record<string, unknown> | null;
  isActive: boolean;
  sortOrder: number;
  createdAt: string;
}

const CATEGORIES = [
  { key: "implementing_agency", label: "Implementing Agencies", isTemplate: false },
  { key: "sector", label: "Sectors", isTemplate: false },
  { key: "funding_source", label: "Funding Sources", isTemplate: false },
  { key: "currency", label: "Currencies", isTemplate: false },
  { key: "risk_category", label: "Risk Categories", isTemplate: false },
  { key: "procurement_method", label: "Procurement Methods", isTemplate: false },
  { key: "country", label: "Countries / Regions", isTemplate: false },
  { key: "tender_template", label: "Tender Templates", isTemplate: true },
];

async function fetchMD(category?: string): Promise<MDEntry[]> {
  const url = category ? `${BASE}/api/master-data?category=${category}` : `${BASE}/api/master-data`;
  const res = await fetch(url);
  if (!res.ok) throw new Error("Failed to load");
  return res.json();
}

async function saveMD(data: { category: string; code: string; label: string; description?: string; metadata?: unknown; sortOrder?: number }): Promise<MDEntry> {
  const res = await fetch(`${BASE}/api/master-data`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
  if (!res.ok) throw new Error("Failed to save");
  return res.json();
}

async function updateMD(id: number, data: Partial<MDEntry & { metadata?: unknown }>): Promise<MDEntry> {
  const res = await fetch(`${BASE}/api/master-data/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
  if (!res.ok) throw new Error("Failed to update");
  return res.json();
}

async function deleteMD(id: number): Promise<void> {
  await fetch(`${BASE}/api/master-data/${id}`, { method: "DELETE" });
}

export default function MasterData() {
  const { isRole } = useAuth();
  const qc = useQueryClient();
  const [activeCategory, setActiveCategory] = useState(CATEGORIES[0].key);
  const [search, setSearch] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [form, setForm] = useState({ code: "", label: "", description: "", sortOrder: "0", content: "" });
  const [editForm, setEditForm] = useState({ label: "", description: "", sortOrder: "0", content: "" });
  const [expandedTemplate, setExpandedTemplate] = useState<number | null>(null);

  const activeCat = CATEGORIES.find(c => c.key === activeCategory);
  const isTemplateCat = activeCat?.isTemplate ?? false;

  const { data = [], isLoading } = useQuery<MDEntry[]>({
    queryKey: ["master-data", activeCategory],
    queryFn: () => fetchMD(activeCategory),
  });

  const addMutation = useMutation({
    mutationFn: saveMD,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["master-data"] }); setShowAdd(false); setForm({ code: "", label: "", description: "", sortOrder: "0", content: "" }); },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: Partial<MDEntry & { metadata?: unknown }> }) => updateMD(id, data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["master-data"] }); setEditId(null); },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteMD,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["master-data"] }),
  });

  const filtered = data.filter(d =>
    d.label.toLowerCase().includes(search.toLowerCase()) ||
    d.code.toLowerCase().includes(search.toLowerCase()) ||
    (d.description ?? "").toLowerCase().includes(search.toLowerCase())
  );

  const isAdmin = isRole("admin");
  const catLabel = activeCat?.label ?? activeCategory;

  function handleAddSave() {
    if (isTemplateCat) {
      addMutation.mutate({
        category: activeCategory,
        code: form.code,
        label: form.label,
        description: form.description || undefined,
        metadata: form.content ? { content: form.content } : undefined,
        sortOrder: parseInt(form.sortOrder),
      });
    } else {
      addMutation.mutate({
        category: activeCategory,
        code: form.code,
        label: form.label,
        description: form.description || undefined,
        sortOrder: parseInt(form.sortOrder),
      });
    }
  }

  function handleEditSave(row: MDEntry) {
    if (isTemplateCat) {
      updateMutation.mutate({ id: row.id, data: { label: editForm.label, description: editForm.description || null, sortOrder: parseInt(editForm.sortOrder), metadata: { ...(row.metadata ?? {}), content: editForm.content } } as Partial<MDEntry & { metadata: unknown }> });
    } else {
      updateMutation.mutate({ id: row.id, data: { label: editForm.label, description: editForm.description || null, sortOrder: parseInt(editForm.sortOrder) } as Partial<MDEntry> });
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Master Data</h1>
          <p className="text-muted-foreground text-sm mt-0.5">Manage reference data used across the platform</p>
        </div>
        {isAdmin && (
          <button onClick={() => setShowAdd(true)}
            className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors">
            <Plus className="w-4 h-4" /> Add Entry
          </button>
        )}
      </div>

      <div className="flex gap-4">
        {/* Sidebar categories */}
        <aside className="w-56 flex-shrink-0">
          <div className="bg-card border border-border rounded-xl overflow-hidden">
            <p className="px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider border-b border-border">Categories</p>
            {CATEGORIES.map(cat => (
              <button key={cat.key} onClick={() => { setActiveCategory(cat.key); setSearch(""); setShowAdd(false); setEditId(null); }}
                className={`w-full text-left px-4 py-2.5 text-sm transition-colors flex items-center justify-between group ${activeCategory === cat.key ? "bg-primary text-primary-foreground font-medium" : "text-foreground hover:bg-muted"}`}>
                <span className="flex items-center gap-2">
                  {cat.isTemplate && <FileText className="w-3.5 h-3.5 opacity-70" />}
                  {cat.label}
                </span>
                <ChevronDown className="w-3.5 h-3.5 opacity-50 -rotate-90" />
              </button>
            ))}
          </div>
        </aside>

        {/* Main content */}
        <div className="flex-1 space-y-4">
          {/* Search bar */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input value={search} onChange={e => setSearch(e.target.value)}
              placeholder={`Search ${catLabel.toLowerCase()}…`}
              className="w-full pl-9 pr-4 py-2.5 border border-border bg-card rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-ring" />
          </div>

          {/* Add form */}
          {showAdd && isAdmin && (
            <div className="bg-card border border-primary/30 rounded-xl p-4 shadow-sm">
              <p className="text-sm font-semibold text-foreground mb-3">New {catLabel} Entry</p>
              <div className="grid grid-cols-2 gap-3 mb-3">
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">Code *</label>
                  <input value={form.code} onChange={e => setForm(f => ({ ...f, code: e.target.value }))}
                    placeholder={isTemplateCat ? "e.g. ROAD-NIT-01" : "e.g. FMWH"}
                    className="w-full px-3 py-2 border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-ring" />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">Label *</label>
                  <input value={form.label} onChange={e => setForm(f => ({ ...f, label: e.target.value }))}
                    placeholder={isTemplateCat ? "e.g. Road Works NIT Template" : "e.g. Fed. Min. of Works"}
                    className="w-full px-3 py-2 border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-ring" />
                </div>
                <div className="col-span-2">
                  <label className="text-xs text-muted-foreground mb-1 block">Description</label>
                  <input value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                    placeholder={isTemplateCat ? "e.g. Standard template for road construction works" : "Optional description"}
                    className="w-full px-3 py-2 border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-ring" />
                </div>
                {isTemplateCat && (
                  <div className="col-span-2">
                    <label className="text-xs text-muted-foreground mb-1 block">Template Content (standard clauses, BoQ format, evaluation criteria)</label>
                    <textarea value={form.content} onChange={e => setForm(f => ({ ...f, content: e.target.value }))}
                      rows={10}
                      placeholder={"Enter the standard NIT template clauses here. This will be appended to the AI-generated NIT as Section 7 — Organisation Standard Clauses.\n\nExample:\n\nSECTION A — SPECIAL CONDITIONS\n1. All works to comply with IS:456-2000...\n\nSECTION B — BILL OF QUANTITIES FORMAT\n..."}
                      className="w-full px-3 py-2 border border-border rounded-lg text-xs font-mono resize-y focus:outline-none focus:ring-2 focus:ring-ring" />
                  </div>
                )}
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">Sort Order</label>
                  <input type="number" value={form.sortOrder} onChange={e => setForm(f => ({ ...f, sortOrder: e.target.value }))}
                    className="w-full px-3 py-2 border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-ring" />
                </div>
              </div>
              <div className="flex gap-2">
                <button onClick={handleAddSave}
                  disabled={!form.code || !form.label || addMutation.isPending}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-primary text-primary-foreground rounded-lg text-xs font-medium disabled:opacity-50">
                  <Check className="w-3.5 h-3.5" /> Save
                </button>
                <button onClick={() => setShowAdd(false)} className="flex items-center gap-1.5 px-3 py-1.5 border border-border rounded-lg text-xs text-muted-foreground hover:bg-muted">
                  <X className="w-3.5 h-3.5" /> Cancel
                </button>
              </div>
            </div>
          )}

          {/* Template category — card view */}
          {isTemplateCat ? (
            <div className="space-y-3">
              {isLoading ? (
                <div className="p-8 text-center text-muted-foreground text-sm">Loading…</div>
              ) : filtered.length === 0 ? (
                <div className="bg-card border border-border rounded-xl p-8 text-center text-muted-foreground text-sm">
                  No templates yet. {isAdmin && "Click 'Add Entry' to create a standard NIT template that will appear as an option when creating tenders."}
                </div>
              ) : (
                filtered.map(row => {
                  const content = (row.metadata as Record<string, unknown> | null)?.content as string | undefined;
                  const isExpanded = expandedTemplate === row.id;
                  const isEditing = editId === row.id;
                  return (
                    <div key={row.id} className="bg-card border border-border rounded-xl overflow-hidden">
                      <div className="px-4 py-3 flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3 flex-1 min-w-0">
                          <div className="mt-0.5 w-8 h-8 rounded-lg bg-blue-100 dark:bg-blue-900 flex items-center justify-center flex-shrink-0">
                            <FileText className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                          </div>
                          <div className="flex-1 min-w-0">
                            {isEditing ? (
                              <input value={editForm.label} onChange={e => setEditForm(f => ({ ...f, label: e.target.value }))}
                                className="w-full px-2 py-1 border border-border rounded text-sm font-semibold mb-1 focus:outline-none focus:ring-1 focus:ring-ring" />
                            ) : (
                              <p className="text-sm font-semibold text-foreground">{row.label}</p>
                            )}
                            <div className="flex items-center gap-2 mt-0.5">
                              <span className="text-xs font-mono bg-muted px-1.5 py-0.5 rounded">{row.code}</span>
                              {isEditing ? (
                                <input value={editForm.description} onChange={e => setEditForm(f => ({ ...f, description: e.target.value }))}
                                  placeholder="Description"
                                  className="flex-1 px-2 py-1 border border-border rounded text-xs focus:outline-none focus:ring-1 focus:ring-ring" />
                              ) : (
                                row.description && <span className="text-xs text-muted-foreground">{row.description}</span>
                              )}
                            </div>
                            <p className="text-xs text-muted-foreground mt-1">
                              {content ? `${content.length} chars · ${content.split("\n").length} lines` : "No content yet"}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 flex-shrink-0">
                          {isEditing ? (
                            <>
                              <button onClick={() => handleEditSave(row)} className="p-1.5 rounded hover:bg-green-100 text-green-600" title="Save">
                                <Check className="w-3.5 h-3.5" />
                              </button>
                              <button onClick={() => setEditId(null)} className="p-1.5 rounded hover:bg-muted text-muted-foreground" title="Cancel">
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </>
                          ) : (
                            <>
                              {content && (
                                <button onClick={() => setExpandedTemplate(isExpanded ? null : row.id)}
                                  className="px-2 py-1 rounded text-xs border border-border hover:bg-muted">
                                  {isExpanded ? "Collapse" : "Preview"}
                                </button>
                              )}
                              {isAdmin && (
                                <>
                                  <button onClick={() => { setEditId(row.id); setEditForm({ label: row.label, description: row.description ?? "", sortOrder: String(row.sortOrder), content: content ?? "" }); setExpandedTemplate(row.id); }}
                                    className="p-1.5 rounded hover:bg-blue-100 text-blue-600" title="Edit">
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                  <button onClick={() => deleteMutation.mutate(row.id)}
                                    className="p-1.5 rounded hover:bg-red-100 text-red-500" title="Delete">
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </>
                              )}
                            </>
                          )}
                        </div>
                      </div>
                      {/* Content editor / preview */}
                      {(isExpanded || isEditing) && (
                        <div className="border-t border-border px-4 py-3 bg-muted/20">
                          {isEditing ? (
                            <>
                              <label className="text-xs font-medium text-muted-foreground mb-2 block">Template Content</label>
                              <textarea value={editForm.content} onChange={e => setEditForm(f => ({ ...f, content: e.target.value }))}
                                rows={14}
                                className="w-full px-3 py-2 border border-border rounded-lg text-xs font-mono resize-y focus:outline-none focus:ring-2 focus:ring-ring bg-background"
                                placeholder="Enter standard NIT clauses..." />
                            </>
                          ) : (
                            <>
                              <p className="text-xs text-muted-foreground mb-2 font-medium">Template Preview</p>
                              <pre className="text-xs font-mono whitespace-pre-wrap text-foreground/80 max-h-64 overflow-y-auto">{content}</pre>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          ) : (
            /* Standard table for non-template categories */
            <div className="bg-card border border-border rounded-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-border flex items-center justify-between">
                <p className="text-sm font-semibold text-foreground">{catLabel}</p>
                <span className="text-xs text-muted-foreground">{filtered.length} entries</span>
              </div>
              {isLoading ? (
                <div className="p-8 text-center text-muted-foreground text-sm">Loading…</div>
              ) : filtered.length === 0 ? (
                <div className="p-8 text-center text-muted-foreground text-sm">No entries found. {isAdmin && "Use 'Add Entry' to create one."}</div>
              ) : (
                <table className="w-full">
                  <thead className="bg-muted/40">
                    <tr>
                      {["Code", "Label", "Description", "Order", "Status", ...(isAdmin ? ["Actions"] : [])].map(h => (
                        <th key={h} className="px-4 py-2.5 text-left text-xs font-semibold text-muted-foreground">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((row, i) => (
                      <tr key={row.id} className={`border-t border-border/60 ${i % 2 === 0 ? "bg-card" : "bg-muted/20"}`}>
                        <td className="px-4 py-3">
                          <span className="text-xs font-mono bg-muted px-2 py-0.5 rounded text-foreground">{row.code}</span>
                        </td>
                        <td className="px-4 py-3">
                          {editId === row.id ? (
                            <input value={editForm.label} onChange={e => setEditForm(f => ({ ...f, label: e.target.value }))}
                              className="w-full px-2 py-1 border border-border rounded text-sm focus:outline-none focus:ring-1 focus:ring-ring" />
                          ) : (
                            <span className="text-sm text-foreground font-medium">{row.label}</span>
                          )}
                        </td>
                        <td className="px-4 py-3 max-w-xs">
                          {editId === row.id ? (
                            <input value={editForm.description} onChange={e => setEditForm(f => ({ ...f, description: e.target.value }))}
                              className="w-full px-2 py-1 border border-border rounded text-sm focus:outline-none focus:ring-1 focus:ring-ring" />
                          ) : (
                            <span className="text-xs text-muted-foreground truncate block">{row.description ?? "—"}</span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          {editId === row.id ? (
                            <input type="number" value={editForm.sortOrder} onChange={e => setEditForm(f => ({ ...f, sortOrder: e.target.value }))}
                              className="w-16 px-2 py-1 border border-border rounded text-sm focus:outline-none focus:ring-1 focus:ring-ring" />
                          ) : (
                            <span className="text-xs text-muted-foreground">{row.sortOrder}</span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${row.isActive ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"}`}>
                            {row.isActive ? "Active" : "Inactive"}
                          </span>
                        </td>
                        {isAdmin && (
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-1.5">
                              {editId === row.id ? (
                                <>
                                  <button onClick={() => handleEditSave(row)}
                                    className="p-1 rounded hover:bg-green-100 text-green-600">
                                    <Check className="w-3.5 h-3.5" />
                                  </button>
                                  <button onClick={() => setEditId(null)} className="p-1 rounded hover:bg-muted text-muted-foreground">
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                </>
                              ) : (
                                <>
                                  <button onClick={() => { setEditId(row.id); setEditForm({ label: row.label, description: row.description ?? "", sortOrder: String(row.sortOrder), content: "" }); }}
                                    className="p-1 rounded hover:bg-blue-100 text-blue-600">
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                  <button onClick={() => deleteMutation.mutate(row.id)}
                                    className="p-1 rounded hover:bg-red-100 text-red-500">
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
