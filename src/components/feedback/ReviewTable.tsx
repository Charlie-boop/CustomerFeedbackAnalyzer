import { useEffect, useMemo, useState } from "react";
import { Check, Plus, Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { matchesFilter } from "@/lib/analysis/analyze";
import type { AnalyzedReview, ReviewFilter, Sentiment } from "@/lib/analysis/types";
import { EMPTY_FILTER } from "@/lib/analysis/types";
import type { Patterns } from "@/lib/analysis/types";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { SENTIMENTS, SENTIMENT_LABEL, SentimentBadge, formatScore } from "./sentiment-ui";

const PAGE_SIZE = 25;

// Highlight only the typed search query; leave original review text untouched.
// Matching mirrors the case-insensitive substring search in matchesFilter.
function HighlightedReview({ text, search }: { text: string; search: string }) {
  const query = search.trim();
  if (!query) return <>{text}</>;

  const lowerText = text.toLowerCase();
  const lowerQuery = query.toLowerCase();
  const parts: React.ReactNode[] = [];
  let position = 0;
  let match = lowerText.indexOf(lowerQuery, position);

  while (match !== -1) {
    if (match > position) parts.push(text.slice(position, match));
    parts.push(
      <mark
        key={match}
        className="rounded-sm bg-amber-200 px-0.5 text-amber-950 dark:bg-amber-400/40 dark:text-foreground"
      >
        {text.slice(match, match + query.length)}
      </mark>,
    );
    position = match + query.length;
    match = lowerText.indexOf(lowerQuery, position);
  }

  if (position < text.length) parts.push(text.slice(position));
  return <>{parts}</>;
}

interface Props {
  reviews: AnalyzedReview[];
  patterns: Patterns;
  filter: ReviewFilter;
  onChange: (f: ReviewFilter) => void;
}

function Chip({ label, onClear }: { label: string; onClear: () => void }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-accent py-1 pr-1 pl-3 text-sm text-accent-foreground">
      {label}
      <button onClick={onClear} aria-label={`Remove filter ${label}`} className="cursor-pointer rounded-full p-0.5 hover:bg-background">
        <X className="size-3.5" />
      </button>
    </span>
  );
}

type FilterFacet = "business" | "topic" | "expression";

