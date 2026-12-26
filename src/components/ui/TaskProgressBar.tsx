interface TaskProgressBarProps {
  percent: number;
  className?: string;
}

export function TaskProgressBar({ percent, className = 'h-1.5 w-full' }: TaskProgressBarProps) {
  return (
    <div className={`overflow-hidden rounded-full bg-[#39545a] ${className}`}>
      <div
        className="task-progress-fill h-full rounded-full bg-gradient-to-r from-indigo-400 via-teal-400 to-violet-400 transition-all duration-300"
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}
