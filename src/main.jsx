import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  AlertTriangle,
  ArrowUpRight,
  Award,
  Check,
  Filter,
  Home,
  Newspaper,
  RefreshCw,
  Search,
  Sparkles,
  Star,
} from "lucide-react";
import "./styles.css";

const categories = [
  { value: "all", label: "全部分类" },
  { value: "ai-models", label: "模型发布/更新" },
  { value: "ai-products", label: "产品发布/更新" },
  { value: "industry", label: "行业动态" },
  { value: "paper", label: "论文研究" },
  { value: "tip", label: "技巧与观点" },
];

const navItems = [
  { value: "home", label: "主页", icon: Home },
  { value: "selected", label: "精选", icon: Star },
  { value: "daily", label: "AI 日报", icon: Newspaper },
  { value: "models", label: "模型排名", icon: Award },
];

const categoryLabels = new Map(categories.map((item) => [item.value, item.label]));
const displayOrder = ["ai-models", "ai-products", "industry", "paper", "tip", "unknown"];
const radarMetrics = [
  { key: "reasoning", label: "推理" },
  { key: "coding", label: "编码" },
  { key: "agent", label: "Agent" },
  { key: "math", label: "数学" },
  { key: "multimodal", label: "多模态" },
];
const modelRankings = [
  {
    id: "claude-opus-4-7-thinking",
    rank: 1,
    provider: "Anthropic",
    name: "Claude Opus 4.7 Thinking",
    summary: "综合、代码和复杂任务表现最均衡，适合作为高难度工作流主力。",
    scores: { reasoning: 98, coding: 99, agent: 96, math: 94, multimodal: 92 },
  },
  {
    id: "gemini-3-1-pro",
    rank: 2,
    provider: "Google",
    name: "Gemini 3.1 Pro Preview",
    summary: "多模态和长上下文优势明显，推理与产品集成场景很强。",
    scores: { reasoning: 96, coding: 93, agent: 94, math: 95, multimodal: 98 },
  },
  {
    id: "gpt-5-4-high",
    rank: 3,
    provider: "OpenAI",
    name: "GPT-5.4 High",
    summary: "推理、Agent 和通用任务稳健，适合需要可靠工具调用的产品。",
    scores: { reasoning: 95, coding: 94, agent: 95, math: 93, multimodal: 94 },
  },
  {
    id: "grok-4-20",
    rank: 4,
    provider: "xAI",
    name: "Grok 4.20 Beta",
    summary: "搜索和实时信息场景突出，综合能力进入前排。",
    scores: { reasoning: 93, coding: 90, agent: 92, math: 91, multimodal: 90 },
  },
  {
    id: "qwen3-5-max",
    rank: 5,
    provider: "Alibaba",
    name: "Qwen3.5 Max Preview",
    summary: "中文、代码和成本效率有优势，适合本土业务落地。",
    scores: { reasoning: 90, coding: 92, agent: 88, math: 89, multimodal: 87 },
  },
  {
    id: "deepseek-v4-pro",
    rank: 6,
    provider: "DeepSeek",
    name: "DeepSeek V4 Pro",
    summary: "数学与代码能力强，适合工程、算法和研究型任务。",
    scores: { reasoning: 91, coding: 93, agent: 87, math: 94, multimodal: 82 },
  },
  {
    id: "glm-5-1",
    rank: 7,
    provider: "Z.ai",
    name: "GLM-5.1",
    summary: "中文场景和工程任务进步明显，Agent 能力值得关注。",
    scores: { reasoning: 88, coding: 91, agent: 89, math: 88, multimodal: 84 },
  },
];

function decodeText(value) {
  if (!value || !/[ÃÂåæçèéäöüïð]/.test(value)) {
    return value || "";
  }

  try {
    const bytes = Uint8Array.from(value, (char) => char.charCodeAt(0) & 255);
    return new TextDecoder("utf-8", { fatal: false }).decode(bytes);
  } catch {
    return value;
  }
}

function normalizeItem(item) {
  return {
    id: item.id || item.sourceUrl || item.url || item.title,
    title: decodeText(item.title),
    url: item.url || item.sourceUrl,
    source: decodeText(item.source || item.sourceName),
    publishedAt: item.publishedAt,
    summary: decodeText(item.summary),
    category: item.category || "unknown",
    score: typeof item.score === "number" ? item.score : null,
    selected: Boolean(item.selected),
  };
}

