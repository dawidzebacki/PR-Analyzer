interface CardProps {
  children: React.ReactNode;
  className?: string;
  hover?: boolean;
}

export function Card({ children, className = "", hover = false }: CardProps) {
  return (
    <div
      className={`bg-surface rounded-2xl shadow-md shadow-pool/10 ring-1 ring-border p-6 ${
        hover
          ? "transition-all duration-300 ease-out hover:-translate-y-0.5 hover:shadow-lg hover:shadow-pool/15"
          : ""
      } ${className}`}
    >
      {children}
    </div>
  );
}
