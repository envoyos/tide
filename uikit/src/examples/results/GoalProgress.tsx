import { GoalProgress as Progress } from "@envoyos/tide-ui/tide/results/goal-progress"

export default function GoalProgress() {
  return (
    <div className="grid w-full max-w-[720px] gap-4 sm:grid-cols-2">
      <div className="rounded-[14px] bg-bg p-5 shadow-card dark:bg-bg-2">
        <Progress current={3_412} target={5_000} done={0.24} by="28 Feb" neededPerDay={20} onTrack={false} />
      </div>
      <div className="rounded-[14px] bg-bg p-5 shadow-card dark:bg-bg-2">
        <Progress current={4_700} target={5_000} done={0.85} by="28 Feb" neededPerDay={4} onTrack />
      </div>
    </div>
  )
}
