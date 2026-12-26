interface TaskProgressBarProps {
  percent: number;
  className?: string;
}

export function TaskProgressBar({ percent, className = 'h-1.5 w-full' }: TaskProgressBarProps) {
  return (
    <div className={`overflow-hidden rounded-full bg-[#39545a] ${className}`}>
      <div
        className="task-progress-fill h-full rounded-full transition-all duration-300"
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}
