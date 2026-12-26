import { useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Focus, Search } from "lucide-react";
import { articles, systems, zhName, type Part, type Sys } from "./data";
import { useMuseum, useT } from "./store";

const pageSize = 40;
type Row = {
  id: string;
  cn: string;
  en: string;
  latin: string;
  fma: string;
  sys: Sys;
};

export default function StructureSearch({
  parts,
  locate,
}: {
  parts: Part[];
  locate: (id: string) => void;
}) {
  const en = useMuseum((s) => s.lang === "en"),
    t = useT();
  const [query, setQuery] = useState(""),
    [system, setSystem] = useState(""),
    [page, setPage] = useState(0);
  const list = useRef<HTMLDivElement>(null);
  const index = useMemo(() => {
    const byId = new Map(parts.map((p) => [p.id, p]));
    const curated = new Set(articles.map((a) => a.id));
    const rows: Row[] = [
      ...articles.map((a) => ({
        id: a.id,
        cn: a.zh,
        en: a.en,
        latin: a.latin,
        fma: byId.get(a.id)?.fma ?? "",
        sys: a.sys,
      })),
      ...parts
        .filter((p) => !curated.has(p.id))
        .map((p) => ({
          id: p.id,
          cn: zhName(p),
          en: p.name,
          latin: "",
          fma: p.fma,
          sys: p.sys,
        })),
    ];
    return rows.map((row) => {
      const sys = systems.find((s) => s[0] === row.sys)!;
      const terms = [row.cn, row.en, row.latin, row.id, row.fma, sys[1], sys[2]]
        .filter(Boolean)
        .map((s) => s.toLowerCase());
      return { row, terms };
    });
  }, [parts]);
  const matches = useMemo(() => {
    const q = query
      .trim()
      .toLowerCase()
      .replace(/\b(fma|fj)[ -]+(?=\d)/g, "$1");
    const words = q.split(/\s+/);
    return index
      .filter(
        (x) =>
          (!system || x.row.sys === system) &&
          words.every((word) => x.terms.some((term) => term.includes(word))),
      )
      .map((x) => ({
        row: x.row,
        rank:
          q && x.terms.some((term) => term === q)
            ? 0
            : q && x.terms.some((term) => term.startsWith(q))
              ? 1
              : 2,
      }))
      .sort((a, b) => a.rank - b.rank)
      .map((x) => x.row);
  }, [index, query, system]);
  const pages = Math.ceil(matches.length / pageSize);
  function turn(next: number) {
    setPage(next);
    list.current?.scrollTo({ top: 0 });
  }
  return (
    <>
      <label className="modal-search">
        <Search size={18} />
        <input
          type="search"
          aria-label={t("搜索解剖结构", "Search anatomy")}
          placeholder={t(
            "中文、英文、拉丁名或 FMA 编号",
            "Name, Latin term or FMA ID",
          )}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            turn(0);
          }}
          onKeyDown={(e) => {
            if (
              e.key === "Enter" &&
              !e.nativeEvent.isComposing &&
              matches[page * pageSize]
            )
              locate(matches[page * pageSize].id);
          }}
        />
      </label>
      <div className="search-tools">
        <select
          aria-label={t("按系统筛选", "Filter by system")}
          value={system}
          onChange={(e) => {
            setSystem(e.target.value);
            turn(0);
          }}
        >
          <option value="">{t("全部系统", "All systems")}</option>
          {systems.map((s) => (
            <option key={s[0]} value={s[0]}>
              {en ? s[2] : s[1]}
            </option>
          ))}
        </select>
        <span aria-live="polite">
          {matches.length} {t("项结果", "results")}
        </span>
      </div>
      <div className="resultlist" ref={list}>
        {matches.slice(page * pageSize, (page + 1) * pageSize).map((a) => (
          <button key={a.id} onClick={() => locate(a.id)}>
            <span>
              <b>{en ? a.en : a.cn}</b>
              <small>
                {[
                  en ? a.latin || (a.cn !== a.en && a.cn) : a.en,
                  a.fma || (!en && a.latin),
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </small>
            </span>
            <Focus size={14} />
          </button>
        ))}
        {!matches.length && (
          <p>{t("未找到匹配结构。", "No matching structures.")}</p>
        )}
      </div>
      {pages > 1 && (
        <nav
          className="search-pages"
          aria-label={t("搜索结果分页", "Search result pages")}
        >
          <button
            disabled={page === 0}
            aria-label={t("上一页", "Previous page")}
            onClick={() => turn(page - 1)}
          >
            <ChevronLeft size={15} />
          </button>
          {page + 1} / {pages}
          <button
            disabled={page + 1 === pages}
            aria-label={t("下一页", "Next page")}
            onClick={() => turn(page + 1)}
          >
            <ChevronRight size={15} />
          </button>
        </nav>
      )}
    </>
  );
}
