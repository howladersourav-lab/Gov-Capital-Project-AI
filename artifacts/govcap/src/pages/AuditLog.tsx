import { useState } from "react";
import { useListAuditLogs, useSearchKnowledgeBase, getListAuditLogsQueryKey, getSearchKnowledgeBaseQueryKey } from "@workspace/api-client-react";
import { Search, Shield, BookOpen, Sparkles } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatDistanceToNow } from "date-fns";

export default function AuditLog() {
  const [auditFilter, setAuditFilter] = useState("");
  const [kbSearch, setKbSearch] = useState("");
  const [kbQuery, setKbQuery] = useState("");

  const { data: logs, isLoading: loadingLogs } = useListAuditLogs(
    auditFilter ? { action: auditFilter } : undefined
  );
  const { data: kbResults, isLoading: loadingKb } = useSearchKnowledgeBase(
    { q: kbQuery },
    { query: { enabled: kbQuery.length > 2, queryKey: getSearchKnowledgeBaseQueryKey({ q: kbQuery }) } }
  );

  const actionColors: Record<string, string> = {
    created: "text-blue-600 dark:text-blue-400",
    updated: "text-amber-600 dark:text-amber-400",
    approved: "text-green-600 dark:text-green-400",
    rejected: "text-red-600 dark:text-red-400",
    submitted: "text-teal-600 dark:text-teal-400",
    awarded: "text-purple-600 dark:text-purple-400",
    stage_advanced: "text-indigo-600 dark:text-indigo-400",
    initiated: "text-blue-600 dark:text-blue-400",
    evaluated: "text-amber-600 dark:text-amber-400",
  };

  return (
    <div className="max-w-5xl mx-auto space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Audit Trail &amp; Knowledge Base</h1>
        <p className="text-sm text-muted-foreground mt-1">Immutable audit log and semantic knowledge search</p>
      </div>

      <Tabs defaultValue="audit">
        <TabsList>
          <TabsTrigger value="audit" data-testid="tab-audit">
            <Shield className="w-3.5 h-3.5 mr-1.5" />
            Audit Trail
          </TabsTrigger>
          <TabsTrigger value="knowledge" data-testid="tab-knowledge">
            <BookOpen className="w-3.5 h-3.5 mr-1.5" />
            Knowledge Base
          </TabsTrigger>
        </TabsList>

        <TabsContent value="audit" className="space-y-4 mt-4">
          <div className="flex gap-3">
            <div className="relative flex-1 max-w-xs">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                data-testid="input-audit-filter"
                placeholder="Filter by action..."
                value={auditFilter}
                onChange={e => setAuditFilter(e.target.value)}
                className="pl-9"
              />
            </div>
          </div>

          {loadingLogs ? (
            <div className="space-y-2">{[...Array(8)].map((_, i) => <Skeleton key={i} className="h-14 w-full" />)}</div>
          ) : (logs ?? []).length === 0 ? (
            <Card>
              <CardContent className="py-12 flex flex-col items-center">
                <Shield className="w-10 h-10 text-muted-foreground/40 mb-3" />
                <p className="text-sm text-muted-foreground">No audit entries yet</p>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardContent className="p-0">
                <div className="divide-y divide-border">
                  {(logs ?? []).map(log => (
                    <div key={log.id} data-testid={`audit-entry-${log.id}`} className="flex items-start gap-4 px-5 py-3 hover:bg-accent/30 transition-colors">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className={`text-xs font-semibold uppercase ${actionColors[log.action] ?? "text-muted-foreground"}`}>{log.action}</span>
                          <span className="text-xs text-muted-foreground capitalize">{log.entity}</span>
                          {log.aiAttributed && (
                            <span className="inline-flex items-center gap-1 text-xs text-blue-600 dark:text-blue-400">
                              <Sparkles className="w-3 h-3" />
                              AI
                            </span>
                          )}
                        </div>
                        {log.detail && <p className="text-sm text-foreground mt-0.5 truncate">{log.detail}</p>}
                        <p className="text-xs text-muted-foreground mt-0.5">by {log.actor}</p>
                      </div>
                      <span className="text-xs text-muted-foreground flex-shrink-0 mt-0.5">
                        {formatDistanceToNow(new Date(log.createdAt), { addSuffix: true })}
                      </span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="knowledge" className="space-y-4 mt-4">
          <div className="flex gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                data-testid="input-knowledge-search"
                placeholder="Search project lessons, precedents..."
                value={kbSearch}
                onChange={e => setKbSearch(e.target.value)}
                onKeyDown={e => { if (e.key === "Enter") setKbQuery(kbSearch); }}
                className="pl-9"
              />
            </div>
          </div>
          <p className="text-xs text-muted-foreground">Press Enter to search. Closed projects feed the knowledge base for future appraisals and tender risk screening.</p>

          {kbQuery.length > 2 && (
            loadingKb ? (
              <div className="space-y-3">{[...Array(3)].map((_, i) => <Skeleton key={i} className="h-20 w-full" />)}</div>
            ) : (kbResults ?? []).length === 0 ? (
              <Card>
                <CardContent className="py-10 flex flex-col items-center">
                  <p className="text-sm text-muted-foreground">No knowledge entries match "{kbQuery}"</p>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-3">
                {(kbResults ?? []).map(entry => (
                  <Card key={entry.id} data-testid={`kb-entry-${entry.id}`}>
                    <CardContent className="py-4 px-5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex-1">
                          <p className="text-sm font-semibold text-foreground">{entry.title}</p>
                          <p className="text-sm text-muted-foreground mt-1">{entry.summary}</p>
                          {entry.tags && <p className="text-xs text-muted-foreground mt-2">Tags: {entry.tags}</p>}
                        </div>
                        <p className="text-xs text-muted-foreground flex-shrink-0">{formatDistanceToNow(new Date(entry.createdAt), { addSuffix: true })}</p>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )
          )}

          {kbQuery.length === 0 && (
            <Card>
              <CardContent className="py-16 flex flex-col items-center">
                <BookOpen className="w-10 h-10 text-muted-foreground/40 mb-3" />
                <p className="text-sm text-muted-foreground">Enter a search query to retrieve project knowledge</p>
                <p className="text-xs text-muted-foreground mt-1">Lessons learned, precedents, and appraisal notes from closed projects</p>
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
