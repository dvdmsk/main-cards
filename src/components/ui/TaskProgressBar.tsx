interface TaskProgressBarProps {
  percent: number;
  className?: string;
}

export function TaskProgressBar({ percent, className = 'h-1.5 w-full' }: TaskProgressBarProps) {
  return (
    <div className={`overflow-hidden rounded-full bg-[#262d3d] ${className}`}>
      <div
        className="h-full rounded-full bg-emerald-500 transition-all duration-300"
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}
