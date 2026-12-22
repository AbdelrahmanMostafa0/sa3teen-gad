"use client";

import Link from "next/link";
import { LogIn, LogOut, SlidersHorizontal, User, UserPlus } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useUser } from "@/hooks/useUser";

export function UserDropdown() {
  const { user, logout } = useUser();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={user ? "حسابك" : "سجّل دخولك"}
        className="grid size-11 place-items-center rounded-full hover:bg-current/10"
      >
        {user ? (
          <Avatar className="size-9 border-[1.5px]">
            <AvatarImage src={user.profilePicture} alt="" />
            <AvatarFallback className="bg-marker font-bold text-on-marker">
              {user.fullName.charAt(0)}
            </AvatarFallback>
          </Avatar>
        ) : (
          <User size={22} strokeWidth={1.75} />
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent className="min-w-56">
        {user ? (
          <>
            <div className="px-3 py-2">
              <p dir="auto" className="truncate font-bold">
                {user.fullName}
              </p>
              <p dir="ltr" className="truncate text-right text-sm text-muted-foreground">
                {user.email}
              </p>
            </div>
            <DropdownMenuItem asChild>
              <Link href="/settings">
                <SlidersHorizontal size={18} /> الإعدادات
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => void logout()} className="text-destructive">
              <LogOut size={18} /> سجّل خروج
            </DropdownMenuItem>
          </>
        ) : (
          <>
            <DropdownMenuItem asChild>
              <Link href="/login">
                <LogIn size={18} /> سجّل دخول
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href="/register">
                <UserPlus size={18} /> اعمل حساب
              </Link>
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
