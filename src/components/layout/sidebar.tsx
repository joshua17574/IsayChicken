"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useMemo, useState } from "react";
import { ChevronDown, Drumstick } from "lucide-react";

import {
  type NavItem,
  type NavSection,
  getVisibleSections,
  isGroup,
} from "@/components/layout/sidebar-nav";
import type { Role } from "@/lib/constants";
import { cn } from "@/lib/utils";

function matchesHref(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

function collectLinks(sections: NavSection[]): NavItem[] {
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
  onNavigate,
}: {
  userRole: Role;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const visibleSections = useMemo(
    () => getVisibleSections(userRole),
    [userRole],
  );
  const activeHref = findActiveHref(pathname, visibleSections);
  const [openGroup, setOpenGroup] = useState<string | null>(() =>
    findActiveGroupKey(pathname, visibleSections),
  );
  // Adjust state during render when pathname changes, instead of in an effect.
  // See https://react.dev/learn/you-might-not-need-an-effect#adjusting-some-state-when-a-prop-changes
  const [lastSyncedPath, setLastSyncedPath] = useState(pathname);
  if (pathname !== lastSyncedPath) {
    setLastSyncedPath(pathname);
    const next = findActiveGroupKey(pathname, visibleSections);
    if (next) setOpenGroup(next);
  }

  function handleToggle(key: string) {
    setOpenGroup((prev) => (prev === key ? null : key));
  }

  return (
    <aside className="relative flex h-full w-full flex-col overflow-hidden bg-sidebar-emerald text-white">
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
      <div className="relative flex items-center gap-3 border-b border-white/10 px-4 py-4">
        <span className="brand-gradient-vivid flex h-11 w-11 items-center justify-center rounded-2xl text-white shadow-emerald-glow ring-1 ring-white/20">
          <Drumstick className="h-5 w-5" />
        </span>
        <div className="leading-tight">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-emerald-200/80">
            POS System
          </p>
          <p className="font-display text-[15px] font-extrabold text-white">
            Dashboard
          </p>
        </div>
      </div>

      {/* Nav scroll area */}
      <nav className="scrollbar-thin relative flex-1 overflow-y-auto px-3 py-4">
        {visibleSections.map((section, sIdx) => (
          <div key={section.label} className={cn(sIdx > 0 && "mt-5")}>
            <p className="mb-2 px-2 text-[10px] font-bold uppercase tracking-[0.22em] text-emerald-200/50">
              {section.label}
            </p>
            <ul className="flex flex-col gap-0.5">
              {section.items.map((item) => {
                const Icon = item.icon;

                if (!isGroup(item)) {
                  const active = activeHref === item.href;
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        onClick={onNavigate}
                        className={cn("nav-item", active && "nav-item-active")}
                      >
                        <Icon className="h-[18px] w-[18px] shrink-0" />
                        <span className="truncate">{item.label}</span>
                        {active && (
                          <span className="ml-auto h-2 w-2 rounded-full bg-emerald-300 shadow-[0_0_0_3px_rgba(52,211,153,0.25)]" />
                        )}
                      </Link>
                    </li>
                  );
                }

                const expanded = openGroup === item.href;
                const groupActive = item.children.some(
                  (child) => child.href === activeHref,
                );

                return (
                  <li key={item.href}>
                    <button
                      type="button"
                      aria-expanded={expanded}
                      onClick={() => handleToggle(item.href)}
                      className={cn(
                        "nav-item w-full text-left",
                        groupActive && "nav-item-active",
                      )}
                    >
                      <Icon className="h-[18px] w-[18px] shrink-0" />
                      <span className="flex-1 truncate">{item.label}</span>
                      <ChevronDown
                        className={cn(
                          "h-4 w-4 shrink-0 transition-transform duration-200",
                          expanded ? "rotate-180" : "rotate-0",
                        )}
                      />
                    </button>
                    {expanded && (
                      <ul className="relative ms-3 mt-1 list-none space-y-0.5 border-l border-white/10 ps-3">
                        {item.children.map((child) => {
                          const ChildIcon = child.icon;
                          const childActive = activeHref === child.href;
                          return (
                            <li key={child.href}>
                              <Link
                                href={child.href}
                                onClick={onNavigate}
                                className={cn(
                                  "nav-subitem",
                                  childActive && "nav-subitem-active",
                                )}
                              >
                                <ChildIcon className="h-3.5 w-3.5 shrink-0" />
                                <span className="truncate">
                                  {child.label}
                                </span>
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
          </div>
        ))}
      </nav>
    </aside>
  );
}