export function ReviewTable({ reviews, patterns, filter, onChange }: Props) {
  const [filterPickerOpen, setFilterPickerOpen] = useState(false);

  const addFilter = (facet: FilterFacet, value: string) => {
    const key = facet === "business" ? "extraBusinessTopics" : facet === "topic" ? "extraTopics" : "extraExpressions";
    const primary = facet === "business" ? filter.businessTopic : facet === "topic" ? filter.topic : filter.expression;
    const existing = filter[key] ?? [];
    if (value !== primary && !existing.includes(value)) {
      onChange({ ...filter, [key]: [...existing, value] });
    }
    setFilterPickerOpen(false);
  };

  const removeExtra = (key: "extraBusinessTopics" | "extraTopics" | "extraExpressions", value: string) => {
    onChange({ ...filter, [key]: (filter[key] ?? []).filter((item) => item !== value) });
  };

  const isAdded = (facet: FilterFacet, value: string) => {
    const key = facet === "business" ? "extraBusinessTopics" : facet === "topic" ? "extraTopics" : "extraExpressions";
    const primary = facet === "business" ? filter.businessTopic : facet === "topic" ? filter.topic : filter.expression;
    return value === primary || (filter[key] ?? []).includes(value);
  };

  const businessOptions = patterns.businessTopics?.map((item) => item.topic) ?? [];
  const topicOptions = patterns.topics.map((item) => item.term);
  const expressionOptions = [...new Set([...patterns.positiveExpressions, ...patterns.negativeExpressions].map((item) => item.term))];
  const [page, setPage] = useState(0);
  const rows = useMemo(() => reviews.filter((r) => matchesFilter(r, filter)), [reviews, filter]);
  useEffect(() => setPage(0), [filter]);
  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const visible = rows.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
  const hasFilters = Boolean(filter.search || filter.sentiment !== "all" || filter.topic || filter.businessTopic || filter.expression ||
    filter.extraBusinessTopics?.length || filter.extraTopics?.length || filter.extraExpressions?.length);

  return (
    <section className="panel p-4 sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search review text…"
            value={filter.search}
            onChange={(e) => onChange({ ...filter, search: e.target.value })}
            className="pl-9"
            aria-label="Search reviews"
          />
        </div>
        <Select value={filter.sentiment} onValueChange={(v) => onChange({ ...filter, sentiment: v as Sentiment | "all" })}>
          <SelectTrigger className="sm:w-44" aria-label="Filter by sentiment">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All sentiments</SelectItem>
            {SENTIMENTS.map((s) => (
              <SelectItem key={s} value={s}>
                {SENTIMENT_LABEL[s]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Popover open={filterPickerOpen} onOpenChange={setFilterPickerOpen}>
          <PopoverTrigger asChild>
            <Button variant="outline" size="sm" aria-expanded={filterPickerOpen}>
              <Plus className="size-4" /> Add filter
            </Button>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-[min(90vw,340px)] p-0">
            <Command>
              <CommandInput placeholder="Find a topic or expression…" />
              <CommandList className="max-h-72">
                <CommandEmpty>No matching filters.</CommandEmpty>
                {businessOptions.length > 0 && (
                  <CommandGroup heading="Business topics">
                    {businessOptions.map((value) => (
                      <CommandItem key={`business-${value}`} value={`business ${value}`} onSelect={() => addFilter("business", value)}>
                        <Check className={`size-4 ${isAdded("business", value) ? "opacity-100" : "opacity-0"}`} /> {value}
                      </CommandItem>
                    ))}
                  </CommandGroup>
                )}
                {topicOptions.length > 0 && (
                  <CommandGroup heading="Discovered terms">
                    {topicOptions.map((value) => (
                      <CommandItem key={`topic-${value}`} value={`topic ${value}`} onSelect={() => addFilter("topic", value)}>
                        <Check className={`size-4 ${isAdded("topic", value) ? "opacity-100" : "opacity-0"}`} /> {value}
                      </CommandItem>
                    ))}
                  </CommandGroup>
                )}
                {expressionOptions.length > 0 && (
                  <CommandGroup heading="Sentiment expressions">
                    {expressionOptions.map((value) => (
                      <CommandItem key={`expression-${value}`} value={`expression ${value}`} onSelect={() => addFilter("expression", value)}>
                        <Check className={`size-4 ${isAdded("expression", value) ? "opacity-100" : "opacity-0"}`} /> {value}
                      </CommandItem>
                    ))}
                  </CommandGroup>
                )}
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>
        <span className="text-xs text-muted-foreground">Combine filters to find reviews matching all selected conditions.</span>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
        <span className="text-muted-foreground">
          Showing <span className="font-medium text-foreground">{rows.length}</span> of {reviews.length} reviews
        </span>
        {filter.businessTopic && <Chip label={`Business topic: ${filter.businessTopic}`} onClear={() => onChange({ ...filter, businessTopic: null })} />}
        {filter.topic && <Chip label={`Topic: ${filter.topic}`} onClear={() => onChange({ ...filter, topic: null })} />}
        {filter.expression && (
          <Chip label={`Expression: ${filter.expression}`} onClear={() => onChange({ ...filter, expression: null })} />
        )}
        {(filter.extraBusinessTopics ?? []).map((value) => (
          <Chip key={`business-${value}`} label={`Business topic: ${value}`} onClear={() => removeExtra("extraBusinessTopics", value)} />
        ))}
        {(filter.extraTopics ?? []).map((value) => (
          <Chip key={`topic-${value}`} label={`Topic: ${value}`} onClear={() => removeExtra("extraTopics", value)} />
        ))}
        {(filter.extraExpressions ?? []).map((value) => (
          <Chip key={`expression-${value}`} label={`Expression: ${value}`} onClear={() => removeExtra("extraExpressions", value)} />
        ))}
        {filter.topic && filter.expression && <span className="text-xs text-muted-foreground">(selected association: within ~5 words)</span>}
        {hasFilters && (
          <Button variant="link" size="sm" onClick={() => onChange(EMPTY_FILTER)}>
            Clear all filters
          </Button>
        )}
      </div>

      <div className="mt-4 overflow-x-auto">
        <Table className="min-w-[640px]">
          <TableHeader>
            <TableRow>
              <TableHead className="w-12">#</TableHead>
              <TableHead>Review</TableHead>
              <TableHead className="w-28">Sentiment</TableHead>
              <TableHead className="w-20 text-right">Score</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {visible.map((r) => (
              <TableRow key={r.id} className="align-top">
                <TableCell className="font-mono text-xs text-muted-foreground">{r.id}</TableCell>
                <TableCell className="whitespace-normal">
                  <p className="text-sm leading-relaxed"><HighlightedReview text={r.text} search={filter.search} /></p>
                  {(r.businessTopics?.length ?? 0) > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {r.businessTopics!.slice(0, 4).map((businessTopic) => (
                        <button
                          key={businessTopic}
                          onClick={() => addFilter("business", businessTopic)}
                          className="cursor-pointer rounded border border-primary/25 bg-accent px-1.5 py-0.5 text-xs hover:border-primary"
                        >
                          {businessTopic}
                        </button>
                      ))}
                    </div>
                  )}
                  {r.topics.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {r.topics.slice(0, 6).map((t) => (
                        <button
                          key={t}
                          onClick={() => addFilter("topic", t)}
                          className="cursor-pointer rounded border px-1.5 py-0.5 text-xs text-muted-foreground hover:border-primary hover:text-foreground"
                        >
                          {t}
                        </button>
                      ))}
                    </div>
                  )}
                </TableCell>
                <TableCell>
                  <SentimentBadge sentiment={r.sentiment} />
                </TableCell>
                <TableCell className="text-right font-mono text-sm">{formatScore(r.compound)}</TableCell>
              </TableRow>
            ))}
            {visible.length === 0 && (
              <TableRow>
                <TableCell colSpan={4} className="py-10 text-center text-sm text-muted-foreground">
                  No reviews match these filters.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      {pages > 1 && (
        <div className="mt-4 flex items-center justify-end gap-2 text-sm">
          <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage(page - 1)}>
            Previous
          </Button>
          <span className="text-muted-foreground">
            Page {page + 1} of {pages}
          </span>
          <Button variant="outline" size="sm" disabled={page >= pages - 1} onClick={() => setPage(page + 1)}>
            Next
          </Button>
        </div>
      )}
    </section>
  );
}
