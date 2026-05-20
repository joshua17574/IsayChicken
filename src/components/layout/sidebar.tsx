"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Drumstick,
} from "lucide-react";

import {
  type NavItem,
  type NavLink,
  type NavSection,
  getVisibleSections,
  isGroup,
} from "@/components/layout/sidebar-nav";
import type { Role } from "@/lib/constants";
import { cn } from "@/lib/utils";

function matchesHref(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

function collectLinks(sections: NavSection[]): NavLink[] {
  return sections.flatMap((s) =>
    s.items.flatMap((item) => (isGroup(item) ? item.children : [item])),
  );
}

function findActiveHref(
  pathname: string,
  sections: NavSection[],
): string | null {
  let best: string | null = null;
  for (const link of collectLinks(sections)) {
    if (!matchesHref(pathname, link.href)) continue;
    if (!best || link.href.length > best.length) best = link.href;
  }
  return best;
}

function findActiveGroupKey(
  pathname: string,
  sections: NavSection[],
): string | null {
  const activeHref = findActiveHref(pathname, sections);
  if (!activeHref) return null;
  for (const section of sections) {
    for (const item of section.items) {
      if (!isGroup(item)) continue;
      if (item.children.some((child) => child.href === activeHref)) {
        return item.href;
      }
    }
  }
  return null;
}

export function Sidebar({
  userRole,
  collapsed = false,
  onToggleCollapsed,
  onNavigate,
}: {
  userRole: Role;
  collapsed?: boolean;
  onToggleCollapsed?: () => void;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const visibleSections = getVisibleSections(userRole);

  const flatItems: NavItem[] = visibleSections.flatMap((s) => s.items);
  const activeHref = findActiveHref(pathname, visibleSections);

  const [openGroup, setOpenGroup] = useState<string | null>(() =>
    findActiveGroupKey(pathname, visibleSections),
  );

  // Sync the open group when the active route changes, without an effect.
  const [lastSyncedPath, setLastSyncedPath] = useState(pathname);
  if (pathname !== lastSyncedPath) {
    setLastSyncedPath(pathname);
    const next = findActiveGroupKey(pathname, visibleSections);
    if (next) setOpenGroup(next);
  }

  // When the sidebar is collapsed, the inline-expanded group UI is not
  // rendered at all (see the conditional further down), so we just ignore
  // `openGroup` instead of zeroing it in an effect. This avoids the
  // setState-in-effect pattern and keeps the user's previously open group
  // restored automatically once the sidebar is expanded again.

  function handleTopLevelLink() {
    setOpenGroup(null);
    onNavigate?.();
  }

  function handleGroupClick(key: string) {
    if (collapsed) {
      // In collapsed mode, clicking a group has nothing to expand into — just
      // navigate to its first child if there is one.
      onToggleCollapsed?.();
      return;
    }
    setOpenGroup((prev) => (prev === key ? null : key));
  }

  return (
    <aside
      className={cn(
        "relative flex h-full w-full flex-col overflow-hidden bg-sidebar-emerald text-white transition-[width] duration-300",
      )}
    >
      {/* Decorative mesh + grid wash */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-sidebar-mesh opacity-90"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-grid-soft bg-grid-24 opacity-[0.08]"
      />

      {/* Brand block */}
      <div className="relative flex h-20 items-center justify-between gap-2 border-b border-white/10 px-4">
        <Link
          href="/dashboard"
          className="flex items-center gap-3"
          onClick={handleTopLevelLink}
        >
          <span className="brand-gradient-vivid flex h-11 w-11 items-center justify-center rounded-2xl text-white shadow-emerald-glow ring-1 ring-white/20">
            <Drumstick className="h-5 w-5" />
          </span>
          {!collapsed && (
            <span className="flex flex-col leading-tight">
              <span className="font-display text-[15px] font-extrabold text-white">
                ISAY Fried Chicken
              </span>
              <span className="text-[11px] font-semibold uppercase tracking-[0.22em] text-emerald-200/80">
                POS
              </span>
            </span>
          )}
        </Link>

        {onToggleCollapsed && !collapsed && (
          <button
            type="button"
            onClick={onToggleCollapsed}
            aria-label="Collapse sidebar"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-white/85 transition-colors hover:bg-white/15 hover:text-white"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
        )}
      </div>

      {onToggleCollapsed && collapsed && (
        <div className="relative px-3 pt-3">
          <button
            type="button"
            onClick={onToggleCollapsed}
            aria-label="Expand sidebar"
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 text-white transition-colors hover:bg-white/25"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>
      )}

      {/* Nav scroll area — flat list (letson-style); section labels from
        navSections are intentionally not rendered here. The role-based
        filtering and the section→item grouping in `sidebar-nav.ts` is still
        respected so unit tests keep working. */}
      <nav className="scrollbar-thin relative flex-1 overflow-y-auto px-3 py-4">
        <ul className="flex flex-col gap-1">
          {flatItems.map((item) => {
            const Icon = item.icon;

            if (!isGroup(item)) {
              const active = activeHref === item.href;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={handleTopLevelLink}
                    title={collapsed ? item.label : undefined}
                    aria-label={collapsed ? item.label : undefined}
                    className={cn(
                      "group flex h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold transition",
                      active
                        ? "bg-white text-brand-700 shadow-md"
                        : "text-emerald-50/90 hover:bg-white/15 hover:text-white",
                      collapsed && "justify-center px-0",
                    )}
                  >
                    <Icon
                      className={cn(
                        "h-[18px] w-[18px] shrink-0",
                        active ? "text-brand-700" : "text-white",
                      )}
                    />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </Link>
                </li>
              );
            }

            const expanded = openGroup === item.href;
            const groupActive = item.children.some(
              (child) => activeHref === child.href,
            );

            return (
              <li key={item.href}>
                <button
                  type="button"
                  onClick={() => handleGroupClick(item.href)}
                  aria-expanded={expanded}
                  aria-controls={`group-${item.href}`}
                  title={collapsed ? item.label : undefined}
                  className={cn(
                    "flex h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-semibold transition",
                    expanded || groupActive
                      ? "bg-white/20 text-white"
                      : "text-emerald-50/90 hover:bg-white/15 hover:text-white",
                    collapsed && "justify-center px-0",
                  )}
                >
                  <Icon className="h-[18px] w-[18px] shrink-0 text-white" />
                  {!collapsed && (
                    <>
                      <span className="flex-1 truncate">{item.label}</span>
                      {expanded ? (
                        <ChevronUp className="h-4 w-4 text-white/80" />
                      ) : (
                        <ChevronDown className="h-4 w-4 text-white/80" />
                      )}
                    </>
                  )}
                </button>

                {!collapsed && expanded && (
                  <ul
                    id={`group-${item.href}`}
                    className="mt-1 ml-4 space-y-0.5 border-l border-white/15 pl-3"
                  >
                    {item.children.map((child) => {
                      const ChildIcon = child.icon;
                      const childActive = activeHref === child.href;
                      return (
                        <li key={child.href}>
                          <Link
                            href={child.href}
                            onClick={onNavigate}
                            className={cn(
                              "flex h-9 items-center gap-2.5 rounded-lg px-3 text-[13px] font-medium transition",
                              childActive
                                ? "bg-white text-brand-700 shadow-sm"
                                : "text-emerald-50/85 hover:bg-white/15 hover:text-white",
                            )}
                          >
                            <ChildIcon
                              className={cn(
                                "h-4 w-4 shrink-0",
                                childActive ? "text-brand-700" : "text-white",
                              )}
                            />
                            <span className="truncate">{child.label}</span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      </nav>
    </aside>
  );
}
