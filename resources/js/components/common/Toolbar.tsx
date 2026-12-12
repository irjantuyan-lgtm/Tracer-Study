import { ReactNode } from "react";
import { Icon } from "./Icon";

export function Toolbar({
  search,
  setSearch,
  children,
  leading,
  placeholder = "Cari nama atau NIM...",
}: {
  search: string;
  setSearch: (v: string) => void;
  children?: ReactNode;
  leading?: ReactNode;
  placeholder?: string;
}) {
  return (
    <div className="toolbar">
      {leading}
      <div className="search-field">
        <Icon name="search" size={17} />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={placeholder}
        />
      </div>
      {children}
    </div>
  );
}
