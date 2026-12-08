import { WorkspaceTitle } from "../../../../components/layout/WorkspaceTitle";
import { Plus, Search, BookOpen, Clock, Star } from "lucide-react";

export default function KnowledgePage() {
  const documents = [
    {
      id: 1,
      title: "Product Roadmap",
      description: "Q3 and Q4 roadmap for all product lines",
      author: "Sarah Chen",
      category: "Product",
      updated: "2 days ago",
      starred: true,
    },
    {
      id: 2,
      title: "Brand Guidelines",
      description: "Updated brand identity and design tokens",
      author: "Sarah Chen",
      category: "Design",
      updated: "1 week ago",
      starred: false,
    },
    {
      id: 3,
      title: "Engineering Best Practices",
      description: "Code standards, testing, and deployment guides",
      author: "Alex Rivera",
      category: "Engineering",
      updated: "3 weeks ago",
      starred: true,
    },
    {
      id: 4,
      title: "Company Values",
      description: "Our mission, vision, and core values",
      author: "Alex Rivera",
      category: "Company",
      updated: "1 month ago",
      starred: false,
    },
  ];

  const getCategoryColor = (category: string) => {
    switch (category) {
      case "Product":
        return "bg-accent-wash text-accent-ink border-line-strong";
      case "Design":
        return "bg-accent-wash text-accent-ink border-line-strong";
      case "Engineering":
        return "bg-positive-wash text-positive border-line-strong";
      case "Company":
        return "bg-caution-wash text-caution border-line-strong";
      default:
        return "bg-wash text-graphite border-line";
    }
  };

  return (
    <div className="p-4 sm:p-8 max-w-7xl">
      {/* Header */}
      <div className="mb-7 flex flex-wrap items-center justify-between gap-4">
        <div>
          <WorkspaceTitle view="knowledge" title="Knowledge">
            Centralized documentation and resources
          </WorkspaceTitle>
        </div>
        <button className="flex items-center gap-2 bg-accent hover:bg-accent-ink text-white px-4 py-2 rounded-lg transition-all duration-200">
          <Plus className="w-5 h-5" />
          New Document
        </button>
      </div>

      {/* Search and Filter */}
      <div className="mb-6 flex items-center gap-3">
        <div className="flex-1 flex items-center gap-3 bg-wash rounded-lg px-4 py-3 border border-line focus-within:border-accent transition-all duration-200 max-w-sm">
          <Search className="w-5 h-5 text-stone" />
          <input
            type="text"
            placeholder="Search documents..."
            className="flex-1 bg-transparent text-ink placeholder-stone outline-none"
          />
        </div>
      </div>

      {/* Documents Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {documents.map((doc) => (
          <div
            key={doc.id}
            className="bg-sheet rounded-xl border border-line hover:border-line-strong transition-all duration-200 overflow-hidden"
          >
            <div className="p-6">
              {/* Document Header */}
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-start gap-3 flex-1">
                  <BookOpen className="w-6 h-6 text-stone flex-shrink-0 mt-1" />
                  <div className="flex-1 min-w-0">
                    <h3 className="text-lg font-semibold text-ink mb-1 truncate">
                      {doc.title}
                    </h3>
                    <p className="text-sm text-graphite line-clamp-2">
                      {doc.description}
                    </p>
                  </div>
                </div>
                <button className="text-graphite hover:text-caution transition-all duration-200 flex-shrink-0">
                  <Star
                    className="w-5 h-5"
                    fill={doc.starred ? "currentColor" : "none"}
                  />
                </button>
              </div>

              {/* Category and Author */}
              <div className="mb-4 pt-4 border-t border-line">
                <div className="flex items-center gap-3">
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-semibold border ${getCategoryColor(
                      doc.category,
                    )}`}
                  >
                    {doc.category}
                  </span>
                  <span className="text-xs text-graphite">{doc.author}</span>
                </div>
              </div>

              {/* Footer */}
              <div className="flex items-center justify-between pt-4 border-t border-line">
                <div className="flex items-center gap-2 text-xs text-stone">
                  <Clock className="w-4 h-4" />
                  Updated {doc.updated}
                </div>
                <button className="text-xs text-accent-ink hover:text-accent-ink transition-all duration-200">
                  View →
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
