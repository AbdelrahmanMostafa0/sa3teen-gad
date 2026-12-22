"use client";

import { useTheme } from "next-themes";
import { Check, Moon, MoonStar, Palette, Sun, SunMoon } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const THEMES = [
  { value: "light", label: "فاتح", Icon: Sun },
  { value: "dark", label: "غامق", Icon: Moon },
  { value: "black", label: "أسود", Icon: MoonStar },
  { value: "system", label: "زي الجهاز", Icon: SunMoon },
];

export function ModeToggle() {
  // The menu only renders once opened, so there is no server mismatch.
  const { theme, setTheme } = useTheme();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label="غيّر الألوان"
        className="grid size-11 place-items-center rounded-full hover:bg-current/10"
      >
        <Palette size={22} strokeWidth={1.75} />
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        {THEMES.map(({ value, label, Icon }) => (
          <DropdownMenuItem key={value} onSelect={() => setTheme(value)}>
            <Icon size={18} />
            <span className="flex-1">{label}</span>
            {theme === value && <Check size={18}  />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