function normalizeDaily(payload) {
  return {
    date: payload.date,
    generatedAt: payload.generatedAt,
    lead: payload.lead
      ? {
          title: decodeText(payload.lead.title),
          leadParagraph: decodeText(payload.lead.leadParagraph),
        }
      : null,
    sections: (payload.sections || []).map((section) => ({
      label: decodeText(section.label),
      items: (section.items || []).map(normalizeItem),
    })),
    flashes: (payload.flashes || []).map(normalizeItem),
  };
}

function formatBeijingTime(value) {
  if (!value) {
    return "时间未知";
  }

  return new Intl.DateTimeFormat("zh-CN", {
    timeZone: "Asia/Shanghai",
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

function scoreTone(score) {
  if (score === null) return "muted";
  if (score >= 85) return "hot";
  if (score >= 70) return "warm";
  return "cool";
}

function App() {
  const [page, setPage] = useState(() => window.location.hash.replace("#", "") || "home");
  const [items, setItems] = useState([]);
  const [daily, setDaily] = useState(null);
  const [selectedModelId, setSelectedModelId] = useState(modelRankings[0].id);
  const [category, setCategory] = useState("all");
  const [mode, setMode] = useState("selected");
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [dailyLoading, setDailyLoading] = useState(false);
  const [error, setError] = useState("");
  const [dailyError, setDailyError] = useState("");
  const [updatedAt, setUpdatedAt] = useState(null);

  useEffect(() => {
    const onHashChange = () => setPage(window.location.hash.replace("#", "") || "home");
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(query.trim()), 350);
    return () => window.clearTimeout(timer);
  }, [query]);

  async function loadItems(signal) {
    setIsLoading(true);
    setError("");

    const params = new URLSearchParams({ mode, take: "50" });
    if (category !== "all") params.set("category", category);
    if (debouncedQuery) params.set("q", debouncedQuery);

    try {
      const response = await fetch(`/api/aihot/items?${params.toString()}`, { signal });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);

      const payload = await response.json();
      setItems((payload.items || []).map(normalizeItem));
      setUpdatedAt(new Date());
    } catch (nextError) {
      if (nextError.name !== "AbortError") {
        setError("暂时无法连接 AI HOT 数据源，请稍后重试。");
      }
    } finally {
      if (!signal?.aborted) setIsLoading(false);
    }
  }

  async function loadDaily(signal) {
    setDailyLoading(true);
    setDailyError("");

    try {
      const response = await fetch("/api/aihot/daily", { signal });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);

      const payload = await response.json();
      setDaily(normalizeDaily(payload));
    } catch (nextError) {
      if (nextError.name !== "AbortError") {
        setDailyError("暂时无法加载 AI 日报，请稍后重试。");
      }
    } finally {
      if (!signal?.aborted) setDailyLoading(false);
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    loadItems(controller.signal);
    return () => controller.abort();
  }, [category, mode, debouncedQuery]);

  useEffect(() => {
    if (page !== "daily" || daily) return;

    const controller = new AbortController();
    loadDaily(controller.signal);
    return () => controller.abort();
  }, [page, daily]);

  const sortedByScore = useMemo(() => {
    return [...items]
      .filter((item) => item.score !== null)
      .sort((a, b) => b.score - a.score)
      .slice(0, 5);
  }, [items]);

  const groupedItems = useMemo(() => {
    const groups = new Map();
    for (const item of items) {
      const key = item.category || "unknown";
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(item);
    }

    return displayOrder
      .filter((key) => groups.has(key))
      .map((key) => ({
        key,
        label: categoryLabels.get(key) || "未分类",
        items: groups.get(key),
      }));
  }, [items]);

  const currentTitle = navItems.find((item) => item.value === page)?.label || "主页";

  return (
    <div className="layout">
      <aside className="side-nav" aria-label="主导航">
        <a className="brand-mark" href="#home" aria-label="回到主页">
          <Sparkles size={18} />
          <span>AI HOT</span>
        </a>
        <nav>
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <a key={item.value} className={page === item.value ? "active" : ""} href={`#${item.value}`}>
                <Icon size={18} />
                <span>{item.label}</span>
              </a>
            );
          })}
        </nav>
      </aside>

      <main className="app-shell">
        <section className="hero-panel" aria-labelledby="page-title">
          <div>
            <p className="eyebrow">
              <Sparkles size={16} />
              LIVE AI SIGNAL
            </p>
            <h1 id="page-title">
              Cyber AI <span>Hot</span>
            </h1>
          </div>

          <div className="status-block">
            <span className={`status-dot ${error ? "error" : ""}`} />
            <span>{error || (isLoading ? "同步最新资讯中" : "资讯已同步")}</span>
            {updatedAt && <strong>{formatBeijingTime(updatedAt.toISOString())}</strong>}
          </div>
        </section>

        {page !== "home" && (
          <div className="page-kicker">
            <span>{currentTitle}</span>
          </div>
        )}

        {page === "home" && (
          <HomePage
            error={error}
            isLoading={isLoading}
            items={items}
            sortedByScore={sortedByScore}
            onRefresh={() => loadItems()}
          />
        )}

        {page === "selected" && (
          <SelectedPage
            category={category}
            error={error}
            groupedItems={groupedItems}
            isLoading={isLoading}
            items={items}
            mode={mode}
            query={query}
            setCategory={setCategory}
            setMode={setMode}
            setQuery={setQuery}
            onRefresh={() => loadItems()}
          />
        )}

        {page === "daily" && (
          <DailyPage
            daily={daily}
            dailyError={dailyError}
            dailyLoading={dailyLoading}
            onRefresh={() => loadDaily()}
          />
        )}

        {page === "models" && (
          <ModelsPage
            selectedModelId={selectedModelId}
            setSelectedModelId={setSelectedModelId}
          />
        )}
      </main>
    </div>
  );
}

