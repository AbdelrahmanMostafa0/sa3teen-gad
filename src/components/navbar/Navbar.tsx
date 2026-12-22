"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ListChecks, SlidersHorizontal, Timer } from "lucide-react";
import { ModeToggle } from "@/components/mode-toggle";
import { cn } from "@/lib/utils";
import { UserDropdown } from "./UserDropdown";

const LINKS = [
  { href: "/", label: "المؤقت", Icon: Timer },
  { href: "/tasks", label: "المهام", Icon: ListChecks },
  { href: "/settings", label: "الإعدادات", Icon: SlidersHorizontal },
];

const Navbar = () => {
  const pathname = usePathname();

  return (
    <>
      {/* Lies over the page: the wide part on the poster, the rest on the sheet. */}
      <header className="absolute inset-x-0 top-0 z-40 flex h-16 text-on-room lg:fixed lg:grid lg:grid-cols-[minmax(0,1fr)_var(--sheet)]">
        <div className="flex flex-1 items-center gap-10 px-5 sm:px-8 lg:px-10">
          <Link href="/" className="font-display text-3xl leading-none">
            ساعتين جد
          </Link>
          <nav aria-label="الصفحات" className="hidden gap-7 lg:flex">
            {LINKS.map(({ href, label }) => (
              <Link
                key={href}
                href={href}
                aria-current={pathname === href ? "page" : undefined}
                className={cn(
                  "flex h-11 items-center font-semibold decoration-2 underline-offset-8 hover:underline",
                  pathname === href && "underline",
                )}
              >
                {label}
              </Link>
            ))}
          </nav>
        </div>
        <div className="flex items-center justify-end gap-1 px-3 sm:px-6 lg:[html:has([data-sheet])_&]:border-s-[1.5px] lg:[html:has([data-sheet])_&]:border-line lg:[html:has([data-sheet])_&]:bg-background lg:[html:has([data-sheet])_&]:text-foreground">
          <ModeToggle />
          <UserDropdown />
        </div>
      </header>

      <nav
        aria-label="الصفحات"
        className="fixed inset-x-0 bottom-0 z-40 flex justify-around border-t-[1.5px] bg-background px-2 pb-[max(0.375rem,env(safe-area-inset-bottom))] pt-1.5 lg:hidden"
      >
        {LINKS.map(({ href, label, Icon }) => (
          <Link
            key={href}
            href={href}
            aria-current={pathname === href ? "page" : undefined}
            className={cn(
              "flex min-h-12 w-28 flex-col items-center justify-center gap-0.5 rounded-full text-xs font-semibold",
              pathname === href
                ? "bg-foreground text-background"
                : "text-muted-foreground",
            )}
          >
            <Icon size={20} />
            {label}
          </Link>
        ))}
      </nav>
    </>
  );
};

export default Navbar;
