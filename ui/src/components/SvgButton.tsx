import type { ReactNode } from "react";

type Props = {
  children: ReactNode;
  onClick?: () => void;
  active?: boolean;
  title?: string;
};

export default function SvgButton({
  children,
  onClick,
  active = false,
  title
}: Props) {
  return (
    <button
      className={`svg-button ${active ? "active" : ""}`}
      onClick={onClick}
      title={title}
      type="button"
    >
      <span className="svg-button-icon">{children}</span>
    </button>
  );
}
