import Link from "next/link";
import { ThemeToggle } from "./ThemeToggle";
import { SearchBox } from "./SearchBox";

export function Header() {
  return (
    <header className="border-b border-border bg-surface/80 backdrop-blur sticky top-0 z-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex items-center justify-between h-16 gap-4">
          <Link href="/" className="flex items-baseline gap-2 shrink-0">
            <span className="text-lg font-semibold tracking-tight">Medical Evidence</span>
            <span className="text-lg font-semibold tracking-tight text-accent">Weekly</span>
          </Link>

          <nav className="hidden md:flex items-center gap-1 text-sm">
            <NavLink href="/">Bu Hafta</NavLink>
            <NavLink href="/archive">Arşiv</NavLink>
            <NavLink href="/bookmarks">Kaydedilenler</NavLink>
            <NavLink href="/search">Ara</NavLink>
          </nav>

          <div className="flex items-center gap-2 flex-1 justify-end">
            <div className="hidden sm:block w-full max-w-xs">
              <SearchBox />
            </div>
            <ThemeToggle />
          </div>
        </div>

        <nav className="flex md:hidden items-center gap-1 text-sm overflow-x-auto pb-2 -mx-1 px-1">
          <NavLink href="/">Bu Hafta</NavLink>
          <NavLink href="/archive">Arşiv</NavLink>
          <NavLink href="/bookmarks">Kaydedilenler</NavLink>
          <NavLink href="/search">Ara</NavLink>
        </nav>
      </div>
    </header>
  );
}

function NavLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="px-3 py-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-surface-muted transition-colors font-medium"
    >
      {children}
    </Link>
  );
}