function HomePage({ error, isLoading, items, sortedByScore, onRefresh }) {
  return (
    <>
      {error && <ErrorBanner message={error} />}
      <section className="top-section" aria-labelledby="top-title">
        <div className="section-heading">
          <div>
            <p>TOP SIGNALS</p>
            <h2 id="top-title">今日热点 TOP</h2>
          </div>
          <button className="refresh-button compact" type="button" onClick={onRefresh} disabled={isLoading}>
            <RefreshCw size={17} className={isLoading ? "spinning" : ""} />
            刷新
          </button>
        </div>
        <div className="top-grid">
          {isLoading && items.length === 0
            ? Array.from({ length: 5 }, (_, index) => <SkeletonTop key={index} />)
            : sortedByScore.map((item, index) => <TopCard key={item.id} item={item} rank={index + 1} />)}
        </div>
      </section>
    </>
  );
}

function SelectedPage({
  category,
  error,
  groupedItems,
  isLoading,
  items,
  mode,
  query,
  setCategory,
  setMode,
  setQuery,
  onRefresh,
}) {
  return (
    <>
      <section className="controls" aria-label="资讯筛选">
        <label className="field">
          <span>
            <Search size={15} />
            关键词
          </span>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="OpenAI / Sora / RAG"
          />
        </label>

        <label className="field">
          <span>
            <Filter size={15} />
            分类
          </span>
          <select value={category} onChange={(event) => setCategory(event.target.value)}>
            {categories.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </label>

        <div className="segmented" role="group" aria-label="资讯范围">
          <button
            className={mode === "selected" ? "active" : ""}
            type="button"
            onClick={() => setMode("selected")}
          >
            <Check size={15} />
            精选
          </button>
          <button className={mode === "all" ? "active" : ""} type="button" onClick={() => setMode("all")}>
            全部
          </button>
        </div>

        <button className="refresh-button" type="button" onClick={onRefresh} disabled={isLoading}>
          <RefreshCw size={17} className={isLoading ? "spinning" : ""} />
          刷新
        </button>
      </section>

      {error && <ErrorBanner message={error} />}

      <section className="feed" aria-labelledby="feed-title">
        <div className="section-heading">
          <div>
            <p>NEWS FEED</p>
            <h2 id="feed-title">最新精选</h2>
          </div>
        </div>

        {isLoading && items.length === 0 ? (
          <div className="news-grid">
            {Array.from({ length: 6 }, (_, index) => <SkeletonCard key={index} />)}
          </div>
        ) : groupedItems.length > 0 ? (
          groupedItems.map((group) => (
            <section className="category-section" key={group.key} aria-labelledby={`${group.key}-title`}>
              <div className="category-title">
                <h3 id={`${group.key}-title`}>{group.label}</h3>
                <span>{group.items.length} 条</span>
              </div>
              <div className="news-grid">
                {group.items.map((item) => (
                  <NewsCard key={item.id} item={item} />
                ))}
              </div>
            </section>
          ))
        ) : (
          <div className="empty-state">没有找到匹配的 AI 热点，换个关键词试试。</div>
        )}
      </section>
    </>
  );
}

function DailyPage({ daily, dailyError, dailyLoading, onRefresh }) {
  return (
    <>
      {dailyError && <ErrorBanner message={dailyError} />}

      <section className="daily-panel" aria-labelledby="daily-title">
        <div className="section-heading">
          <div>
            <p>AI DAILY</p>
            <h2 id="daily-title">AI 日报</h2>
          </div>
          <button className="refresh-button compact" type="button" onClick={onRefresh} disabled={dailyLoading}>
            <RefreshCw size={17} className={dailyLoading ? "spinning" : ""} />
            刷新
          </button>
        </div>

        {dailyLoading && !daily ? (
          <div className="daily-lead skeleton" />
        ) : daily ? (
          <>
            <article className="daily-lead">
              <span>{daily.date}</span>
              <h3>{daily.lead?.title || "今日 AI 重点"}</h3>
              {daily.lead?.leadParagraph && <p>{daily.lead.leadParagraph}</p>}
            </article>

            {daily.sections.map((section) => (
              <section className="daily-section" key={section.label} aria-labelledby={`${section.label}-title`}>
                <div className="category-title">
                  <h3 id={`${section.label}-title`}>{section.label}</h3>
                  <span>{section.items.length} 条</span>
                </div>
                <div className="daily-list">
                  {section.items.map((item, index) => (
                    <DailyItem key={`${item.id}-${index}`} item={item} index={index + 1} />
                  ))}
                </div>
              </section>
            ))}

            {daily.flashes.length > 0 && (
              <section className="daily-section" aria-labelledby="flashes-title">
                <div className="category-title">
                  <h3 id="flashes-title">快讯</h3>
                  <span>{daily.flashes.length} 条</span>
                </div>
                <div className="daily-list">
                  {daily.flashes.map((item, index) => (
                    <DailyItem key={`${item.id}-${index}`} item={item} index={index + 1} />
                  ))}
                </div>
              </section>
            )}
          </>
        ) : (
          <div className="empty-state">AI 日报还没有加载，点击刷新试试。</div>
        )}
      </section>
    </>
  );
}

function ModelsPage({ selectedModelId, setSelectedModelId }) {
  const selectedModel =
    modelRankings.find((model) => model.id === selectedModelId) || modelRankings[0];

  return (
    <section className="models-panel" aria-labelledby="models-title">
      <div className="section-heading">
        <div>
          <p>MODEL INTEL</p>
          <h2 id="models-title">大模型能力排名</h2>
        </div>
        <span className="source-chip">综合公开榜单趋势估算</span>
      </div>

      <div className="models-layout">
        <div className="ranking-list" aria-label="模型排名列表">
          {modelRankings.map((model) => (
            <button
              className={model.id === selectedModel.id ? "active" : ""}
              key={model.id}
              type="button"
              onClick={() => setSelectedModelId(model.id)}
            >
              <span className="model-rank">#{model.rank}</span>
              <span>
                <strong>{model.name}</strong>
                <small>{model.provider}</small>
              </span>
              <b>{overallScore(model.scores)}</b>
            </button>
          ))}
        </div>

        <div className="model-detail">
          <div className="model-copy">
            <span>{selectedModel.provider}</span>
            <h3>{selectedModel.name}</h3>
            <p>{selectedModel.summary}</p>
          </div>
          <RadarChart scores={selectedModel.scores} />
          <div className="metric-grid">
            {radarMetrics.map((metric) => (
              <div className="metric-card" key={metric.key}>
                <span>{metric.label}</span>
                <strong>{selectedModel.scores[metric.key]}</strong>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function overallScore(scores) {
  const values = Object.values(scores);
  return Math.round(values.reduce((sum, score) => sum + score, 0) / values.length);
}

function RadarChart({ scores }) {
  const size = 360;
  const center = size / 2;
  const radius = 118;
  const rings = [0.25, 0.5, 0.75, 1];
  const points = radarMetrics.map((metric, index) => {
    const angle = -Math.PI / 2 + (index * Math.PI * 2) / radarMetrics.length;
    const valueRadius = (scores[metric.key] / 100) * radius;
    return {
      label: metric.label,
      x: center + Math.cos(angle) * valueRadius,
      y: center + Math.sin(angle) * valueRadius,
      labelX: center + Math.cos(angle) * (radius + 34),
      labelY: center + Math.sin(angle) * (radius + 34),
      axisX: center + Math.cos(angle) * radius,
      axisY: center + Math.sin(angle) * radius,
    };
  });

  return (
    <div className="radar-wrap" aria-label="能力雷达图">
      <svg viewBox={`0 0 ${size} ${size}`} role="img">
        <title>推理、编码、Agent、数学、多模态能力雷达图</title>
        {rings.map((ring) => {
          const ringPoints = radarMetrics.map((_, index) => {
            const angle = -Math.PI / 2 + (index * Math.PI * 2) / radarMetrics.length;
            return `${center + Math.cos(angle) * radius * ring},${center + Math.sin(angle) * radius * ring}`;
          });
          return <polygon className="radar-ring" key={ring} points={ringPoints.join(" ")} />;
        })}
        {points.map((point) => (
          <line className="radar-axis" key={point.label} x1={center} y1={center} x2={point.axisX} y2={point.axisY} />
        ))}
        <polygon className="radar-area" points={points.map((point) => `${point.x},${point.y}`).join(" ")} />
        <polyline className="radar-line" points={points.map((point) => `${point.x},${point.y}`).join(" ")} />
        {points.map((point) => (
          <g key={point.label}>
            <circle className="radar-dot" cx={point.x} cy={point.y} r="4" />
            <text x={point.labelX} y={point.labelY} textAnchor="middle" dominantBaseline="middle">
              {point.label}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}

function ErrorBanner({ message }) {
  return (
    <section className="error-banner" role="alert">
      <AlertTriangle size={18} />
      <span>{message}</span>
    </section>
  );
}

function ScoreBadge({ score }) {
  return (
    <div className={`score-badge ${scoreTone(score)}`}>
      <span>{score === null ? "--" : score}</span>
      <small>{score === null ? "未评分" : "HOT"}</small>
    </div>
  );
}

function TopCard({ item, rank }) {
  return (
    <article className="top-card">
      <div className="rank">#{rank}</div>
      <ScoreBadge score={item.score} />
      <h3>{item.title}</h3>
      <p>{item.summary}</p>
      <a href={item.url} target="_blank" rel="noreferrer">
        原文
        <ArrowUpRight size={15} />
      </a>
    </article>
  );
}

function NewsCard({ item }) {
  return (
    <article className="news-card">
      <header>
        <ScoreBadge score={item.score} />
        <div className="card-meta">
          <span>{categoryLabels.get(item.category) || "未分类"}</span>
          {item.selected && <span>精选</span>}
        </div>
      </header>
      <h3>{item.title}</h3>
      <p>{item.summary || "暂无摘要。"}</p>
      <footer>
        <div>
          <strong>{item.source || "未知来源"}</strong>
          <span>{formatBeijingTime(item.publishedAt)}</span>
        </div>
        <a href={item.url} target="_blank" rel="noreferrer" aria-label={`打开原文：${item.title}`}>
          <ArrowUpRight size={18} />
        </a>
      </footer>
    </article>
  );
}

function DailyItem({ item, index }) {
  return (
    <article className="daily-item">
      <span className="daily-index">{String(index).padStart(2, "0")}</span>
      <div>
        <h4>{item.title}</h4>
        {item.summary && <p>{item.summary}</p>}
        <a href={item.url} target="_blank" rel="noreferrer">
          {item.source || "原文"}
          <ArrowUpRight size={14} />
        </a>
      </div>
    </article>
  );
}

function SkeletonTop() {
  return <div className="top-card skeleton" />;
}

function SkeletonCard() {
  return <div className="news-card skeleton" />;
}

createRoot(document.getElementById("root")).render(<App />);
